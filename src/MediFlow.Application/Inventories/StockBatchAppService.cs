using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;
using Volo.Abp.Domain.Repositories;
using Volo.Abp;
using Volo.Abp.Users;
using MediFlow.Drugs;
using MediFlow.Warehouses;
using MediFlow.Inventories;
using MediFlow.Pharmacies;
using MediFlow.Sales;
using MediFlow.Shipments;
using MediFlow.Invoices;
using MediFlow.Orders;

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
    private readonly IRepository<Pharmacy, Guid> _pharmacyRepository;
    private readonly IRepository<SaleItem, Guid> _saleItemRepository;
    private readonly IRepository<ShipmentItem, Guid> _shipmentItemRepository;
    private readonly IRepository<InvoiceItem, Guid> _invoiceItemRepository;
    private readonly IRepository<Shipment, Guid> _shipmentRepository;
    private readonly IRepository<PharmacyStock, Guid> _pharmacyStockRepository;
    private readonly IRepository<Order, Guid> _orderRepository;
    private readonly IRepository<OrderItem, Guid> _orderItemRepository;

    public StockBatchAppService(
        IRepository<StockBatch, Guid> repository,
        IRepository<StockMovementLog, Guid> stockMovementLogRepository,
        IRepository<Warehouse, Guid> warehouseRepository,
        IRepository<Drug, Guid> drugRepository,
        IRepository<Pharmacy, Guid> pharmacyRepository,
        IRepository<SaleItem, Guid> saleItemRepository,
        IRepository<ShipmentItem, Guid> shipmentItemRepository,
        IRepository<InvoiceItem, Guid> invoiceItemRepository,
        IRepository<Shipment, Guid> shipmentRepository,
        IRepository<PharmacyStock, Guid> pharmacyStockRepository,
        IRepository<Order, Guid> orderRepository,
        IRepository<OrderItem, Guid> orderItemRepository) : base(repository)
    {
        _stockMovementLogRepository = stockMovementLogRepository;
        _warehouseRepository = warehouseRepository;
        _drugRepository = drugRepository;
        _pharmacyRepository = pharmacyRepository;
        _saleItemRepository = saleItemRepository;
        _shipmentItemRepository = shipmentItemRepository;
        _invoiceItemRepository = invoiceItemRepository;
        _shipmentRepository = shipmentRepository;
        _pharmacyStockRepository = pharmacyStockRepository;
        _orderRepository = orderRepository;
        _orderItemRepository = orderItemRepository;
    }

    public override async Task<PagedResultDto<StockBatchDto>> GetListAsync(PagedAndSortedResultRequestDto input)
    {
        // 1. Depo rolü: yalnızca kendi deposundaki stok batch'leri dönsün
        var warehouseName = CurrentUser.FindClaim("WarehouseName")?.Value;
        if (!string.IsNullOrEmpty(warehouseName))
        {
            var warehouse = (await _warehouseRepository.GetListAsync(w => w.Name == warehouseName)).FirstOrDefault();
            if (warehouse != null)
            {
                var all = await Repository.GetListAsync(b => b.WarehouseId == warehouse.Id);
                return new PagedResultDto<StockBatchDto>(all.Count, ObjectMapper.Map<List<StockBatch>, List<StockBatchDto>>(all));
            }
            // Eşleşen depo bulunamadı: fail-closed, boş sonuç
            return new PagedResultDto<StockBatchDto>(0, new List<StockBatchDto>());
        }

        // 2. Eczane rolü (PharmacyAdmin/Sales): yalnızca kendi eczanesinin PharmacyStock'larına bağlı batch'leri
        var pharmacyName = CurrentUser.FindClaim("PharmacyName")?.Value;
        if (!string.IsNullOrEmpty(pharmacyName))
        {
            var pharmacy = (await _pharmacyRepository.GetListAsync(p => p.Name == pharmacyName)).FirstOrDefault();
            if (pharmacy != null)
            {
                // PharmacyStock üzerinden eczaneye atanmış lot numaralarını bul
                var pharmacyStockLotNumbers = await _pharmacyStockRepository.GetListAsync(ps => ps.PharmacyId == pharmacy.Id);
                var lotNumbers = pharmacyStockLotNumbers.Select(ps => ps.LotNumber).Distinct().ToList();

                if (lotNumbers.Count > 0)
                {
                    var all = await Repository.GetListAsync(b => lotNumbers.Contains(b.LotNumber));
                    return new PagedResultDto<StockBatchDto>(all.Count, ObjectMapper.Map<List<StockBatch>, List<StockBatchDto>>(all));
                }
                // Eczaneye atanmış lot yoksa: FEFO modalı için tüm batch'leri dön (B2B satış akışı)
                var allBatches = await Repository.GetListAsync();
                return new PagedResultDto<StockBatchDto>(allBatches.Count, ObjectMapper.Map<List<StockBatch>, List<StockBatchDto>>(allBatches));
            }
            // Eşleşen eczane bulunamadı: fail-closed, boş sonuç
            return new PagedResultDto<StockBatchDto>(0, new List<StockBatchDto>());
        }

        // 3. Admin/Supplier: tüm veriye erişim
        return await base.GetListAsync(input);
    }

    public async Task<StockBatchesWithExpiryResult> GetStockBatchesWithExpiryStatusAsync()
    {
        // 1. Depo rolü: yalnızca kendi deposundaki stok batch'leri dönsün (kurum izolasyonu)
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

        // 2. Eczane rolü (PharmacyAdmin/Sales): yalnızca kendi eczanesinin PharmacyStock'larına bağlı batch'leri
        var pharmacyName = CurrentUser.FindClaim("PharmacyName")?.Value;
        if (!string.IsNullOrEmpty(pharmacyName))
        {
            var pharmacy = (await _pharmacyRepository.GetListAsync(p => p.Name == pharmacyName)).FirstOrDefault();
            if (pharmacy != null)
            {
                var pharmacyStockLotNumbers = await _pharmacyStockRepository.GetListAsync(ps => ps.PharmacyId == pharmacy.Id);
                var lotNumbers = pharmacyStockLotNumbers.Select(ps => ps.LotNumber).Distinct().ToList();

                if (lotNumbers.Count > 0)
                {
                    var all = await Repository.GetListAsync(b => lotNumbers.Contains(b.LotNumber));
                    return BuildResult(all);
                }
                // Eczaneye atanmış lot yoksa boş dön
                return new StockBatchesWithExpiryResult { TotalCount = 0, RiskSummary = new StockBatchRiskSummary { TotalCount = 0 } };
            }
            // Eşleşen eczane bulunamadı: fail-closed, boş sonuç
            return new StockBatchesWithExpiryResult { TotalCount = 0, RiskSummary = new StockBatchRiskSummary { TotalCount = 0 } };
        }

        // 3. Admin/Supplier: tüm veriye erişim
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
                Gtin = batch.Gtin,
                IsRecalled = batch.IsRecalled,
                RecallReason = batch.RecallReason,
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

        // Geri çağrılmış partiden stok girişi yapılamaz
        if (batch.IsRecalled && quantityChange > 0)
        {
            throw new UserFriendlyException("Geri çağrılmış partiye stok girişi yapılamaz!");
        }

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

    /// <summary>
    /// GS1/İTS DataMatrix string'ini ayrıştırır ve GS1ParseResultDto döndürür.
    /// Format: (01)GTIN(21)SeriNo(17)SKT(10)PartiNo
    /// </summary>
    public GS1ParseResultDto ParseDataMatrix(string dataMatrix)
    {
        return GS1DataMatrixParser.Parse(dataMatrix);
    }

    /// <summary>
    /// Parti geri çağırma: IsRecalled=true + RecallReason kaydet.
    /// Satış ve sevkiyat 403 engeller. Dağıtım zinciri döndürür.
    /// </summary>
    public async Task<RecallBatchResultDto> RecallBatchAsync(string batchNumber, string reason)
    {
        if (string.IsNullOrWhiteSpace(batchNumber))
            throw new UserFriendlyException("Parti numarası (LotNumber) zorunludur.");

        if (string.IsNullOrWhiteSpace(reason))
            throw new UserFriendlyException("Geri çağırma nedeni zorunludur.");

        // Parti bul
        var batch = await Repository.FirstOrDefaultAsync(b => b.LotNumber == batchNumber);
        if (batch == null)
            throw new UserFriendlyException($"Parti numarası '{batchNumber}' bulunamadı.");

        // Zaten geri çağrılmış mı?
        if (batch.IsRecalled)
            throw new UserFriendlyException($"Parti '{batchNumber}' zaten geri çağırılmış. Neden: {batch.RecallReason}");

        // IsRecalled = true + RecallReason = reason
        batch.IsRecalled = true;
        batch.RecallReason = reason;
        await Repository.UpdateAsync(batch);

        // Dağıtım zincirini topla
        var distribution = await BuildDistributionListAsync(batch);

        return new RecallBatchResultDto
        {
            Recalled = true,
            Distribution = distribution
        };
    }

    /// <summary>
    /// Parti dağıtım zinciri: depo/eczane listesi döndürür (traceability).
    /// </summary>
    public async Task<BatchDistributionResultDto> GetBatchDistributionAsync(string batchNumber)
    {
        if (string.IsNullOrWhiteSpace(batchNumber))
            throw new UserFriendlyException("Parti numarası (LotNumber) zorunludur.");

        var batch = await Repository.FirstOrDefaultAsync(b => b.LotNumber == batchNumber);
        if (batch == null)
            throw new UserFriendlyException($"Parti numarası '{batchNumber}' bulunamadı.");

        var distribution = await BuildDistributionListAsync(batch);

        return new BatchDistributionResultDto
        {
            BatchNumber = batchNumber,
            IsRecalled = batch.IsRecalled,
            RecallReason = batch.RecallReason,
            Distribution = distribution
        };
    }

    private async Task<List<DistributionItemDto>> BuildDistributionListAsync(StockBatch batch)
    {
        var distribution = new List<DistributionItemDto>();

        // 1. Depo miktarı (Warehouse -> StockBatch) - halihazırda depoda bekleyen
        var warehouseBatches = await Repository.GetListAsync(b => b.LotNumber == batch.LotNumber);
        foreach (var warehouseBatch in warehouseBatches)
        {
            var warehouse = await _warehouseRepository.GetAsync(warehouseBatch.WarehouseId);
            if (warehouse != null)
            {
                distribution.Add(new DistributionItemDto
                {
                    Type = "warehouse",
                    Name = warehouse.Name,
                    Quantity = warehouseBatch.Quantity
                });
            }
        }

        // 2. Eczane raf stokları (PharmacyStock) - eczanede fiziksel olarak bulunan
        var pharmacyStocks = await _pharmacyStockRepository.GetListAsync(ps => ps.LotNumber == batch.LotNumber);
        foreach (var stock in pharmacyStocks)
        {
            var pharmacy = await _pharmacyRepository.GetAsync(stock.PharmacyId);
            if (pharmacy != null)
            {
                AddOrUpdatePharmacy(distribution, pharmacy.Name, stock.Quantity);
            }
        }

        // 3. Sevkiyat kalemleri (ShipmentItem) - eczaneye gönderilen
        var shipmentItems = await _shipmentItemRepository.GetListAsync(si => si.StockBatchId == batch.Id);
        foreach (var item in shipmentItems)
        {
            var shipment = await _shipmentRepository.GetAsync(item.ShipmentId);
            var pharmacy = await _pharmacyRepository.GetAsync(shipment.PharmacyId);
            if (pharmacy != null)
            {
                // Sevkiyat miktarını ekle (PharmacyStock'da zaten varsa eklemeyiz, ayrı kalemdir)
                AddOrUpdatePharmacy(distribution, pharmacy.Name, item.Quantity, "shipment");
            }
        }

        // 4. Fatura kalemleri (InvoiceItem) - fatura kesilen
        var invoiceItems = await _invoiceItemRepository.GetListAsync(ii => ii.StockBatchId == batch.Id);
        // Fatura kalemleri genellikle satışları kapsar, ayrıca ekleme yapmayız
        // (PharmacyStock + ShipmentItem yeterli izlenebilirlik sağlar)

        return distribution;
    }

    private void AddOrUpdatePharmacy(List<DistributionItemDto> distribution, string pharmacyName, int quantity, string source = "pharmacyStock")
    {
        var existing = distribution.FirstOrDefault(d => d.Type == "pharmacy" && d.Name == pharmacyName && d.Quantity > 0);
        if (existing != null)
        {
            existing.Quantity += quantity;
        }
        else
        {
            distribution.Add(new DistributionItemDto
            {
                Type = "pharmacy",
                Name = pharmacyName,
                Quantity = quantity
            });
        }
    }

    public async Task<List<CriticalStockDto>> GetCriticalStocksAsync()
    {
        // 1. Depo rolü: yalnızca kendi deposundaki kritik stokları dönsün
        var warehouseName = CurrentUser.FindClaim("WarehouseName")?.Value;
        if (!string.IsNullOrEmpty(warehouseName))
        {
            var warehouse = (await _warehouseRepository.GetListAsync(w => w.Name == warehouseName)).FirstOrDefault();
            if (warehouse != null)
            {
                var batches = await Repository.GetListAsync(b => b.WarehouseId == warehouse.Id && b.Quantity < b.MinimumStockLevel);
                return BuildCriticalStockResult(batches, warehouse.Name);
            }
            return new List<CriticalStockDto>();
        }

        // 2. Eczane rolü: yalnızca kendi eczanesinin PharmacyStock'larına bağlı batch'leri
        var pharmacyName = CurrentUser.FindClaim("PharmacyName")?.Value;
        if (!string.IsNullOrEmpty(pharmacyName))
        {
            var pharmacy = (await _pharmacyRepository.GetListAsync(p => p.Name == pharmacyName)).FirstOrDefault();
            if (pharmacy != null)
            {
                // Eczaneye atanmış lot numaralarını bul
                var pharmacyStockLotNumbers = await _pharmacyStockRepository.GetListAsync(ps => ps.PharmacyId == pharmacy.Id);
                var lotNumbers = pharmacyStockLotNumbers.Select(ps => ps.LotNumber).Distinct().ToList();

                if (lotNumbers.Count > 0)
                {
                    var batches = await Repository.GetListAsync(b => lotNumbers.Contains(b.LotNumber) && b.Quantity < b.MinimumStockLevel);
                    return BuildCriticalStockResult(batches, null);
                }
                return new List<CriticalStockDto>();
            }
            return new List<CriticalStockDto>();
        }

        // 3. Admin/Supplier: tüm veriye erişim
        var allBatches = await Repository.GetListAsync(b => b.Quantity < b.MinimumStockLevel);
        return BuildCriticalStockResult(allBatches, null);
    }

    private List<CriticalStockDto> BuildCriticalStockResult(List<StockBatch> batches, string warehouseName)
    {
        var result = new List<CriticalStockDto>();

        foreach (var batch in batches)
        {
            var drug = _drugRepository.FirstOrDefaultAsync(d => d.Id == batch.DrugId).Result;
            var warehouse = warehouseName != null
                ? _warehouseRepository.FirstOrDefaultAsync(w => w.Name == warehouseName).Result
                : _warehouseRepository.GetAsync(batch.WarehouseId).Result;

            var availableQuantity = batch.Quantity - batch.ReservedQuantity;
            var shortageQuantity = Math.Max(0, batch.MinimumStockLevel - availableQuantity);

            result.Add(new CriticalStockDto
            {
                StockBatchId = batch.Id,
                DrugId = batch.DrugId,
                DrugName = drug?.Name ?? "Bilinmeyen İlaç",
                WarehouseId = batch.WarehouseId,
                WarehouseName = warehouse?.Name ?? "Merkez Depo",
                LotNumber = batch.LotNumber,
                ExpirationDate = batch.ExpirationDate,
                Quantity = batch.Quantity,
                ReservedQuantity = batch.ReservedQuantity,
                AvailableQuantity = availableQuantity,
                MinimumStockLevel = batch.MinimumStockLevel,
                ShortageQuantity = shortageQuantity,
                ShelfLocation = batch.ShelfLocation,
                IsQuarantined = batch.IsQuarantined,
                Gtin = batch.Gtin,
                IsRecalled = batch.IsRecalled,
                RecallReason = batch.RecallReason
            });
        }

        // FEFO: yakın SKT'ten uzak SKT'ye sırala
        result.Sort((a, b) => a.ExpirationDate.CompareTo(b.ExpirationDate));
        return result;
    }

    public async Task<AutoReplenishmentOrderResultDto> CreateAutoReplenishmentOrderAsync(CreateAutoReplenishmentOrderInputDto input)
    {
        if (input.StockBatchIds == null || input.StockBatchIds.Count == 0)
            throw new UserFriendlyException("En az bir stok batch ID'si zorunludur.");

        var role = CurrentUser.FindClaim(ClaimTypes.Role)?.Value;
        var pharmacyName = CurrentUser.FindClaim("PharmacyName")?.Value;
        var warehouseName = CurrentUser.FindClaim("WarehouseName")?.Value;

        var pharmacy = await _pharmacyRepository.FirstOrDefaultAsync(p => p.Name == pharmacyName);
        var warehouse = await _warehouseRepository.FirstOrDefaultAsync(w => w.Name == warehouseName);

        if (role == "PharmacyAdmin" && pharmacy == null)
            throw new UserFriendlyException("Eczane rolü için geçerli eczane bulunamadı.");

        if (role == "WarehouseAdmin" && warehouse == null)
            throw new UserFriendlyException("Depo rolü için geçerli depo bulunamadı.");

        // Seçilen batch'leri filtrele (rol bazlı izolasyon)
        var selectedBatches = await Repository.GetListAsync(b => input.StockBatchIds.Contains(b.Id));

        if (role == "PharmacyAdmin" && pharmacy != null)
        {
            // Eczane rolü: eczaneye atanmış lot numaralarını kontrol et
            var pharmacyStockLotNumbers = await _pharmacyStockRepository.GetListAsync(ps => ps.PharmacyId == pharmacy.Id);
            var lotNumbers = pharmacyStockLotNumbers.Select(ps => ps.LotNumber).Distinct().ToList();
            selectedBatches = selectedBatches.Where(b => lotNumbers.Contains(b.LotNumber)).ToList();
        }
        else if (role == "WarehouseAdmin" && warehouse != null)
        {
            // Depo rolü: kendi deposundaki batch'leri kontrol et
            selectedBatches = selectedBatches.Where(b => b.WarehouseId == warehouse.Id).ToList();
        }

        if (selectedBatches.Count == 0)
            throw new UserFriendlyException("Geçerli stok batch'i bulunamadı.");

        // Sipariş numarası oluştur
        var orderNumber = $"ORD-AUTO-{DateTime.UtcNow:yyyyMMddHHmmss}";

        var order = new Order
        {
            PharmacyId = pharmacy?.Id ?? Guid.Empty,
            WarehouseId = warehouse?.Id,
            OrderNumber = orderNumber,
            OrderDate = DateTime.UtcNow,
            Status = OrderStatus.Pending,
            Notes = "Otomatik ikmal siparişi (TASLAK)"
        };

        order = await _orderRepository.InsertAsync(order);

        var orderItems = new List<AutoReplenishmentOrderItemDto>();

        foreach (var batch in selectedBatches)
        {
            var drug = await _drugRepository.GetAsync(batch.DrugId);
            var availableQuantity = batch.Quantity - batch.ReservedQuantity;
            var shortageQuantity = Math.Max(0, batch.MinimumStockLevel - availableQuantity);

            if (shortageQuantity <= 0) continue;

            var orderItem = new OrderItem
            {
                OrderId = order.Id,
                DrugId = batch.DrugId,
                RequestedQuantity = shortageQuantity,
                ApprovedQuantity = shortageQuantity,
                StockBatchId = batch.Id
            };

            orderItem = await _orderItemRepository.InsertAsync(orderItem);

            // Stok rezervasyonu yap (FIFO mantığıyla)
            if (orderItem.ApprovedQuantity > 0)
            {
                await ReserveStockForOrderItemAsync(orderItem);
            }

            orderItems.Add(new AutoReplenishmentOrderItemDto
            {
                OrderItemId = orderItem.Id,
                DrugId = batch.DrugId,
                DrugName = drug.Name,
                StockBatchId = batch.Id,
                LotNumber = batch.LotNumber,
                RequestedQuantity = orderItem.RequestedQuantity,
                ApprovedQuantity = orderItem.ApprovedQuantity
            });
        }

        if (orderItems.Count == 0)
        {
            await _orderRepository.DeleteAsync(order.Id);
            throw new UserFriendlyException("Otomatik ikmal için yeterli stok eksikliği bulunamadı.");
        }

        return new AutoReplenishmentOrderResultDto
        {
            OrderId = order.Id,
            OrderNumber = order.OrderNumber,
            OrderDate = order.OrderDate,
            Status = order.Status.ToString(),
            TotalItems = orderItems.Count,
            Items = orderItems
        };
    }

    private async Task ReserveStockForOrderItemAsync(OrderItem item)
    {
        var batches = (await Repository.GetListAsync(b => b.DrugId == item.DrugId))
            .OrderBy(b => b.ExpirationDate)
            .ToList();

        int remaining = item.ApprovedQuantity;
        foreach (var batch in batches.Where(b => (b.Quantity - b.ReservedQuantity) > 0))
        {
            if (remaining <= 0) break;

            int available = batch.Quantity - batch.ReservedQuantity;
            int reserveAmount = Math.Min(available, remaining);

            batch.ReservedQuantity += reserveAmount;
            await Repository.UpdateAsync(batch);

            remaining -= reserveAmount;
        }

        if (remaining > 0)
        {
            throw new UserFriendlyException($"Yetersiz stok! {remaining} kutu eksik kalacak.");
        }
    }
}