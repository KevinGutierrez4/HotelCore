using HotelCore.Api.Domain;
using Microsoft.EntityFrameworkCore;
using HotelCore.Api.Infrastructure;

namespace HotelCore.Api.Data;

/// <summary>
/// Carga datos de demostración (solo si la BD está vacía). Las fechas se generan relativas a HOY,
/// así la demo siempre tiene huéspedes alojados, llegadas del día, cuartos en limpieza e historial.
/// </summary>
public static class DbSeeder
{
    private static string Foto(string id) => $"https://images.unsplash.com/{id}?auto=format&fit=crop&w=1200&q=80";

    public static async Task SembrarAsync(HotelDbContext db)
    {
        if (await db.Roles.AnyAsync())
        {
            await AsegurarDemoServiciosAsync(db);
            return;
        }
        var rnd = new Random(2026);
        var hoy = DateOnly.FromDateTime(DateTime.Now);

        // ── Roles y usuarios ──
        var rAdmin = new Rol { Nombre = Roles.Administrador, Descripcion = "Acceso total: configuración, personal y reportes" };
        var rRecep = new Rol { Nombre = Roles.Recepcionista, Descripcion = "Reservas, check-in/out, consumos y caja" };
        var rLimp = new Rol { Nombre = Roles.Limpieza, Descripcion = "Panel de limpieza y mantenimiento" };
        var rHues = new Rol { Nombre = Roles.Huesped, Descripcion = "Cuenta web del portal de huéspedes" };
        db.Roles.AddRange(rAdmin, rRecep, rLimp, rHues);

        static string H(string p) => BCrypt.Net.BCrypt.HashPassword(p);
        var admin = new Usuario { Nombre = "Administrador General", Email = "admin@hotelcore.com", PasswordHash = H("Admin123!"), Rol = rAdmin };
        var recep = new Usuario { Nombre = "Lucía Fernández", Email = "recepcion@hotelcore.com", PasswordHash = H("Recepcion123!"), Rol = rRecep };
        var recep2 = new Usuario { Nombre = "Marco Rojas", Email = "marco@hotelcore.com", PasswordHash = H("Recepcion123!"), Rol = rRecep };
        var limp = new Usuario { Nombre = "Rosa Quispe", Email = "limpieza@hotelcore.com", PasswordHash = H("Limpieza123!"), Rol = rLimp };
        var limp2 = new Usuario { Nombre = "Juan Mamani", Email = "juan.limpieza@hotelcore.com", PasswordHash = H("Limpieza123!"), Rol = rLimp };
        var uDemo = new Usuario { Nombre = "Ana Torrez", Email = "huesped@demo.com", PasswordHash = H("Huesped123!"), Rol = rHues };
        db.Usuarios.AddRange(admin, recep, recep2, limp, limp2, uDemo);

        // ── Tipos y habitaciones ──
        var simple = new TipoHabitacion { Nombre = "Simple", CapacidadMaxima = 1, TarifaBase = 180, Descripcion = "Habitación individual con cama de 1.5 plazas, escritorio de trabajo, Wi-Fi y baño privado." };
        var doble = new TipoHabitacion { Nombre = "Doble", CapacidadMaxima = 2, TarifaBase = 280, Descripcion = "Dos camas individuales, TV 43\", Wi-Fi de alta velocidad y baño privado con ducha." };
        var matri = new TipoHabitacion { Nombre = "Matrimonial", CapacidadMaxima = 2, TarifaBase = 320, Descripcion = "Cama king size, vista a la ciudad, frigobar, aire acondicionado y amenities premium." };
        var suite = new TipoHabitacion { Nombre = "Suite", CapacidadMaxima = 4, TarifaBase = 550, Descripcion = "Suite con sala de estar, cama king, sofá cama, jacuzzi y vista panorámica al Tunari." };
        db.TiposHabitacion.AddRange(simple, doble, matri, suite);

        var galerias = new Dictionary<TipoHabitacion, string[]>
        {
            [simple] = ["photo-1631049307264-da0ec9d70304", "photo-1595576508898-0ad5c879a061", "photo-1505693416388-ac5ce068fe85"],
            [doble] = ["photo-1590490360182-c33d57733427", "photo-1566665797739-1674de7a421a", "photo-1540518614846-7eded433c457"],
            [matri] = ["photo-1611892440504-42a792e24d32", "photo-1582719478250-c89cae4dc85b", "photo-1618773928121-c32242e63f39"],
            [suite] = ["photo-1578683010236-d716f9a3f461", "photo-1584132967334-10e028bd69f7", "photo-1591088398332-8a7791972843"],
        };
        var descFotos = new[] { "Vista general", "Detalle de la cama", "Baño y amenities" };

        var plan = new (string nro, int piso, TipoHabitacion tipo)[]
        {
            ("101", 1, simple), ("102", 1, simple), ("103", 1, doble), ("104", 1, doble), ("105", 1, matri), ("106", 1, simple),
            ("201", 2, doble), ("202", 2, matri), ("203", 2, matri), ("204", 2, doble), ("205", 2, simple), ("206", 2, matri),
            ("301", 3, suite), ("302", 3, matri), ("303", 3, suite), ("304", 3, doble), ("305", 3, matri), ("306", 3, suite),
        };
        var habs = plan.Select(p => new Habitacion
        {
            NroHabitacion = p.nro, Piso = p.piso, Tipo = p.tipo,
            Fotos = galerias[p.tipo].Select((id, i) => new FotoHabitacion { UrlImagen = Foto(id), EsPrincipal = i == 0, Descripcion = descFotos[i] }).ToList(),
        }).ToList();
        db.Habitaciones.AddRange(habs);

        // ── Servicios y métodos de pago ──
        var servicios = new List<ServicioAdicional>
        {
            new() { Nombre = "Desayuno buffet", PrecioUnitario = 35, Icono = "coffee", Descripcion = "Buffet continental de 7:00 a 10:00" },
            new() { Nombre = "Lavandería", PrecioUnitario = 40, Icono = "shirt", Descripcion = "Lavado y planchado por bolsa (hasta 5 kg)" },
            new() { Nombre = "Parqueo", PrecioUnitario = 20, Icono = "car", Descripcion = "Estacionamiento cubierto por día" },
            new() { Nombre = "Frigobar", PrecioUnitario = 15, Icono = "glass-water", Descripcion = "Bebidas y snacks del minibar" },
            new() { Nombre = "Room service", PrecioUnitario = 45, Icono = "utensils", Descripcion = "Platos a la habitación 24 h" },
            new() { Nombre = "Traslado aeropuerto", PrecioUnitario = 80, Icono = "plane", Descripcion = "Aeropuerto Jorge Wilstermann ↔ hotel" },
        };
        db.ServiciosAdicionales.AddRange(servicios);

        var metodos = new List<MetodoPago>
        {
            new() { Nombre = "Efectivo" }, new() { Nombre = "QR Simple" },
            new() { Nombre = "Tarjeta de Débito/Crédito" }, new() { Nombre = "Transferencia" },
        };
        db.MetodosPago.AddRange(metodos);

        // ── Huéspedes ──
        var datos = new (string doc, string nom, string ape, string nac, string tel)[]
        {
            ("7845123", "Carlos", "Gutiérrez Vargas", "Boliviana", "70712345"), ("6532147", "María", "López Rocha", "Boliviana", "71234567"),
            ("5521478", "Jorge", "Mendoza Arce", "Boliviana", "72345678"), ("8874512", "Valeria", "Rojas Soliz", "Boliviana", "73456789"),
            ("PE4512367", "Diego", "Salazar Ríos", "Peruana", "+51987654321"), ("AR3321456", "Sofía", "Martínez Paz", "Argentina", "+5491145678901"),
            ("9632587", "Andrés", "Choque Flores", "Boliviana", "74567890"), ("4125896", "Camila", "Vargas Ortiz", "Boliviana", "75678901"),
            ("CL2214578", "Matías", "González Silva", "Chilena", "+56987654321"), ("7412589", "Daniela", "Céspedes Ugarte", "Boliviana", "76789012"),
            ("BR9987451", "Lucas", "Oliveira Santos", "Brasileña", "+5511987654321"), ("3698521", "Gabriela", "Paredes Luna", "Boliviana", "77890123"),
            ("5874123", "Fernando", "Terrazas Vaca", "Boliviana", "78901234"), ("US5541239", "Emily", "Johnson", "Estadounidense", "+14155550123"),
        };
        var huespedes = datos.Select(d => new Huesped
        {
            DocumentoIdentidad = d.doc, Nombres = d.nom, Apellidos = d.ape, Nacionalidad = d.nac, Telefono = d.tel,
            Email = $"{d.nom.ToLower()}.{d.ape.Split(' ')[0].ToLower().Replace("á", "a").Replace("é", "e").Replace("í", "i").Replace("ó", "o").Replace("ú", "u")}@correo.com",
            FechaRegistro = DateTime.Now.AddDays(-rnd.Next(30, 240)),
        }).ToList();
        var demo = new Huesped { DocumentoIdentidad = "6987412", Nombres = "Ana", Apellidos = "Torrez Villarroel", Telefono = "79876543", Email = "huesped@demo.com", Usuario = uDemo, FechaRegistro = DateTime.Now.AddDays(-120) };
        huespedes.Add(demo);
        db.Huespedes.AddRange(huespedes);
        await db.SaveChangesAsync();

        // ── Reservas ──
        var reservas = new List<Reserva>();
        var tareas = new List<LimpiezaMantenimiento>();
        var usados = new HashSet<string>();
        string Codigo() { string c; do c = HotelCore.Api.Infrastructure.CodigoSeguro.Nuevo(); while (!usados.Add(c)); return c; }
        Huesped AlAzar() => huespedes[rnd.Next(huespedes.Count - 1)];

        Reserva Nueva(Habitacion h, Huesped hu, DateOnly ent, DateOnly sal, string estado, Usuario? por = null, string origen = "Recepción")
        {
            var r = new Reserva
            {
                Huesped = hu, Usuario = por ?? (rnd.Next(2) == 0 ? recep : recep2), FechaEntrada = ent, FechaSalida = sal, Estado = estado,
                CodigoQR = Codigo(), Origen = origen, CantidadHuespedes = Math.Max(1, rnd.Next(1, h.Tipo.CapacidadMaxima + 1)),
                FechaCreacion = ent.ToDateTime(new TimeOnly(10, 0)).AddDays(-rnd.Next(2, 25)),
                Detalles = [new DetalleReserva { Habitacion = h, TarifaAcordada = h.Tipo.TarifaBase }],
            };
            r.TotalEstimado = h.Tipo.TarifaBase * r.Noches;
            reservas.Add(r);
            return r;
        }

        void Consumos(Reserva r, DateOnly hasta)
        {
            var n = rnd.Next(0, 4);
            for (var i = 0; i < n; i++)
            {
                var s = servicios[rnd.Next(servicios.Count)];
                var cant = rnd.Next(1, 3);
                var dia = r.FechaEntrada.AddDays(rnd.Next(0, Math.Max(1, hasta.DayNumber - r.FechaEntrada.DayNumber)));
                r.Consumos.Add(new Consumo { Servicio = s, Cantidad = cant, PrecioUnitario = s.PrecioUnitario, Subtotal = s.PrecioUnitario * cant, Fecha = dia.ToDateTime(new TimeOnly(rnd.Next(8, 22), rnd.Next(0, 60))) });
            }
        }

        void Pagar(Reserva r, decimal monto, string concepto, DateTime fecha) =>
            r.Pagos.Add(new Pago { MetodoPago = metodos[rnd.Next(metodos.Count)], Monto = monto, Concepto = concepto, Fecha = fecha, FechaConfirmacion = fecha, Estado = EstadoPago.Confirmado, NroComprobante = "TMP-" + Guid.NewGuid().ToString("N")[..20] });

        decimal Total(Reserva r) => r.TotalEstimado + r.Consumos.Sum(c => c.Subtotal);

        // Historial (últimos ~7 meses): estadías sin solapamiento por habitación
        foreach (var h in habs)
        {
            var cursor = hoy.AddDays(-210 + rnd.Next(0, 6));
            var limite = hoy.AddDays(-6);
            while (true)
            {
                cursor = cursor.AddDays(rnd.Next(1, 7));
                var noches = rnd.Next(1, 5);
                if (cursor.AddDays(noches) > limite) break;
                if (h.NroHabitacion == "305" && cursor < hoy.AddDays(-41) && hoy.AddDays(-46) < cursor.AddDays(noches))
                { cursor = hoy.AddDays(-41); continue; } // deja libre la estadía pasada de la huésped demo
                var cancelada = rnd.NextDouble() < 0.07;
                var r = Nueva(h, AlAzar(), cursor, cursor.AddDays(noches), cancelada ? EstadoReserva.Cancelada : EstadoReserva.Finalizada,
                    origen: rnd.NextDouble() < 0.25 ? "Portal web" : "Recepción");
                if (!cancelada)
                {
                    Consumos(r, r.FechaSalida);
                    r.FechaCheckIn = r.FechaEntrada.ToDateTime(new TimeOnly(14, rnd.Next(0, 59)));
                    r.FechaCheckOut = r.FechaSalida.ToDateTime(new TimeOnly(11, rnd.Next(0, 59)));
                    if (rnd.NextDouble() < 0.4)
                    {
                        var ant = Math.Round(r.TotalEstimado * 0.3m, 2);
                        Pagar(r, ant, ConceptoPago.Anticipo, r.FechaCreacion);
                        Pagar(r, Total(r) - ant, ConceptoPago.Liquidacion, r.FechaCheckOut.Value);
                    }
                    else Pagar(r, Total(r), ConceptoPago.Liquidacion, r.FechaCheckOut.Value);
                }
                cursor = cursor.AddDays(noches);
            }
        }

        // Situación actual (relativa a hoy)
        for (var i = 0; i < habs.Count; i++)
        {
            var h = habs[i];
            switch (i)
            {
                case <= 6: // huéspedes alojados (En Curso)
                {
                    var ent = hoy.AddDays(-(1 + i % 3));
                    var sal = i == 0 || i == 4 ? hoy : hoy.AddDays(1 + i % 4); // 2 salidas previstas hoy
                    var r = Nueva(h, huespedes[i % 14], ent, sal, EstadoReserva.EnCurso);
                    r.FechaCheckIn = ent.ToDateTime(new TimeOnly(14, 30));
                    Consumos(r, hoy);
                    if (i % 2 == 0) Pagar(r, Math.Round(r.TotalEstimado * 0.5m, 2), ConceptoPago.Anticipo, r.FechaCreacion);
                    h.Estado = EstadoHabitacion.Ocupada;
                    break;
                }
                case 7 or 8 or 9: // llegadas de hoy
                {
                    var r = Nueva(h, huespedes[i % 14], hoy, hoy.AddDays(2 + i % 2), i == 9 ? EstadoReserva.Pendiente : EstadoReserva.Confirmada);
                    if (i != 9) Pagar(r, Math.Round(r.TotalEstimado * 0.3m, 2), ConceptoPago.Anticipo, r.FechaCreacion);
                    if (i == 7) r.CodigoQR = "HC-DEMO2026QR"; // código fijo para probar el escáner
                    if (i == 8) // llega hoy pero el cuarto aún está en limpieza → demuestra la regla
                    {
                        h.Estado = EstadoHabitacion.EnLimpieza;
                        tareas.Add(new LimpiezaMantenimiento { Habitacion = h, Prioridad = "Alta", Observaciones = "Check-out de la mañana · llegada hoy", FechaCreacion = DateTime.Now.AddHours(-2) });
                    }
                    break;
                }
                case 10 or 11: // salieron hoy → en limpieza
                {
                    var r = Nueva(h, huespedes[i % 14], hoy.AddDays(-2), hoy, EstadoReserva.Finalizada);
                    r.FechaCheckIn = hoy.AddDays(-2).ToDateTime(new TimeOnly(15, 0));
                    r.FechaCheckOut = DateTime.Now.AddHours(-1 - i % 2);
                    Consumos(r, hoy);
                    Pagar(r, Total(r), ConceptoPago.Liquidacion, r.FechaCheckOut.Value);
                    h.Estado = EstadoHabitacion.EnLimpieza;
                    tareas.Add(new LimpiezaMantenimiento
                    {
                        Habitacion = h, Usuario = i == 10 ? limp : null, Estado = i == 10 ? EstadoTarea.EnProceso : EstadoTarea.Pendiente,
                        FechaInicio = i == 10 ? DateTime.Now.AddMinutes(-25) : null, Observaciones = $"Check-out de {r.Huesped.NombreCompleto}", FechaCreacion = r.FechaCheckOut.Value,
                    });
                    break;
                }
                case 12: // mantenimiento
                    h.Estado = EstadoHabitacion.Mantenimiento;
                    h.Observaciones = "Fuga en la grifería del jacuzzi";
                    tareas.Add(new LimpiezaMantenimiento { Habitacion = h, TipoTarea = TipoTarea.Mantenimiento, Usuario = limp2, Estado = EstadoTarea.EnProceso, Prioridad = "Alta", FechaInicio = DateTime.Now.AddHours(-3), Observaciones = "Fuga en la grifería del jacuzzi", FechaCreacion = DateTime.Now.AddHours(-5) });
                    break;
                default: // libres con reservas futuras
                {
                    var ent = hoy.AddDays(2 + i % 5);
                    var r = Nueva(h, huespedes[i % 14], ent, ent.AddDays(2 + i % 3), i % 2 == 0 ? EstadoReserva.Confirmada : EstadoReserva.Pendiente, origen: i % 3 == 0 ? "Portal web" : "Recepción");
                    if (r.Estado == EstadoReserva.Confirmada) Pagar(r, Math.Round(r.TotalEstimado * 0.3m, 2), ConceptoPago.Anticipo, r.FechaCreacion);
                    break;
                }
            }
        }

        // Tareas completadas de hoy (historial del panel de limpieza)
        foreach (var h in habs.Skip(13).Take(3))
            tareas.Add(new LimpiezaMantenimiento { Habitacion = h, Usuario = limp, Estado = EstadoTarea.Completada, FechaCreacion = DateTime.Now.AddHours(-6), FechaInicio = DateTime.Now.AddHours(-5), FechaFin = DateTime.Now.AddHours(-4.5), Observaciones = "Limpieza de rutina" });

        // Reservas de la huésped demo (portal)
        var hd = habs.First(h => h.NroHabitacion == "305");
        var pasada = Nueva(hd, demo, hoy.AddDays(-45), hoy.AddDays(-42), EstadoReserva.Finalizada, uDemo, "Portal web");
        pasada.FechaCheckIn = pasada.FechaEntrada.ToDateTime(new TimeOnly(15, 0));
        pasada.FechaCheckOut = pasada.FechaSalida.ToDateTime(new TimeOnly(11, 0));
        Pagar(pasada, Total(pasada), ConceptoPago.Liquidacion, pasada.FechaCheckOut.Value);
        var hf = habs.First(h => h.NroHabitacion == "306");
        var futura = Nueva(hf, demo, hoy.AddDays(12), hoy.AddDays(15), EstadoReserva.Confirmada, uDemo, "Portal web");
        futura.CantidadHuespedes = 2;
        Pagar(futura, Math.Round(futura.TotalEstimado * 0.3m, 2), ConceptoPago.Anticipo, DateTime.Now.AddDays(-3));
        var actualDemo = Nueva(hf, demo, hoy.AddDays(-1), hoy.AddDays(2), EstadoReserva.EnCurso, uDemo, "Portal web");
        actualDemo.CantidadHuespedes = 1;
        actualDemo.FechaCheckIn = DateTime.Now.AddHours(-2);
        hf.Estado = EstadoHabitacion.Ocupada;

        db.Reservas.AddRange(reservas);
        db.LimpiezaMantenimiento.AddRange(tareas);
        await db.SaveChangesAsync();

        // Números de comprobante correlativos
        foreach (var p in await db.Pagos.OrderBy(p => p.Fecha).ToListAsync())
            p.NroComprobante = $"REC-{p.IdPago:D6}";
        await db.SaveChangesAsync();
        await AsegurarPersonalPorCategoriaAsync(db);
    }

    /// <summary>Actualiza una base demo ya creada para habilitar las categorías de pedidos.</summary>
    private static async Task AsegurarDemoServiciosAsync(HotelDbContext db)
    {
        await EliminarRolCoordinacionServiciosAsync(db);
        await AsegurarPersonalPorCategoriaAsync(db);

        var huesped = await db.Huespedes.FirstOrDefaultAsync(h => h.Email == "huesped@demo.com");
        if (huesped is null || await db.Reservas.AnyAsync(r => r.IdHuesped == huesped.IdHuesped && r.Estado == EstadoReserva.EnCurso)) return;

        var hoy = DateOnly.FromDateTime(DateTime.Now);
        var salida = hoy.AddDays(3);
        var habitaciones = await db.Habitaciones.Include(h => h.Tipo).Where(h => h.Estado == EstadoHabitacion.Disponible)
            .OrderBy(h => h.NroHabitacion).ToListAsync();
        foreach (var h in habitaciones)
        {
            var ocupadaEnFechas = await db.DetallesReserva.AnyAsync(d => d.IdHabitacion == h.IdHabitacion &&
                EstadoReserva.Bloqueantes.Contains(d.Reserva.Estado) && d.Reserva.FechaEntrada < salida && hoy < d.Reserva.FechaSalida);
            if (ocupadaEnFechas) continue;

            string codigo;
            do codigo = CodigoSeguro.Nuevo(); while (await db.Reservas.AnyAsync(r => r.CodigoQR == codigo));
            var r = new Reserva
            {
                Huesped = huesped, IdUsuario = huesped.IdUsuario, FechaEntrada = hoy, FechaSalida = salida,
                Estado = EstadoReserva.EnCurso, CodigoQR = codigo, Origen = "Portal web", CantidadHuespedes = 1,
                FechaCheckIn = DateTime.Now.AddHours(-2), TotalEstimado = h.Tipo.TarifaBase * 3,
                Detalles = [new DetalleReserva { Habitacion = h, TarifaAcordada = h.Tipo.TarifaBase }],
            };
            h.Estado = EstadoHabitacion.Ocupada;
            db.Reservas.Add(r);
            await db.SaveChangesAsync();
            return;
        }
    }

    private static async Task EliminarRolCoordinacionServiciosAsync(HotelDbContext db)
    {
        var rol = await db.Roles.FirstOrDefaultAsync(r => r.Nombre == "Personal de servicios");
        var usuarios = await db.Usuarios
            .Where(u => u.Email == "servicios@hotelcore.com" || (rol != null && u.IdRol == rol.IdRol))
            .ToListAsync();
        if (usuarios.Count > 0)
        {
            var ids = usuarios.Select(u => u.IdUsuario).ToArray();
            var asignadas = await db.SolicitudesServicios
                .Where(s => s.IdUsuarioAsignado != null && ids.Contains(s.IdUsuarioAsignado.Value))
                .ToListAsync();
            foreach (var solicitud in asignadas)
            {
                solicitud.IdUsuarioAsignado = null;
                if (solicitud.Estado == EstadoSolicitudServicio.EnProceso)
                {
                    solicitud.Estado = EstadoSolicitudServicio.Pendiente;
                    solicitud.FechaInicio = null;
                }
            }
            db.Usuarios.RemoveRange(usuarios);
            await db.SaveChangesAsync();
        }
        if (rol is not null)
        {
            db.Roles.Remove(rol);
            await db.SaveChangesAsync();
        }
    }

    private static async Task AsegurarPersonalPorCategoriaAsync(HotelDbContext db)
    {
        var rolAnterior = await db.Roles.FirstOrDefaultAsync(r => r.Nombre == "Personal de servicios generales");
        var rolAcomodador = await db.Roles.FirstOrDefaultAsync(r => r.Nombre == Roles.AcomodadorAutos);
        if (rolAnterior is not null && rolAcomodador is null)
        {
            rolAnterior.Nombre = Roles.AcomodadorAutos;
            rolAnterior.Descripcion = "Gestiona las solicitudes de estacionamiento de los huéspedes";
            rolAcomodador = rolAnterior;
            await db.SaveChangesAsync();
        }

        var cuentaAnterior = await db.Usuarios.Include(u => u.Rol).FirstOrDefaultAsync(u => u.Email == "generales@hotelcore.com");
        var cuentaAcomodador = await db.Usuarios.FirstOrDefaultAsync(u => u.Email == "acomodador@hotelcore.com");
        if (cuentaAnterior is not null && cuentaAcomodador is null && rolAcomodador is not null)
        {
            cuentaAnterior.Email = "acomodador@hotelcore.com";
            cuentaAnterior.Nombre = "Acomodador de autos";
            cuentaAnterior.IdRol = rolAcomodador.IdRol;
            cuentaAnterior.PasswordHash = BCrypt.Net.BCrypt.HashPassword("Acomodador123!");
            await db.SaveChangesAsync();
        }

        var personal = new[]
        {
            (Rol: Roles.ServiciosAlimentos, Nombre: "Personal de Alimentos y Bebidas", Email: "alimentos@hotelcore.com", Password: "Alimentos123!"),
            (Rol: Roles.ServiciosLavanderia, Nombre: "Personal de Lavandería", Email: "lavanderia@hotelcore.com", Password: "Lavanderia123!"),
            (Rol: Roles.ServiciosTransporte, Nombre: "Personal de Transporte", Email: "transporte@hotelcore.com", Password: "Transporte123!"),
            (Rol: Roles.AcomodadorAutos, Nombre: "Acomodador de autos", Email: "acomodador@hotelcore.com", Password: "Acomodador123!"),
        };
        foreach (var item in personal)
        {
            var rol = await db.Roles.FirstOrDefaultAsync(r => r.Nombre == item.Rol);
            if (rol is null)
            {
                rol = new Rol { Nombre = item.Rol, Descripcion = $"Atiende pedidos de la categoría {CategoriasServicio.DeRol(item.Rol)}" };
                db.Roles.Add(rol);
                await db.SaveChangesAsync();
            }
            if (!await db.Usuarios.AnyAsync(u => u.Email == item.Email))
            {
                db.Usuarios.Add(new Usuario
                {
                    Nombre = item.Nombre, Email = item.Email, Rol = rol,
                    PasswordHash = BCrypt.Net.BCrypt.HashPassword(item.Password),
                });
                await db.SaveChangesAsync();
            }
        }
    }
}
