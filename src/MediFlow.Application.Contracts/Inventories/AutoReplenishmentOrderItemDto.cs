using System;

namespace MediFlow.Inventories;

public class AutoReplenishmentOrderItemDto
{
    public Guid OrderItemId { get; set; }
    public Guid DrugId { get; set; }
    public string DrugName { get; set; } = default!;
    public Guid StockBatchId { get; set; }
    public string LotNumber { get; set; } = default!;
    public int RequestedQuantity { get; set; }
    public int ApprovedQuantity { get; set; }
}