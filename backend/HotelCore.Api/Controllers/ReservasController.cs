using HotelCore.Api.Data;
using HotelCore.Api.Domain;
using HotelCore.Api.Dtos;
using HotelCore.Api.Infrastructure;
using HotelCore.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HotelCore.Api.Controllers;

[ApiController, Route("api/reservas"), Tags("Reservas y Check-in QR"), Authorize(Roles = Roles.Personal)]
public class ReservasController(HotelDbContext db, ReservaService servicio, DocumentosService docs) : ControllerBase
{
    /// <summary>Listado filtrable. Con desde/hasta devuelve las reservas que se SOLAPAN con ese rango (para el calendario).</summary>
    [HttpGet]
    public async Task<List<ReservaDto>> Listar([FromQuery] string? estado, [FromQuery] DateOnly? desde, [FromQuery] DateOnly? hasta,
        [FromQuery] string? q, [FromQuery] int max = 300)
    {
        var query = db.ConDetalle();
        if (!string.IsNullOrWhiteSpace(estado)) query = query.Where(r => r.Estado == estado);
        if (desde is not null) query = query.Where(r => r.FechaSalida > desde);
        if (hasta is not null) query = query.Where(r => r.FechaEntrada <= hasta);
        if (!string.IsNullOrWhiteSpace(q))
        {
            var t = q.Trim();
            query = query.Where(r => r.CodigoQR.Contains(t) || r.Huesped.Nombres.Contains(t) || r.Huesped.Apellidos.Contains(t) ||
                                     r.Huesped.DocumentoIdentidad.Contains(t) || r.Detalles.Any(d => d.Habitacion.NroHabitacion == t));
        }
        var lista = await query.OrderByDescending(r => r.FechaEntrada).ThenByDescending(r => r.IdReserva).Take(Math.Clamp(max, 1, 1000)).ToListAsync();
        return lista.Select(r => r.ToDto()).ToList();
    }

    [HttpGet("{id:int}")]
    public async Task<ReservaDto> Obtener(int id) => (await servicio.ObtenerAsync(id)).ToDto();

    /// <summary>Búsqueda por código escaneado (Check-in exprés).</summary>
    [HttpGet("qr/{codigo}")]
    public async Task<ReservaDto> PorCodigo(string codigo) => (await servicio.ObtenerPorCodigoAsync(codigo)).ToDto();

    /// <summary>Habitaciones libres en un rango (regla anti-overbooking).</summary>
    [HttpGet("disponibilidad")]
    public Task<List<HabitacionDisponibleDto>> Disponibilidad([FromQuery] DateOnly entrada, [FromQuery] DateOnly salida, [FromQuery] int? idTipo) =>
        servicio.DisponiblesAsync(entrada, salida, idTipo);

    [HttpPost]
    public async Task<ReservaDto> Crear(CrearReservaRequest req)
    {
        var r = await servicio.CrearAsync(req, User.IdUsuario(), "Recepción");
        return (await servicio.ObtenerAsync(r.IdReserva)).ToDto();
    }

    [HttpPost("{id:int}/confirmar")]
    public async Task<ReservaDto> Confirmar(int id) { await servicio.ConfirmarAsync(id); return (await servicio.ObtenerAsync(id)).ToDto(); }

    [HttpPost("{id:int}/checkin")]
    public async Task<ReservaDto> CheckIn(int id) { await servicio.CheckInAsync(id); return (await servicio.ObtenerAsync(id)).ToDto(); }

    [HttpPost("{id:int}/checkout")]
    public async Task<ReservaDto> CheckOut(int id, CheckOutRequest req) { await servicio.CheckOutAsync(id, req); return (await servicio.ObtenerAsync(id)).ToDto(); }

    [HttpPost("{id:int}/cancelar")]
    public async Task<ReservaDto> Cancelar(int id, CancelarRequest req) { await servicio.CancelarAsync(id, req.Motivo); return (await servicio.ObtenerAsync(id)).ToDto(); }

    /// <summary>PDF (1): comprobante de reserva con QR incrustado.</summary>
    [HttpGet("{id:int}/comprobante")]
    public async Task<IActionResult> Comprobante(int id)
    {
        var r = (await servicio.ObtenerAsync(id)).ToDto();
        return File(docs.ComprobanteReserva(r), "application/pdf", $"Reserva-{r.CodigoQR}.pdf");
    }

    /// <summary>PDF (2): estado de cuenta / recibo final.</summary>
    [HttpGet("{id:int}/estado-cuenta")]
    public async Task<IActionResult> EstadoCuenta(int id)
    {
        var r = (await servicio.ObtenerAsync(id)).ToDto();
        return File(docs.EstadoCuenta(r), "application/pdf", $"EstadoCuenta-{r.CodigoQR}.pdf");
    }
}

[ApiController, Route("api/huespedes"), Tags("Huéspedes"), Authorize(Roles = Roles.Personal)]
public class HuespedesController(HotelDbContext db) : ControllerBase
{
    [HttpGet]
    public async Task<List<HuespedDto>> Buscar([FromQuery] string? q)
    {
        var query = db.Huespedes.AsQueryable();
        if (!string.IsNullOrWhiteSpace(q))
        {
            var t = q.Trim();
            query = query.Where(h => h.DocumentoIdentidad.Contains(t) || h.Nombres.Contains(t) || h.Apellidos.Contains(t) ||
                                     (h.Nombres + " " + h.Apellidos).Contains(t) || (h.Email != null && h.Email.Contains(t)));
        }
        var lista = await query.Include(h => h.Reservas).ThenInclude(r => r.Pagos).OrderBy(h => h.Apellidos).AsSplitQuery().ToListAsync();
        return lista.Select(ToDto).OrderByDescending(h => h.UltimaVisita).ToList();
    }

    [HttpGet("{id:int}")]
    public async Task<object> Ficha(int id)
    {
        var h = await db.Huespedes.Include(x => x.Reservas).ThenInclude(r => r.Pagos).AsSplitQuery()
                    .FirstOrDefaultAsync(x => x.IdHuesped == id) ?? throw new NoEncontradoException("Huésped no encontrado.");
        var reservas = await db.ConDetalle().Where(r => r.IdHuesped == id).OrderByDescending(r => r.FechaEntrada).ToListAsync();
        var consumos = reservas.SelectMany(r => r.Consumos).Where(c => !c.Anulado)
            .GroupBy(c => c.Servicio.Nombre).Select(g => new SerieDto(g.Key, g.Sum(c => c.Subtotal), g.Sum(c => c.Cantidad)))
            .OrderByDescending(s => s.Valor).ToList();
        return new { huesped = ToDto(h), reservas = reservas.Select(r => r.ToDto()), consumosFavoritos = consumos };
    }

    [HttpPost]
    public async Task<HuespedDto> Crear(GuardarHuespedRequest req)
    {
        var h = new Huesped();
        Aplicar(h, req);
        db.Huespedes.Add(h);
        await db.SaveChangesAsync();
        return ToDto(h);
    }

    [HttpPut("{id:int}")]
    public async Task<HuespedDto> Editar(int id, GuardarHuespedRequest req)
    {
        var h = await db.Huespedes.Include(x => x.Reservas).ThenInclude(r => r.Pagos).FirstOrDefaultAsync(x => x.IdHuesped == id)
                ?? throw new NoEncontradoException("Huésped no encontrado.");
        Aplicar(h, req);
        await db.SaveChangesAsync();
        return ToDto(h);
    }

    private static void Aplicar(Huesped h, GuardarHuespedRequest req)
    {
        h.DocumentoIdentidad = req.DocumentoIdentidad.Trim();
        h.Nombres = req.Nombres.Trim();
        h.Apellidos = req.Apellidos.Trim();
        h.Telefono = req.Telefono;
        h.Email = string.IsNullOrWhiteSpace(req.Email) ? null : req.Email.Trim().ToLower();
        h.Nacionalidad = string.IsNullOrWhiteSpace(req.Nacionalidad) ? "Boliviana" : req.Nacionalidad;
    }

    private static HuespedDto ToDto(Huesped h)
    {
        var validas = h.Reservas.Where(r => r.Estado != EstadoReserva.Cancelada).ToList();
        return new HuespedDto(h.IdHuesped, h.DocumentoIdentidad, h.Nombres, h.Apellidos, h.NombreCompleto, h.Telefono, h.Email,
            h.Nacionalidad, h.FechaRegistro, h.IdUsuario is not null,
            validas.Count(r => r.Estado == EstadoReserva.Finalizada || r.Estado == EstadoReserva.EnCurso),
            validas.SelectMany(r => r.Pagos).Where(p => p.Estado == EstadoPago.Confirmado).Sum(p => p.Monto),
            validas.Where(r => r.Estado != EstadoReserva.Pendiente && r.Estado != EstadoReserva.Confirmada).Select(r => (DateOnly?)r.FechaEntrada).Max());
    }
}
