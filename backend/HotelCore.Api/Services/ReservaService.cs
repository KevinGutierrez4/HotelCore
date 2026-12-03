using System.Data;
using HotelCore.Api.Data;
using HotelCore.Api.Domain;
using HotelCore.Api.Dtos;
using HotelCore.Api.Infrastructure;
using Microsoft.EntityFrameworkCore;

namespace HotelCore.Api.Services;

/// <summary>
/// Reglas de negocio del ciclo de hospedaje: disponibilidad anti-overbooking, creación de
/// reservas con QR, check-in, check-out transaccional, pagos y cancelaciones.
/// </summary>
public class ReservaService(HotelDbContext db, Notificador notificar)
{
    public static DateOnly Hoy => DateOnly.FromDateTime(DateTime.Now);

    // ───────────── Disponibilidad ─────────────

    /// <summary>Habitaciones sin reservas bloqueantes que se solapen con el rango [entrada, salida).</summary>
    public IQueryable<Habitacion> QueryDisponibles(DateOnly entrada, DateOnly salida, int? excluirReserva = null) =>
        db.Habitaciones.Where(h => h.Estado != EstadoHabitacion.Mantenimiento && !h.Detalles.Any(d =>
            d.IdReserva != excluirReserva &&
            EstadoReserva.Bloqueantes.Contains(d.Reserva.Estado) &&
            d.Reserva.FechaEntrada < salida && entrada < d.Reserva.FechaSalida));

    public async Task<List<HabitacionDisponibleDto>> DisponiblesAsync(DateOnly entrada, DateOnly salida, int? idTipo)
    {
        ValidarFechas(entrada, salida, permitirPasado: false);
        var q = QueryDisponibles(entrada, salida).Include(h => h.Tipo).Include(h => h.Fotos).AsQueryable();
        if (idTipo is not null) q = q.Where(h => h.IdTipo == idTipo);
        var lista = await q.OrderBy(h => h.Piso).ThenBy(h => h.NroHabitacion).ToListAsync();
        return lista.Select(h => new HabitacionDisponibleDto(h.IdHabitacion, h.NroHabitacion, h.Piso, h.IdTipo,
            h.Tipo.Nombre, h.Tipo.Descripcion, h.Tipo.CapacidadMaxima, h.Tipo.TarifaBase, h.Estado,
            Mapeos.FotoPrincipal(h), Mapeos.FotosOrdenadas(h))).ToList();
    }

    private static void ValidarFechas(DateOnly entrada, DateOnly salida, bool permitirPasado)
    {
        if (salida <= entrada) throw new ReglaNegocioException("La fecha de salida debe ser posterior a la de entrada.");
        if (!permitirPasado && entrada < Hoy) throw new ReglaNegocioException("La fecha de entrada no puede estar en el pasado.");
        if (salida.DayNumber - entrada.DayNumber > 60) throw new ReglaNegocioException("La estadía máxima es de 60 noches.");
    }

    // ───────────── Crear reserva ─────────────

    public async Task<Reserva> CrearAsync(CrearReservaRequest req, int? idUsuario, string origen)
    {
        ValidarFechas(req.FechaEntrada, req.FechaSalida, permitirPasado: false);
        var idsHab = req.Habitaciones.Distinct().ToList();
        if (idsHab.Count == 0) throw new ReglaNegocioException("Seleccione al menos una habitación.");

        // Transacción SERIALIZABLE: dos recepcionistas no pueden reservar el mismo cuarto a la vez.
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);

        var habitaciones = await db.Habitaciones.Include(h => h.Tipo)
            .Where(h => idsHab.Contains(h.IdHabitacion)).ToListAsync();
        if (habitaciones.Count != idsHab.Count) throw new NoEncontradoException("Alguna habitación seleccionada no existe.");

        // Regla anti-overbooking
        var libres = await QueryDisponibles(req.FechaEntrada, req.FechaSalida)
            .Where(h => idsHab.Contains(h.IdHabitacion)).Select(h => h.IdHabitacion).ToListAsync();
        var ocupadas = habitaciones.Where(h => !libres.Contains(h.IdHabitacion)).Select(h => h.NroHabitacion).ToList();
        if (ocupadas.Count > 0)
            throw new ReglaNegocioException(
                $"Overbooking evitado: la(s) habitación(es) {string.Join(", ", ocupadas)} ya tiene(n) una reserva en esas fechas o está(n) en mantenimiento.",
                StatusCodes.Status409Conflict);

        var capacidad = habitaciones.Sum(h => h.Tipo.CapacidadMaxima);
        if (req.CantidadHuespedes > capacidad)
            throw new ReglaNegocioException($"Las habitaciones elegidas admiten {capacidad} persona(s) y se indicaron {req.CantidadHuespedes}.");

        var huesped = await ObtenerOCrearHuespedAsync(req.IdHuesped, req.NuevoHuesped);

        var reserva = new Reserva
        {
            Huesped = huesped,
            IdUsuario = idUsuario,
            FechaEntrada = req.FechaEntrada,
            FechaSalida = req.FechaSalida,
            CantidadHuespedes = req.CantidadHuespedes,
            Observaciones = req.Observaciones,
            Origen = origen,
            CodigoQR = await NuevoCodigoAsync(),
            Estado = EstadoReserva.Pendiente,
            Detalles = habitaciones.Select(h => new DetalleReserva { IdHabitacion = h.IdHabitacion, TarifaAcordada = h.Tipo.TarifaBase }).ToList(),
        };
        reserva.TotalEstimado = reserva.Detalles.Sum(d => d.TarifaAcordada) * reserva.Noches;
        db.Reservas.Add(reserva);
        await db.SaveChangesAsync();

        if (req.Anticipo is > 0)
        {
            if (req.IdMetodoPago is null) throw new ReglaNegocioException("Indique el método de pago del anticipo.");
            if (req.Anticipo > reserva.TotalEstimado) throw new ReglaNegocioException("El anticipo no puede superar el total de la reserva.");
            var anticipo = await AgregarPagoAsync(reserva, req.IdMetodoPago.Value, req.Anticipo.Value, ConceptoPago.Anticipo, req.ReferenciaPago);
            if (anticipo.Estado == EstadoPago.Confirmado) reserva.Estado = EstadoReserva.Confirmada;
            await db.SaveChangesAsync();
        }

        await tx.CommitAsync();
        await notificar.ReservaActualizada(reserva.IdReserva, reserva.Estado,
            $"Nueva reserva {reserva.CodigoQR} · {huesped.NombreCompleto} ({origen})");
        return reserva;
    }

    /// <summary>Reserva desde el portal: el huésped elige el TIPO y el sistema asigna una habitación libre.</summary>
    public async Task<Reserva> CrearDesdePortalAsync(ReservaPortalRequest req, int idUsuario, int idHuesped)
    {
        ValidarFechas(req.FechaEntrada, req.FechaSalida, permitirPasado: false);
        var tipo = await db.TiposHabitacion.FindAsync(req.IdTipo) ?? throw new NoEncontradoException("Tipo de habitación no encontrado.");
        if (req.CantidadHuespedes > tipo.CapacidadMaxima)
            throw new ReglaNegocioException($"La habitación {tipo.Nombre} admite máximo {tipo.CapacidadMaxima} persona(s).");

        var libre = await QueryDisponibles(req.FechaEntrada, req.FechaSalida)
            .Where(h => h.IdTipo == req.IdTipo)
            .OrderBy(h => h.Piso).ThenBy(h => h.NroHabitacion)
            .Select(h => (int?)h.IdHabitacion).FirstOrDefaultAsync()
            ?? throw new ReglaNegocioException($"Ya no quedan habitaciones {tipo.Nombre} libres para esas fechas.", StatusCodes.Status409Conflict);

        return await CrearAsync(new CrearReservaRequest(req.FechaEntrada, req.FechaSalida, [libre], idHuesped, null,
            req.CantidadHuespedes, null, null, req.Observaciones), idUsuario, "Portal web");
    }

    private async Task<Huesped> ObtenerOCrearHuespedAsync(int? idHuesped, GuardarHuespedRequest? nuevo)
    {
        if (idHuesped is not null)
            return await db.Huespedes.FindAsync(idHuesped) ?? throw new NoEncontradoException("Huésped no encontrado.");
        if (nuevo is null) throw new ReglaNegocioException("Indique un huésped existente o los datos de uno nuevo.");

        var existente = await db.Huespedes.FirstOrDefaultAsync(h => h.DocumentoIdentidad == nuevo.DocumentoIdentidad.Trim());
        if (existente is not null) return existente;

        var h = new Huesped
        {
            DocumentoIdentidad = nuevo.DocumentoIdentidad.Trim(),
            Nombres = nuevo.Nombres.Trim(),
            Apellidos = nuevo.Apellidos.Trim(),
            Telefono = nuevo.Telefono,
            Email = string.IsNullOrWhiteSpace(nuevo.Email) ? null : nuevo.Email.Trim().ToLower(),
            Nacionalidad = string.IsNullOrWhiteSpace(nuevo.Nacionalidad) ? "Boliviana" : nuevo.Nacionalidad,
        };
        db.Huespedes.Add(h);
        return h;
    }

    private async Task<string> NuevoCodigoAsync()
    {
        string codigo;
        do codigo = CodigoSeguro.Nuevo(); while (await db.Reservas.AnyAsync(r => r.CodigoQR == codigo));
        return codigo;
    }

    // ───────────── Consultas ─────────────

    public async Task<Reserva> ObtenerAsync(int id) =>
        await db.ConDetalle().FirstOrDefaultAsync(r => r.IdReserva == id) ?? throw new NoEncontradoException("Reserva no encontrada.");

    public async Task<Reserva> ObtenerPorCodigoAsync(string codigo)
    {
        codigo = codigo.Trim().ToUpperInvariant();
        return await db.ConDetalle().FirstOrDefaultAsync(r => r.CodigoQR == codigo)
               ?? throw new NoEncontradoException($"No existe una reserva con el código {codigo}.");
    }

    // ───────────── Máquina de estados ─────────────

    public async Task<Reserva> ConfirmarAsync(int id)
    {
        var r = await ObtenerAsync(id);
        if (r.Estado != EstadoReserva.Pendiente) throw new ReglaNegocioException($"Solo se confirman reservas pendientes (estado actual: {r.Estado}).");
        r.Estado = EstadoReserva.Confirmada;
        await db.SaveChangesAsync();
        await notificar.ReservaActualizada(r.IdReserva, r.Estado, $"Reserva {r.CodigoQR} confirmada");
        return r;
    }

    public async Task<Reserva> CheckInAsync(int id)
    {
        var r = await ObtenerAsync(id);
        if (r.Estado is not (EstadoReserva.Pendiente or EstadoReserva.Confirmada))
            throw new ReglaNegocioException($"No se puede hacer check-in de una reserva en estado '{r.Estado}'.");
        if (Hoy < r.FechaEntrada)
            throw new ReglaNegocioException($"La reserva es para el {r.FechaEntrada:dd/MM/yyyy}. El check-in se habilita ese día.");
        if (Hoy >= r.FechaSalida)
            throw new ReglaNegocioException("La fecha de salida de esta reserva ya pasó.");

        var noListas = r.Detalles.Where(d => d.Habitacion.Estado != EstadoHabitacion.Disponible).ToList();
        if (noListas.Count > 0)
            throw new ReglaNegocioException(string.Join(" · ", noListas.Select(d =>
                $"La habitación {d.Habitacion.NroHabitacion} está '{d.Habitacion.Estado}'")) + ". Espere a que limpieza la marque como lista.",
                StatusCodes.Status409Conflict);

        r.Estado = EstadoReserva.EnCurso;
        r.FechaCheckIn = DateTime.Now;
        foreach (var d in r.Detalles) d.Habitacion.Estado = EstadoHabitacion.Ocupada;
        await db.SaveChangesAsync();

        foreach (var d in r.Detalles)
            await notificar.HabitacionActualizada(d.IdHabitacion, d.Habitacion.NroHabitacion, EstadoHabitacion.Ocupada,
                $"Check-in: {r.Huesped.NombreCompleto} en {d.Habitacion.NroHabitacion}");
        await notificar.ReservaActualizada(r.IdReserva, r.Estado, $"Check-in de {r.Huesped.NombreCompleto}");
        return r;
    }

    /// <summary>
    /// Check-out ATÓMICO: cobro del saldo + cierre de reserva + habitaciones a 'En limpieza' +
    /// órdenes de limpieza. Si algo falla se hace ROLLBACK de todo.
    /// </summary>
    public async Task<Reserva> CheckOutAsync(int id, CheckOutRequest req)
    {
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        var r = await ObtenerAsync(id);
        if (r.Estado != EstadoReserva.EnCurso)
            throw new ReglaNegocioException($"Solo se hace check-out de reservas 'En Curso' (estado actual: {r.Estado}).");

        if (await db.SolicitudesServicios.AnyAsync(s => s.IdReserva == id &&
            (s.Estado == EstadoSolicitudServicio.Pendiente || s.Estado == EstadoSolicitudServicio.EnProceso)))
            throw new ReglaNegocioException("No se puede hacer check-out mientras haya pedidos de servicio pendientes o en preparación.");

        if (req.Monto is > 0)
        {
            if (req.IdMetodoPago is null) throw new ReglaNegocioException("Indique el método de pago.");
            var metodo = await db.MetodosPago.FindAsync(req.IdMetodoPago.Value);
            if (metodo is null || !metodo.Activo) throw new ReglaNegocioException("Método de pago no válido.");
            if (!metodo.Nombre.Equals("Efectivo", StringComparison.OrdinalIgnoreCase))
                throw new ReglaNegocioException("Verifique primero el pago electrónico desde Caja > Por cobrar y luego complete el check-out.");
            await AgregarPagoAsync(r, req.IdMetodoPago.Value, req.Monto.Value, ConceptoPago.Liquidacion);
        }

        var cuenta = Mapeos.Cuenta(r);
        if (cuenta.Saldo > 0.009m)
            throw new ReglaNegocioException($"El huésped aún debe Bs {cuenta.Saldo:N2}. Registre el pago antes del check-out.");

        r.Estado = EstadoReserva.Finalizada;
        r.FechaCheckOut = DateTime.Now;

        var idsHab = r.Detalles.Select(d => d.IdHabitacion).ToList();
        var conLlegadaHoy = await db.DetallesReserva
            .Where(d => idsHab.Contains(d.IdHabitacion) && d.IdReserva != r.IdReserva && d.Reserva.FechaEntrada == Hoy &&
                        (d.Reserva.Estado == EstadoReserva.Pendiente || d.Reserva.Estado == EstadoReserva.Confirmada))
            .Select(d => d.IdHabitacion).ToListAsync();

        var tareas = new List<LimpiezaMantenimiento>();
        foreach (var d in r.Detalles)
        {
            d.Habitacion.Estado = EstadoHabitacion.EnLimpieza;
            var t = new LimpiezaMantenimiento
            {
                IdHabitacion = d.IdHabitacion,
                Habitacion = d.Habitacion,
                TipoTarea = TipoTarea.Limpieza,
                Prioridad = conLlegadaHoy.Contains(d.IdHabitacion) ? "Alta" : "Normal",
                Observaciones = $"Check-out de {r.Huesped.NombreCompleto}",
            };
            tareas.Add(t);
            db.LimpiezaMantenimiento.Add(t);
        }
        await db.SaveChangesAsync();
        await tx.CommitAsync();

        foreach (var t in tareas)
        {
            await notificar.HabitacionActualizada(t.IdHabitacion, t.Habitacion.NroHabitacion, EstadoHabitacion.EnLimpieza,
                $"Check-out en {t.Habitacion.NroHabitacion}: pasa a limpieza");
            await notificar.NuevaTareaLimpieza(t.IdTarea, t.Habitacion.NroHabitacion, t.TipoTarea, t.Prioridad);
        }
        await notificar.ReservaActualizada(r.IdReserva, r.Estado, $"Check-out de {r.Huesped.NombreCompleto}");
        return r;
    }

    public async Task<Reserva> CancelarAsync(int id, string? motivo, int? soloDelHuesped = null)
    {
        var r = await ObtenerAsync(id);
        if (soloDelHuesped is not null && r.IdHuesped != soloDelHuesped) throw new NoEncontradoException("Reserva no encontrada.");
        if (r.Estado is not (EstadoReserva.Pendiente or EstadoReserva.Confirmada))
            throw new ReglaNegocioException($"No se puede cancelar una reserva en estado '{r.Estado}'.");
        if (soloDelHuesped is not null && r.FechaEntrada <= Hoy)
            throw new ReglaNegocioException("Las reservas del mismo día solo se cancelan en recepción.");

        r.Estado = EstadoReserva.Cancelada;
        if (!string.IsNullOrWhiteSpace(motivo))
            r.Observaciones = $"{r.Observaciones} [Cancelada: {motivo}]".Trim();
        await db.SaveChangesAsync();
        await notificar.ReservaActualizada(r.IdReserva, r.Estado, $"Reserva {r.CodigoQR} cancelada");
        return r;
    }

    // ───────────── Pagos ─────────────

    public async Task<Pago> RegistrarPagoAsync(RegistrarPagoRequest req)
    {
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        var r = await ObtenerAsync(req.IdReserva);
        if (r.Estado is EstadoReserva.Cancelada or EstadoReserva.Finalizada)
            throw new ReglaNegocioException($"No se registran pagos en reservas '{r.Estado}'.");
        var metodo = await db.MetodosPago.FindAsync(req.IdMetodoPago);
        if (metodo is null || !metodo.Activo) throw new ReglaNegocioException("Método de pago no válido.");
        var saldo = Mapeos.Cuenta(r).Saldo;
        var comprometido = r.Pagos.Where(p => p.Estado == EstadoPago.Pendiente).Sum(p => p.Monto);
        if (req.Monto > saldo - comprometido + 0.009m)
            throw new ReglaNegocioException($"El monto supera el saldo disponible (Bs {saldo:N2}; pendientes Bs {comprometido:N2}).");

        var esEfectivo = metodo.Nombre.Equals("Efectivo", StringComparison.OrdinalIgnoreCase);
        if (!esEfectivo && string.IsNullOrWhiteSpace(req.Referencia))
            throw new ReglaNegocioException("Ingresa la referencia de la operación bancaria o del terminal para verificar el pago.");
        var concepto = req.Concepto ?? (r.Pagos.Count == 0 && r.Estado == EstadoReserva.Pendiente ? ConceptoPago.Anticipo : ConceptoPago.Parcial);
        var ahora = DateTime.Now;
        var pago = new Pago
        {
            IdReserva = r.IdReserva, MetodoPago = metodo, IdMetodoPago = req.IdMetodoPago, Monto = req.Monto,
            Concepto = concepto, Fecha = ahora, Estado = esEfectivo ? EstadoPago.Confirmado : EstadoPago.Pendiente,
            FechaConfirmacion = esEfectivo ? ahora : null,
            Referencia = string.IsNullOrWhiteSpace(req.Referencia) ? null : req.Referencia.Trim(),
            NroComprobante = "TMP-" + Guid.NewGuid().ToString("N")[..20],
        };
        r.Pagos.Add(pago);
        await db.SaveChangesAsync();
        pago.NroComprobante = esEfectivo ? $"REC-{pago.IdPago:D6}" : $"PEND-{pago.IdPago:D6}";
        if (esEfectivo && r.Estado == EstadoReserva.Pendiente) r.Estado = EstadoReserva.Confirmada;
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        var aviso = esEfectivo
            ? $"Pago de Bs {req.Monto:N2} · {r.Huesped.NombreCompleto}"
            : $"Pago pendiente de verificación: Bs {req.Monto:N2} · {r.Huesped.NombreCompleto}";
        await notificar.PagoRegistrado(r.IdReserva, req.Monto, aviso);
        return pago;
    }

    private async Task<Pago> AgregarPagoAsync(Reserva r, int idMetodo, decimal monto, string concepto, string? referencia = null)
    {
        var metodo = await db.MetodosPago.FindAsync(idMetodo);
        if (metodo is null || !metodo.Activo) throw new ReglaNegocioException("Método de pago no válido.");
        var efectivo = metodo.Nombre.Equals("Efectivo", StringComparison.OrdinalIgnoreCase);
        if (!efectivo && string.IsNullOrWhiteSpace(referencia))
            throw new ReglaNegocioException("Ingresa la referencia de la operación bancaria o del terminal para verificar el anticipo.");
        var ahora = DateTime.Now;
        var pago = new Pago
        {
            IdReserva = r.IdReserva, MetodoPago = metodo, IdMetodoPago = idMetodo, Monto = monto, Concepto = concepto,
            Fecha = ahora, FechaConfirmacion = efectivo ? ahora : null, Estado = efectivo ? EstadoPago.Confirmado : EstadoPago.Pendiente,
            Referencia = string.IsNullOrWhiteSpace(referencia) ? null : referencia.Trim(),
            NroComprobante = "TMP-" + Guid.NewGuid().ToString("N")[..20],
        };
        r.Pagos.Add(pago);
        await db.SaveChangesAsync();
        pago.NroComprobante = efectivo ? $"REC-{pago.IdPago:D6}" : $"PEND-{pago.IdPago:D6}";
        await db.SaveChangesAsync();
        return pago;
    }

    public async Task<Pago> ConfirmarPagoAsync(int idPago)
    {
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        var pago = await db.Pagos.Include(p => p.Reserva).ThenInclude(r => r.Huesped)
            .Include(p => p.Reserva).ThenInclude(r => r.Detalles).ThenInclude(d => d.Habitacion)
            .Include(p => p.Reserva).ThenInclude(r => r.Consumos)
            .Include(p => p.Reserva).ThenInclude(r => r.Pagos)
            .AsSplitQuery()
            .FirstOrDefaultAsync(p => p.IdPago == idPago) ?? throw new NoEncontradoException("Pago no encontrado.");
        if (pago.Estado != EstadoPago.Pendiente) throw new ReglaNegocioException("Solo se pueden confirmar pagos pendientes.");
        var cuenta = Mapeos.Cuenta(pago.Reserva);
        if (pago.Monto > cuenta.Saldo + 0.009m)
            throw new ReglaNegocioException($"El pago excede el saldo actual de Bs {cuenta.Saldo:N2}. Revisa la cuenta antes de confirmarlo.");

        var reserva = pago.Reserva;
        pago.Estado = EstadoPago.Confirmado;
        pago.FechaConfirmacion = DateTime.Now;
        pago.Fecha = pago.FechaConfirmacion.Value;
        pago.NroComprobante = $"REC-{pago.IdPago:D6}";
        if (reserva.Estado == EstadoReserva.Pendiente) reserva.Estado = EstadoReserva.Confirmada;
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        await notificar.PagoRegistrado(reserva.IdReserva, pago.Monto, $"Pago verificado de Bs {pago.Monto:N2} · {reserva.Huesped.NombreCompleto}");
        return pago;
    }

    public async Task<Pago> RechazarPagoAsync(int idPago)
    {
        var pago = await db.Pagos.FirstOrDefaultAsync(p => p.IdPago == idPago)
            ?? throw new NoEncontradoException("Pago no encontrado.");
        if (pago.Estado != EstadoPago.Pendiente) throw new ReglaNegocioException("Solo se pueden rechazar pagos pendientes.");
        pago.Estado = EstadoPago.Rechazado;
        pago.NroComprobante = $"RECH-{pago.IdPago:D6}";
        await db.SaveChangesAsync();
        return pago;
    }
}
