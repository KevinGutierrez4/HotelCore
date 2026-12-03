using HotelCore.Api.Domain;
using Microsoft.EntityFrameworkCore;

namespace HotelCore.Api.Data;

public class HotelDbContext(DbContextOptions<HotelDbContext> options) : DbContext(options)
{
    public DbSet<Rol> Roles => Set<Rol>();
    public DbSet<Usuario> Usuarios => Set<Usuario>();
    public DbSet<Huesped> Huespedes => Set<Huesped>();
    public DbSet<TipoHabitacion> TiposHabitacion => Set<TipoHabitacion>();
    public DbSet<Habitacion> Habitaciones => Set<Habitacion>();
    public DbSet<FotoHabitacion> FotosHabitacion => Set<FotoHabitacion>();
    public DbSet<Reserva> Reservas => Set<Reserva>();
    public DbSet<DetalleReserva> DetallesReserva => Set<DetalleReserva>();
    public DbSet<ServicioAdicional> ServiciosAdicionales => Set<ServicioAdicional>();
    public DbSet<Consumo> Consumos => Set<Consumo>();
    public DbSet<SolicitudServicio> SolicitudesServicios => Set<SolicitudServicio>();
    public DbSet<MetodoPago> MetodosPago => Set<MetodoPago>();
    public DbSet<Pago> Pagos => Set<Pago>();
    public DbSet<LimpiezaMantenimiento> LimpiezaMantenimiento => Set<LimpiezaMantenimiento>();

    protected override void ConfigureConventions(ModelConfigurationBuilder b)
    {
        b.Properties<decimal>().HavePrecision(12, 2);
        b.Properties<string>().HaveMaxLength(200);
    }

    protected override void OnModelCreating(ModelBuilder mb)
    {
        // 1. Roles
        mb.Entity<Rol>(e =>
        {
            e.ToTable("Roles");
            e.HasKey(x => x.IdRol);
            e.Property(x => x.Nombre).HasMaxLength(50);
            e.HasIndex(x => x.Nombre).IsUnique();
        });

        // 2. Usuarios
        mb.Entity<Usuario>(e =>
        {
            e.ToTable("Usuarios");
            e.HasKey(x => x.IdUsuario);
            e.Property(x => x.Email).HasMaxLength(150);
            e.HasIndex(x => x.Email).IsUnique();
            e.Property(x => x.PasswordHash).HasMaxLength(100);
            e.HasOne(x => x.Rol).WithMany(r => r.Usuarios).HasForeignKey(x => x.IdRol).OnDelete(DeleteBehavior.Restrict);
        });

        // 3. Huespedes
        mb.Entity<Huesped>(e =>
        {
            e.ToTable("Huespedes");
            e.HasKey(x => x.IdHuesped);
            e.Property(x => x.DocumentoIdentidad).HasMaxLength(30);
            e.HasIndex(x => x.DocumentoIdentidad).IsUnique();
            e.HasIndex(x => x.Email).IsUnique().HasFilter("[Email] IS NOT NULL");
            e.HasIndex(x => x.IdUsuario).IsUnique().HasFilter("[IdUsuario] IS NOT NULL");
            e.HasOne(x => x.Usuario).WithOne(u => u.Huesped).HasForeignKey<Huesped>(x => x.IdUsuario).OnDelete(DeleteBehavior.SetNull);
            e.Ignore(x => x.NombreCompleto);
        });

        // 4. TiposHabitacion
        mb.Entity<TipoHabitacion>(e =>
        {
            e.ToTable("TiposHabitacion", t =>
            {
                t.HasCheckConstraint("CK_Tipo_Tarifa", "[TarifaBase] > 0");
                t.HasCheckConstraint("CK_Tipo_Capacidad", "[CapacidadMaxima] > 0");
            });
            e.HasKey(x => x.IdTipo);
            e.Property(x => x.Descripcion).HasMaxLength(500);
            e.HasIndex(x => x.Nombre).IsUnique();
        });

        // 5. Habitaciones
        mb.Entity<Habitacion>(e =>
        {
            e.ToTable("Habitaciones", t => t.HasCheckConstraint("CK_Habitacion_Estado",
                "[Estado] IN ('Disponible','Ocupada','En limpieza','Mantenimiento')"));
            e.HasKey(x => x.IdHabitacion);
            e.Property(x => x.NroHabitacion).HasMaxLength(10);
            e.HasIndex(x => x.NroHabitacion).IsUnique();
            e.Property(x => x.Estado).HasMaxLength(20);
            e.HasOne(x => x.Tipo).WithMany(t => t.Habitaciones).HasForeignKey(x => x.IdTipo).OnDelete(DeleteBehavior.Restrict);
        });

        // 6. FotosHabitacion
        mb.Entity<FotoHabitacion>(e =>
        {
            e.ToTable("FotosHabitacion");
            e.HasKey(x => x.IdFoto);
            e.Property(x => x.UrlImagen).HasMaxLength(500);
            e.HasOne(x => x.Habitacion).WithMany(h => h.Fotos).HasForeignKey(x => x.IdHabitacion).OnDelete(DeleteBehavior.Cascade);
        });

        // 7. Reservas
        mb.Entity<Reserva>(e =>
        {
            e.ToTable("Reservas", t =>
            {
                t.HasCheckConstraint("CK_Reserva_Fechas", "[FechaSalida] > [FechaEntrada]");
                t.HasCheckConstraint("CK_Reserva_Estado",
                    "[Estado] IN ('Pendiente','Confirmada','En Curso','Finalizada','Cancelada')");
            });
            e.HasKey(x => x.IdReserva);
            e.Property(x => x.CodigoQR).HasMaxLength(40);
            e.HasIndex(x => x.CodigoQR).IsUnique();
            e.Property(x => x.Estado).HasMaxLength(20);
            e.Property(x => x.Observaciones).HasMaxLength(500);
            e.HasIndex(x => new { x.FechaEntrada, x.FechaSalida });
            e.HasOne(x => x.Huesped).WithMany(h => h.Reservas).HasForeignKey(x => x.IdHuesped).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Usuario).WithMany().HasForeignKey(x => x.IdUsuario).OnDelete(DeleteBehavior.Restrict);
            e.Ignore(x => x.Noches);
        });

        // 8. DetalleReserva
        mb.Entity<DetalleReserva>(e =>
        {
            e.ToTable("DetalleReserva", t => t.HasCheckConstraint("CK_Detalle_Tarifa", "[TarifaAcordada] > 0"));
            e.HasKey(x => x.IdDetalle);
            e.HasIndex(x => new { x.IdReserva, x.IdHabitacion }).IsUnique();
            e.HasOne(x => x.Reserva).WithMany(r => r.Detalles).HasForeignKey(x => x.IdReserva).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Habitacion).WithMany(h => h.Detalles).HasForeignKey(x => x.IdHabitacion).OnDelete(DeleteBehavior.Restrict);
        });

        // 9. ServiciosAdicionales
        mb.Entity<ServicioAdicional>(e =>
        {
            e.ToTable("ServiciosAdicionales", t => t.HasCheckConstraint("CK_Servicio_Precio", "[PrecioUnitario] > 0"));
            e.HasKey(x => x.IdServicio);
            e.HasIndex(x => x.Nombre).IsUnique();
        });

        // 10. Consumos
        mb.Entity<Consumo>(e =>
        {
            e.ToTable("Consumos", t => t.HasCheckConstraint("CK_Consumo_Cantidad", "[Cantidad] > 0"));
            e.HasKey(x => x.IdConsumo);
            e.HasOne(x => x.Reserva).WithMany(r => r.Consumos).HasForeignKey(x => x.IdReserva).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Servicio).WithMany().HasForeignKey(x => x.IdServicio).OnDelete(DeleteBehavior.Restrict);
        });

        // 10b. Solicitudes de servicio a la habitación
        mb.Entity<SolicitudServicio>(e =>
        {
            e.ToTable("SolicitudesServicio", t =>
            {
                t.HasCheckConstraint("CK_SolicitudServicio_Cantidad", "[Cantidad] > 0");
                t.HasCheckConstraint("CK_SolicitudServicio_Precio", "[PrecioUnitario] > 0");
                t.HasCheckConstraint("CK_SolicitudServicio_Estado", "[Estado] IN ('Pendiente','En proceso','Entregado','Cancelado')");
            });
            e.HasKey(x => x.IdSolicitudServicio);
            e.Property(x => x.Estado).HasMaxLength(20);
            e.Property(x => x.PrecioUnitario).HasPrecision(12, 2);
            e.Property(x => x.Observaciones).HasMaxLength(300);
            e.HasIndex(x => new { x.Estado, x.FechaSolicitud });
            e.HasOne(x => x.Reserva).WithMany(r => r.SolicitudesServicios).HasForeignKey(x => x.IdReserva).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Habitacion).WithMany().HasForeignKey(x => x.IdHabitacion).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.Servicio).WithMany().HasForeignKey(x => x.IdServicio).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.UsuarioAsignado).WithMany().HasForeignKey(x => x.IdUsuarioAsignado).OnDelete(DeleteBehavior.SetNull);
        });

        // 11. MetodosPago
        mb.Entity<MetodoPago>(e =>
        {
            e.ToTable("MetodosPago");
            e.HasKey(x => x.IdMetodoPago);
            e.HasIndex(x => x.Nombre).IsUnique();
        });

        // 12. Pagos
        mb.Entity<Pago>(e =>
        {
            e.ToTable("Pagos", t =>
            {
                t.HasCheckConstraint("CK_Pago_Monto", "[Monto] > 0");
                t.HasCheckConstraint("CK_Pago_Estado", "[Estado] IN ('Pendiente','Confirmado','Rechazado','Expirado')");
            });
            e.HasKey(x => x.IdPago);
            e.Property(x => x.NroComprobante).HasMaxLength(30);
            e.Property(x => x.Estado).HasMaxLength(20).HasDefaultValue(EstadoPago.Confirmado);
            e.Property(x => x.Referencia).HasMaxLength(120);
            e.HasIndex(x => x.NroComprobante).IsUnique();
            e.HasOne(x => x.Reserva).WithMany(r => r.Pagos).HasForeignKey(x => x.IdReserva).OnDelete(DeleteBehavior.Restrict);
            e.HasOne(x => x.MetodoPago).WithMany().HasForeignKey(x => x.IdMetodoPago).OnDelete(DeleteBehavior.Restrict);
        });

        // 13. LimpiezaMantenimiento
        mb.Entity<LimpiezaMantenimiento>(e =>
        {
            e.ToTable("LimpiezaMantenimiento", t => t.HasCheckConstraint("CK_Tarea_Estado",
                "[Estado] IN ('Pendiente','En proceso','Completada')"));
            e.HasKey(x => x.IdTarea);
            e.Property(x => x.Observaciones).HasMaxLength(500);
            e.HasOne(x => x.Habitacion).WithMany().HasForeignKey(x => x.IdHabitacion).OnDelete(DeleteBehavior.Cascade);
            e.HasOne(x => x.Usuario).WithMany().HasForeignKey(x => x.IdUsuario).OnDelete(DeleteBehavior.SetNull);
        });
    }
}
