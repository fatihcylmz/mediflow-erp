using System;
using System.Collections.Generic;

namespace MediFlow.Inventories;

/// <summary>
/// GS1 DataMatrix ayrıştırma sonucu DTO.
/// StockBatch oluşturma akışında otomatik doldurma için kullanılır.
/// </summary>
public class GS1ParseResultDto
{
    /// <summary>GTIN (14 haneli barkod) - AI 01</summary>
    public string Gtin { get; set; }

    /// <summary>Seri No - AI 21</summary>
    public string SerialNumber { get; set; }

    /// <summary>Son Kullanma Tarihi - AI 17 (null ise ayrıştırılamamış)</summary>
    public DateTime? ExpirationDate { get; set; }

    /// <summary>Parti No (Lot) - AI 10</summary>
    public string BatchNumber { get; set; }
}
