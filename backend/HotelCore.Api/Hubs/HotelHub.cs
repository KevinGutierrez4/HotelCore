using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.SignalR;
using System.Security.Claims;
using HotelCore.Api.Domain;

namespace HotelCore.Api.Hubs;

/// <summary>
/// Hub de tiempo real (/hubs/hotel). El servidor emite:
/// HabitacionActualizada, NuevaTareaLimpieza, TareaActualizada, ReservaActualizada, PagoRegistrado.
/// </summary>
[Authorize]
public class HotelHub : Hub
{
    public override async Task OnConnectedAsync()
    {
        var usuario = Context.User;
        var rol = usuario?.FindFirst(ClaimTypes.Role)?.Value;
        var categoria = CategoriasServicio.DeRol(rol ?? "");
        if (categoria is not null)
            await Groups.AddToGroupAsync(Context.ConnectionId, $"servicios:{CategoriasServicio.Grupo(categoria)}");
        else if (usuario?.IsInRole(Roles.Administrador) == true ||
                 usuario?.IsInRole(Roles.Recepcionista) == true)
            await Groups.AddToGroupAsync(Context.ConnectionId, "servicios:todas");

        await base.OnConnectedAsync();
    }
}
