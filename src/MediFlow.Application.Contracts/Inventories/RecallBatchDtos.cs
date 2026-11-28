using System;
using System.Collections.Generic;

namespace MediFlow.Inventories;

/// <summary>
/// POST /api/app/stock-batch/recall body DTO
/// </summary>
public class RecallBatchInputDto
{
    /// <summary>Parti numarası (LotNumber)</summary>
    public string BatchNumber { get; set; }

    /// <summary>Geri çağırma nedeni (zorunlu)</summary>
    public string Reason { get; set; }
}

/// <summary>
/// POST /api/app/stock-batch/recall yanıt DTO
/// </summary>
public class RecallBatchResultDto
{
    public bool Recalled { get; set; }

    /// <summary>Partinin dağıtıldığı depo/eczane listesi</summary>
    public List<DistributionItemDto> Distribution { get; set; } = new();
}

/// <summary>
/// Dağıtım zinciri kalemi
/// </summary>
public class DistributionItemDto
{
    /// <summary>'warehouse' veya 'pharmacy'</summary>
    public string Type { get; set; }

    /// <summary>Kurum adı (depo/eczane)</summary>
    public string Name { get; set; }

    /// <summary>Dağıtılan toplam miktar (kutu)</summary>
    public int Quantity { get; set; }
}

/// <summary>
/// GET /api/app/stock-batch/distribution?batchNumber={no} yanıt DTO
/// </summary>
public class BatchDistributionResultDto
{
    public string BatchNumber { get; set; }
    public bool IsRecalled { get; set; }
    public string RecallReason { get; set; }
    public List<DistributionItemDto> Distribution { get; set; } = new();
}
