using System;
using Volo.Abp.Application.Dtos;

namespace MediFlow.Inventories;

public class CriticalStockDto : EntityDto<Guid>
{
    public Guid StockBatchId { get; set; }
    public Guid DrugId { get; set; }
    public Guid WarehouseId { get; set; }
    public string DrugName { get; set; } = default!;
    public string StockBatchNumber { get; set; } = default!;
    public string LotNumber { get; set; } = default!;
    public int Quantity { get; set; }
    public int ReservedQuantity { get; set; }
    public int AvailableQuantity { get; set; }
    public int CurrentStock { get; set; }
    public int MinimumStockLevel { get; set; }
    public int ShortageQuantity { get; set; }
    public string ShelfLocation { get; set; } = default!;
    public bool IsQuarantined { get; set; }
    public DateTime ExpirationDate { get; set; }
    public string WarehouseName { get; set; } = default!;
    public string PharmacyName { get; set; } = default!;
    public bool IsRecalled { get; set; }
    public string Gtin { get; set; } = default!;
    public string RecallReason { get; set; } = default!;
}