using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;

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
}