using System;
using Volo.Abp.Application.Dtos;

namespace MediFlow.Shipments;

public class ShipmentItemDto : CreationAuditedEntityDto<Guid>
{
    public Guid ShipmentId { get; set; }
    public Guid StockBatchId { get; set; }
    public int Quantity { get; set; }

    // StockBatch & Drug bilgileri (N+1 önleme)
    public string? LotNumber { get; set; }
    public DateTime ExpirationDate { get; set; }
    public bool IsColdChain { get; set; }
    public Guid DrugId { get; set; }
    public string? DrugName { get; set; }
    public string? DrugBarcode { get; set; }
}