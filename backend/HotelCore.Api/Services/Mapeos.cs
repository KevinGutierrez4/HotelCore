using HotelCore.Api.Data;
using HotelCore.Api.Domain;
using HotelCore.Api.Dtos;
using Microsoft.EntityFrameworkCore;

namespace HotelCore.Api.Services;

/// <summary>Conversión entidad → DTO y cálculo de cuenta.</summary>
public static class Mapeos
{
    public static IQueryable<Reserva> ConDetalle(this HotelDbContext db) => db.Reservas
        .Include(r => r.Huesped)
        .Include(r => r.Usuario)
        .Include(r => r.Detalles).ThenInclude(d => d.Habitacion).ThenInclude(h => h.Tipo)
        .Include(r => r.Detalles).ThenInclude(d => d.Habitacion).ThenInclude(h => h.Fotos)
        .Include(r => r.Consumos).ThenInclude(c => c.Servicio)
        .Include(r => r.Pagos).ThenInclude(p => p.MetodoPago)
        .AsSplitQuery();

    /// <summary>Total = Σ(Noches × TarifaAcordada) + Σ(Consumos); Saldo = Total − Σ(Pagos).</summary>
    public static CuentaDto Cuenta(Reserva r)
    {
        var hospedaje = r.Detalles.Sum(d => d.TarifaAcordada) * r.Noches;
        var consumos = r.Consumos.Where(c => !c.Anulado).Sum(c => c.Subtotal);
        var total = hospedaje + consumos;
        var pagado = r.Pagos.Where(p => p.Estado == EstadoPago.Confirmado).Sum(p => p.Monto);
        return new CuentaDto(hospedaje, consumos, total, pagado, total - pagado);
    }

    public static string? FotoPrincipal(Habitacion h) =>
        h.Fotos.OrderByDescending(f => f.EsPrincipal).ThenBy(f => f.IdFoto).FirstOrDefault()?.UrlImagen;

    public static List<string> FotosOrdenadas(Habitacion h) =>
        h.Fotos.OrderByDescending(f => f.EsPrincipal).ThenBy(f => f.IdFoto).Select(f => f.UrlImagen).ToList();

    public static HuespedResumenDto Resumen(Huesped h) =>
        new(h.IdHuesped, h.NombreCompleto, h.DocumentoIdentidad, h.Telefono, h.Email, h.Nacionalidad);

    public static ConsumoDto ToDto(this Consumo c) =>
        new(c.IdConsumo, c.IdReserva, c.IdServicio, c.Servicio.Nombre, c.Servicio.Icono, c.Cantidad, c.PrecioUnitario, c.Subtotal, c.Fecha, c.Anulado);

    public static PagoDto ToDto(this Pago p) =>
        new(p.IdPago, p.IdReserva, p.NroComprobante, p.MetodoPago.Nombre, p.Monto, p.Concepto, p.Fecha,
            p.Reserva?.Huesped?.NombreCompleto, p.Reserva?.CodigoQR, p.Estado, p.Referencia, p.FechaConfirmacion);

    public static ReservaDto ToDto(this Reserva r) => new(
        r.IdReserva, r.CodigoQR, r.Estado, r.FechaEntrada, r.FechaSalida, r.Noches,
        r.CantidadHuespedes, r.Origen, r.Observaciones, r.FechaCreacion, r.FechaCheckIn, r.FechaCheckOut,
        r.Usuario?.Nombre,
        Resumen(r.Huesped),
        r.Detalles.OrderBy(d => d.Habitacion.NroHabitacion).Select(d => new HabitacionReservaDto(
            d.IdHabitacion, d.Habitacion.NroHabitacion, d.Habitacion.Piso, d.Habitacion.Tipo.Nombre,
            d.TarifaAcordada, d.Habitacion.Estado, FotoPrincipal(d.Habitacion))).ToList(),
        r.Consumos.OrderByDescending(c => c.Fecha).Select(c => c.ToDto()).ToList(),
        r.Pagos.OrderBy(p => p.Fecha).Select(p => new PagoDto(p.IdPago, p.IdReserva, p.NroComprobante,
            p.MetodoPago.Nombre, p.Monto, p.Concepto, p.Fecha, r.Huesped.NombreCompleto, r.CodigoQR, p.Estado, p.Referencia, p.FechaConfirmacion)).ToList(),
        Cuenta(r));

    public static HabitacionDto ToDto(this Habitacion h) => new(
        h.IdHabitacion, h.NroHabitacion, h.Piso, h.Estado, h.Observaciones,
        h.IdTipo, h.Tipo.Nombre, h.Tipo.CapacidadMaxima, h.Tipo.TarifaBase, FotoPrincipal(h),
        h.Fotos.OrderByDescending(f => f.EsPrincipal).ThenBy(f => f.IdFoto)
            .Select(f => new FotoDto(f.IdFoto, f.UrlImagen, f.EsPrincipal, f.Descripcion)).ToList());

    public static TareaDto ToDto(this LimpiezaMantenimiento t, bool llegadaHoy) => new(
        t.IdTarea, t.IdHabitacion, t.Habitacion.NroHabitacion, t.Habitacion.Piso, t.Habitacion.Tipo.Nombre,
        t.TipoTarea, t.Estado, t.Prioridad, t.FechaCreacion, t.FechaInicio, t.FechaFin, t.Observaciones,
        t.IdUsuario, t.Usuario?.Nombre, llegadaHoy);

    public static string ListaHabitaciones(Reserva r) =>
        string.Join(", ", r.Detalles.Select(d => d.Habitacion.NroHabitacion).Order());
}
