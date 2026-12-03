using System.Data;
using HotelCore.Api.Data;
using HotelCore.Api.Domain;
using HotelCore.Api.Dtos;
using HotelCore.Api.Infrastructure;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HotelCore.Api.Controllers;

/// <summary>Cola de pedidos de servicios para el personal de atención.</summary>
[ApiController, Route("api/servicios/pedidos"), Tags("Pedidos de servicios"),
 Authorize(Roles = Roles.PersonalPedidosServicios)]
public class PedidosServiciosController(HotelDbContext db, Notificador notificar) : ControllerBase
{
    [HttpGet]
    public async Task<List<SolicitudServicioDto>> Listar([FromQuery] string? estado = null)
    {
        if (!string.IsNullOrWhiteSpace(estado) && !EstadoSolicitudServicio.Todos.Contains(estado))
            throw new ReglaNegocioException("Estado de pedido no válido.");

        var q = db.SolicitudesServicios
            .Include(s => s.Reserva).ThenInclude(r => r.Huesped)
            .Include(s => s.Habitacion).Include(s => s.Servicio).Include(s => s.UsuarioAsignado)
            .AsQueryable();
        var categoriaUsuario = CategoriasServicio.DeRol(User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value ?? "");
        if (categoriaUsuario is not null)
        {
            var iconos = CategoriasServicio.IconosDe(categoriaUsuario);
            q = q.Where(s => iconos.Contains(s.Servicio.Icono));
        }
        if (!string.IsNullOrWhiteSpace(estado)) q = q.Where(s => s.Estado == estado);
        var solicitudes = await q.OrderBy(s => s.Estado == EstadoSolicitudServicio.Pendiente ? 0 : s.Estado == EstadoSolicitudServicio.EnProceso ? 1 : 2)
            .ThenByDescending(s => s.FechaSolicitud).Take(200).ToListAsync();
        return solicitudes.Select(ToDto).ToList();
    }

    [HttpPost("{id:int}/iniciar")]
    public async Task<SolicitudServicioDto> Iniciar(int id)
    {
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        var s = await Cargar(id);
        ValidarCategoria(s);
        if (s.Estado != EstadoSolicitudServicio.Pendiente)
            throw new ReglaNegocioException("Este pedido ya fue tomado o ya está cerrado.");
        s.Estado = EstadoSolicitudServicio.EnProceso;
        s.FechaInicio = DateTime.Now;
        s.IdUsuarioAsignado = User.IdUsuario();
        await db.SaveChangesAsync();
        await tx.CommitAsync();
        await notificar.SolicitudServicioActualizada(s.IdReserva, s.IdSolicitudServicio, CategoriasServicio.DeIcono(s.Servicio.Icono), s.Estado,
            $"Pedido en preparación: {s.Servicio.Nombre} · Hab. {s.Habitacion.NroHabitacion}");
        return ToDto(s);
    }

    [HttpPost("{id:int}/entregar")]
    public async Task<SolicitudServicioDto> Entregar(int id)
    {
        await using var tx = await db.Database.BeginTransactionAsync(IsolationLevel.Serializable);
        var s = await Cargar(id);
        ValidarCategoria(s);
        if (s.Estado != EstadoSolicitudServicio.EnProceso)
            throw new ReglaNegocioException("Primero debes tomar el pedido para marcarlo como entregado.");
        var esPersonalServicios = User.IsInRole(Roles.ServiciosAlimentos) || User.IsInRole(Roles.ServiciosLavanderia) ||
            User.IsInRole(Roles.ServiciosTransporte) || User.IsInRole(Roles.AcomodadorAutos);
        if (esPersonalServicios && s.IdUsuarioAsignado != User.IdUsuario())
            throw new ReglaNegocioException("Este pedido está asignado a otro integrante del personal.", StatusCodes.Status403Forbidden);

        var consumo = new Consumo
        {
            Reserva = s.Reserva, Servicio = s.Servicio, Cantidad = s.Cantidad,
            PrecioUnitario = s.PrecioUnitario, Subtotal = s.PrecioUnitario * s.Cantidad,
        };
        db.Consumos.Add(consumo);
        s.Estado = EstadoSolicitudServicio.Entregado;
        s.FechaEntrega = DateTime.Now;
        await db.SaveChangesAsync();
        await tx.CommitAsync();

        await notificar.SolicitudServicioActualizada(s.IdReserva, s.IdSolicitudServicio, CategoriasServicio.DeIcono(s.Servicio.Icono), s.Estado,
            $"Servicio entregado: {s.Servicio.Nombre} · Hab. {s.Habitacion.NroHabitacion} · Bs {consumo.Subtotal:N2}");
        return ToDto(s);
    }

    private async Task<SolicitudServicio> Cargar(int id) =>
        await db.SolicitudesServicios
            .Include(s => s.Reserva).ThenInclude(r => r.Huesped)
            .Include(s => s.Habitacion).Include(s => s.Servicio).Include(s => s.UsuarioAsignado)
            .FirstOrDefaultAsync(s => s.IdSolicitudServicio == id)
        ?? throw new NoEncontradoException("Pedido no encontrado.");

    private void ValidarCategoria(SolicitudServicio solicitud)
    {
        var categoria = CategoriasServicio.DeRol(User.FindFirst(System.Security.Claims.ClaimTypes.Role)?.Value ?? "");
        if (categoria is not null && categoria != CategoriasServicio.DeIcono(solicitud.Servicio.Icono))
            throw new ReglaNegocioException("Este pedido pertenece a otra categoría de servicios.", StatusCodes.Status403Forbidden);
    }

    private static SolicitudServicioDto ToDto(SolicitudServicio s) => new(
        s.IdSolicitudServicio, s.IdReserva, s.Reserva.CodigoQR, s.Reserva.Huesped.NombreCompleto,
        s.IdHabitacion, s.Habitacion.NroHabitacion, s.Servicio.Nombre, s.Servicio.Icono, CategoriasServicio.DeIcono(s.Servicio.Icono),
        s.Cantidad, s.PrecioUnitario, s.PrecioUnitario * s.Cantidad, s.Estado,
        s.FechaSolicitud, s.FechaInicio, s.FechaEntrega, s.Observaciones, s.IdUsuarioAsignado, s.UsuarioAsignado?.Nombre);
}
