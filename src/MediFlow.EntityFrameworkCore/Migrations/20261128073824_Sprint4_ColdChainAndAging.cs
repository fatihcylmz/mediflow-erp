using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MediFlow.Migrations
{
    /// <inheritdoc />
    public partial class Sprint4_ColdChainAndAging : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<bool>(
                name: "IsColdChain",
                table: "AppStockBatches",
                type: "boolean",
                nullable: false,
                defaultValue: false);

            migrationBuilder.AddColumn<int>(
                name: "ColdChainStatus",
                table: "AppShipments",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<decimal>(
                name: "TemperatureCelsius",
                table: "AppShipments",
                type: "numeric",
                nullable: true);
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropColumn(
                name: "IsColdChain",
                table: "AppStockBatches");

            migrationBuilder.DropColumn(
                name: "ColdChainStatus",
                table: "AppShipments");

            migrationBuilder.DropColumn(
                name: "TemperatureCelsius",
                table: "AppShipments");
        }
    }
}
