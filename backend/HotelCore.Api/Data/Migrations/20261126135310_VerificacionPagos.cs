using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace HotelCore.Api.Data.Migrations
{
    /// <inheritdoc />
    public partial class VerificacionPagos : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<string>(
                name: "Estado",
                table: "Pagos",
                type: "nvarchar(20)",
                maxLength: 20,
                nullable: false,
                defaultValue: "Confirmado");

            migrationBuilder.AddColumn<DateTime>(
                name: "FechaConfirmacion",
                table: "Pagos",
                type: "datetime2",
                nullable: true);

            migrationBuilder.AddColumn<string>(
                name: "Referencia",
                table: "Pagos",
                type: "nvarchar(120)",
                maxLength: 120,
                nullable: true);

            migrationBuilder.AddCheckConstraint(
                name: "CK_Pago_Estado",
                table: "Pagos",
                sql: "[Estado] IN ('Pendiente','Confirmado','Rechazado','Expirado')");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropCheckConstraint(
                name: "CK_Pago_Estado",
                table: "Pagos");

            migrationBuilder.DropColumn(
                name: "Estado",
                table: "Pagos");

            migrationBuilder.DropColumn(
                name: "FechaConfirmacion",
                table: "Pagos");

            migrationBuilder.DropColumn(
                name: "Referencia",
                table: "Pagos");
        }
    }
}
