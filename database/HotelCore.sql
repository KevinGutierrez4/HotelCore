IF OBJECT_ID(N'[__EFMigrationsHistory]') IS NULL
BEGIN
    CREATE TABLE [__EFMigrationsHistory] (
        [MigrationId] nvarchar(150) NOT NULL,
        [ProductVersion] nvarchar(32) NOT NULL,
        CONSTRAINT [PK___EFMigrationsHistory] PRIMARY KEY ([MigrationId])
    );
END;
GO

BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE TABLE [MetodosPago] (
        [IdMetodoPago] int NOT NULL IDENTITY,
        [Nombre] nvarchar(200) NOT NULL,
        [Activo] bit NOT NULL,
        CONSTRAINT [PK_MetodosPago] PRIMARY KEY ([IdMetodoPago])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE TABLE [Roles] (
        [IdRol] int NOT NULL IDENTITY,
        [Nombre] nvarchar(50) NOT NULL,
        [Descripcion] nvarchar(200) NULL,
        CONSTRAINT [PK_Roles] PRIMARY KEY ([IdRol])
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE TABLE [ServiciosAdicionales] (
        [IdServicio] int NOT NULL IDENTITY,
        [Nombre] nvarchar(200) NOT NULL,
        [Descripcion] nvarchar(200) NULL,
        [PrecioUnitario] decimal(12,2) NOT NULL,
        [Icono] nvarchar(200) NOT NULL,
        [Activo] bit NOT NULL,
        CONSTRAINT [PK_ServiciosAdicionales] PRIMARY KEY ([IdServicio]),
        CONSTRAINT [CK_Servicio_Precio] CHECK ([PrecioUnitario] > 0)
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE TABLE [TiposHabitacion] (
        [IdTipo] int NOT NULL IDENTITY,
        [Nombre] nvarchar(200) NOT NULL,
        [Descripcion] nvarchar(500) NULL,
        [CapacidadMaxima] int NOT NULL,
        [TarifaBase] decimal(12,2) NOT NULL,
        CONSTRAINT [PK_TiposHabitacion] PRIMARY KEY ([IdTipo]),
        CONSTRAINT [CK_Tipo_Capacidad] CHECK ([CapacidadMaxima] > 0),
        CONSTRAINT [CK_Tipo_Tarifa] CHECK ([TarifaBase] > 0)
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE TABLE [Usuarios] (
        [IdUsuario] int NOT NULL IDENTITY,
        [IdRol] int NOT NULL,
        [Nombre] nvarchar(200) NOT NULL,
        [Email] nvarchar(150) NOT NULL,
        [PasswordHash] nvarchar(100) NOT NULL,
        [Activo] bit NOT NULL,
        [FechaCreacion] datetime2 NOT NULL,
        CONSTRAINT [PK_Usuarios] PRIMARY KEY ([IdUsuario]),
        CONSTRAINT [FK_Usuarios_Roles_IdRol] FOREIGN KEY ([IdRol]) REFERENCES [Roles] ([IdRol]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE TABLE [Habitaciones] (
        [IdHabitacion] int NOT NULL IDENTITY,
        [IdTipo] int NOT NULL,
        [NroHabitacion] nvarchar(10) NOT NULL,
        [Piso] int NOT NULL,
        [Estado] nvarchar(20) NOT NULL,
        [Observaciones] nvarchar(200) NULL,
        CONSTRAINT [PK_Habitaciones] PRIMARY KEY ([IdHabitacion]),
        CONSTRAINT [CK_Habitacion_Estado] CHECK ([Estado] IN ('Disponible','Ocupada','En limpieza','Mantenimiento')),
        CONSTRAINT [FK_Habitaciones_TiposHabitacion_IdTipo] FOREIGN KEY ([IdTipo]) REFERENCES [TiposHabitacion] ([IdTipo]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE TABLE [Huespedes] (
        [IdHuesped] int NOT NULL IDENTITY,
        [IdUsuario] int NULL,
        [DocumentoIdentidad] nvarchar(30) NOT NULL,
        [Nombres] nvarchar(200) NOT NULL,
        [Apellidos] nvarchar(200) NOT NULL,
        [Telefono] nvarchar(200) NULL,
        [Email] nvarchar(200) NULL,
        [Nacionalidad] nvarchar(200) NOT NULL,
        [FechaRegistro] datetime2 NOT NULL,
        CONSTRAINT [PK_Huespedes] PRIMARY KEY ([IdHuesped]),
        CONSTRAINT [FK_Huespedes_Usuarios_IdUsuario] FOREIGN KEY ([IdUsuario]) REFERENCES [Usuarios] ([IdUsuario]) ON DELETE SET NULL
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE TABLE [FotosHabitacion] (
        [IdFoto] int NOT NULL IDENTITY,
        [IdHabitacion] int NOT NULL,
        [UrlImagen] nvarchar(500) NOT NULL,
        [EsPrincipal] bit NOT NULL,
        [Descripcion] nvarchar(200) NULL,
        CONSTRAINT [PK_FotosHabitacion] PRIMARY KEY ([IdFoto]),
        CONSTRAINT [FK_FotosHabitacion_Habitaciones_IdHabitacion] FOREIGN KEY ([IdHabitacion]) REFERENCES [Habitaciones] ([IdHabitacion]) ON DELETE CASCADE
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE TABLE [LimpiezaMantenimiento] (
        [IdTarea] int NOT NULL IDENTITY,
        [IdHabitacion] int NOT NULL,
        [IdUsuario] int NULL,
        [TipoTarea] nvarchar(200) NOT NULL,
        [Estado] nvarchar(200) NOT NULL,
        [Prioridad] nvarchar(200) NOT NULL,
        [FechaCreacion] datetime2 NOT NULL,
        [FechaInicio] datetime2 NULL,
        [FechaFin] datetime2 NULL,
        [Observaciones] nvarchar(500) NULL,
        CONSTRAINT [PK_LimpiezaMantenimiento] PRIMARY KEY ([IdTarea]),
        CONSTRAINT [CK_Tarea_Estado] CHECK ([Estado] IN ('Pendiente','En proceso','Completada')),
        CONSTRAINT [FK_LimpiezaMantenimiento_Habitaciones_IdHabitacion] FOREIGN KEY ([IdHabitacion]) REFERENCES [Habitaciones] ([IdHabitacion]) ON DELETE CASCADE,
        CONSTRAINT [FK_LimpiezaMantenimiento_Usuarios_IdUsuario] FOREIGN KEY ([IdUsuario]) REFERENCES [Usuarios] ([IdUsuario]) ON DELETE SET NULL
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE TABLE [Reservas] (
        [IdReserva] int NOT NULL IDENTITY,
        [IdHuesped] int NOT NULL,
        [IdUsuario] int NULL,
        [FechaEntrada] date NOT NULL,
        [FechaSalida] date NOT NULL,
        [Estado] nvarchar(20) NOT NULL,
        [CodigoQR] nvarchar(40) NOT NULL,
        [TotalEstimado] decimal(12,2) NOT NULL,
        [CantidadHuespedes] int NOT NULL,
        [Origen] nvarchar(200) NOT NULL,
        [Observaciones] nvarchar(500) NULL,
        [FechaCreacion] datetime2 NOT NULL,
        [FechaCheckIn] datetime2 NULL,
        [FechaCheckOut] datetime2 NULL,
        CONSTRAINT [PK_Reservas] PRIMARY KEY ([IdReserva]),
        CONSTRAINT [CK_Reserva_Estado] CHECK ([Estado] IN ('Pendiente','Confirmada','En Curso','Finalizada','Cancelada')),
        CONSTRAINT [CK_Reserva_Fechas] CHECK ([FechaSalida] > [FechaEntrada]),
        CONSTRAINT [FK_Reservas_Huespedes_IdHuesped] FOREIGN KEY ([IdHuesped]) REFERENCES [Huespedes] ([IdHuesped]) ON DELETE NO ACTION,
        CONSTRAINT [FK_Reservas_Usuarios_IdUsuario] FOREIGN KEY ([IdUsuario]) REFERENCES [Usuarios] ([IdUsuario]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE TABLE [Consumos] (
        [IdConsumo] int NOT NULL IDENTITY,
        [IdReserva] int NOT NULL,
        [IdServicio] int NOT NULL,
        [Cantidad] int NOT NULL,
        [PrecioUnitario] decimal(12,2) NOT NULL,
        [Subtotal] decimal(12,2) NOT NULL,
        [Fecha] datetime2 NOT NULL,
        [Anulado] bit NOT NULL,
        CONSTRAINT [PK_Consumos] PRIMARY KEY ([IdConsumo]),
        CONSTRAINT [CK_Consumo_Cantidad] CHECK ([Cantidad] > 0),
        CONSTRAINT [FK_Consumos_Reservas_IdReserva] FOREIGN KEY ([IdReserva]) REFERENCES [Reservas] ([IdReserva]) ON DELETE CASCADE,
        CONSTRAINT [FK_Consumos_ServiciosAdicionales_IdServicio] FOREIGN KEY ([IdServicio]) REFERENCES [ServiciosAdicionales] ([IdServicio]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE TABLE [DetalleReserva] (
        [IdDetalle] int NOT NULL IDENTITY,
        [IdReserva] int NOT NULL,
        [IdHabitacion] int NOT NULL,
        [TarifaAcordada] decimal(12,2) NOT NULL,
        CONSTRAINT [PK_DetalleReserva] PRIMARY KEY ([IdDetalle]),
        CONSTRAINT [CK_Detalle_Tarifa] CHECK ([TarifaAcordada] > 0),
        CONSTRAINT [FK_DetalleReserva_Habitaciones_IdHabitacion] FOREIGN KEY ([IdHabitacion]) REFERENCES [Habitaciones] ([IdHabitacion]) ON DELETE NO ACTION,
        CONSTRAINT [FK_DetalleReserva_Reservas_IdReserva] FOREIGN KEY ([IdReserva]) REFERENCES [Reservas] ([IdReserva]) ON DELETE CASCADE
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE TABLE [Pagos] (
        [IdPago] int NOT NULL IDENTITY,
        [IdReserva] int NOT NULL,
        [IdMetodoPago] int NOT NULL,
        [Monto] decimal(12,2) NOT NULL,
        [Fecha] datetime2 NOT NULL,
        [NroComprobante] nvarchar(30) NOT NULL,
        [Concepto] nvarchar(200) NOT NULL,
        CONSTRAINT [PK_Pagos] PRIMARY KEY ([IdPago]),
        CONSTRAINT [CK_Pago_Monto] CHECK ([Monto] > 0),
        CONSTRAINT [FK_Pagos_MetodosPago_IdMetodoPago] FOREIGN KEY ([IdMetodoPago]) REFERENCES [MetodosPago] ([IdMetodoPago]) ON DELETE NO ACTION,
        CONSTRAINT [FK_Pagos_Reservas_IdReserva] FOREIGN KEY ([IdReserva]) REFERENCES [Reservas] ([IdReserva]) ON DELETE NO ACTION
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE INDEX [IX_Consumos_IdReserva] ON [Consumos] ([IdReserva]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE INDEX [IX_Consumos_IdServicio] ON [Consumos] ([IdServicio]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE INDEX [IX_DetalleReserva_IdHabitacion] ON [DetalleReserva] ([IdHabitacion]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE UNIQUE INDEX [IX_DetalleReserva_IdReserva_IdHabitacion] ON [DetalleReserva] ([IdReserva], [IdHabitacion]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE INDEX [IX_FotosHabitacion_IdHabitacion] ON [FotosHabitacion] ([IdHabitacion]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE INDEX [IX_Habitaciones_IdTipo] ON [Habitaciones] ([IdTipo]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE UNIQUE INDEX [IX_Habitaciones_NroHabitacion] ON [Habitaciones] ([NroHabitacion]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE UNIQUE INDEX [IX_Huespedes_DocumentoIdentidad] ON [Huespedes] ([DocumentoIdentidad]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [IX_Huespedes_Email] ON [Huespedes] ([Email]) WHERE [Email] IS NOT NULL');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    EXEC(N'CREATE UNIQUE INDEX [IX_Huespedes_IdUsuario] ON [Huespedes] ([IdUsuario]) WHERE [IdUsuario] IS NOT NULL');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE INDEX [IX_LimpiezaMantenimiento_IdHabitacion] ON [LimpiezaMantenimiento] ([IdHabitacion]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE INDEX [IX_LimpiezaMantenimiento_IdUsuario] ON [LimpiezaMantenimiento] ([IdUsuario]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE UNIQUE INDEX [IX_MetodosPago_Nombre] ON [MetodosPago] ([Nombre]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE INDEX [IX_Pagos_IdMetodoPago] ON [Pagos] ([IdMetodoPago]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE INDEX [IX_Pagos_IdReserva] ON [Pagos] ([IdReserva]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE UNIQUE INDEX [IX_Pagos_NroComprobante] ON [Pagos] ([NroComprobante]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE UNIQUE INDEX [IX_Reservas_CodigoQR] ON [Reservas] ([CodigoQR]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE INDEX [IX_Reservas_FechaEntrada_FechaSalida] ON [Reservas] ([FechaEntrada], [FechaSalida]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE INDEX [IX_Reservas_IdHuesped] ON [Reservas] ([IdHuesped]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE INDEX [IX_Reservas_IdUsuario] ON [Reservas] ([IdUsuario]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE UNIQUE INDEX [IX_Roles_Nombre] ON [Roles] ([Nombre]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE UNIQUE INDEX [IX_ServiciosAdicionales_Nombre] ON [ServiciosAdicionales] ([Nombre]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE UNIQUE INDEX [IX_TiposHabitacion_Nombre] ON [TiposHabitacion] ([Nombre]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE UNIQUE INDEX [IX_Usuarios_Email] ON [Usuarios] ([Email]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    CREATE INDEX [IX_Usuarios_IdRol] ON [Usuarios] ([IdRol]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261124184916_Inicial'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261124184916_Inicial', N'10.0.15');
END;

COMMIT;
GO

BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261126101845_SolicitudesServicio'
)
BEGIN
    CREATE TABLE [SolicitudesServicio] (
        [IdSolicitudServicio] int NOT NULL IDENTITY,
        [IdReserva] int NOT NULL,
        [IdHabitacion] int NOT NULL,
        [IdServicio] int NOT NULL,
        [IdUsuarioAsignado] int NULL,
        [Cantidad] int NOT NULL,
        [PrecioUnitario] decimal(12,2) NOT NULL,
        [Estado] nvarchar(20) NOT NULL,
        [FechaSolicitud] datetime2 NOT NULL,
        [FechaInicio] datetime2 NULL,
        [FechaEntrega] datetime2 NULL,
        [Observaciones] nvarchar(300) NULL,
        CONSTRAINT [PK_SolicitudesServicio] PRIMARY KEY ([IdSolicitudServicio]),
        CONSTRAINT [CK_SolicitudServicio_Cantidad] CHECK ([Cantidad] > 0),
        CONSTRAINT [CK_SolicitudServicio_Estado] CHECK ([Estado] IN ('Pendiente','En proceso','Entregado','Cancelado')),
        CONSTRAINT [CK_SolicitudServicio_Precio] CHECK ([PrecioUnitario] > 0),
        CONSTRAINT [FK_SolicitudesServicio_Habitaciones_IdHabitacion] FOREIGN KEY ([IdHabitacion]) REFERENCES [Habitaciones] ([IdHabitacion]) ON DELETE NO ACTION,
        CONSTRAINT [FK_SolicitudesServicio_Reservas_IdReserva] FOREIGN KEY ([IdReserva]) REFERENCES [Reservas] ([IdReserva]) ON DELETE CASCADE,
        CONSTRAINT [FK_SolicitudesServicio_ServiciosAdicionales_IdServicio] FOREIGN KEY ([IdServicio]) REFERENCES [ServiciosAdicionales] ([IdServicio]) ON DELETE NO ACTION,
        CONSTRAINT [FK_SolicitudesServicio_Usuarios_IdUsuarioAsignado] FOREIGN KEY ([IdUsuarioAsignado]) REFERENCES [Usuarios] ([IdUsuario]) ON DELETE SET NULL
    );
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261126101845_SolicitudesServicio'
)
BEGIN
    CREATE INDEX [IX_SolicitudesServicio_Estado_FechaSolicitud] ON [SolicitudesServicio] ([Estado], [FechaSolicitud]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261126101845_SolicitudesServicio'
)
BEGIN
    CREATE INDEX [IX_SolicitudesServicio_IdHabitacion] ON [SolicitudesServicio] ([IdHabitacion]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261126101845_SolicitudesServicio'
)
BEGIN
    CREATE INDEX [IX_SolicitudesServicio_IdReserva] ON [SolicitudesServicio] ([IdReserva]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261126101845_SolicitudesServicio'
)
BEGIN
    CREATE INDEX [IX_SolicitudesServicio_IdServicio] ON [SolicitudesServicio] ([IdServicio]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261126101845_SolicitudesServicio'
)
BEGIN
    CREATE INDEX [IX_SolicitudesServicio_IdUsuarioAsignado] ON [SolicitudesServicio] ([IdUsuarioAsignado]);
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261126101845_SolicitudesServicio'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261126101845_SolicitudesServicio', N'10.0.15');
END;

COMMIT;
GO

BEGIN TRANSACTION;
IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261126135310_VerificacionPagos'
)
BEGIN
    ALTER TABLE [Pagos] ADD [Estado] nvarchar(20) NOT NULL DEFAULT N'Confirmado';
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261126135310_VerificacionPagos'
)
BEGIN
    ALTER TABLE [Pagos] ADD [FechaConfirmacion] datetime2 NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261126135310_VerificacionPagos'
)
BEGIN
    ALTER TABLE [Pagos] ADD [Referencia] nvarchar(120) NULL;
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261126135310_VerificacionPagos'
)
BEGIN
    EXEC(N'ALTER TABLE [Pagos] ADD CONSTRAINT [CK_Pago_Estado] CHECK ([Estado] IN (''Pendiente'',''Confirmado'',''Rechazado'',''Expirado''))');
END;

IF NOT EXISTS (
    SELECT * FROM [__EFMigrationsHistory]
    WHERE [MigrationId] = N'20261126135310_VerificacionPagos'
)
BEGIN
    INSERT INTO [__EFMigrationsHistory] ([MigrationId], [ProductVersion])
    VALUES (N'20261126135310_VerificacionPagos', N'10.0.15');
END;

COMMIT;
GO

