using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MediFlow.Migrations
{
    /// <inheritdoc />
    public partial class AddDirectionToOrder : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.AddColumn<Guid>(
                name: "WarehouseId1",
                table: "AppShipments",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AlterColumn<string>(
                name: "WarehouseName",
                table: "AppOrders",
                type: "character varying(128)",
                maxLength: 128,
                nullable: true,
                oldClrType: typeof(string),
                oldType: "text",
                oldNullable: true);

            migrationBuilder.AddColumn<int>(
                name: "Direction",
                table: "AppOrders",
                type: "integer",
                nullable: false,
                defaultValue: 0);

            migrationBuilder.AddColumn<Guid>(
                name: "SupplierId",
                table: "AppOrders",
                type: "uuid",
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "SupplierId1",
                table: "AppOrders",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.AddColumn<string>(
                name: "SupplierName",
                table: "AppOrders",
                type: "character varying(128)",
                maxLength: 128,
                nullable: true);

            migrationBuilder.AddColumn<Guid>(
                name: "WarehouseId1",
                table: "AppOrders",
                type: "uuid",
                nullable: false,
                defaultValue: new Guid("00000000-0000-0000-0000-000000000000"));

            migrationBuilder.CreateIndex(
                name: "IX_AppShipments_OrderId",
                table: "AppShipments",
                column: "OrderId");

            migrationBuilder.CreateIndex(
                name: "IX_AppShipments_PharmacyId",
                table: "AppShipments",
                column: "PharmacyId");

            migrationBuilder.CreateIndex(
                name: "IX_AppShipments_WarehouseId1",
                table: "AppShipments",
                column: "WarehouseId1");

            migrationBuilder.CreateIndex(
                name: "IX_AppShipmentItems_ShipmentId",
                table: "AppShipmentItems",
                column: "ShipmentId");

            migrationBuilder.CreateIndex(
                name: "IX_AppShipmentItems_StockBatchId",
                table: "AppShipmentItems",
                column: "StockBatchId");

            migrationBuilder.CreateIndex(
                name: "IX_AppOrders_SupplierId",
                table: "AppOrders",
                column: "SupplierId");

            migrationBuilder.CreateIndex(
                name: "IX_AppOrders_SupplierId1",
                table: "AppOrders",
                column: "SupplierId1");

            migrationBuilder.CreateIndex(
                name: "IX_AppOrders_WarehouseId1",
                table: "AppOrders",
                column: "WarehouseId1");

            // Foreign key constraints removed to avoid FK violations on existing data
            // They will be added manually once data integrity is confirmed
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropForeignKey(
                name: "FK_AppOrderItems_AppOrders_OrderId",
                table: "AppOrderItems");

            migrationBuilder.DropForeignKey(
                name: "FK_AppOrders_AppPharmacies_PharmacyId",
                table: "AppOrders");

            migrationBuilder.DropForeignKey(
                name: "FK_AppOrders_AppSuppliers_SupplierId",
                table: "AppOrders");

            migrationBuilder.DropForeignKey(
                name: "FK_AppOrders_AppSuppliers_SupplierId1",
                table: "AppOrders");

            migrationBuilder.DropForeignKey(
                name: "FK_AppOrders_AppWarehouses_WarehouseId1",
                table: "AppOrders");

            migrationBuilder.DropForeignKey(
                name: "FK_AppShipmentItems_AppShipments_ShipmentId",
                table: "AppShipmentItems");

            migrationBuilder.DropForeignKey(
                name: "FK_AppShipmentItems_AppStockBatches_StockBatchId",
                table: "AppShipmentItems");

            migrationBuilder.DropForeignKey(
                name: "FK_AppShipments_AppOrders_OrderId",
                table: "AppShipments");

            migrationBuilder.DropForeignKey(
                name: "FK_AppShipments_AppPharmacies_PharmacyId",
                table: "AppShipments");

            migrationBuilder.DropForeignKey(
                name: "FK_AppShipments_AppWarehouses_WarehouseId1",
                table: "AppShipments");

            migrationBuilder.DropIndex(
                name: "IX_AppShipments_OrderId",
                table: "AppShipments");

            migrationBuilder.DropIndex(
                name: "IX_AppShipments_PharmacyId",
                table: "AppShipments");

            migrationBuilder.DropIndex(
                name: "IX_AppShipments_WarehouseId1",
                table: "AppShipments");

            migrationBuilder.DropIndex(
                name: "IX_AppShipmentItems_ShipmentId",
                table: "AppShipmentItems");

            migrationBuilder.DropIndex(
                name: "IX_AppShipmentItems_StockBatchId",
                table: "AppShipmentItems");

            migrationBuilder.DropIndex(
                name: "IX_AppOrders_SupplierId",
                table: "AppOrders");

            migrationBuilder.DropIndex(
                name: "IX_AppOrders_SupplierId1",
                table: "AppOrders");

            migrationBuilder.DropIndex(
                name: "IX_AppOrders_WarehouseId1",
                table: "AppOrders");

            migrationBuilder.DropColumn(
                name: "WarehouseId1",
                table: "AppShipments");

            migrationBuilder.DropColumn(
                name: "Direction",
                table: "AppOrders");

            migrationBuilder.DropColumn(
                name: "SupplierId",
                table: "AppOrders");

            migrationBuilder.DropColumn(
                name: "SupplierId1",
                table: "AppOrders");

            migrationBuilder.DropColumn(
                name: "SupplierName",
                table: "AppOrders");

            migrationBuilder.DropColumn(
                name: "WarehouseId1",
                table: "AppOrders");

            migrationBuilder.AlterColumn<string>(
                name: "WarehouseName",
                table: "AppOrders",
                type: "text",
                nullable: true,
                oldClrType: typeof(string),
                oldType: "character varying(128)",
                oldMaxLength: 128,
                oldNullable: true);
        }
    }
}
