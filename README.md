# HotelCore · Sistema Web de Gestión Hotelera

Proyecto de **Programación Web III** (Universidad del Valle, Cochabamba).
Sistema web multipantalla para gestionar reservas, habitaciones, huéspedes, consumos, caja y limpieza, con **sincronización en tiempo real**, **check-in exprés con QR**, **galería de fotos por habitación** y un **portal público para huéspedes**.

| Capa | Tecnología |
|---|---|
| Backend | ASP.NET Core Web API **.NET 10 (LTS)** + Entity Framework Core 10 |
| Base de datos | SQL Server (13 tablas, 3FN, PK/FK/UNIQUE/CHECK) |
| Tiempo real | SignalR (`/hubs/hotel`) |
| Seguridad | JWT + autorización por roles + BCrypt |
| QR y PDF | QRCoder + QuestPDF |
| Frontend | React 19 + Vite + React Router + TanStack Query + Zustand |
| Interfaz | Tailwind CSS 4, Motion (animaciones), Recharts, Lucide, Sonner, cmdk |
| Escáner QR | html5-qrcode (cámara del navegador) |
| Documentación API | OpenAPI + Swagger UI (`http://localhost:5080/swagger`) |

---

## 1. Requisitos

- **.NET 10 SDK**: `dotnet --list-sdks` debe mostrar `10.0.x`.
- **Node.js 20 o superior**.
- **SQL Server** local o **SQL Server LocalDB**, con autenticación de Windows. La configuración incluida usa `(localdb)\MSSQLLocalDB`.
  Si usan otra instancia (por ejemplo `localhost` o `\.\SQLEXPRESS`), cambien la cadena de conexión en `backend/HotelCore.Api/appsettings.json`.

## 2. Cómo ejecutarlo

Se necesitan **dos terminales**:

```powershell
# Terminal 1: API (crea la BD, aplica migraciones y carga los datos de prueba)
cd backend/HotelCore.Api
dotnet run
```

```powershell
# Terminal 2: Frontend
cd frontend
npm install
npm run dev
```

Abrir **http://localhost:5173**.

- `/` es el portal público del huésped.
- `/login` es el acceso del personal.
- La API corre en `http://localhost:5080`, con Swagger en `/swagger`.

### Reiniciar los datos de prueba (antes de presentar)

Los datos de prueba se generan **relativos a la fecha de hoy**: llegadas de hoy, huéspedes alojados, cuartos en limpieza e historial de 7 meses. Para regenerarlos, por ejemplo el día de la defensa:

```powershell
cd backend/HotelCore.Api
dotnet run -- --reset
```

## 3. Cuentas de prueba

| Rol | Correo | Contraseña |
|---|---|---|
| Administrador | admin@hotelcore.com | Admin123! |
| Recepcionista | recepcion@hotelcore.com | Recepcion123! |
| Limpieza | limpieza@hotelcore.com | Limpieza123! |
| Personal de alimentos y bebidas | alimentos@hotelcore.com | Alimentos123! |
| Personal de lavandería | lavanderia@hotelcore.com | Lavanderia123! |
| Personal de transporte | transporte@hotelcore.com | Transporte123! |
| Acomodador de autos | acomodador@hotelcore.com | Acomodador123! |
| Huésped (portal) | huesped@demo.com | Huesped123! |

El login tiene botones para rellenar estas cuentas automáticamente.
**Código QR de prueba:** `HC-DEMO2026QR` (llega hoy a la habitación 202). En *Check-in / Check-out* se puede escribir en la pestaña "Código".

---

## 4. Vistas del personal

| # | Vista | Ruta | Roles |
|---|---|---|---|
| 1 | Inicio de sesión | `/login` | Todos |
| 2 | Dashboard ejecutivo | `/dashboard` | Admin / Recepción |
| 3 | Tablero en tiempo real | `/habitaciones/tablero` | Admin / Recepción |
| 4 | Habitaciones y galería | `/habitaciones/gestion` | Administrador |
| 5 | Reservas (línea de tiempo + lista) | `/reservas` | Admin / Recepción |
| 6 | Nueva reserva (asistente) | `/reservas/nueva` | Admin / Recepción |
| 7 | Check-in QR / Check-out | `/recepcion/operaciones` | Admin / Recepción |
| 8 | Directorio de huéspedes | `/huespedes` | Admin / Recepción |
| 9 | Servicios extra y consumos | `/servicios`, `/consumos` | Admin / Recepción |
| 10 | Caja, pagos y facturación | `/pagos` | Admin / Recepción |
| 11 | Panel de limpieza en vivo | `/limpieza` | Limpieza / Admin |
| 12 | Usuarios, roles y reportes | `/usuarios`, `/reportes` | Administrador |
| 13 | Pedidos por categoría | `/servicios/pedidos` | Personal de cada categoría / Recepción / Admin |

**Portal del huésped** (extra): `/` (portada), `/portal/buscar` (disponibilidad y reserva), `/portal/ingresar` (login y registro), `/portal/mis-reservas` (reservas con QR y PDF) y `/portal/servicios` (pedidos durante una estadía activa).

### Detalles de interfaz

- Modo claro y oscuro (sigue al sistema; se cambia en la barra superior).
- **Ctrl + K**: búsqueda global de reservas, huéspedes y pantallas.
- Indicador **"En vivo"** del WebSocket y campana con la actividad en tiempo real.
- La cola de servicios recibe actualizaciones SignalR sin pulsar un botón; si se pierde la conexión, usa consulta automática de respaldo. El personal especializado solo ve su categoría.
- Las tarjetas del tablero se iluminan cuando otra persona cambia su estado.
- Línea de tiempo tipo Gantt: un clic en un espacio vacío crea la reserva con habitación y fecha precargadas.
- El panel de limpieza está pensado para usarse desde el celular.

## 5. Flujos que conviene mostrar en la defensa

1. **Reserva visual y QR**: *Nueva reserva* → fechas → elegir habitaciones (con carrusel de fotos) → huésped → anticipo → se genera el QR y el comprobante PDF. Efectivo se confirma al registrarlo; QR, tarjeta y transferencia quedan pendientes hasta la revisión de recepción.
2. **Check-in exprés**: *Check-in / Check-out* → escanear o escribir `HC-DEMO2026QR` → "Registrar check-in". La habitación pasa a *Ocupada* en el tablero sin recargar.
3. **Regla de limpieza**: la llegada de la habitación **203** no permite check-in porque el cuarto está *En limpieza*. Con la cuenta de limpieza (en otra ventana o en el celular) marcar "Lista": recepción recibe el aviso y el check-in se habilita solo.
4. **Check-out atómico**: cargar consumos → "Check-out y cobro". En una sola transacción se registra el pago en efectivo, se cierra la reserva, la habitación pasa a *En limpieza* y aparece la tarea en el panel de limpieza. Los pagos electrónicos deben verificarse en Caja antes de cerrar la estadía.
5. **Portal**: reservar como huésped desde `/portal/buscar`. Recepción recibe la notificación "Nueva reserva desde el portal web".
6. **Anti-overbooking**: intentar reservar una habitación ocupada en esas fechas. La API responde **409** con un mensaje claro.
7. **Servicio a la habitación**: desde el portal del huésped, pedir un servicio durante una estadía activa; el personal de servicios lo toma, lo entrega y el cargo pasa a la cuenta de la habitación.
8. **Verificación de pagos**: en *Caja > Por verificar*, comprobar la referencia en la aplicación del banco o terminal externo y confirmar o rechazar. Solo pagos confirmados afectan el saldo, cierre y reportes.

Los métodos QR, tarjeta y transferencia funcionan con verificación manual. La aplicación no se conecta a una pasarela ni valida movimientos bancarios automáticamente; la referencia ingresada sirve para encontrar la operación en el canal externo.

## 6. Estructura

```
backend/HotelCore.Api/
  Domain/          Entidades (14 tablas) y constantes de estados
  Data/            DbContext (restricciones), migraciones y datos de prueba
  Dtos/            Objetos de entrada/salida de la API
  Services/        Reglas de negocio (ReservaService), PDF/QR, mapeos
  Controllers/     Endpoints REST por módulo
  Hubs/            Hub de SignalR
  Infrastructure/  JWT, manejo de errores, notificador en tiempo real, archivos
database/HotelCore.sql   Script SQL generado desde las migraciones
frontend/src/
  pages/           12 vistas + portal/
  components/      Layouts, UI reutilizable, escáner QR, paleta Ctrl+K
  lib/             Cliente API, SignalR, stores, utilidades
```

## 7. Ajustes respecto a la propuesta original

Conviene reflejarlos en el documento:

- **.NET 8 → .NET 10 LTS**: el soporte de .NET 8 terminó en noviembre de 2026.
- **Bootstrap 5 → Tailwind CSS 4** con componentes propios, para lograr una interfaz moderna.
- **Fotos:** se guardan en `wwwroot/uploads` (alternativa local del documento). La demo no depende de una cuenta de Cloudinary; los datos de prueba usan fotos de Unsplash por URL.
- **Estado "Reservada":** no se guarda en la tabla Habitaciones. Se **calcula** a partir de las reservas del día (el tablero muestra "Llega hoy"), así el estado físico nunca contradice las fechas.
- **Anti-overbooking:** también bloquea reservas *Pendientes* y se ejecuta en una transacción **SERIALIZABLE** (control de concurrencia).
- **Códigos QR:** aleatorios y no adivinables (`HC-` + 10 caracteres de un generador criptográfico).
- **Rol Huésped:** ahora tiene su propio **portal web**.
