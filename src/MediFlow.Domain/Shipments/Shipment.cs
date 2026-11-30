using System;
using System.Collections.Generic;
using Volo.Abp.Domain.Entities.Auditing;
using MediFlow.Pharmacies;
using MediFlow.Warehouses;
using MediFlow.Orders;

namespace MediFlow.Shipments;

public class Shipment : FullAuditedAggregateRoot<Guid>
{
    public Guid PharmacyId { get; set; } // Hangi Eczaneye gidiyor?
    public Guid? WarehouseId { get; set; } // Depo bazlı B2B tedarik zinciri muhatabı
    public string? WarehouseName { get; set; } // Depo adı (N+1 önleme)
    public Guid? OrderId { get; set; }
    public string TrackingNumber { get; set; } // Kargo/Araç takip numarası
    public DateTime ShipmentDate { get; set; }
    public ShipmentStatus Status { get; set; }

    // Eczacı ilacı teslim aldığında kendi İTS sisteminden onay vereceği için:
    public DateTime? DeliveryDate { get; set; }

    // Soğuk zincir sıcaklık takibi (°C)
    public decimal? TemperatureCelsius { get; set; }
    public ColdChainStatus ColdChainStatus { get; set; }

    // Navigation properties for eager loading (N+1 önleme)
    public virtual Pharmacy Pharmacy { get; set; }
    public virtual Warehouse Warehouse { get; set; }
    public virtual Order Order { get; set; }
    public virtual ICollection<ShipmentItem> Items { get; set; } = new List<ShipmentItem>();
}