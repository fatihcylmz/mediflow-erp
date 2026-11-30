using System;
using System.Collections.Generic;
using Volo.Abp.Domain.Entities.Auditing;
using MediFlow.Pharmacies;
using MediFlow.Warehouses;
using MediFlow.Suppliers;

namespace MediFlow.Orders;

public class Order : FullAuditedAggregateRoot<Guid>
{
    public Guid PharmacyId {get; set;}
    public Guid? CustomerId {get; set;} // Hasta/Müşteri bazlı sipariş takibi için
    public Guid? WarehouseId {get; set;} // Depo bazlı B2B tedarik zinciri muhatabı
    public Guid? SupplierId {get; set;}  // Tedarikçi bazlı B2B sipariş muhatabı (Depo->Tedarikçi)
    public string? WarehouseName {get; set;} // Depo adı (N+1 önleme)
    public string? SupplierName {get; set;}  // Tedarikçi adı (N+1 önleme)

    public string OrderNumber {get; set;} // Örn: "ORD-2026-001"
    public DateTime OrderDate {get; set;}
    public OrderStatus Status {get; set;}
    public OrderDirection Direction {get; set;} = OrderDirection.PharmacyToWarehouse;

    public string Notes {get; set;}

    /// <summary>
    /// Sipariş kalemleri (Navigation property - EF Core eager loading için)
    /// </summary>
    public virtual ICollection<OrderItem> Items {get; set;} = new List<OrderItem>();

    // Navigation properties for eager loading (N+1 önleme)
    public virtual Pharmacy Pharmacy {get; set;}
    public virtual Warehouse Warehouse {get; set;}
    public virtual Supplier Supplier {get; set;}
}