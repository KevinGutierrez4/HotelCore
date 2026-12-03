using HotelCore.Api.Data;
using HotelCore.Api.Domain;
using HotelCore.Api.Dtos;
using HotelCore.Api.Infrastructure;
using HotelCore.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HotelCore.Api.Controllers;

[ApiController, Route("api"), Tags("Habitaciones y Galería"), Authorize(Roles = Roles.Personal)]
public class HabitacionesController(HotelDbContext db, Notificador notificar, AlmacenArchivos archivos) : ControllerBase
{
    // ───────────── Tipos de habitación ─────────────

    [HttpGet("tipos-habitacion"), AllowAnonymous]
    public async Task<List<TipoHabitacionDto>> Tipos()
    {
        var tipos = await db.TiposHabitacion.Include(t => t.Habitaciones).ThenInclude(h => h.Fotos).OrderBy(t => t.TarifaBase).ToListAsync();
        return tipos.Select(ToDto).ToList();
    }

    [HttpPost("tipos-habitacion"), Authorize(Roles = Roles.Administrador)]
    public async Task<TipoHabitacionDto> CrearTipo(GuardarTipoRequest req)
    {
        var t = new TipoHabitacion { Nombre = req.Nombre.Trim(), Descripcion = req.Descripcion, CapacidadMaxima = req.CapacidadMaxima, TarifaBase = req.TarifaBase };
        db.TiposHabitacion.Add(t);
        await db.SaveChangesAsync();
        return ToDto(t);
    }

    [HttpPut("tipos-habitacion/{id:int}"), Authorize(Roles = Roles.Administrador)]
    public async Task<TipoHabitacionDto> EditarTipo(int id, GuardarTipoRequest req)
    {
        var t = await db.TiposHabitacion.Include(x => x.Habitaciones).ThenInclude(h => h.Fotos).FirstOrDefaultAsync(x => x.IdTipo == id)
                ?? throw new NoEncontradoException("Tipo no encontrado.");
        t.Nombre = req.Nombre.Trim(); t.Descripcion = req.Descripcion; t.CapacidadMaxima = req.CapacidadMaxima; t.TarifaBase = req.TarifaBase;
        await db.SaveChangesAsync();
        return ToDto(t);
    }

    [HttpDelete("tipos-habitacion/{id:int}"), Authorize(Roles = Roles.Administrador)]
    public async Task<IActionResult> EliminarTipo(int id)
    {
        var t = await db.TiposHabitacion.FindAsync(id) ?? throw new NoEncontradoException("Tipo no encontrado.");
        if (await db.Habitaciones.AnyAsync(h => h.IdTipo == id))
            throw new ReglaNegocioException("No se puede eliminar: hay habitaciones de este tipo.");
        db.TiposHabitacion.Remove(t);
        await db.SaveChangesAsync();
        return NoContent();
    }

    private static TipoHabitacionDto ToDto(TipoHabitacion t) => new(t.IdTipo, t.Nombre, t.Descripcion, t.CapacidadMaxima, t.TarifaBase,
        t.Habitaciones.Count,
        t.Habitaciones.SelectMany(h => h.Fotos).OrderByDescending(f => f.EsPrincipal).Select(f => f.UrlImagen).Distinct().Take(6).ToList());

    // ───────────── Habitaciones ─────────────

    [HttpGet("habitaciones")]
    public async Task<List<HabitacionDto>> Listar()
    {
        var lista = await db.Habitaciones.Include(h => h.Tipo).Include(h => h.Fotos).OrderBy(h => h.Piso).ThenBy(h => h.NroHabitacion).ToListAsync();
        return lista.Select(h => h.ToDto()).ToList();
    }

    [HttpGet("habitaciones/{id:int}")]
    public async Task<HabitacionDto> Obtener(int id) => (await Cargar(id)).ToDto();

    [HttpPost("habitaciones"), Authorize(Roles = Roles.Administrador)]
    public async Task<HabitacionDto> Crear(GuardarHabitacionRequest req)
    {
        if (!await db.TiposHabitacion.AnyAsync(t => t.IdTipo == req.IdTipo)) throw new NoEncontradoException("Tipo no encontrado.");
        var h = new Habitacion { NroHabitacion = req.NroHabitacion.Trim(), Piso = req.Piso, IdTipo = req.IdTipo, Observaciones = req.Observaciones };
        db.Habitaciones.Add(h);
        await db.SaveChangesAsync();
        return (await Cargar(h.IdHabitacion)).ToDto();
    }

    [HttpPut("habitaciones/{id:int}"), Authorize(Roles = Roles.Administrador)]
    public async Task<HabitacionDto> Editar(int id, GuardarHabitacionRequest req)
    {
        var h = await Cargar(id);
        h.NroHabitacion = req.NroHabitacion.Trim(); h.Piso = req.Piso; h.IdTipo = req.IdTipo; h.Observaciones = req.Observaciones;
        await db.SaveChangesAsync();
        return (await Cargar(id)).ToDto();
    }

    [HttpDelete("habitaciones/{id:int}"), Authorize(Roles = Roles.Administrador)]
    public async Task<IActionResult> Eliminar(int id)
    {
        var h = await Cargar(id);
        if (await db.DetallesReserva.AnyAsync(d => d.IdHabitacion == id))
            throw new ReglaNegocioException("La habitación tiene reservas registradas; póngala en mantenimiento en lugar de eliminarla.");
        foreach (var f in h.Fotos) archivos.Eliminar(f.UrlImagen);
        db.Habitaciones.Remove(h);
        await db.SaveChangesAsync();
        return NoContent();
    }

    /// <summary>Cambio manual de estado (p. ej. enviar a mantenimiento o liberar).</summary>
    [HttpPatch("habitaciones/{id:int}/estado")]
    public async Task<HabitacionDto> CambiarEstado(int id, CambiarEstadoHabitacionRequest req)
    {
        var h = await Cargar(id);
        if (!EstadoHabitacion.Todos.Contains(req.Estado)) throw new ReglaNegocioException("Estado no válido.");
        var alojado = await db.DetallesReserva.AnyAsync(d => d.IdHabitacion == id && d.Reserva.Estado == EstadoReserva.EnCurso);
        if (alojado && req.Estado != EstadoHabitacion.Ocupada)
            throw new ReglaNegocioException("Hay un huésped alojado; primero realice el check-out.");
        if (!alojado && req.Estado == EstadoHabitacion.Ocupada)
            throw new ReglaNegocioException("Una habitación solo pasa a 'Ocupada' mediante check-in.");

        h.Estado = req.Estado;
        if (req.Observaciones is not null) h.Observaciones = req.Observaciones;

        if (req.Estado == EstadoHabitacion.Disponible) // liberar manualmente cierra las tareas abiertas
            foreach (var abierta in await db.LimpiezaMantenimiento.Where(t => t.IdHabitacion == id && t.Estado != EstadoTarea.Completada).ToListAsync())
            {
                abierta.Estado = EstadoTarea.Completada;
                abierta.FechaFin = DateTime.Now;
                abierta.Observaciones = $"{abierta.Observaciones} (cerrada desde recepción)".Trim();
            }

        if (req.Estado is EstadoHabitacion.Mantenimiento or EstadoHabitacion.EnLimpieza &&
            !await db.LimpiezaMantenimiento.AnyAsync(t => t.IdHabitacion == id && t.Estado != EstadoTarea.Completada))
        {
            var t = new LimpiezaMantenimiento
            {
                IdHabitacion = id,
                TipoTarea = req.Estado == EstadoHabitacion.Mantenimiento ? TipoTarea.Mantenimiento : TipoTarea.Limpieza,
                Observaciones = req.Observaciones ?? "Solicitado desde recepción",
            };
            db.LimpiezaMantenimiento.Add(t);
            await db.SaveChangesAsync();
            await notificar.NuevaTareaLimpieza(t.IdTarea, h.NroHabitacion, t.TipoTarea, t.Prioridad);
        }
        await db.SaveChangesAsync();
        await notificar.HabitacionActualizada(h.IdHabitacion, h.NroHabitacion, h.Estado, $"Habitación {h.NroHabitacion}: {h.Estado}");
        return h.ToDto();
    }

    /// <summary>Tablero en tiempo real: estado físico + ocupante actual + llegada de hoy.</summary>
    [HttpGet("habitaciones/tablero")]
    public async Task<List<TableroHabitacionDto>> Tablero()
    {
        var hoy = ReservaService.Hoy;
        var habs = await db.Habitaciones.Include(h => h.Tipo).Include(h => h.Fotos).OrderBy(h => h.Piso).ThenBy(h => h.NroHabitacion).ToListAsync();

        var activos = await db.DetallesReserva
            .Where(d => d.Reserva.Estado == EstadoReserva.EnCurso ||
                        (d.Reserva.FechaEntrada == hoy && (d.Reserva.Estado == EstadoReserva.Pendiente || d.Reserva.Estado == EstadoReserva.Confirmada)))
            .Select(d => new
            {
                d.IdHabitacion, d.Reserva.IdReserva, d.Reserva.Estado, d.Reserva.FechaEntrada, d.Reserva.FechaSalida, d.Reserva.CodigoQR,
                Huesped = d.Reserva.Huesped.Nombres + " " + d.Reserva.Huesped.Apellidos,
            }).ToListAsync();

        var tareas = await db.LimpiezaMantenimiento.Where(t => t.Estado != EstadoTarea.Completada)
            .Select(t => new { t.IdHabitacion, t.Estado }).ToListAsync();

        return habs.Select(h =>
        {
            var oc = activos.FirstOrDefault(a => a.IdHabitacion == h.IdHabitacion && a.Estado == EstadoReserva.EnCurso);
            var ll = activos.FirstOrDefault(a => a.IdHabitacion == h.IdHabitacion && a.Estado != EstadoReserva.EnCurso);
            return new TableroHabitacionDto(h.IdHabitacion, h.NroHabitacion, h.Piso, h.Estado, h.Observaciones,
                h.IdTipo, h.Tipo.Nombre, h.Tipo.CapacidadMaxima, h.Tipo.TarifaBase, Mapeos.FotoPrincipal(h), Mapeos.FotosOrdenadas(h),
                oc is null ? null : new OcupanteDto(oc.IdReserva, oc.Huesped, oc.FechaEntrada, oc.FechaSalida, oc.CodigoQR),
                ll is null ? null : new OcupanteDto(ll.IdReserva, ll.Huesped, ll.FechaEntrada, ll.FechaSalida, ll.CodigoQR),
                tareas.FirstOrDefault(t => t.IdHabitacion == h.IdHabitacion)?.Estado);
        }).ToList();
    }

    // ───────────── Galería de fotos ─────────────

    [HttpPost("habitaciones/{id:int}/fotos"), Authorize(Roles = Roles.Administrador)]
    [RequestSizeLimit(30 * 1024 * 1024)]
    public async Task<List<FotoDto>> SubirFotos(int id, [FromForm] List<IFormFile> archivosSubidos, [FromForm] string? descripcion)
    {
        var h = await Cargar(id);
        if (archivosSubidos.Count == 0) throw new ReglaNegocioException("Seleccione al menos una imagen.");
        if (h.Fotos.Count + archivosSubidos.Count > 12) throw new ReglaNegocioException("Máximo 12 fotos por habitación.");

        foreach (var a in archivosSubidos)
        {
            var url = await archivos.GuardarImagenAsync(a, "habitaciones");
            h.Fotos.Add(new FotoHabitacion { UrlImagen = url, Descripcion = descripcion ?? Path.GetFileNameWithoutExtension(a.FileName), EsPrincipal = h.Fotos.Count == 0 });
        }
        await db.SaveChangesAsync();
        return (await Cargar(id)).ToDto().Fotos;
    }

    [HttpPut("habitaciones/fotos/{idFoto:int}/principal"), Authorize(Roles = Roles.Administrador)]
    public async Task<List<FotoDto>> MarcarPrincipal(int idFoto)
    {
        var f = await db.FotosHabitacion.FindAsync(idFoto) ?? throw new NoEncontradoException("Foto no encontrada.");
        var h = await Cargar(f.IdHabitacion);
        foreach (var x in h.Fotos) x.EsPrincipal = x.IdFoto == idFoto;
        await db.SaveChangesAsync();
        return h.ToDto().Fotos;
    }

    [HttpDelete("habitaciones/fotos/{idFoto:int}"), Authorize(Roles = Roles.Administrador)]
    public async Task<List<FotoDto>> EliminarFoto(int idFoto)
    {
        var f = await db.FotosHabitacion.FindAsync(idFoto) ?? throw new NoEncontradoException("Foto no encontrada.");
        var idHab = f.IdHabitacion;
        archivos.Eliminar(f.UrlImagen);
        db.FotosHabitacion.Remove(f);
        await db.SaveChangesAsync();
        var h = await Cargar(idHab);
        if (f.EsPrincipal && h.Fotos.Count > 0) { h.Fotos.OrderBy(x => x.IdFoto).First().EsPrincipal = true; await db.SaveChangesAsync(); }
        return h.ToDto().Fotos;
    }

    private async Task<Habitacion> Cargar(int id) =>
        await db.Habitaciones.Include(h => h.Tipo).Include(h => h.Fotos).FirstOrDefaultAsync(h => h.IdHabitacion == id)
        ?? throw new NoEncontradoException("Habitación no encontrada.");
}
