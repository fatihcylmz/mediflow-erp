namespace MediFlow.Orders;

public enum OrderDirection
{
    PharmacyToWarehouse = 0,  // Eczane -> Depo (Alıcı: PharmacyId, Kaynak: WarehouseId)
    WarehouseToSupplier = 1   // Depo -> Tedarikçi (Alıcı: WarehouseId, Kaynak: SupplierId)
}