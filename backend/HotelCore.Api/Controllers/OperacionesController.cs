using HotelCore.Api.Data;
using HotelCore.Api.Domain;
using HotelCore.Api.Dtos;
using HotelCore.Api.Infrastructure;
using HotelCore.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HotelCore.Api.Controllers;

[ApiController, Route("api"), Tags("Servicios y Consumos"), Authorize(Roles = Roles.Personal)]
public class ServiciosController(HotelDbContext db, Notificador notificar) : ControllerBase
{
    [HttpGet("servicios"), AllowAnonymous]
    public async Task<List<ServicioDto>> Listar([FromQuery] bool soloActivos = false)
    {
        var conteo = await db.Consumos.Where(c => !c.Anulado).GroupBy(c => c.IdServicio)
            .Select(g => new { g.Key, Total = g.Sum(c => c.Cantidad) }).ToDictionaryAsync(x => x.Key, x => x.Total);
        var lista = await db.ServiciosAdicionales.Where(s => !soloActivos || s.Activo).OrderBy(s => s.Nombre).ToListAsync();
        return lista.Select(s => new ServicioDto(s.IdServicio, s.Nombre, s.Descripcion, s.PrecioUnitario, s.Icono, CategoriasServicio.DeIcono(s.Icono), s.Activo,
            conteo.GetValueOrDefault(s.IdServicio))).ToList();
    }

    [HttpPost("servicios"), Authorize(Roles = Roles.Administrador)]
    public async Task<ServicioDto> Crear(GuardarServicioRequest req)
    {
        var s = new ServicioAdicional { Nombre = req.Nombre.Trim(), Descripcion = req.Descripcion, PrecioUnitario = req.PrecioUnitario, Icono = req.Icono ?? "sparkles", Activo = req.Activo };
        db.ServiciosAdicionales.Add(s);
        await db.SaveChangesAsync();
        return new ServicioDto(s.IdServicio, s.Nombre, s.Descripcion, s.PrecioUnitario, s.Icono, CategoriasServicio.DeIcono(s.Icono), s.Activo, 0);
    }

    [HttpPut("servicios/{id:int}"), Authorize(Roles = Roles.Administrador)]
    public async Task<ServicioDto> Editar(int id, GuardarServicioRequest req)
    {
        var s = await db.ServiciosAdicionales.FindAsync(id) ?? throw new NoEncontradoException("Servicio no encontrado.");
        s.Nombre = req.Nombre.Trim(); s.Descripcion = req.Descripcion; s.PrecioUnitario = req.PrecioUnitario; s.Icono = req.Icono ?? s.Icono; s.Activo = req.Activo;
        await db.SaveChangesAsync();
        return new ServicioDto(s.IdServicio, s.Nombre, s.Descripcion, s.PrecioUnitario, s.Icono, CategoriasServicio.DeIcono(s.Icono), s.Activo, 0);
    }

    /// <summary>Consumos de una reserva o, sin filtro, los de hoy.</summary>
    [HttpGet("consumos")]
    public async Task<List<ConsumoDto>> Consumos([FromQuery] int? idReserva)
    {
        var q = db.Consumos.Include(c => c.Servicio).AsQueryable();
        q = idReserva is not null ? q.Where(c => c.IdReserva == idReserva) : q.Where(c => c.Fecha >= DateTime.Today);
        return (await q.OrderByDescending(c => c.Fecha).Take(200).ToListAsync()).Select(c => c.ToDto()).ToList();
    }

    [HttpPost("consumos")]
    public async Task<ConsumoDto> CargarConsumo(CrearConsumoRequest req)
    {
        var r = await db.Reservas.Include(x => x.Detalles).ThenInclude(d => d.Habitacion).FirstOrDefaultAsync(x => x.IdReserva == req.IdReserva)
                ?? throw new NoEncontradoException("Reserva no encontrada.");
        if (r.Estado != EstadoReserva.EnCurso) throw new ReglaNegocioException("Solo se cargan consumos a huéspedes alojados (reserva 'En Curso').");
        var s = await db.ServiciosAdicionales.FindAsync(req.IdServicio) ?? throw new NoEncontradoException("Servicio no encontrado.");
        if (!s.Activo) throw new ReglaNegocioException("El servicio está desactivado.");

        var c = new Consumo { IdReserva = r.IdReserva, Servicio = s, Cantidad = req.Cantidad, PrecioUnitario = s.PrecioUnitario, Subtotal = s.PrecioUnitario * req.Cantidad };
        db.Consumos.Add(c);
        await db.SaveChangesAsync();
        await notificar.ReservaActualizada(r.IdReserva, r.Estado, $"{s.Nombre} ×{req.Cantidad} cargado a hab. {Mapeos.ListaHabitaciones(r)}");
        return c.ToDto();
    }

    [HttpPost("consumos/{id:int}/anular")]
    public async Task<ConsumoDto> Anular(int id)
    {
        var c = await db.Consumos.Include(x => x.Servicio).Include(x => x.Reserva).FirstOrDefaultAsync(x => x.IdConsumo == id)
                ?? throw new NoEncontradoException("Consumo no encontrado.");
        if (c.Reserva.Estado != EstadoReserva.EnCurso) throw new ReglaNegocioException("La cuenta de esta reserva ya está cerrada.");
        c.Anulado = true;
        await db.SaveChangesAsync();
        return c.ToDto();
    }
}

[ApiController, Route("api/pagos"), Tags("Pagos y Comprobantes"), Authorize(Roles = Roles.Personal)]
public class PagosController(HotelDbContext db, ReservaService servicio) : ControllerBase
{
    [HttpGet("metodos"), AllowAnonymous]
    public Task<List<MetodoPagoDto>> Metodos() =>
        db.MetodosPago.OrderBy(m => m.IdMetodoPago).Select(m => new MetodoPagoDto(m.IdMetodoPago, m.Nombre, m.Activo)).ToListAsync();

    [HttpGet]
    public async Task<List<PagoDto>> Listar([FromQuery] DateOnly? desde, [FromQuery] DateOnly? hasta, [FromQuery] int? idMetodo)
    {
        var d = (desde ?? ReservaService.Hoy.AddDays(-30)).ToDateTime(TimeOnly.MinValue);
        var h = (hasta ?? ReservaService.Hoy).ToDateTime(TimeOnly.MaxValue);
        var q = db.Pagos.Include(p => p.MetodoPago).Include(p => p.Reserva).ThenInclude(r => r.Huesped)
            .Where(p => p.Fecha >= d && p.Fecha <= h);
        if (idMetodo is not null) q = q.Where(p => p.IdMetodoPago == idMetodo);
        return (await q.OrderByDescending(p => p.Fecha).ToListAsync()).Select(p => p.ToDto()).ToList();
    }

    [HttpPost]
    public async Task<PagoDto> Registrar(RegistrarPagoRequest req)
    {
        var p = await servicio.RegistrarPagoAsync(req);
        var r = await servicio.ObtenerAsync(req.IdReserva);
        return r.ToDto().Pagos.First(x => x.IdPago == p.IdPago);
    }

    [HttpGet("pendientes")]
    public async Task<List<PagoDto>> Pendientes()
    {
        var pagos = await db.Pagos.Include(p => p.MetodoPago).Include(p => p.Reserva).ThenInclude(r => r.Huesped)
            .Where(p => p.Estado == EstadoPago.Pendiente).OrderBy(p => p.Fecha).ToListAsync();
        return pagos.Select(p => p.ToDto()).ToList();
    }

    [HttpPost("{id:int}/confirmar")]
    public async Task<IActionResult> Confirmar(int id)
    {
        await servicio.ConfirmarPagoAsync(id);
        return NoContent();
    }

    [HttpPost("{id:int}/rechazar")]
    public async Task<IActionResult> Rechazar(int id)
    {
        await servicio.RechazarPagoAsync(id);
        return NoContent();
    }

    /// <summary>Cierre de caja diario agrupado por método.</summary>
    [HttpGet("cierre")]
    public async Task<CierreCajaDto> Cierre([FromQuery] DateOnly? fecha)
    {
        var f = fecha ?? ReservaService.Hoy;
        var pagos = await Listar(f, f, null);
        pagos = pagos.Where(p => p.Estado == EstadoPago.Confirmado).ToList();
        var porMetodo = pagos.GroupBy(p => p.MetodoPago).Select(g => new CierreMetodoDto(g.Key, g.Count(), g.Sum(p => p.Monto)))
            .OrderByDescending(x => x.Total).ToList();
        return new CierreCajaDto(f, pagos.Sum(p => p.Monto), pagos.Count, porMetodo, pagos);
    }

    /// <summary>Reservas activas con saldo pendiente.</summary>
    [HttpGet("saldos-pendientes")]
    public async Task<List<SaldoPendienteDto>> SaldosPendientes()
    {
        var reservas = await db.ConDetalle()
            .Where(r => r.Estado == EstadoReserva.EnCurso || r.Estado == EstadoReserva.Confirmada || r.Estado == EstadoReserva.Pendiente)
            .ToListAsync();
        return reservas.Select(r => (r, c: Mapeos.Cuenta(r))).Where(x => x.c.Saldo > 0)
            .OrderBy(x => x.r.Estado == EstadoReserva.EnCurso ? 0 : 1).ThenBy(x => x.r.FechaSalida)
            .Select(x => new SaldoPendienteDto(x.r.IdReserva, x.r.CodigoQR, x.r.Huesped.NombreCompleto, Mapeos.ListaHabitaciones(x.r),
                x.r.Estado, x.r.FechaSalida, x.c.Total, x.c.Pagado, x.c.Saldo)).ToList();
    }
}

[ApiController, Route("api/limpieza"), Tags("Limpieza y Mantenimiento"), Authorize(Roles = Roles.Administrador + "," + Roles.Recepcionista + "," + Roles.Limpieza)]
public class LimpiezaController(HotelDbContext db, Notificador notificar) : ControllerBase
{
    /// <summary>Cola de tareas: abiertas + completadas hoy.</summary>
    [HttpGet("tareas")]
    public async Task<List<TareaDto>> Tareas()
    {
        var hoy = ReservaService.Hoy;
        var desde = DateTime.Today;
        var tareas = await db.LimpiezaMantenimiento.Include(t => t.Habitacion).ThenInclude(h => h.Tipo).Include(t => t.Usuario)
            .Where(t => t.Estado != EstadoTarea.Completada || t.FechaFin >= desde)
            .ToListAsync();
        var conLlegada = await db.DetallesReserva
            .Where(d => d.Reserva.FechaEntrada == hoy && (d.Reserva.Estado == EstadoReserva.Pendiente || d.Reserva.Estado == EstadoReserva.Confirmada))
            .Select(d => d.IdHabitacion).ToListAsync();
        return tareas
            .OrderBy(t => t.Estado == EstadoTarea.Completada ? 1 : 0)
            .ThenBy(t => conLlegada.Contains(t.IdHabitacion) || t.Prioridad == "Alta" ? 0 : 1)
            .ThenBy(t => t.FechaCreacion)
            .Select(t => t.ToDto(conLlegada.Contains(t.IdHabitacion))).ToList();
    }

    [HttpPost("tareas"), Authorize(Roles = Roles.Personal)]
    public async Task<TareaDto> Crear(CrearTareaRequest req)
    {
        var h = await db.Habitaciones.Include(x => x.Tipo).FirstOrDefaultAsync(x => x.IdHabitacion == req.IdHabitacion)
                ?? throw new NoEncontradoException("Habitación no encontrada.");
        if (h.Estado == EstadoHabitacion.Ocupada) throw new ReglaNegocioException("La habitación está ocupada por un huésped.");
        var t = new LimpiezaMantenimiento
        {
            Habitacion = h, TipoTarea = req.TipoTarea == TipoTarea.Mantenimiento ? TipoTarea.Mantenimiento : TipoTarea.Limpieza,
            Prioridad = req.Prioridad ?? "Normal", Observaciones = req.Observaciones,
        };
        h.Estado = t.TipoTarea == TipoTarea.Mantenimiento ? EstadoHabitacion.Mantenimiento : EstadoHabitacion.EnLimpieza;
        db.LimpiezaMantenimiento.Add(t);
        await db.SaveChangesAsync();
        await notificar.NuevaTareaLimpieza(t.IdTarea, h.NroHabitacion, t.TipoTarea, t.Prioridad);
        await notificar.HabitacionActualizada(h.IdHabitacion, h.NroHabitacion, h.Estado);
        return t.ToDto(false);
    }

    /// <summary>El empleado toma la tarea ("En proceso").</summary>
    [HttpPost("tareas/{id:int}/iniciar")]
    public async Task<TareaDto> Iniciar(int id)
    {
        var t = await Cargar(id);
        if (t.Estado != EstadoTarea.Pendiente) throw new ReglaNegocioException("La tarea ya fue iniciada.");
        t.Estado = EstadoTarea.EnProceso;
        t.FechaInicio = DateTime.Now;
        t.IdUsuario = User.IdUsuario();
        await db.SaveChangesAsync();
        await db.Entry(t).Reference(x => x.Usuario).LoadAsync();
        await notificar.TareaActualizada(t.IdTarea, t.Habitacion.NroHabitacion, t.Estado);
        return t.ToDto(false);
    }

    /// <summary>Marca la habitación como LISTA → pasa a 'Disponible' y recepción lo ve al instante.</summary>
    [HttpPost("tareas/{id:int}/completar")]
    public async Task<TareaDto> Completar(int id, [FromBody] CancelarRequest? obs)
    {
        var t = await Cargar(id);
        if (t.Estado == EstadoTarea.Completada) throw new ReglaNegocioException("La tarea ya está completada.");
        t.Estado = EstadoTarea.Completada;
        t.FechaInicio ??= DateTime.Now;
        t.FechaFin = DateTime.Now;
        t.IdUsuario ??= User.IdUsuario();
        if (!string.IsNullOrWhiteSpace(obs?.Motivo)) t.Observaciones = $"{t.Observaciones} · {obs.Motivo}";

        var quedanAbiertas = await db.LimpiezaMantenimiento.AnyAsync(x => x.IdHabitacion == t.IdHabitacion && x.IdTarea != id && x.Estado != EstadoTarea.Completada);
        if (!quedanAbiertas && t.Habitacion.Estado is EstadoHabitacion.EnLimpieza or EstadoHabitacion.Mantenimiento)
        {
            t.Habitacion.Estado = EstadoHabitacion.Disponible;
            if (t.TipoTarea == TipoTarea.Mantenimiento) t.Habitacion.Observaciones = null;
        }
        await db.SaveChangesAsync();
        await db.Entry(t).Reference(x => x.Usuario).LoadAsync();

        await notificar.TareaActualizada(t.IdTarea, t.Habitacion.NroHabitacion, t.Estado);
        await notificar.HabitacionActualizada(t.IdHabitacion, t.Habitacion.NroHabitacion, t.Habitacion.Estado,
            $"✨ Habitación {t.Habitacion.NroHabitacion} lista: {t.Habitacion.Estado}");
        return t.ToDto(false);
    }

    private async Task<LimpiezaMantenimiento> Cargar(int id) =>
        await db.LimpiezaMantenimiento.Include(t => t.Habitacion).ThenInclude(h => h.Tipo).Include(t => t.Usuario)
            .FirstOrDefaultAsync(t => t.IdTarea == id) ?? throw new NoEncontradoException("Tarea no encontrada.");
}
