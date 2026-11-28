using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;
using MediFlow.Inventories;

namespace MediFlow.Inventories;

public interface IStockBatchAppService : ICrudAppService<StockBatchDto, Guid, PagedAndSortedResultRequestDto, CreateUpdateStockBatchDto>
{
    /// <summary>
    /// Manuel stok girişi/çıkışı. positive = giriş, negative = çıkış.
    /// </summary>
    Task AdjustStockAsync(Guid stockBatchId, int quantityChange, string description);

    /// <summary>
    /// Parti listesini FEFO (yakın→uzak SKT) sırasıyla döndürür.
    /// Her parti için ExpiryStatus (Expired / Critical30 / Warning90 / Safe) ve
    /// özet risk sayaçlarını içerir.
    /// Rol-bazlı kurum izolasyonu korunur (depo rolü sadece kendi deposunu görür).
    /// </summary>
    Task<StockBatchesWithExpiryResult> GetStockBatchesWithExpiryStatusAsync();

    /// <summary>
    /// GS1/İTS DataMatrix string'ini ayrıştırır ve GS1ParseResultDto döndürür.
    /// Format: (01)GTIN(21)SeriNo(17)SKT(10)PartiNo
    /// </summary>
    GS1ParseResultDto ParseDataMatrix(string dataMatrix);

    /// <summary>
    /// Parti geri çağırma: IsRecalled=true + RecallReason kaydet.
    /// Satış ve sevkiyat 403 engeller. Dağıtım zinciri döndürür.
    /// </summary>
    Task<RecallBatchResultDto> RecallBatchAsync(string batchNumber, string reason);

    /// <summary>
    /// Parti dağıtım zinciri: depo/eczane listesi döndürür (traceability).
    /// </summary>
    Task<BatchDistributionResultDto> GetBatchDistributionAsync(string batchNumber);
}