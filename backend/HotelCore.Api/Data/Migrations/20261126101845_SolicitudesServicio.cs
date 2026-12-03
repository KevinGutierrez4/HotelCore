using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HotelCore.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class SolicitudesServicio : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "SolicitudesServicio",
                columns: table => new
                {
                    IdSolicitudServicio = table.Column<int>(type: "int", nullable: false)
                        .Annotation("SqlServer:Identity", "1, 1"),
                    IdReserva = table.Column<int>(type: "int", nullable: false),
                    IdHabitacion = table.Column<int>(type: "int", nullable: false),
                    IdServicio = table.Column<int>(type: "int", nullable: false),
                    IdUsuarioAsignado = table.Column<int>(type: "int", nullable: true),
                    Cantidad = table.Column<int>(type: "int", nullable: false),
                    PrecioUnitario = table.Column<decimal>(type: "decimal(12,2)", precision: 12, scale: 2, nullable: false),
                    Estado = table.Column<string>(type: "nvarchar(20)", maxLength: 20, nullable: false),
                    FechaSolicitud = table.Column<DateTime>(type: "datetime2", nullable: false),
                    FechaInicio = table.Column<DateTime>(type: "datetime2", nullable: true),
                    FechaEntrega = table.Column<DateTime>(type: "datetime2", nullable: true),
                    Observaciones = table.Column<string>(type: "nvarchar(300)", maxLength: 300, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_SolicitudesServicio", x => x.IdSolicitudServicio);
                    table.CheckConstraint("CK_SolicitudServicio_Cantidad", "[Cantidad] > 0");
                    table.CheckConstraint("CK_SolicitudServicio_Estado", "[Estado] IN ('Pendiente','En proceso','Entregado','Cancelado')");
                    table.CheckConstraint("CK_SolicitudServicio_Precio", "[PrecioUnitario] > 0");
                    table.ForeignKey(
                        name: "FK_SolicitudesServicio_Habitaciones_IdHabitacion",
                        column: x => x.IdHabitacion,
                        principalTable: "Habitaciones",
                        principalColumn: "IdHabitacion",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_SolicitudesServicio_Reservas_IdReserva",
                        column: x => x.IdReserva,
                        principalTable: "Reservas",
                        principalColumn: "IdReserva",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_SolicitudesServicio_ServiciosAdicionales_IdServicio",
                        column: x => x.IdServicio,
                        principalTable: "ServiciosAdicionales",
                        principalColumn: "IdServicio",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_SolicitudesServicio_Usuarios_IdUsuarioAsignado",
                        column: x => x.IdUsuarioAsignado,
                        principalTable: "Usuarios",
                        principalColumn: "IdUsuario",
                        onDelete: ReferentialAction.SetNull);
                });

            migrationBuilder.CreateIndex(
                name: "IX_SolicitudesServicio_Estado_FechaSolicitud",
                table: "SolicitudesServicio",
                columns: new[] { "Estado", "FechaSolicitud" });

            migrationBuilder.CreateIndex(
                name: "IX_SolicitudesServicio_IdHabitacion",
                table: "SolicitudesServicio",
                column: "IdHabitacion");

            migrationBuilder.CreateIndex(
                name: "IX_SolicitudesServicio_IdReserva",
                table: "SolicitudesServicio",
                column: "IdReserva");

            migrationBuilder.CreateIndex(
                name: "IX_SolicitudesServicio_IdServicio",
                table: "SolicitudesServicio",
                column: "IdServicio");

            migrationBuilder.CreateIndex(
                name: "IX_SolicitudesServicio_IdUsuarioAsignado",
                table: "SolicitudesServicio",
                column: "IdUsuarioAsignado");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "SolicitudesServicio");
        }
    }
}
