namespace HotelCore.Api.Domain;

// ───────────── Módulo: Seguridad y Personas ─────────────

/// <summary>1. Roles — perfiles de acceso.</summary>
public class Rol
{
    public int IdRol { get; set; }
    public string Nombre { get; set; } = "";
    public string? Descripcion { get; set; }
    public List<Usuario> Usuarios { get; set; } = [];
}

/// <summary>2. Usuarios — credenciales del personal y cuentas web de huéspedes.</summary>
public class Usuario
{
    public int IdUsuario { get; set; }
    public int IdRol { get; set; }
    public string Nombre { get; set; } = "";
    public string Email { get; set; } = "";
    public string PasswordHash { get; set; } = "";
    public bool Activo { get; set; } = true;
    public DateTime FechaCreacion { get; set; } = DateTime.Now;
    public Rol Rol { get; set; } = null!;
    public Huesped? Huesped { get; set; }
}

/// <summary>3. Huespedes — datos legales. IdUsuario NULL = cliente presencial (walk-in).</summary>
public class Huesped
{
    public int IdHuesped { get; set; }
    public int? IdUsuario { get; set; }
    public string DocumentoIdentidad { get; set; } = "";
    public string Nombres { get; set; } = "";
    public string Apellidos { get; set; } = "";
    public string? Telefono { get; set; }
    public string? Email { get; set; }
    public string Nacionalidad { get; set; } = "Boliviana";
    public DateTime FechaRegistro { get; set; } = DateTime.Now;
    public Usuario? Usuario { get; set; }
    public List<Reserva> Reservas { get; set; } = [];

    public string NombreCompleto => $"{Nombres} {Apellidos}";
}

// ───────────── Módulo: Inventario Hotelero ─────────────

/// <summary>4. TiposHabitacion — Simple, Doble, Matrimonial, Suite.</summary>
public class TipoHabitacion
{
    public int IdTipo { get; set; }
    public string Nombre { get; set; } = "";
    public string? Descripcion { get; set; }
    public int CapacidadMaxima { get; set; }
    public decimal TarifaBase { get; set; }
    public List<Habitacion> Habitaciones { get; set; } = [];
}

/// <summary>5. Habitaciones — número único, piso y estado físico.</summary>
public class Habitacion
{
    public int IdHabitacion { get; set; }
    public int IdTipo { get; set; }
    public string NroHabitacion { get; set; } = "";
    public int Piso { get; set; }
    public string Estado { get; set; } = EstadoHabitacion.Disponible;
    public string? Observaciones { get; set; }
    public TipoHabitacion Tipo { get; set; } = null!;
    public List<FotoHabitacion> Fotos { get; set; } = [];
    public List<DetalleReserva> Detalles { get; set; } = [];
}

/// <summary>6. FotosHabitacion — galería (solo URLs, no BLOB).</summary>
public class FotoHabitacion
{
    public int IdFoto { get; set; }
    public int IdHabitacion { get; set; }
    public string UrlImagen { get; set; } = "";
    public bool EsPrincipal { get; set; }
    public string? Descripcion { get; set; }
    public Habitacion Habitacion { get; set; } = null!;
}

// ───────────── Módulo: Operación de Reservas ─────────────

/// <summary>7. Reservas — cabecera con CodigoQR único.</summary>
public class Reserva
{
    public int IdReserva { get; set; }
    public int IdHuesped { get; set; }
    /// <summary>Usuario que registró la reserva (recepcionista o el propio huésped desde el portal).</summary>
    public int? IdUsuario { get; set; }
    public DateOnly FechaEntrada { get; set; }
    public DateOnly FechaSalida { get; set; }
    public string Estado { get; set; } = EstadoReserva.Pendiente;
    public string CodigoQR { get; set; } = "";
    public decimal TotalEstimado { get; set; }
    public int CantidadHuespedes { get; set; } = 1;
    public string Origen { get; set; } = "Recepción";
    public string? Observaciones { get; set; }
    public DateTime FechaCreacion { get; set; } = DateTime.Now;
    public DateTime? FechaCheckIn { get; set; }
    public DateTime? FechaCheckOut { get; set; }

    public Huesped Huesped { get; set; } = null!;
    public Usuario? Usuario { get; set; }
    public List<DetalleReserva> Detalles { get; set; } = [];
    public List<Consumo> Consumos { get; set; } = [];
    public List<SolicitudServicio> SolicitudesServicios { get; set; } = [];
    public List<Pago> Pagos { get; set; } = [];

    public int Noches => FechaSalida.DayNumber - FechaEntrada.DayNumber;
}

/// <summary>8. DetalleReserva — N:M reserva/habitación con tarifa histórica.</summary>
public class DetalleReserva
{
    public int IdDetalle { get; set; }
    public int IdReserva { get; set; }
    public int IdHabitacion { get; set; }
    public decimal TarifaAcordada { get; set; }
    public Reserva Reserva { get; set; } = null!;
    public Habitacion Habitacion { get; set; } = null!;
}

// ───────────── Módulo: Servicios Extra ─────────────

/// <summary>9. ServiciosAdicionales — catálogo maestro.</summary>
public class ServicioAdicional
{
    public int IdServicio { get; set; }
    public string Nombre { get; set; } = "";
    public string? Descripcion { get; set; }
    public decimal PrecioUnitario { get; set; }
    public string Icono { get; set; } = "sparkles";
    public bool Activo { get; set; } = true;
}

/// <summary>10. Consumos — cargos durante la estadía.</summary>
public class Consumo
{
    public int IdConsumo { get; set; }
    public int IdReserva { get; set; }
    public int IdServicio { get; set; }
    public int Cantidad { get; set; }
    public decimal PrecioUnitario { get; set; }
    public decimal Subtotal { get; set; }
    public DateTime Fecha { get; set; } = DateTime.Now;
    public bool Anulado { get; set; }
    public Reserva Reserva { get; set; } = null!;
    public ServicioAdicional Servicio { get; set; } = null!;
}

/// <summary>Pedido de un huésped alojado para que el personal entregue un servicio en su habitación.</summary>
public class SolicitudServicio
{
    public int IdSolicitudServicio { get; set; }
    public int IdReserva { get; set; }
    public int IdHabitacion { get; set; }
    public int IdServicio { get; set; }
    public int? IdUsuarioAsignado { get; set; }
    public int Cantidad { get; set; }
    public decimal PrecioUnitario { get; set; }
    public string Estado { get; set; } = EstadoSolicitudServicio.Pendiente;
    public DateTime FechaSolicitud { get; set; } = DateTime.Now;
    public DateTime? FechaInicio { get; set; }
    public DateTime? FechaEntrega { get; set; }
    public string? Observaciones { get; set; }
    public Reserva Reserva { get; set; } = null!;
    public Habitacion Habitacion { get; set; } = null!;
    public ServicioAdicional Servicio { get; set; } = null!;
    public Usuario? UsuarioAsignado { get; set; }
}

// ───────────── Módulo: Finanzas ─────────────

/// <summary>11. MetodosPago — Efectivo, QR, Tarjeta, Transferencia.</summary>
public class MetodoPago
{
    public int IdMetodoPago { get; set; }
    public string Nombre { get; set; } = "";
    public bool Activo { get; set; } = true;
}

/// <summary>12. Pagos — anticipos, parciales y liquidación.</summary>
public class Pago
{
    public int IdPago { get; set; }
    public int IdReserva { get; set; }
    public int IdMetodoPago { get; set; }
    public decimal Monto { get; set; }
    public DateTime Fecha { get; set; } = DateTime.Now;
    public DateTime? FechaConfirmacion { get; set; }
    public string NroComprobante { get; set; } = "";
    public string Concepto { get; set; } = ConceptoPago.Parcial;
    public string Estado { get; set; } = EstadoPago.Confirmado;
    public string? Referencia { get; set; }
    public Reserva Reserva { get; set; } = null!;
    public MetodoPago MetodoPago { get; set; } = null!;
}

// ───────────── Módulo: Operación Interna ─────────────

/// <summary>13. LimpiezaMantenimiento — órdenes de aseo o reparación.</summary>
public class LimpiezaMantenimiento
{
    public int IdTarea { get; set; }
    public int IdHabitacion { get; set; }
    /// <summary>Empleado asignado / que tomó la tarea.</summary>
    public int? IdUsuario { get; set; }
    public string TipoTarea { get; set; } = Domain.TipoTarea.Limpieza;
    public string Estado { get; set; } = EstadoTarea.Pendiente;
    public string Prioridad { get; set; } = "Normal";
    public DateTime FechaCreacion { get; set; } = DateTime.Now;
    public DateTime? FechaInicio { get; set; }
    public DateTime? FechaFin { get; set; }
    public string? Observaciones { get; set; }
    public Habitacion Habitacion { get; set; } = null!;
    public Usuario? Usuario { get; set; }
}
