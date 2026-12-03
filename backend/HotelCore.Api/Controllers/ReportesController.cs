using System.Globalization;
using HotelCore.Api.Data;
using HotelCore.Api.Domain;
using HotelCore.Api.Dtos;
using HotelCore.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HotelCore.Api.Controllers;

[ApiController, Route("api/reportes"), Tags("Reportes"), Authorize(Roles = Roles.Personal)]
public class ReportesController(HotelDbContext db, DocumentosService docs) : ControllerBase
{
    private static readonly CultureInfo Es = new("es-BO");

    private record Estadia(int IdReserva, int IdHuesped, DateOnly Entrada, DateOnly Salida, int IdTipo, string Tipo, decimal Tarifa);

    private Task<List<Estadia>> EstadiasAsync(DateOnly desde, DateOnly hasta) => db.DetallesReserva
        .Where(d => d.Reserva.Estado != EstadoReserva.Cancelada && d.Reserva.FechaEntrada <= hasta && d.Reserva.FechaSalida > desde)
        .Select(d => new Estadia(d.IdReserva, d.Reserva.IdHuesped, d.Reserva.FechaEntrada, d.Reserva.FechaSalida,
            d.Habitacion.IdTipo, d.Habitacion.Tipo.Nombre, d.TarifaAcordada))
        .ToListAsync();

    /// <summary>Noches de una estadía que caen dentro de [desde, hasta].</summary>
    private static int NochesEn(Estadia e, DateOnly desde, DateOnly hasta)
    {
        var ini = e.Entrada > desde ? e.Entrada : desde;
        var fin = e.Salida.AddDays(-1) < hasta ? e.Salida.AddDays(-1) : hasta;
        return Math.Max(0, fin.DayNumber - ini.DayNumber + 1);
    }

    [HttpGet("dashboard")]
    public async Task<DashboardDto> Dashboard()
    {
        var hoy = ReservaService.Hoy;
        var habs = await db.Habitaciones.Select(h => h.Estado).ToListAsync();
        int total = habs.Count, ocupadas = habs.Count(e => e == EstadoHabitacion.Ocupada);

        var ini14 = hoy.AddDays(-13);
        var estadias = await EstadiasAsync(ini14, hoy);
        var ocupacion14 = Enumerable.Range(0, 14).Select(i =>
        {
            var dia = ini14.AddDays(i);
            var n = estadias.Count(e => e.Entrada <= dia && dia < e.Salida);
            return new SerieDto(dia.ToString("dd MMM", Es), total == 0 ? 0 : Math.Round(n * 100m / total, 1));
        }).ToList();

        var desdePagos = ini14.ToDateTime(TimeOnly.MinValue);
        var pagos14 = await db.Pagos.Where(p => p.Estado == EstadoPago.Confirmado && p.Fecha >= desdePagos).Select(p => new { p.Fecha, p.Monto }).ToListAsync();
        var ingresos14 = Enumerable.Range(0, 14).Select(i =>
        {
            var dia = ini14.AddDays(i);
            return new SerieDto(dia.ToString("dd MMM", Es), pagos14.Where(p => DateOnly.FromDateTime(p.Fecha) == dia).Sum(p => p.Monto));
        }).ToList();

        var iniMes = new DateTime(hoy.Year, hoy.Month, 1);
        var ingresosMes = await db.Pagos.Where(p => p.Estado == EstadoPago.Confirmado && p.Fecha >= iniMes).SumAsync(p => (decimal?)p.Monto) ?? 0;
        var mismoDiaMesAnterior = DateTime.Now.AddMonths(-1);
        var ingresosAnt = await db.Pagos.Where(p => p.Estado == EstadoPago.Confirmado && p.Fecha >= iniMes.AddMonths(-1) && p.Fecha <= mismoDiaMesAnterior).SumAsync(p => (decimal?)p.Monto) ?? 0;

        var activas = await db.ConDetalle()
            .Where(r => r.Estado == EstadoReserva.EnCurso ||
                        (r.FechaEntrada == hoy && (r.Estado == EstadoReserva.Pendiente || r.Estado == EstadoReserva.Confirmada)) ||
                        (r.Estado == EstadoReserva.Finalizada && r.FechaSalida == hoy))
            .ToListAsync();

        MovimientoHoyDto Mov(Reserva r) => new(r.IdReserva, r.CodigoQR, r.Huesped.NombreCompleto, Mapeos.ListaHabitaciones(r), r.Estado, Mapeos.Cuenta(r).Saldo);
        var llegadas = activas.Where(r => r.FechaEntrada == hoy).OrderBy(r => r.Estado == EstadoReserva.EnCurso).Select(Mov).ToList();
        var salidas = activas.Where(r => r.FechaSalida == hoy).OrderBy(r => r.Estado == EstadoReserva.Finalizada).Select(Mov).ToList();
        var saldo = activas.Where(r => r.Estado == EstadoReserva.EnCurso).Sum(r => Mapeos.Cuenta(r).Saldo);

        return new DashboardDto(total, ocupadas, habs.Count(e => e == EstadoHabitacion.Disponible),
            habs.Count(e => e == EstadoHabitacion.EnLimpieza), habs.Count(e => e == EstadoHabitacion.Mantenimiento),
            total == 0 ? 0 : Math.Round(ocupadas * 100m / total, 1),
            llegadas.Count, salidas.Count, ingresosMes, ingresosAnt, saldo,
            await db.LimpiezaMantenimiento.CountAsync(t => t.Estado != EstadoTarea.Completada),
            await db.Reservas.CountAsync(r => r.Estado == EstadoReserva.Pendiente),
            ocupacion14, ingresos14, llegadas, salidas);
    }

    /// <summary>Ocupación (%) e ingresos cobrados por mes de un año.</summary>
    [HttpGet("ocupacion-mensual")]
    public async Task<List<SerieDto>> OcupacionMensual([FromQuery] int? anio)
    {
        var a = anio ?? DateTime.Now.Year;
        var desde = new DateOnly(a, 1, 1);
        var hasta = new DateOnly(a, 12, 31);
        var total = await db.Habitaciones.CountAsync();
        var estadias = await EstadiasAsync(desde, hasta);
        var ini = desde.ToDateTime(TimeOnly.MinValue);
        var fin = hasta.ToDateTime(TimeOnly.MaxValue);
        var pagos = await db.Pagos.Where(p => p.Estado == EstadoPago.Confirmado && p.Fecha >= ini && p.Fecha <= fin).Select(p => new { p.Fecha.Month, p.Monto }).ToListAsync();

        return Enumerable.Range(1, 12).Select(m =>
        {
            var d = new DateOnly(a, m, 1);
            var h = d.AddMonths(1).AddDays(-1);
            var noches = estadias.Sum(e => NochesEn(e, d, h));
            var capacidad = total * DateTime.DaysInMonth(a, m);
            var etiqueta = Es.TextInfo.ToTitleCase(d.ToString("MMM", Es).TrimEnd('.'));
            return new SerieDto(etiqueta, capacidad == 0 ? 0 : Math.Round(noches * 100m / capacidad, 1), pagos.Where(p => p.Month == m).Sum(p => p.Monto));
        }).ToList();
    }

    [HttpGet("resumen")]
    public async Task<ResumenReporteDto> Resumen([FromQuery] DateOnly desde, [FromQuery] DateOnly hasta)
    {
        var estadias = await EstadiasAsync(desde, hasta);
        var ini = desde.ToDateTime(TimeOnly.MinValue);
        var fin = hasta.ToDateTime(TimeOnly.MaxValue);
        var ingresos = await db.Pagos.Where(p => p.Estado == EstadoPago.Confirmado && p.Fecha >= ini && p.Fecha <= fin).SumAsync(p => (decimal?)p.Monto) ?? 0;
        var noches = estadias.Sum(e => NochesEn(e, desde, hasta));
        var total = await db.Habitaciones.CountAsync();
        var dias = hasta.DayNumber - desde.DayNumber + 1;
        var tarifaProm = noches == 0 ? 0 : Math.Round(estadias.Sum(e => NochesEn(e, desde, hasta) * e.Tarifa) / noches, 2);
        return new ResumenReporteDto(ingresos, estadias.Select(e => e.IdReserva).Distinct().Count(), noches, tarifaProm,
            total * dias == 0 ? 0 : Math.Round(noches * 100m / (total * dias), 1), estadias.Select(e => e.IdHuesped).Distinct().Count());
    }

    /// <summary>Ingresos de hospedaje por categoría de habitación.</summary>
    [HttpGet("ingresos-por-tipo")]
    public async Task<List<SerieDto>> IngresosPorTipo([FromQuery] DateOnly desde, [FromQuery] DateOnly hasta)
    {
        var estadias = await EstadiasAsync(desde, hasta);
        return estadias.GroupBy(e => e.Tipo)
            .Select(g => new SerieDto(g.Key, g.Sum(e => NochesEn(e, desde, hasta) * e.Tarifa), g.Sum(e => NochesEn(e, desde, hasta))))
            .OrderByDescending(s => s.Valor).ToList();
    }

    [HttpGet("pagos-por-metodo")]
    public async Task<List<SerieDto>> PagosPorMetodo([FromQuery] DateOnly desde, [FromQuery] DateOnly hasta)
    {
        var ini = desde.ToDateTime(TimeOnly.MinValue);
        var fin = hasta.ToDateTime(TimeOnly.MaxValue);
        var datos = await db.Pagos.Where(p => p.Estado == EstadoPago.Confirmado && p.Fecha >= ini && p.Fecha <= fin)
            .GroupBy(p => p.MetodoPago.Nombre).Select(g => new { g.Key, Total = g.Sum(p => p.Monto), Cant = g.Count() }).ToListAsync();
        return datos.Select(x => new SerieDto(x.Key, x.Total, x.Cant)).OrderByDescending(s => s.Valor).ToList();
    }

    [HttpGet("servicios-top")]
    public async Task<List<SerieDto>> ServiciosTop([FromQuery] DateOnly desde, [FromQuery] DateOnly hasta)
    {
        var ini = desde.ToDateTime(TimeOnly.MinValue);
        var fin = hasta.ToDateTime(TimeOnly.MaxValue);
        var datos = await db.Consumos.Where(c => !c.Anulado && c.Fecha >= ini && c.Fecha <= fin)
            .GroupBy(c => c.Servicio.Nombre).Select(g => new { g.Key, Cant = g.Sum(c => c.Cantidad), Total = g.Sum(c => c.Subtotal) }).ToListAsync();
        return datos.Select(x => new SerieDto(x.Key, x.Cant, x.Total)).OrderByDescending(s => s.Valor).ToList();
    }

    /// <summary>PDF (3): reporte administrativo de ingresos por rango de fechas.</summary>
    [HttpGet("ingresos/pdf")]
    public async Task<IActionResult> IngresosPdf([FromQuery] DateOnly desde, [FromQuery] DateOnly hasta)
    {
        var resumen = await Resumen(desde, hasta);
        var porMetodo = await PagosPorMetodo(desde, hasta);
        var porTipo = await IngresosPorTipo(desde, hasta);
        var ini = desde.ToDateTime(TimeOnly.MinValue);
        var fin = hasta.ToDateTime(TimeOnly.MaxValue);
        var pagos = (await db.Pagos.Include(p => p.MetodoPago).Include(p => p.Reserva).ThenInclude(r => r.Huesped)
            .Where(p => p.Estado == EstadoPago.Confirmado)
            .Where(p => p.Fecha >= ini && p.Fecha <= fin).OrderBy(p => p.Fecha).ToListAsync()).Select(p => p.ToDto()).ToList();
        var pdf = docs.ReporteIngresos(desde, hasta, resumen, porMetodo, porTipo, pagos);
        return File(pdf, "application/pdf", $"Reporte-Ingresos-{desde:yyyyMMdd}-{hasta:yyyyMMdd}.pdf");
    }
}
