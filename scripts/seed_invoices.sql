-- Invoices for the shipments
-- Mustafa: ORD-DEP-MST-002 (Approved) -> Invoice (Issued)
-- Mustafa: ORD-DEP-MST-003 (Fulfilled) -> Invoice (Issued)
-- Mehmet: ORD-DEP-MHM-002 (Approved) -> Invoice (Issued)
-- Mehmet: ORD-DEP-MHM-001 (Pending) -> No invoice
-- Ayşe: ORD-DEP-AYS-002 (Approved) -> Invoice (Issued)
-- Ayşe: ORD-DEP-AYS-001 (Pending) -> No invoice

INSERT INTO "AppInvoices" ("Id", "PharmacyId", "WarehouseId", "ShipmentId", "InvoiceNumber", "IssueDate", "DueDate", "SubTotal", "TaxTotal", "GrandTotal", "Status", "ExtraProperties", "ConcurrencyStamp", "CreationTime", "CreatorId", "WarehouseName", "SupplierId", "SupplierName") VALUES
('5a300000-0000-0000-0000-000000000001'::uuid, '00000000-0000-0000-0000-000000000000'::uuid, '3a25395f-65ed-0110-16a1-3fd56665016e'::uuid, '4a300000-0000-0000-0000-000000000002'::uuid, 'INV-DEP-MST-001', '2026-11-28 15:00:00+00', '2026-12-28 15:00:00+00', 20736.00, 1658.88, 22394.88, 1, '{}', '11111111-1111-1111-1111-111111111111', '2026-11-28 15:00:00+00', NULL, 'Ankara Merkez İlaç Deposu', '3a25366a-44b8-d9f1-9db8-1f39bbeaec8e', 'Anadolu Ecza Tedarik A.S.');

INSERT INTO "AppInvoices" ("Id", "PharmacyId", "WarehouseId", "ShipmentId", "InvoiceNumber", "IssueDate", "DueDate", "SubTotal", "TaxTotal", "GrandTotal", "Status", "ExtraProperties", "ConcurrencyStamp", "CreationTime", "CreatorId", "WarehouseName", "SupplierId", "SupplierName") VALUES
('5a300000-0000-0000-0000-000000000002'::uuid, '00000000-0000-0000-0000-000000000000'::uuid, '3a25366b-1f5f-2350-8e31-52efe8f866a4'::uuid, '3a2539b0-600c-e116-81d3-0d254d2acc2a'::uuid, 'INV-DEP-MST-002', '2026-11-29 14:00:00+00', '2026-12-29 14:00:00+00', 20736.00, 1658.88, 22394.88, 1, '{}', '22222222-2222-2222-2222-222222222222', '2026-11-29 14:00:00+00', NULL, 'İstanbul Anadolu Soğuk Zincir Deposu', '3a25366a-44b8-d9f1-9db8-1f39bbeaec8e', 'Anadolu Ecza Tedarik A.S.');

INSERT INTO "AppInvoices" ("Id", "PharmacyId", "WarehouseId", "ShipmentId", "InvoiceNumber", "IssueDate", "DueDate", "SubTotal", "TaxTotal", "GrandTotal", "Status", "ExtraProperties", "ConcurrencyStamp", "CreationTime", "CreatorId", "WarehouseName", "SupplierId", "SupplierName") VALUES
('5a300000-0000-0000-0000-000000000003'::uuid, '00000000-0000-0000-0000-000000000000'::uuid, '3a25395f-65ed-0110-16a1-3fd56665016e'::uuid, '4a300000-0000-0000-0000-000000000004'::uuid, 'INV-DEP-MHM-001', '2026-11-28 15:00:00+00', '2026-12-28 15:00:00+00', 24883.20, 1990.66, 26873.86, 1, '{}', '33333333-3333-3333-3333-333333333333', '2026-11-28 15:00:00+00', NULL, 'Ankara Merkez İlaç Deposu', '3a253895-e29d-f11c-e560-4c5642c5f238', 'Marmara Biyoteknoloji Ilac San.');

INSERT INTO "AppInvoices" ("Id", "PharmacyId", "WarehouseId", "ShipmentId", "InvoiceNumber", "IssueDate", "DueDate", "SubTotal", "TaxTotal", "GrandTotal", "Status", "ExtraProperties", "ConcurrencyStamp", "CreationTime", "CreatorId", "WarehouseName", "SupplierId", "SupplierName") VALUES
('5a300000-0000-0000-0000-000000000004'::uuid, '00000000-0000-0000-0000-000000000000'::uuid, '3a25395f-65ed-0110-16a1-3fd56665016e'::uuid, '4a300000-0000-0000-0000-000000000006'::uuid, 'INV-DEP-AYS-001', '2026-11-29 10:00:00+00', '2026-12-29 10:00:00+00', 37324.80, 2985.98, 40310.78, 1, '{}', '44444444-4444-4444-4444-444444444444', '2026-11-29 10:00:00+00', NULL, 'Ankara Merkez İlaç Deposu', '3a2538a2-47dd-5706-6ac3-25a3412ae01f', 'GS1 Medikal Tedarik Ltd.');