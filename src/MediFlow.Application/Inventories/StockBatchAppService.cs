using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;
using Volo.Abp.Domain.Repositories;
using Volo.Abp;
using Volo.Abp.Users;
using MediFlow.Drugs;
using MediFlow.Warehouses;

namespace MediFlow.Inventories;

public class StockBatchAppService : CrudAppService<
    StockBatch,
    StockBatchDto,
    Guid,
    PagedAndSortedResultRequestDto,
    CreateUpdateStockBatchDto>, IStockBatchAppService
{
    private readonly IRepository<StockMovementLog, Guid> _stockMovementLogRepository;
    private readonly IRepository<Warehouse, Guid> _warehouseRepository;
    private readonly IRepository<Drug, Guid> _drugRepository;

    public StockBatchAppService(
        IRepository<StockBatch, Guid> repository,
        IRepository<StockMovementLog, Guid> stockMovementLogRepository,
        IRepository<Warehouse, Guid> warehouseRepository,
        IRepository<Drug, Guid> drugRepository) : base(repository)
    {
        _stockMovementLogRepository = stockMovementLogRepository;
        _warehouseRepository = warehouseRepository;
        _drugRepository = drugRepository;
    }

    public override async Task<PagedResultDto<StockBatchDto>> GetListAsync(PagedAndSortedResultRequestDto input)
    {
        // Depo rolü: yalnızca kendi deposundaki stok batch'leri dönsün
        var warehouseName = CurrentUser.FindClaim("WarehouseName")?.Value;
        if (!string.IsNullOrEmpty(warehouseName))
        {
            var warehouse = (await _warehouseRepository.GetListAsync(w => w.Name == warehouseName)).FirstOrDefault();
            if (warehouse != null)
            {
                var all = await Repository.GetListAsync(b => b.WarehouseId == warehouse.Id);
                return new PagedResultDto<StockBatchDto>(all.Count, ObjectMapper.Map<List<StockBatch>, List<StockBatchDto>>(all));
            }
        }
        return await base.GetListAsync(input);
    }

    public async Task<StockBatchesWithExpiryResult> GetStockBatchesWithExpiryStatusAsync()
    {
        // Depo rolü: yalnızca kendi deposundaki stok batch'leri dönsün (kurum izolasyonu)
        var warehouseName = CurrentUser.FindClaim("WarehouseName")?.Value;
        if (!string.IsNullOrEmpty(warehouseName))
        {
            var warehouse = (await _warehouseRepository.GetListAsync(w => w.Name == warehouseName)).FirstOrDefault();
            if (warehouse != null)
            {
                var all = await Repository.GetListAsync(b => b.WarehouseId == warehouse.Id);
                return BuildResult(all);
            }
            // Eşleşen depo bulunamadı: fail-closed, boş sonuç
            return new StockBatchesWithExpiryResult { TotalCount = 0, RiskSummary = new StockBatchRiskSummary { TotalCount = 0 } };
        }

        var allBatches = await Repository.GetListAsync();
        return BuildResult(allBatches);
    }

    private static StockBatchesWithExpiryResult BuildResult(List<StockBatch> batches)
    {
        var now = DateTime.UtcNow.Date;
        var result = new StockBatchesWithExpiryResult
        {
            TotalCount = batches.Count,
            RiskSummary = new StockBatchRiskSummary { TotalCount = batches.Count }
        };

        foreach (var batch in batches)
        {
            var daysRemaining = (batch.ExpirationDate.Date - now).Days;

            var status = daysRemaining < 0
                ? ExpiryStatus.Expired
                : daysRemaining <= 30
                    ? ExpiryStatus.Critical30
                    : daysRemaining <= 90
                        ? ExpiryStatus.Warning90
                        : ExpiryStatus.Safe;

            result.Items.Add(new StockBatchExpiryResult
            {
                Id = batch.Id,
                DrugId = batch.DrugId,
                WarehouseId = batch.WarehouseId,
                SupplierId = batch.SupplierId,
                LotNumber = batch.LotNumber,
                ExpirationDate = batch.ExpirationDate,
                Quantity = batch.Quantity,
                ReservedQuantity = batch.ReservedQuantity,
                ShelfLocation = batch.ShelfLocation,
                IsQuarantined = batch.IsQuarantined,
                ExpiryStatus = status
            });
        }

        // FEFO: yakın SKT'ten uzak SKT'ye sırala
        result.Items = result.Items.OrderBy(i => i.ExpirationDate).ToList();

        result.RiskSummary.ExpiredCount = result.Items.Count(i => i.ExpiryStatus == ExpiryStatus.Expired);
        result.RiskSummary.Critical30Count = result.Items.Count(i => i.ExpiryStatus == ExpiryStatus.Critical30);
        result.RiskSummary.Warning90Count = result.Items.Count(i => i.ExpiryStatus == ExpiryStatus.Warning90);
        result.RiskSummary.SafeCount = result.Items.Count(i => i.ExpiryStatus == ExpiryStatus.Safe);

        return result;
    }

    /// <summary>
    /// Manuel stok girişi (quantityChange > 0) veya çıkışı (quantityChange < 0).
    /// Giriş: depoya yeni lot eklenirken. Çıkış: hasar/kullanım/iade işlemlerinde.
    /// </summary>
    public async Task AdjustStockAsync(Guid stockBatchId, int quantityChange, string description)
    {
        // [V2] Validasyon: Description boş geçilemez
        if (string.IsNullOrWhiteSpace(description))
        {
            throw new UserFriendlyException("Stok işlemi için açıklama (description) alanı zorunludur!");
        }

        var batch = await Repository.GetAsync(stockBatchId);

        if (batch.IsQuarantined && quantityChange > 0)
        {
            throw new UserFriendlyException("Karantina altında olan partiye stok girişi yapılamaz!");
        }

        if (batch.Quantity + quantityChange < 0)
        {
            throw new UserFriendlyException($"Stok yetersiz! Mevcut: {batch.Quantity}, işlem: {quantityChange}");
        }

        batch.Quantity += quantityChange;
        await Repository.UpdateAsync(batch);

        // Hareket logu kaydet
        var movementType = quantityChange > 0 ? StockMovementType.Entry : StockMovementType.Scrap;
        await _stockMovementLogRepository.InsertAsync(new StockMovementLog
        {
            StockBatchId = stockBatchId,
            MovementType = movementType,
            QuantityChange = quantityChange,
            Description = description ?? "Manuel stok işlemi"
        });
    }

    public override async Task<StockBatchDto> CreateAsync(CreateUpdateStockBatchDto input)
    {
        // [#10 Soğuk zincir validasyonu] RequiresColdChain=true olan ilaçlar sadece HasColdStorage=true depoya girebilir
        var drug = await _drugRepository.GetAsync(input.DrugId);
        if (drug.RequiresColdChain && !input.IsQuarantined)
        {
            var warehouse = await _warehouseRepository.GetAsync(input.WarehouseId);
            if (!warehouse.HasColdStorage)
            {
                throw new UserFriendlyException("Soğuk zincir gerektiren ilaçlar sadece soğuk depolara atanabilir!");
            }
        }

        return await base.CreateAsync(input);
    }
}