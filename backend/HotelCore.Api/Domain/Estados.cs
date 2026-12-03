namespace HotelCore.Api.Domain;

/// <summary>Nombres de roles del sistema (coinciden con la tabla Roles).</summary>
public static class Roles
{
    public const string Administrador = "Administrador";
    public const string Recepcionista = "Recepcionista";
    public const string Limpieza = "Limpieza";
    public const string Huesped = "Huesped";
    public const string ServiciosAlimentos = "Personal de alimentos y bebidas";
    public const string ServiciosLavanderia = "Personal de lavandería";
    public const string ServiciosTransporte = "Personal de transporte";
    public const string AcomodadorAutos = "Acomodador de autos";

    public const string Personal = Administrador + "," + Recepcionista;
    public const string PersonalPedidosServicios = Personal + "," + ServiciosAlimentos + "," + ServiciosLavanderia + "," + ServiciosTransporte + "," + AcomodadorAutos;
}

/// <summary>Clasificación operativa del catálogo basada en su icono.</summary>
public static class CategoriasServicio
{
    public const string Alimentos = "Alimentos y bebidas";
    public const string Lavanderia = "Lavandería";
    public const string Transporte = "Transporte";
    public const string Estacionamiento = "Estacionamiento";
    public const string Generales = "Otros servicios";

    public static string DeIcono(string icono) => icono switch
    {
        "coffee" or "utensils" or "glass-water" => Alimentos,
        "shirt" => Lavanderia,
        "plane" => Transporte,
        "car" => Estacionamiento,
        _ => Generales,
    };

    public static string? DeRol(string rol) => rol switch
    {
        Roles.ServiciosAlimentos => Alimentos,
        Roles.ServiciosLavanderia => Lavanderia,
        Roles.ServiciosTransporte => Transporte,
        Roles.AcomodadorAutos => Estacionamiento,
        _ => null,
    };

    public static string[] IconosDe(string categoria) => categoria switch
    {
        Alimentos => ["coffee", "utensils", "glass-water"],
        Lavanderia => ["shirt"],
        Transporte => ["plane"],
        Estacionamiento => ["car"],
        _ => ["sparkles"],
    };

    public static string Grupo(string categoria) => categoria switch
    {
        Alimentos => "alimentos",
        Lavanderia => "lavanderia",
        Transporte => "transporte",
        Estacionamiento => "estacionamiento",
        _ => "generales",
    };
}

/// <summary>
/// Estado físico de la habitación. "Reservada" NO se guarda: se calcula según las
/// reservas del día, así nunca se contradice con las fechas.
/// </summary>
public static class EstadoHabitacion
{
    public const string Disponible = "Disponible";
    public const string Ocupada = "Ocupada";
    public const string EnLimpieza = "En limpieza";
    public const string Mantenimiento = "Mantenimiento";

    public static readonly string[] Todos = [Disponible, Ocupada, EnLimpieza, Mantenimiento];
}

/// <summary>Máquina de estados: Pendiente → Confirmada → En Curso → Finalizada / Cancelada.</summary>
public static class EstadoReserva
{
    public const string Pendiente = "Pendiente";
    public const string Confirmada = "Confirmada";
    public const string EnCurso = "En Curso";
    public const string Finalizada = "Finalizada";
    public const string Cancelada = "Cancelada";

    /// <summary>Estados que bloquean la habitación para otras reservas (anti-overbooking).</summary>
    public static readonly string[] Bloqueantes = [Pendiente, Confirmada, EnCurso];
}

public static class TipoTarea
{
    public const string Limpieza = "Limpieza";
    public const string Mantenimiento = "Mantenimiento";
}

public static class EstadoTarea
{
    public const string Pendiente = "Pendiente";
    public const string EnProceso = "En proceso";
    public const string Completada = "Completada";
}

public static class EstadoSolicitudServicio
{
    public const string Pendiente = "Pendiente";
    public const string EnProceso = "En proceso";
    public const string Entregado = "Entregado";
    public const string Cancelado = "Cancelado";

    public static readonly string[] Todos = [Pendiente, EnProceso, Entregado, Cancelado];
}

public static class ConceptoPago
{
    public const string Anticipo = "Anticipo";
    public const string Parcial = "Pago parcial";
    public const string Liquidacion = "Liquidación";
}

public static class EstadoPago
{
    public const string Pendiente = "Pendiente";
    public const string Confirmado = "Confirmado";
    public const string Rechazado = "Rechazado";
    public const string Expirado = "Expirado";
    public static readonly string[] Todos = [Pendiente, Confirmado, Rechazado, Expirado];
}
