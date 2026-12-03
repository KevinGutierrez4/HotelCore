# QA del proyecto HotelCore

## Alcance

Revisión del portal público, reservas, autenticación, verificación QR y navegación del personal. Se implementaron categorías de servicio, cuentas de personal especializadas y actualización SignalR para la cola de pedidos, conservando la identidad visual existente.

## Cambios aplicados

- El huésped puede registrarse/iniciar sesión, buscar disponibilidad, elegir habitación y confirmar la reserva desde el portal. Al autenticarse durante el proceso vuelve a la búsqueda iniciada.
- El huésped puede abrir **Servicios** desde el portal y crear pedidos para su habitación si tiene una estadía activa. Puede consultar el estado y cancelar pedidos pendientes.
- El **Traslado aeropuerto** se solicita por viaje con fecha/hora y número de pasajeros; se cobra una sola tarifa por traslado. En este servicio no se muestra ni se aplica cantidad de unidades. Los demás servicios conservan su selector de cantidad cuando corresponde.
- Se organizaron los pedidos por **Alimentos y bebidas**, **Lavandería**, **Transporte** y **Estacionamiento**. Cada cuenta especializada ve y atiende solo su categoría; Admin y Recepción supervisan todas las áreas. La cuenta demo de estacionamiento se llama **Acomodador de autos**.
- Se eliminó el rol genérico **Personal de servicios** y su cuenta demo. El sistema conserva ocho roles: Administración, Recepción, Limpieza, Huésped y cuatro áreas de servicios.
- La cola de `/servicios/pedidos` se actualiza al instante mediante SignalR, sin botón manual. El servidor envía los avisos al grupo de la categoría correspondiente; si se pierde SignalR, la pantalla consulta automáticamente cada 20 segundos hasta reconectar.
- Al entregar un pedido, el cargo se registra en la cuenta de la habitación con el precio capturado cuando se pidió. Admin y Recepción pueden supervisar todas las categorías.
- La paleta de comandos no consulta reservas ni huéspedes para los roles de servicios.
- El check-out se bloquea mientras haya pedidos pendientes o en proceso para esa estadía.
- El lector QR procesa una lectura por sesión, detiene la cámara y la libera al desmontar la pantalla. **Nuevo escaneo** permite reiniciar el flujo sin acumular parámetros de historial.
- Si cambia la disponibilidad antes de confirmar una reserva, el portal vuelve a consultar los datos reales.
- Los pagos en efectivo se confirman al registrar; QR, tarjeta y transferencia requieren referencia y quedan pendientes de verificación manual.
- Se agregó la cola **Caja > Por verificar** para confirmar/rechazar. Solo pagos confirmados reducen el saldo, se incluyen en cierres/reportes y confirman una reserva.
- Al registrar, confirmar o rechazar un pago, las sesiones abiertas reciben el evento SignalR para refrescar saldos y cola.
- Los anticipos electrónicos durante la creación de una reserva también quedan pendientes. No se permite cerrar una estadía con un pago electrónico que aún no se haya verificado.
- Los estados y la referencia quedan visibles en historial y estado de cuenta PDF. Se agregó migración que mantiene los pagos históricos existentes como confirmados.

## Hallazgos de QA

| Prioridad | Hallazgo | Estado |
|---|---|---|
| Alta | El lector QR podía mantener la cámara activa e interferir con la navegación después de verificar un código. | Corregido en `QrScanner.jsx` y `Operaciones.jsx`. |
| Alta | El portal no tenía un flujo de pedidos de servicios conectado a una estadía, ni una cola para el personal que debía atenderlos. | Corregido: página de huésped, rol de servicios, cola, estados y registro de consumo al entregar. |
| Media | La misma cola mezclaba pedidos de comida, lavandería, transporte y estacionamiento; todos los empleados veían las mismas solicitudes. | Corregido: filtro de categoría en servidor, roles especializados y validación de área al tomar o cerrar pedidos. |
| Media | La cola requería actualización manual/periódica para mostrar pedidos recientes. | Corregido: eventos SignalR por categoría, indicador de conexión y sondeo automático de respaldo. |
| Media | Los roles de servicio no deben buscar reservas o huéspedes mediante la paleta administrativa. | Corregido: consultas desactivadas para esos roles. |
| Media | La disponibilidad podía quedar desactualizada si otra persona reservaba la última habitación durante la confirmación. | Corregido: se refresca la búsqueda si la API rechaza la reserva. |
| Alta | Todos los métodos de pago reducían el saldo al registrar, incluso si una transacción QR/tarjeta/transferencia no había sido comprobada. | Corregido con estado pendiente, referencia, cola confirmar/rechazar y cálculos de saldo/reportes limitados a confirmados. |
| Media | La pantalla de caja no permitía diferenciar pagos recibidos de operaciones por verificar. | Corregido: estado visible en historial/estado de cuenta; cierre de caja y PDF de ingresos cuentan solo pagos confirmados. |
| Media | El check-out podía cerrar la cuenta con un método electrónico sin verificación externa. | Corregido: check-out pide verificar primero el pago desde Caja. |
| Media | La instancia de servicio MSSQLSERVER12 apunta a un ejecutable inexistente y no inicia. | Para desarrollo se configuró SQL Server LocalDB como alternativa. |
| Baja | URL, proxy, CORS y conexión usan configuración local. | Requiere cambiar valores al desplegar en otro servidor. |
| Baja | Las imágenes del seed dependen de URLs externas. | Requieren conexión a Internet. |

## Verificaciones ejecutadas

- `npm ci`: correcto (160 paquetes).
- `npm run build`: correcto con Vite 8.3.8. Se conserva la advertencia de optimización de algunos bundles mayores a 500 kB.
- `dotnet build`: correcto con .NET 10.0.401, sin advertencias ni errores.
- En esta actualización, `dotnet build --no-restore`: correcto sin advertencias ni errores; `npm run build`: correcto con advertencia existente de chunks mayores a 500 kB.
- La API aplicó `VerificacionPagos` a la base SQL Server LocalDB existente al iniciar. La migración da a los registros previos el estado `Confirmado` y agrega referencia y fecha de confirmación.
- El código de la API verifica método activo y referencia para pagos no monetarios, impide superar saldo incluyendo montos pendientes y vuelve a comprobar saldo antes de confirmar. La cola tiene operaciones autenticadas para confirmar y rechazar.
- En una base LocalDB descartable creada y eliminada durante QA, se comprobó de punta a punta: QR pendiente/rechazado deja intacto el saldo; al confirmar genera `REC-*` y reduce el saldo; el efectivo queda confirmado al registrarlo.
- El flujo de pago bancario no se pudo validar contra movimientos reales: el proyecto no tiene credenciales ni integración con proveedor de pagos. La confirmación se realiza manualmente por personal después de comprobar la referencia fuera del sistema.
- API con SQL Server LocalDB: inició, aplicó migraciones y respondió correctamente. Se confirmó el catálogo de 18 habitaciones.
- Flujo integrado con una base descartable: el huésped inició sesión, creó un pedido de desayuno para la habitación 306; el empleado de alimentos lo tomó y marcó entregado; el huésped vio el estado actualizado y el consumo de Bs 35 fue añadido a la cuenta. La base descartable se eliminó al terminar.
- Prueba de categorías en HotelCore: Alimentos y bebidas vio el pedido de desayuno; Lavandería solo vio el de lavandería; Admin/Recepción pueden supervisar todas las categorías. Un intento de tomar un pedido de otra categoría recibió HTTP 403. Los pedidos de prueba se cancelaron al terminar.
- Prueba SignalR con dos sesiones: la sesión de Alimentos recibió el evento de desayuno y la sesión de Lavandería recibió cero eventos. Los dos clientes se conectaron al hub como esperaban y los pedidos temporales se cancelaron después.
- El rol **Acomodador de autos** inició sesión con la cuenta renombrada, vio una solicitud de estacionamiento en la categoría correcta y la cuenta demo anterior dejó de aceptar credenciales. El pedido de comprobación se canceló al terminar.
- La API confirmó ocho roles, rechazó el inicio de sesión de servicios@hotelcore.com y aceptó las cuatro cuentas especializadas.
- Cuentas de demostración por área: `alimentos@hotelcore.com` / `Alimentos123!`, `lavanderia@hotelcore.com` / `Lavanderia123!`, `transporte@hotelcore.com` / `Transporte123!`, `acomodador@hotelcore.com` / `Acomodador123!`.

## Recorrido manual recomendado

1. Iniciar la API desde `backend/HotelCore.Api` con `dotnet run` y el frontend desde `frontend` con `npm run dev`; abrir `http://localhost:5173`.
2. Entrar como huésped con `huesped@demo.com` / `Huesped123!`. Abrir **Servicios**, elegir un ítem y enviar el pedido. Para Traslado aeropuerto, indicar fecha/hora y pasajeros en lugar de cantidad.
3. Abrir otra sesión con la cuenta del área adecuada; por ejemplo `alimentos@hotelcore.com` / `Alimentos123!`. La solicitud aparecerá automáticamente en **Pedidos por categoría**.
4. Volver a la sesión del huésped y confirmar el estado **Entregado**. El precio se añade a la cuenta al entregar.
5. Para el flujo de reservas, abrir **Reservar**, escoger fechas y habitación y confirmar. Revisar QR y comprobante en **Mis reservas**.
6. Para el flujo del personal de recepción, validar el QR demo `HC-DEMO2026QR` y cambiar a otra sección. La prueba de cámara física necesita permiso del navegador y localhost o HTTPS.

Los pedidos de servicios aparecen al huésped solo durante una estadía activa. Recepción y Administración ven todas las categorías; las cuentas especializadas solo ven las suyas.
