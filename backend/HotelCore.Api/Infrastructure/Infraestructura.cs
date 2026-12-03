using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using HotelCore.Api.Domain;
using HotelCore.Api.Hubs;
using Microsoft.AspNetCore.Diagnostics;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.SignalR;
using Microsoft.IdentityModel.Tokens;

namespace HotelCore.Api.Infrastructure;

/// <summary>Error de regla de negocio: se devuelve al cliente como 400/409 con un mensaje legible.</summary>
public class ReglaNegocioException(string mensaje, int status = StatusCodes.Status400BadRequest) : Exception(mensaje)
{
    public int Status { get; } = status;
}

public class NoEncontradoException(string mensaje) : ReglaNegocioException(mensaje, StatusCodes.Status404NotFound);

/// <summary>Convierte excepciones en respuestas ProblemDetails uniformes.</summary>
public class ManejadorErrores(ILogger<ManejadorErrores> logger) : IExceptionHandler
{
    public async ValueTask<bool> TryHandleAsync(HttpContext ctx, Exception ex, CancellationToken ct)
    {
        var (status, titulo, detalle) = ex switch
        {
            ReglaNegocioException r => (r.Status, "Regla de negocio", r.Message),
            Microsoft.EntityFrameworkCore.DbUpdateException db when db.InnerException?.Message.Contains("UNIQUE", StringComparison.OrdinalIgnoreCase) == true
                || db.InnerException?.Message.Contains("duplicate", StringComparison.OrdinalIgnoreCase) == true
                => (409, "Dato duplicado", "Ya existe un registro con ese valor único (email, documento, número, etc.)."),
            Microsoft.EntityFrameworkCore.DbUpdateException db when db.InnerException?.Message.Contains("REFERENCE", StringComparison.OrdinalIgnoreCase) == true
                => (409, "Registro en uso", "No se puede eliminar porque tiene registros relacionados."),
            _ => (500, "Error interno", "Ocurrió un error inesperado. Intente nuevamente.")
        };
        if (status == 500) logger.LogError(ex, "Error no controlado");

        ctx.Response.StatusCode = status;
        await ctx.Response.WriteAsJsonAsync(new ProblemDetails { Status = status, Title = titulo, Detail = detalle }, ct);
        return true;
    }
}

public class JwtOpciones
{
    public string Clave { get; set; } = "";
    public string Emisor { get; set; } = "HotelCore";
    public string Audiencia { get; set; } = "HotelCore.Web";
    public int HorasExpiracion { get; set; } = 10;
}

public class JwtService(Microsoft.Extensions.Options.IOptions<JwtOpciones> opciones)
{
    private readonly JwtOpciones _o = opciones.Value;

    public (string token, DateTime expira) Generar(Usuario u, int? idHuesped)
    {
        var expira = DateTime.UtcNow.AddHours(_o.HorasExpiracion);
        var claims = new List<Claim>
        {
            new(JwtRegisteredClaimNames.Sub, u.IdUsuario.ToString()),
            new(ClaimTypes.NameIdentifier, u.IdUsuario.ToString()),
            new(ClaimTypes.Name, u.Nombre),
            new(ClaimTypes.Email, u.Email),
            new(ClaimTypes.Role, u.Rol.Nombre),
        };
        if (idHuesped is not null) claims.Add(new Claim("idHuesped", idHuesped.Value.ToString()));

        var cred = new SigningCredentials(new SymmetricSecurityKey(Encoding.UTF8.GetBytes(_o.Clave)), SecurityAlgorithms.HmacSha256);
        var jwt = new JwtSecurityToken(_o.Emisor, _o.Audiencia, claims, expires: expira, signingCredentials: cred);
        return (new JwtSecurityTokenHandler().WriteToken(jwt), expira);
    }
}

public static class ClaimsExtensions
{
    public static int IdUsuario(this ClaimsPrincipal u) => int.Parse(u.FindFirstValue(ClaimTypes.NameIdentifier)!);
    public static int? IdHuesped(this ClaimsPrincipal u) => int.TryParse(u.FindFirstValue("idHuesped"), out var id) ? id : null;
}

/// <summary>Genera códigos de reserva aleatorios y no adivinables (ej: HC-7KQ2M9XPLA).</summary>
public static class CodigoSeguro
{
    private const string Alfabeto = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // sin 0/O/1/I para evitar confusiones

    public static string Nuevo(string prefijo = "HC-", int largo = 10)
    {
        var bytes = RandomNumberGenerator.GetBytes(largo);
        var chars = bytes.Select(b => Alfabeto[b % Alfabeto.Length]).ToArray();
        return prefijo + new string(chars);
    }
}

/// <summary>Emite eventos en tiempo real a todos los clientes conectados al hub.</summary>
public class Notificador(IHubContext<HotelHub> hub)
{
    public Task HabitacionActualizada(int idHabitacion, string nro, string estado, string? mensaje = null) =>
        hub.Clients.All.SendAsync("HabitacionActualizada", new { idHabitacion, nroHabitacion = nro, estado, mensaje });

    public Task NuevaTareaLimpieza(int idTarea, string nro, string tipoTarea, string prioridad) =>
        hub.Clients.All.SendAsync("NuevaTareaLimpieza", new { idTarea, nroHabitacion = nro, tipoTarea, prioridad });

    public Task TareaActualizada(int idTarea, string nro, string estado) =>
        hub.Clients.All.SendAsync("TareaActualizada", new { idTarea, nroHabitacion = nro, estado });

    public Task ReservaActualizada(int idReserva, string estado, string mensaje) =>
        hub.Clients.All.SendAsync("ReservaActualizada", new { idReserva, estado, mensaje });

    public Task PagoRegistrado(int idReserva, decimal monto, string mensaje) =>
        hub.Clients.All.SendAsync("PagoRegistrado", new { idReserva, monto, mensaje });

    public Task SolicitudServicioActualizada(int idReserva, int idSolicitud, string categoria, string estado, string mensaje) =>
        hub.Clients.Groups($"servicios:{CategoriasServicio.Grupo(categoria)}", "servicios:todas")
            .SendAsync("SolicitudServicioActualizada", new { idReserva, idSolicitud, categoria, estado, mensaje });
}

/// <summary>Guarda imágenes en wwwroot/uploads (URLs livianas en la BD, no BLOB).</summary>
public class AlmacenArchivos(IWebHostEnvironment env)
{
    private static readonly string[] Permitidas = [".jpg", ".jpeg", ".png", ".webp"];
    public const long TamanoMaximo = 5 * 1024 * 1024;

    public async Task<string> GuardarImagenAsync(IFormFile archivo, string carpeta)
    {
        var ext = Path.GetExtension(archivo.FileName).ToLowerInvariant();
        if (!Permitidas.Contains(ext))
            throw new ReglaNegocioException($"Formato no permitido ({ext}). Use JPG, PNG o WEBP.");
        if (archivo.Length > TamanoMaximo)
            throw new ReglaNegocioException($"La imagen '{archivo.FileName}' supera los 5 MB.");
        if (!archivo.ContentType.StartsWith("image/"))
            throw new ReglaNegocioException("El archivo no es una imagen válida.");

        var raiz = env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot");
        var dir = Path.Combine(raiz, "uploads", carpeta);
        Directory.CreateDirectory(dir);
        var nombre = $"{Guid.NewGuid():N}{ext}";
        await using var fs = File.Create(Path.Combine(dir, nombre));
        await archivo.CopyToAsync(fs);
        return $"/uploads/{carpeta}/{nombre}";
    }

    public void Eliminar(string url)
    {
        if (!url.StartsWith("/uploads/")) return; // URLs externas no se tocan
        var raiz = env.WebRootPath ?? Path.Combine(env.ContentRootPath, "wwwroot");
        var ruta = Path.Combine(raiz, url.TrimStart('/').Replace('/', Path.DirectorySeparatorChar));
        if (File.Exists(ruta)) File.Delete(ruta);
    }
}
