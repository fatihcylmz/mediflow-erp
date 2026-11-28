using System;
using System.Collections.Generic;

namespace MediFlow.Inventories;

/// <summary>
/// Tek bir parti ile ilgili SKT durumu ve özet bilgilerini taşır.
/// FEFO (yakın→uzak) sıralı olarak döndürülür.
/// </summary>
public class StockBatchExpiryResult
{
    public Guid Id { get; set; }
    public Guid DrugId { get; set; }
    public Guid WarehouseId { get; set; }
    public Guid SupplierId { get; set; }
    public string LotNumber { get; set; }
    public DateTime ExpirationDate { get; set; }
    public int Quantity { get; set; }
    public int ReservedQuantity { get; set; }
    public string ShelfLocation { get; set; }
    public bool IsQuarantined { get; set; }
    public string Gtin { get; set; }
    public bool IsRecalled { get; set; }
    public string RecallReason { get; set; }
    public ExpiryStatus ExpiryStatus { get; set; }
}

/// <summary>
/// Parti SKT risk kümülatif sayaçları.
/// </summary>
public class StockBatchRiskSummary
{
    public int ExpiredCount { get; set; }
    public int Critical30Count { get; set; }
    public int Warning90Count { get; set; }
    public int SafeCount { get; set; }
    public int TotalCount { get; set; }
}

/// <summary>
/// GetStockBatchesWithExpiryStatusAsync yanıtı: FEFO-sıralı parti listesi + risk özeti.
/// </summary>
public class StockBatchesWithExpiryResult
{
    public List<StockBatchExpiryResult> Items { get; set; } = new();
    public StockBatchRiskSummary RiskSummary { get; set; } = new();
    public int TotalCount { get; set; }
}

/// <summary>
/// Son kullanma tarihi risk durumu.
/// </summary>
public enum ExpiryStatus
{
    Expired,
    Critical30,
    Warning90,
    Safe
}
