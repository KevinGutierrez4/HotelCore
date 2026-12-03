using HotelCore.Api.Data;
using HotelCore.Api.Domain;
using HotelCore.Api.Dtos;
using HotelCore.Api.Infrastructure;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace HotelCore.Api.Controllers;

[ApiController, Route("api/auth"), Tags("Autenticación")]
public class AuthController(HotelDbContext db, JwtService jwt) : ControllerBase
{
    /// <summary>Inicia sesión y devuelve un token JWT con el rol del usuario.</summary>
    [HttpPost("login"), AllowAnonymous]
    public async Task<AuthResponse> Login(LoginRequest req)
    {
        var u = await db.Usuarios.Include(x => x.Rol).Include(x => x.Huesped)
            .FirstOrDefaultAsync(x => x.Email == req.Email.Trim().ToLower());
        if (u is null || !BCrypt.Net.BCrypt.Verify(req.Password, u.PasswordHash))
            throw new ReglaNegocioException("Correo o contraseña incorrectos.", StatusCodes.Status401Unauthorized);
        if (!u.Activo) throw new ReglaNegocioException("Su cuenta está desactivada. Contacte al administrador.", StatusCodes.Status403Forbidden);
        return Respuesta(u);
    }

    /// <summary>Crea una cuenta web de huésped desde el portal público.</summary>
    [HttpPost("registro"), AllowAnonymous]
    public async Task<AuthResponse> Registro(RegistroHuespedRequest req)
    {
        var email = req.Email.Trim().ToLower();
        if (await db.Usuarios.AnyAsync(u => u.Email == email))
            throw new ReglaNegocioException("Ya existe una cuenta con ese correo.", StatusCodes.Status409Conflict);

        var rol = await db.Roles.FirstAsync(r => r.Nombre == Roles.Huesped);
        var usuario = new Usuario
        {
            Nombre = $"{req.Nombres.Trim()} {req.Apellidos.Trim()}", Email = email, Rol = rol,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
        };

        // Si ya se hospedó antes como walk-in, se vincula su ficha existente
        var huesped = await db.Huespedes.FirstOrDefaultAsync(h => h.DocumentoIdentidad == req.DocumentoIdentidad.Trim());
        if (huesped is not null && huesped.IdUsuario is not null)
            throw new ReglaNegocioException("Ese documento ya tiene una cuenta web registrada.", StatusCodes.Status409Conflict);
        huesped ??= new Huesped { DocumentoIdentidad = req.DocumentoIdentidad.Trim() };
        huesped.Nombres = req.Nombres.Trim();
        huesped.Apellidos = req.Apellidos.Trim();
        huesped.Telefono = req.Telefono ?? huesped.Telefono;
        huesped.Nacionalidad = string.IsNullOrWhiteSpace(req.Nacionalidad) ? huesped.Nacionalidad : req.Nacionalidad;
        huesped.Email = email;
        huesped.Usuario = usuario;
        if (huesped.IdHuesped == 0) db.Huespedes.Add(huesped);

        await db.SaveChangesAsync();
        return Respuesta(usuario);
    }

    /// <summary>Devuelve el usuario de la sesión actual (verifica que el token siga siendo válido).</summary>
    [HttpGet("me"), Authorize]
    public async Task<UsuarioSesionDto> Me()
    {
        var u = await db.Usuarios.Include(x => x.Rol).Include(x => x.Huesped).FirstOrDefaultAsync(x => x.IdUsuario == User.IdUsuario());
        if (u is null || !u.Activo) throw new ReglaNegocioException("Sesión inválida.", StatusCodes.Status401Unauthorized);
        return new UsuarioSesionDto(u.IdUsuario, u.Nombre, u.Email, u.Rol.Nombre, u.Huesped?.IdHuesped);
    }

    [HttpPost("cambiar-password"), Authorize]
    public async Task<IActionResult> CambiarPassword(CambiarPasswordRequest req)
    {
        var u = await db.Usuarios.FindAsync(User.IdUsuario()) ?? throw new NoEncontradoException("Usuario no encontrado.");
        if (!BCrypt.Net.BCrypt.Verify(req.PasswordActual, u.PasswordHash))
            throw new ReglaNegocioException("La contraseña actual no es correcta.");
        u.PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.PasswordNueva);
        await db.SaveChangesAsync();
        return NoContent();
    }

    private AuthResponse Respuesta(Usuario u)
    {
        var idHuesped = u.Huesped?.IdHuesped;
        var (token, expira) = jwt.Generar(u, idHuesped);
        return new AuthResponse(token, expira, new UsuarioSesionDto(u.IdUsuario, u.Nombre, u.Email, u.Rol.Nombre, idHuesped));
    }
}

[ApiController, Route("api"), Tags("Usuarios y Roles"), Authorize(Roles = Roles.Administrador)]
public class UsuariosController(HotelDbContext db) : ControllerBase
{
    [HttpGet("roles")]
    public Task<List<RolDto>> Roles_() => db.Roles.OrderBy(r => r.IdRol)
        .Select(r => new RolDto(r.IdRol, r.Nombre, r.Descripcion, r.Usuarios.Count)).ToListAsync();

    [HttpGet("usuarios")]
    public Task<List<UsuarioDto>> Listar([FromQuery] bool incluirHuespedes = false) => db.Usuarios
        .Where(u => incluirHuespedes || u.Rol.Nombre != Domain.Roles.Huesped)
        .OrderBy(u => u.IdRol).ThenBy(u => u.Nombre)
        .Select(u => new UsuarioDto(u.IdUsuario, u.Nombre, u.Email, u.IdRol, u.Rol.Nombre, u.Activo, u.FechaCreacion))
        .ToListAsync();

    [HttpPost("usuarios")]
    public async Task<UsuarioDto> Crear(GuardarUsuarioRequest req)
    {
        if (string.IsNullOrWhiteSpace(req.Password) || req.Password.Length < 6)
            throw new ReglaNegocioException("La contraseña debe tener al menos 6 caracteres.");
        var rol = await db.Roles.FindAsync(req.IdRol) ?? throw new NoEncontradoException("Rol no encontrado.");
        var u = new Usuario
        {
            Nombre = req.Nombre.Trim(), Email = req.Email.Trim().ToLower(), Rol = rol, Activo = req.Activo,
            PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password),
        };
        db.Usuarios.Add(u);
        await db.SaveChangesAsync();
        return new UsuarioDto(u.IdUsuario, u.Nombre, u.Email, rol.IdRol, rol.Nombre, u.Activo, u.FechaCreacion);
    }

    [HttpPut("usuarios/{id:int}")]
    public async Task<UsuarioDto> Editar(int id, GuardarUsuarioRequest req)
    {
        var u = await db.Usuarios.FindAsync(id) ?? throw new NoEncontradoException("Usuario no encontrado.");
        var rol = await db.Roles.FindAsync(req.IdRol) ?? throw new NoEncontradoException("Rol no encontrado.");
        if (id == User.IdUsuario() && (!req.Activo || rol.Nombre != Domain.Roles.Administrador))
            throw new ReglaNegocioException("No puede quitarse a sí mismo el rol de administrador ni desactivarse.");
        u.Nombre = req.Nombre.Trim();
        u.Email = req.Email.Trim().ToLower();
        u.IdRol = rol.IdRol;
        u.Activo = req.Activo;
        if (!string.IsNullOrWhiteSpace(req.Password))
        {
            if (req.Password.Length < 6) throw new ReglaNegocioException("La contraseña debe tener al menos 6 caracteres.");
            u.PasswordHash = BCrypt.Net.BCrypt.HashPassword(req.Password);
        }
        await db.SaveChangesAsync();
        return new UsuarioDto(u.IdUsuario, u.Nombre, u.Email, rol.IdRol, rol.Nombre, u.Activo, u.FechaCreacion);
    }

    /// <summary>Activación / desactivación lógica (no se borran usuarios para conservar la trazabilidad).</summary>
    [HttpPatch("usuarios/{id:int}/activo")]
    public async Task<IActionResult> CambiarActivo(int id, [FromQuery] bool activo)
    {
        if (id == User.IdUsuario()) throw new ReglaNegocioException("No puede desactivar su propia cuenta.");
        var u = await db.Usuarios.FindAsync(id) ?? throw new NoEncontradoException("Usuario no encontrado.");
        u.Activo = activo;
        await db.SaveChangesAsync();
        return NoContent();
    }
}
