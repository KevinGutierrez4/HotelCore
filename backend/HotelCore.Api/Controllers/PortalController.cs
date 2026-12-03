using HotelCore.Api.Data;
using HotelCore.Api.Domain;
using HotelCore.Api.Dtos;
using HotelCore.Api.Infrastructure;
using HotelCore.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HotelCore.Api.Controllers;

/// <summary>Endpoints públicos del sitio web del hotel (sin iniciar sesión).</summary>
[ApiController, Route("api/publico"), Tags("Portal del Huésped"), AllowAnonymous]
public class PublicoController(HotelDbContext db, ReservaService servicio, DocumentosService docs) : ControllerBase
{
    [HttpGet("hotel")]
    public async Task<HotelInfoDto> Hotel() => new("HotelCore", "Cochabamba, Bolivia", "Av. América #1250, zona Norte",
        "+591 4 4123456", "reservas@hotelcore.com", await db.Habitaciones.CountAsync(), await db.Habitaciones.Select(h => h.Piso).Distinct().CountAsync());

    /// <summary>Disponibilidad por tipo de habitación para el buscador del portal.</summary>
    [HttpGet("disponibilidad")]
    public async Task<List<DisponibilidadTipoDto>> Disponibilidad([FromQuery] DateOnly entrada, [FromQuery] DateOnly salida, [FromQuery] int huespedes = 1)
    {
        var libres = await servicio.DisponiblesAsync(entrada, salida, null);
        var noches = salida.DayNumber - entrada.DayNumber;
        var tipos = await db.TiposHabitacion.Include(t => t.Habitaciones).ThenInclude(h => h.Fotos).OrderBy(t => t.TarifaBase).ToListAsync();
        return tipos.Where(t => t.CapacidadMaxima >= huespedes).Select(t => new DisponibilidadTipoDto(
            t.IdTipo, t.Nombre, t.Descripcion, t.CapacidadMaxima, t.TarifaBase,
            libres.Count(l => l.IdTipo == t.IdTipo), noches, t.TarifaBase * noches,
            t.Habitaciones.SelectMany(h => h.Fotos).OrderByDescending(f => f.EsPrincipal).Select(f => f.UrlImagen).Distinct().Take(6).ToList()))
            .ToList();
    }

    /// <summary>Imagen PNG del código QR (el código en sí es el secreto; la imagen no revela nada más).</summary>
    [HttpGet("qr/{codigo}.png")]
    public IActionResult Qr(string codigo)
    {
        if (codigo.Length > 40) return BadRequest();
        return File(docs.Qr(codigo.ToUpperInvariant(), 10), "image/png");
    }
}

/// <summary>Área privada del huésped con cuenta web.</summary>
[ApiController, Route("api/portal"), Tags("Portal del Huésped"), Authorize(Roles = Roles.Huesped)]
public class PortalController(HotelDbContext db, ReservaService servicio, DocumentosService docs, Notificador notificar) : ControllerBase
{
    private int IdHuesped => User.IdHuesped() ?? throw new ReglaNegocioException("Su cuenta no tiene ficha de huésped.", StatusCodes.Status403Forbidden);

    [HttpGet("perfil")]
    public async Task<HuespedResumenDto> Perfil() =>
        Mapeos.Resumen(await db.Huespedes.FindAsync(IdHuesped) ?? throw new NoEncontradoException("Huésped no encontrado."));

    [HttpGet("mis-reservas")]
    public async Task<List<ReservaDto>> MisReservas()
    {
        var lista = await db.ConDetalle().Where(r => r.IdHuesped == IdHuesped).OrderByDescending(r => r.FechaEntrada).ToListAsync();
        return lista.Select(r => r.ToDto()).ToList();
    }

    [HttpGet("solicitudes-servicio")]
    public async Task<List<SolicitudServicioDto>> MisSolicitudesServicio()
    {
        var solicitudes = await db.SolicitudesServicios
            .Include(s => s.Reserva).ThenInclude(r => r.Huesped)
            .Include(s => s.Habitacion).Include(s => s.Servicio).Include(s => s.UsuarioAsignado)
            .Where(s => s.Reserva.IdHuesped == IdHuesped)
            .OrderByDescending(s => s.FechaSolicitud).Take(100).ToListAsync();
        return solicitudes.Select(ToDto).ToList();
    }

    [HttpPost("reservas")]
    public async Task<ReservaDto> Reservar(ReservaPortalRequest req)
    {
        var r = await servicio.CrearDesdePortalAsync(req, User.IdUsuario(), IdHuesped);
        return (await servicio.ObtenerAsync(r.IdReserva)).ToDto();
    }

    [HttpPost("reservas/{id:int}/solicitudes-servicio")]
    public async Task<SolicitudServicioDto> SolicitarServicio(int id, CrearSolicitudServicioRequest req)
    {
        await using var tx = await db.Database.BeginTransactionAsync(System.Data.IsolationLevel.Serializable);
        var r = await db.Reservas.Include(x => x.Huesped).Include(x => x.Detalles).ThenInclude(d => d.Habitacion)
            .FirstOrDefaultAsync(x => x.IdReserva == id && x.IdHuesped == IdHuesped)
            ?? throw new NoEncontradoException("Reserva no encontrada.");
        if (r.Estado != EstadoReserva.EnCurso)
            throw new ReglaNegocioException("Puedes pedir servicios cuando tu estadía esté en curso.");
        var habitacion = r.Detalles.Select(d => d.Habitacion).FirstOrDefault(h => h.IdHabitacion == req.IdHabitacion)
            ?? throw new NoEncontradoException("La habitación seleccionada no pertenece a esta reserva.");
        var item = await db.ServiciosAdicionales.FirstOrDefaultAsync(s => s.IdServicio == req.IdServicio && s.Activo)
            ?? throw new NoEncontradoException("El servicio no existe o no está disponible.");

        var solicitud = new SolicitudServicio
        {
            Reserva = r, Habitacion = habitacion, Servicio = item,
            // El traslado se cotiza por viaje, independientemente del número de pasajeros.
            Cantidad = item.Icono == "plane" ? 1 : req.Cantidad, PrecioUnitario = item.PrecioUnitario,
            Observaciones = string.IsNullOrWhiteSpace(req.Observaciones) ? null : req.Observaciones.Trim(),
        };
        db.SolicitudesServicios.Add(solicitud);
        await db.SaveChangesAsync();
        await tx.CommitAsync();

        await notificar.SolicitudServicioActualizada(r.IdReserva, solicitud.IdSolicitudServicio, CategoriasServicio.DeIcono(item.Icono), solicitud.Estado,
            $"Nuevo pedido: {item.Nombre} · Hab. {habitacion.NroHabitacion}");
        return ToDto(solicitud);
    }

    [HttpPost("solicitudes-servicio/{id:int}/cancelar")]
    public async Task<SolicitudServicioDto> CancelarSolicitudServicio(int id)
    {
        var solicitud = await db.SolicitudesServicios
            .Include(s => s.Reserva).ThenInclude(r => r.Huesped)
            .Include(s => s.Habitacion).Include(s => s.Servicio).Include(s => s.UsuarioAsignado)
            .FirstOrDefaultAsync(s => s.IdSolicitudServicio == id && s.Reserva.IdHuesped == IdHuesped)
            ?? throw new NoEncontradoException("Solicitud no encontrada.");
        if (solicitud.Estado != EstadoSolicitudServicio.Pendiente)
            throw new ReglaNegocioException("Solo puedes cancelar pedidos que aún no fueron tomados por el personal.");
        solicitud.Estado = EstadoSolicitudServicio.Cancelado;
        await db.SaveChangesAsync();
        await notificar.SolicitudServicioActualizada(solicitud.IdReserva, solicitud.IdSolicitudServicio, CategoriasServicio.DeIcono(solicitud.Servicio.Icono), solicitud.Estado,
            $"Pedido cancelado: {solicitud.Servicio.Nombre}");
        return ToDto(solicitud);
    }

    [HttpPost("reservas/{id:int}/cancelar")]
    public async Task<ReservaDto> Cancelar(int id, CancelarRequest req)
    {
        await servicio.CancelarAsync(id, req.Motivo ?? "Cancelada por el huésped desde el portal", IdHuesped);
        return (await servicio.ObtenerAsync(id)).ToDto();
    }

    [HttpGet("reservas/{id:int}/comprobante")]
    public async Task<IActionResult> Comprobante(int id)
    {
        var r = await servicio.ObtenerAsync(id);
        if (r.IdHuesped != IdHuesped) throw new NoEncontradoException("Reserva no encontrada.");
        var dto = r.ToDto();
        return File(r.Estado is EstadoReserva.Finalizada ? docs.EstadoCuenta(dto) : docs.ComprobanteReserva(dto), "application/pdf", $"Reserva-{r.CodigoQR}.pdf");
    }

    private static SolicitudServicioDto ToDto(SolicitudServicio s) => new(
        s.IdSolicitudServicio, s.IdReserva, s.Reserva.CodigoQR, s.Reserva.Huesped.NombreCompleto,
        s.IdHabitacion, s.Habitacion.NroHabitacion, s.Servicio.Nombre, s.Servicio.Icono, CategoriasServicio.DeIcono(s.Servicio.Icono),
        s.Cantidad, s.PrecioUnitario, s.PrecioUnitario * s.Cantidad, s.Estado,
        s.FechaSolicitud, s.FechaInicio, s.FechaEntrega, s.Observaciones, s.IdUsuarioAsignado, s.UsuarioAsignado?.Nombre);
}
