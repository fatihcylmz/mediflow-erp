using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace MediFlow.Migrations
{
    /// <inheritdoc />
    public partial class SeedWarehouseSupplierOrders : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            // Tedarikçi mustafa (Anadolu Ecza Tedarik A.S. - 3a25366a-44b8-d9f1-9db8-1f39bbeaec8e)
            // Tedarikçi mehmet (Marmara Biyoteknoloji Ilac San. - 3a253895-e29d-f11c-e560-4c5642c5f238)
            // Tedarikçi ayse (GS1 Medikal Tedarik Ltd. - 3a2538a2-47dd-5706-6ac3-25a3412ae01f)
            // İstanbul Anadolu Soğuk Zincir Deposu - 3a25366b-1f5f-2350-8e31-52efe8f866a4
            // Ankara Merkez İlaç Deposu - 3a25395f-65ed-0110-16a1-3fd56665016e
            // Geçerli bir eczane (PharmacyId NOT NULL ve inner join): Kadıköy Merkez Eczanesi - 3a241d81-0224-6935-b9bf-425b78e18df0
            const string PharmacyId = "3a241d81-0224-6935-b9bf-425b78e18df0";

            // === MUSTAFA: İstanbul Anadolu Soğuk Zincir Deposu → Pending ===
            migrationBuilder.InsertData(
                table: "AppOrders",
                columns: new[] { "Id", "PharmacyId", "WarehouseId", "SupplierId", "OrderNumber", "OrderDate", "Status", "Direction", "Notes", "CreationTime", "CreatorId", "LastModificationTime", "LastModifierId", "IsDeleted", "DeleterId", "DeletionTime", "ExtraProperties" },
                values: new object[] {
                    "3a300000-0000-0000-0000-000000000001",
                    "3a241d81-0224-6935-b9bf-425b78e18df0",
                    "3a25366b-1f5f-2350-8e31-52efe8f866a4",
                    "3a25366a-44b8-d9f1-9db8-1f39bbeaec8e",
                    "ORD-DEP-MST-001",
                    new DateTime(2026, 11, 28, 10, 0, 0, DateTimeKind.Utc),
                    0, // Pending
                    1, // WarehouseToSupplier
                    "İstanbul Anadolu Soğuk Zincir Deposu'ndan tedarikçi Mustafa'ya sipariş",
                    new DateTime(2026, 11, 28, 10, 0, 0, DateTimeKind.Utc),
                    null, null, null, false, null, null, "{}"
                });

            // === MUSTAFA: Ankara Merkez İlaç Deposu → Approved ===
            migrationBuilder.InsertData(
                table: "AppOrders",
                columns: new[] { "Id", "PharmacyId", "WarehouseId", "SupplierId", "OrderNumber", "OrderDate", "Status", "Direction", "Notes", "CreationTime", "CreatorId", "LastModificationTime", "LastModifierId", "IsDeleted", "DeleterId", "DeletionTime", "ExtraProperties" },
                values: new object[] {
                    "3a300000-0000-0000-0000-000000000002",
                    "3a241d81-0224-6935-b9bf-425b78e18df0",
                    "3a25395f-65ed-0110-16a1-3fd56665016e",
                    "3a25366a-44b8-d9f1-9db8-1f39bbeaec8e",
                    "ORD-DEP-MST-002",
                    new DateTime(2026, 11, 27, 14, 0, 0, DateTimeKind.Utc),
                    1, // Approved
                    1, // WarehouseToSupplier
                    "Ankara Merkez İlaç Deposu'ndan tedarikçi Mustafa'ya onaylanmış sipariş",
                    new DateTime(2026, 11, 27, 14, 0, 0, DateTimeKind.Utc),
                    null, new DateTime(2026, 11, 28, 9, 0, 0, DateTimeKind.Utc), null, false, null, null, "{}" });

            // === MUSTAFA: İstanbul Anadolu Soğuk Zincir Deposu → Fulfilled ===
            migrationBuilder.InsertData(
                table: "AppOrders",
                columns: new[] { "Id", "PharmacyId", "WarehouseId", "SupplierId", "OrderNumber", "OrderDate", "Status", "Direction", "Notes", "CreationTime", "CreatorId", "LastModificationTime", "LastModifierId", "IsDeleted", "DeleterId", "DeletionTime", "ExtraProperties" },
                values: new object[] {
                    "3a300000-0000-0000-0000-000000000003",
                    "3a241d81-0224-6935-b9bf-425b78e18df0",
                    "3a25366b-1f5f-2350-8e31-52efe8f866a4",
                    "3a25366a-44b8-d9f1-9db8-1f39bbeaec8e",
                    "ORD-DEP-MST-003",
                    new DateTime(2026, 11, 25, 10, 0, 0, DateTimeKind.Utc),
                    2, // Fulfilled
                    1, // WarehouseToSupplier
                    "İstanbul Anadolu Soğuk Zincir Deposu'ndan tedarikçi Mustafa'ya tamamlanmış sipariş",
                    new DateTime(2026, 11, 25, 10, 0, 0, DateTimeKind.Utc),
                    null, new DateTime(2026, 11, 29, 16, 0, 0, DateTimeKind.Utc), null, false, null, null, "{}" });

            // === MEHMET: İstanbul Anadolu Soğuk Zincir Deposu → Pending ===
            migrationBuilder.InsertData(
                table: "AppOrders",
                columns: new[] { "Id", "PharmacyId", "WarehouseId", "SupplierId", "OrderNumber", "OrderDate", "Status", "Direction", "Notes", "CreationTime", "CreatorId", "LastModificationTime", "LastModifierId", "IsDeleted", "DeleterId", "DeletionTime", "ExtraProperties" },
                values: new object[] {
                    "3a300000-0000-0000-0000-000000000004",
                    "3a241d81-0224-6935-b9bf-425b78e18df0",
                    "3a25366b-1f5f-2350-8e31-52efe8f866a4",
                    "3a253895-e29d-f11c-e560-4c5642c5f238",
                    "ORD-DEP-MHM-001",
                    new DateTime(2026, 11, 28, 11, 0, 0, DateTimeKind.Utc),
                    0, // Pending
                    1, // WarehouseToSupplier
                    "İstanbul Anadolu Soğuk Zincir Deposu'ndan tedarikçi Mehmet'e sipariş",
                    new DateTime(2026, 11, 28, 11, 0, 0, DateTimeKind.Utc),
                    null, null, null, false, null, null, "{}" });

            // === MEHMET: Ankara Merkez İlaç Deposu → Approved ===
            migrationBuilder.InsertData(
                table: "AppOrders",
                columns: new[] { "Id", "PharmacyId", "WarehouseId", "SupplierId", "OrderNumber", "OrderDate", "Status", "Direction", "Notes", "CreationTime", "CreatorId", "LastModificationTime", "LastModifierId", "IsDeleted", "DeleterId", "DeletionTime", "ExtraProperties" },
                values: new object[] {
                    "3a300000-0000-0000-0000-000000000005",
                    "3a241d81-0224-6935-b9bf-425b78e18df0",
                    "3a25395f-65ed-0110-16a1-3fd56665016e",
                    "3a253895-e29d-f11c-e560-4c5642c5f238",
                    "ORD-DEP-MHM-002",
                    new DateTime(2026, 11, 26, 15, 0, 0, DateTimeKind.Utc),
                    1, // Approved
                    1, // WarehouseToSupplier
                    "Ankara Merkez İlaç Deposu'ndan tedarikçi Mehmet'e onaylanmış sipariş",
                    new DateTime(2026, 11, 26, 15, 0, 0, DateTimeKind.Utc),
                    null, new DateTime(2026, 11, 27, 10, 0, 0, DateTimeKind.Utc), null, false, null, null, "{}" });

            // === AYSE: İstanbul Anadolu Soğuk Zincir Deposu → Pending ===
            migrationBuilder.InsertData(
                table: "AppOrders",
                columns: new[] { "Id", "PharmacyId", "WarehouseId", "SupplierId", "OrderNumber", "OrderDate", "Status", "Direction", "Notes", "CreationTime", "CreatorId", "LastModificationTime", "LastModifierId", "IsDeleted", "DeleterId", "DeletionTime", "ExtraProperties" },
                values: new object[] {
                    "3a300000-0000-0000-0000-000000000006",
                    "3a241d81-0224-6935-b9bf-425b78e18df0",
                    "3a25366b-1f5f-2350-8e31-52efe8f866a4",
                    "3a2538a2-47dd-5706-6ac3-25a3412ae01f",
                    "ORD-DEP-AYS-001",
                    new DateTime(2026, 11, 29, 9, 0, 0, DateTimeKind.Utc),
                    0, // Pending
                    1, // WarehouseToSupplier
                    "İstanbul Anadolu Soğuk Zincir Deposu'ndan tedarikçi Ayşe'ye sipariş",
                    new DateTime(2026, 11, 29, 9, 0, 0, DateTimeKind.Utc),
                    null, null, null, false, null, null, "{}" });

            // === AYSE: Ankara Merkez İlaç Deposu → Approved ===
            migrationBuilder.InsertData(
                table: "AppOrders",
                columns: new[] { "Id", "PharmacyId", "WarehouseId", "SupplierId", "OrderNumber", "OrderDate", "Status", "Direction", "Notes", "CreationTime", "CreatorId", "LastModificationTime", "LastModifierId", "IsDeleted", "DeleterId", "DeletionTime", "ExtraProperties" },
                values: new object[] {
                    "3a300000-0000-0000-0000-000000000007",
                    "3a241d81-0224-6935-b9bf-425b78e18df0",
                    "3a25395f-65ed-0110-16a1-3fd56665016e",
                    "3a2538a2-47dd-5706-6ac3-25a3412ae01f",
                    "ORD-DEP-AYS-002",
                    new DateTime(2026, 11, 27, 8, 0, 0, DateTimeKind.Utc),
                    1, // Approved
                    1, // WarehouseToSupplier
                    "Ankara Merkez İlaç Deposu'ndan tedarikçi Ayşe'ye onaylanmış sipariş",
                    new DateTime(2026, 11, 27, 8, 0, 0, DateTimeKind.Utc),
                    null, new DateTime(2026, 11, 28, 12, 0, 0, DateTimeKind.Utc), null, false, null, null, "{}" });

            // === Order Items for mustafa's orders ===
            migrationBuilder.InsertData(
                table: "AppOrderItems",
                columns: new[] { "Id", "OrderId", "DrugId", "RequestedQuantity", "ApprovedQuantity", "StockBatchId" },
                values: new object[] {
                    "3a300000-0000-0000-0000-000000000101", "3a300000-0000-0000-0000-000000000001", "3a253972-9657-f52a-a7d9-b0af9ce241b1", 100, 100, "3a2539b4-8707-17e1-643e-1c855a5f5a4d"
                });

            migrationBuilder.InsertData(
                table: "AppOrderItems",
                columns: new[] { "Id", "OrderId", "DrugId", "RequestedQuantity", "ApprovedQuantity", "StockBatchId" },
                values: new object[] {
                    "3a300000-0000-0000-0000-000000000102", "3a300000-0000-0000-0000-000000000002", "3a253972-962b-aa4c-54ca-1ca6d22aa8e6", 50, 50, "3a2539b4-86bf-a22b-e8ea-c51e6ce90336"
                });

            migrationBuilder.InsertData(
                table: "AppOrderItems",
                columns: new[] { "Id", "OrderId", "DrugId", "RequestedQuantity", "ApprovedQuantity", "StockBatchId" },
                values: new object[] {
                    "3a300000-0000-0000-0000-000000000103", "3a300000-0000-0000-0000-000000000003", "3a253972-9657-f52a-a7d9-b0af9ce241b1", 200, 200, "3a2539b4-86ef-e635-e784-f7f0943e9098"
                });

            // Order items for mehmet
            migrationBuilder.InsertData(
                table: "AppOrderItems",
                columns: new[] { "Id", "OrderId", "DrugId", "RequestedQuantity", "ApprovedQuantity", "StockBatchId" },
                values: new object[] {
                    "3a300000-0000-0000-0000-000000000104", "3a300000-0000-0000-0000-000000000004", "3a253972-9657-f52a-a7d9-b0af9ce241b1", 75, 75, "3a2539b4-8707-17e1-643e-1c855a5f5a4d"
                });

            migrationBuilder.InsertData(
                table: "AppOrderItems",
                columns: new[] { "Id", "OrderId", "DrugId", "RequestedQuantity", "ApprovedQuantity", "StockBatchId" },
                values: new object[] {
                    "3a300000-0000-0000-0000-000000000105", "3a300000-0000-0000-0000-000000000005", "3a253972-962b-aa4c-54ca-1ca6d22aa8e6", 60, 60, "3a2539b4-86bf-a22b-e8ea-c51e6ce90336"
                });

            // Order items for ayse
            migrationBuilder.InsertData(
                table: "AppOrderItems",
                columns: new[] { "Id", "OrderId", "DrugId", "RequestedQuantity", "ApprovedQuantity", "StockBatchId" },
                values: new object[] {
                    "3a300000-0000-0000-0000-000000000106", "3a300000-0000-0000-0000-000000000006", "3a253972-9657-f52a-a7d9-b0af9ce241b1", 80, 80, "3a2539b4-8707-17e1-643e-1c855a5f5a4d"
                });

            migrationBuilder.InsertData(
                table: "AppOrderItems",
                columns: new[] { "Id", "OrderId", "DrugId", "RequestedQuantity", "ApprovedQuantity", "StockBatchId" },
                values: new object[] {
                    "3a300000-0000-0000-0000-000000000107", "3a300000-0000-0000-0000-000000000007", "3a253972-962b-aa4c-54ca-1ca6d22aa8e6", 90, 90, "3a2539b4-86bf-a22b-e8ea-c51e6ce90336"
                });

            // Link existing SHP-2026-001 shipment to mustafa's fulfilled order
            migrationBuilder.UpdateData(
                table: "AppShipments",
                keyColumn: "Id",
                keyValue: "3a2539b0-600c-e116-81d3-0d254d2acc2a",
                columns: new[] { "OrderId", "WarehouseId" },
                values: new object[] { "3a300000-0000-0000-0000-000000000003", "3a25366b-1f5f-2350-8e31-52efe8f866a4" });
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DeleteData(table: "AppOrderItems", keyColumn: "Id", keyValue: "3a300000-0000-0000-0000-000000000101");
            migrationBuilder.DeleteData(table: "AppOrderItems", keyColumn: "Id", keyValue: "3a300000-0000-0000-0000-000000000102");
            migrationBuilder.DeleteData(table: "AppOrderItems", keyColumn: "Id", keyValue: "3a300000-0000-0000-0000-000000000103");
            migrationBuilder.DeleteData(table: "AppOrderItems", keyColumn: "Id", keyValue: "3a300000-0000-0000-0000-000000000104");
            migrationBuilder.DeleteData(table: "AppOrderItems", keyColumn: "Id", keyValue: "3a300000-0000-0000-0000-000000000105");
            migrationBuilder.DeleteData(table: "AppOrderItems", keyColumn: "Id", keyValue: "3a300000-0000-0000-0000-000000000106");
            migrationBuilder.DeleteData(table: "AppOrderItems", keyColumn: "Id", keyValue: "3a300000-0000-0000-0000-000000000107");

            migrationBuilder.DeleteData(table: "AppOrders", keyColumn: "Id", keyValue: "3a300000-0000-0000-0000-000000000001");
            migrationBuilder.DeleteData(table: "AppOrders", keyColumn: "Id", keyValue: "3a300000-0000-0000-0000-000000000002");
            migrationBuilder.DeleteData(table: "AppOrders", keyColumn: "Id", keyValue: "3a300000-0000-0000-0000-000000000003");
            migrationBuilder.DeleteData(table: "AppOrders", keyColumn: "Id", keyValue: "3a300000-0000-0000-0000-000000000004");
            migrationBuilder.DeleteData(table: "AppOrders", keyColumn: "Id", keyValue: "3a300000-0000-0000-0000-000000000005");
            migrationBuilder.DeleteData(table: "AppOrders", keyColumn: "Id", keyValue: "3a300000-0000-0000-0000-000000000006");
            migrationBuilder.DeleteData(table: "AppOrders", keyColumn: "Id", keyValue: "3a300000-0000-0000-0000-000000000007");
        }
    }
}