using System.ComponentModel.DataAnnotations;

namespace HotelCore.Api.Dtos;

// ───────────── Autenticación ─────────────
public record LoginRequest([Required, EmailAddress] string Email, [Required] string Password);

public record RegistroHuespedRequest(
    [Required, MaxLength(100)] string Nombres,
    [Required, MaxLength(100)] string Apellidos,
    [Required, MaxLength(30)] string DocumentoIdentidad,
    [MaxLength(30)] string? Telefono,
    [MaxLength(60)] string? Nacionalidad,
    [Required, EmailAddress] string Email,
    [Required, MinLength(6)] string Password);

public record CambiarPasswordRequest([Required] string PasswordActual, [Required, MinLength(6)] string PasswordNueva);

public record UsuarioSesionDto(int IdUsuario, string Nombre, string Email, string Rol, int? IdHuesped);
public record AuthResponse(string Token, DateTime Expira, UsuarioSesionDto Usuario);

// ───────────── Usuarios y Roles ─────────────
public record RolDto(int IdRol, string Nombre, string? Descripcion, int CantidadUsuarios);
public record UsuarioDto(int IdUsuario, string Nombre, string Email, int IdRol, string Rol, bool Activo, DateTime FechaCreacion);
public record GuardarUsuarioRequest(
    [Required, MaxLength(120)] string Nombre,
    [Required, EmailAddress] string Email,
    [Required] int IdRol,
    string? Password,
    bool Activo = true);

// ───────────── Habitaciones y Galería ─────────────
public record TipoHabitacionDto(int IdTipo, string Nombre, string? Descripcion, int CapacidadMaxima, decimal TarifaBase, int CantidadHabitaciones, List<string> Fotos);
public record GuardarTipoRequest(
    [Required, MaxLength(60)] string Nombre,
    [MaxLength(500)] string? Descripcion,
    [Range(1, 20)] int CapacidadMaxima,
    [Range(0.01, 100000)] decimal TarifaBase);

public record FotoDto(int IdFoto, string UrlImagen, bool EsPrincipal, string? Descripcion);

public record HabitacionDto(
    int IdHabitacion, string NroHabitacion, int Piso, string Estado, string? Observaciones,
    int IdTipo, string Tipo, int Capacidad, decimal Tarifa, string? FotoPrincipal, List<FotoDto> Fotos);

public record GuardarHabitacionRequest(
    [Required, MaxLength(10)] string NroHabitacion,
    [Range(0, 100)] int Piso,
    [Required] int IdTipo,
    [MaxLength(200)] string? Observaciones);

public record CambiarEstadoHabitacionRequest([Required] string Estado, string? Observaciones);

public record OcupanteDto(int IdReserva, string Huesped, DateOnly FechaEntrada, DateOnly FechaSalida, string CodigoQR);

public record TableroHabitacionDto(
    int IdHabitacion, string NroHabitacion, int Piso, string Estado, string? Observaciones,
    int IdTipo, string Tipo, int Capacidad, decimal Tarifa, string? FotoPrincipal, List<string> Fotos,
    OcupanteDto? Ocupante, OcupanteDto? LlegadaHoy, string? EstadoTarea);

// ───────────── Huéspedes ─────────────
public record HuespedDto(
    int IdHuesped, string DocumentoIdentidad, string Nombres, string Apellidos, string NombreCompleto,
    string? Telefono, string? Email, string Nacionalidad, DateTime FechaRegistro, bool TieneCuentaWeb,
    int TotalEstadias, decimal TotalGastado, DateOnly? UltimaVisita);

public record GuardarHuespedRequest(
    [Required, MaxLength(30)] string DocumentoIdentidad,
    [Required, MaxLength(100)] string Nombres,
    [Required, MaxLength(100)] string Apellidos,
    [MaxLength(30)] string? Telefono,
    [EmailAddress] string? Email,
    [MaxLength(60)] string? Nacionalidad);

// ───────────── Reservas ─────────────
public record HuespedResumenDto(int IdHuesped, string NombreCompleto, string DocumentoIdentidad, string? Telefono, string? Email, string Nacionalidad);
public record HabitacionReservaDto(int IdHabitacion, string NroHabitacion, int Piso, string Tipo, decimal TarifaAcordada, string Estado, string? FotoPrincipal);
public record ConsumoDto(int IdConsumo, int IdReserva, int IdServicio, string Servicio, string Icono, int Cantidad, decimal PrecioUnitario, decimal Subtotal, DateTime Fecha, bool Anulado);
public record PagoDto(int IdPago, int IdReserva, string NroComprobante, string MetodoPago, decimal Monto, string Concepto, DateTime Fecha, string? Huesped, string? CodigoQR,
    string Estado, string? Referencia, DateTime? FechaConfirmacion);
public record CuentaDto(decimal Hospedaje, decimal Consumos, decimal Total, decimal Pagado, decimal Saldo);

public record ReservaDto(
    int IdReserva, string CodigoQR, string Estado, DateOnly FechaEntrada, DateOnly FechaSalida, int Noches,
    int CantidadHuespedes, string Origen, string? Observaciones, DateTime FechaCreacion,
    DateTime? FechaCheckIn, DateTime? FechaCheckOut, string? RegistradoPor,
    HuespedResumenDto Huesped, List<HabitacionReservaDto> Habitaciones,
    List<ConsumoDto> Consumos, List<PagoDto> Pagos, CuentaDto Cuenta);

public record HabitacionDisponibleDto(
    int IdHabitacion, string NroHabitacion, int Piso, int IdTipo, string Tipo, string? Descripcion,
    int Capacidad, decimal Tarifa, string EstadoActual, string? FotoPrincipal, List<string> Fotos);

public record CrearReservaRequest(
    [Required] DateOnly FechaEntrada,
    [Required] DateOnly FechaSalida,
    [MinLength(1)] List<int> Habitaciones,
    int? IdHuesped,
    GuardarHuespedRequest? NuevoHuesped,
    [Range(1, 50)] int CantidadHuespedes,
    decimal? Anticipo,
    int? IdMetodoPago,
    [MaxLength(500)] string? Observaciones,
    [MaxLength(120)] string? ReferenciaPago = null);

public record CheckOutRequest(int? IdMetodoPago, decimal? Monto);
public record CancelarRequest(string? Motivo);

// ───────────── Portal del huésped ─────────────
public record DisponibilidadTipoDto(
    int IdTipo, string Nombre, string? Descripcion, int CapacidadMaxima, decimal TarifaBase,
    int Disponibles, int Noches, decimal Total, List<string> Fotos);

public record ReservaPortalRequest(
    [Required] int IdTipo,
    [Required] DateOnly FechaEntrada,
    [Required] DateOnly FechaSalida,
    [Range(1, 20)] int CantidadHuespedes,
    [MaxLength(500)] string? Observaciones);

public record HotelInfoDto(string Nombre, string Ciudad, string Direccion, string Telefono, string Email, int Habitaciones, int Pisos);

public record CrearSolicitudServicioRequest(
    [Required] int IdServicio,
    [Range(1, int.MaxValue)] int IdHabitacion,
    [Range(1, 20)] int Cantidad = 1,
    [MaxLength(300)] string? Observaciones = null);

public record SolicitudServicioDto(
    int IdSolicitudServicio, int IdReserva, string CodigoQR, string Huesped,
    int IdHabitacion, string NroHabitacion, string Servicio, string Icono, string Categoria,
    int Cantidad, decimal PrecioUnitario, decimal Subtotal, string Estado,
    DateTime FechaSolicitud, DateTime? FechaInicio, DateTime? FechaEntrega,
    string? Observaciones, int? IdUsuarioAsignado, string? Responsable);

// ───────────── Servicios y Consumos ─────────────
public record ServicioDto(int IdServicio, string Nombre, string? Descripcion, decimal PrecioUnitario, string Icono, string Categoria, bool Activo, int VecesSolicitado);
public record GuardarServicioRequest(
    [Required, MaxLength(80)] string Nombre,
    [MaxLength(300)] string? Descripcion,
    [Range(0.01, 100000)] decimal PrecioUnitario,
    [MaxLength(40)] string? Icono,
    bool Activo = true);
public record CrearConsumoRequest([Required] int IdReserva, [Required] int IdServicio, [Range(1, 100)] int Cantidad);

// ───────────── Pagos ─────────────
public record MetodoPagoDto(int IdMetodoPago, string Nombre, bool Activo);
public record RegistrarPagoRequest([Required] int IdReserva, [Required] int IdMetodoPago, [Range(0.01, 1000000)] decimal Monto, string? Concepto, [MaxLength(120)] string? Referencia = null);
public record CierreMetodoDto(string Metodo, int Cantidad, decimal Total);
public record CierreCajaDto(DateOnly Fecha, decimal Total, int Cantidad, List<CierreMetodoDto> PorMetodo, List<PagoDto> Pagos);
public record SaldoPendienteDto(int IdReserva, string CodigoQR, string Huesped, string Habitaciones, string Estado, DateOnly FechaSalida, decimal Total, decimal Pagado, decimal Saldo);

// ───────────── Limpieza ─────────────
public record TareaDto(
    int IdTarea, int IdHabitacion, string NroHabitacion, int Piso, string Tipo, string TipoTarea, string Estado,
    string Prioridad, DateTime FechaCreacion, DateTime? FechaInicio, DateTime? FechaFin, string? Observaciones,
    int? IdUsuario, string? Responsable, bool LlegadaHoy);
public record CrearTareaRequest([Required] int IdHabitacion, [Required] string TipoTarea, string? Prioridad, string? Observaciones);

// ───────────── Reportes ─────────────
public record SerieDto(string Etiqueta, decimal Valor, decimal? Valor2 = null);
public record MovimientoHoyDto(int IdReserva, string CodigoQR, string Huesped, string Habitaciones, string Estado, decimal Saldo);
public record DashboardDto(
    int TotalHabitaciones, int Ocupadas, int Disponibles, int EnLimpieza, int Mantenimiento, decimal OcupacionPct,
    int LlegadasHoy, int SalidasHoy, decimal IngresosMes, decimal IngresosMesAnterior, decimal SaldoPorCobrar,
    int TareasPendientes, int ReservasPendientes, List<SerieDto> Ocupacion14Dias, List<SerieDto> Ingresos14Dias,
    List<MovimientoHoyDto> Llegadas, List<MovimientoHoyDto> Salidas);
public record ResumenReporteDto(decimal Ingresos, int Reservas, int Noches, decimal TarifaPromedio, decimal OcupacionPct, int HuespedesUnicos);
