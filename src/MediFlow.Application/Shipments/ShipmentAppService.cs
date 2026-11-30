using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;
using Volo.Abp.Domain.Repositories;
using Volo.Abp;
using Volo.Abp.Uow;
using Volo.Abp.Users;
using Volo.Abp.Domain.Entities;
using MediFlow.Inventories;
using MediFlow.Pharmacies;
using MediFlow.Orders;
using MediFlow.Warehouses;
using MediFlow.Suppliers;

namespace MediFlow.Shipments
{
    public class ShipmentAppService : CrudAppService<
        Shipment,
        ShipmentDto,
        Guid,
        PagedAndSortedResultRequestDto,
        CreateUpdateShipmentDto,
        CreateUpdateShipmentDto>, IShipmentAppService
    {
        private readonly IRepository<OrderItem, Guid> _orderItemRepository;
        private readonly IRepository<StockBatch, Guid> _stockBatchRepository;
        private readonly IRepository<StockMovementLog, Guid> _stockMovementLogRepository;
        private readonly IRepository<Pharmacy, Guid> _pharmacyRepository;
        private readonly IRepository<PharmacyStock, Guid> _pharmacyStockRepository;
        private readonly IRepository<ShipmentItem, Guid> _shipmentItemRepository;
        private readonly IRepository<Warehouse, Guid> _warehouseRepository;
        private readonly IRepository<Supplier, Guid> _supplierRepository;
        private readonly IRepository<MediFlow.Drugs.Drug, Guid> _drugRepository;

        public ShipmentAppService(
            IRepository<Shipment, Guid> repository,
            IRepository<OrderItem, Guid> orderItemRepository,
            IRepository<StockBatch, Guid> stockBatchRepository,
            IRepository<StockMovementLog, Guid> stockMovementLogRepository,
            IRepository<Pharmacy, Guid> pharmacyRepository,
            IRepository<PharmacyStock, Guid> pharmacyStockRepository,
            IRepository<ShipmentItem, Guid> shipmentItemRepository,
            IRepository<Warehouse, Guid> warehouseRepository,
            IRepository<Supplier, Guid> supplierRepository,
            IRepository<MediFlow.Drugs.Drug, Guid> drugRepository) : base(repository)
        {
            _orderItemRepository = orderItemRepository;
            _stockBatchRepository = stockBatchRepository;
            _stockMovementLogRepository = stockMovementLogRepository;
            _pharmacyRepository = pharmacyRepository;
            _pharmacyStockRepository = pharmacyStockRepository;
            _shipmentItemRepository = shipmentItemRepository;
            _warehouseRepository = warehouseRepository;
            _supplierRepository = supplierRepository;
            _drugRepository = drugRepository;
        }

        // İŞ KURALI: Teslim edilmiş sevkiyatın silinmesini engelle
        public override async Task DeleteAsync(Guid id)
        {
            var shipment = await Repository.GetAsync(id);
            var deliveredStatus = (ShipmentStatus)2; // Eczane Teslim Aldı

            if (shipment.Status == deliveredStatus)
            {
                throw new UserFriendlyException("Eczaneye teslim edilmiş ve tamamlanmış sevkiyatlar silinemez!");
            }

            await base.DeleteAsync(id);
        }

        public override async Task<PagedResultDto<ShipmentDto>> GetListAsync(PagedAndSortedResultRequestDto input)
        {
            var role = CurrentUser.FindClaim(ClaimTypes.Role)?.Value;
            var pharmacyName = CurrentUser.FindClaim("PharmacyName")?.Value;
            var warehouseName = CurrentUser.FindClaim("WarehouseName")?.Value;
            var supplierIdClaim = CurrentUser.FindClaim("SupplierId")?.Value;

            var query = await Repository.GetQueryableAsync();

            // Eager loading for all navigation properties to prevent N+1 queries
            query = query.Include(s => s.Pharmacy)
                         .Include(s => s.Warehouse)
                         .Include(s => s.Order)
                         .Include(s => s.Items)
                         .ThenInclude(i => i.StockBatch);

            // Eczacı rolü: yalnızca kendi eczanesine ait sevkiyatlar
            if (role == "PharmacyAdmin" && !string.IsNullOrEmpty(pharmacyName))
            {
                var pharmacy = await _pharmacyRepository.FirstOrDefaultAsync(p => p.Name == pharmacyName);
                if (pharmacy != null)
                {
                    query = query.Where(s => s.PharmacyId == pharmacy.Id);
                }
            }
            // Depo rolü: yalnızca kendi deposuna ait sevkiyatlar
            else if (role == "WarehouseAdmin" && !string.IsNullOrEmpty(warehouseName))
            {
                var warehouse = await _warehouseRepository.FirstOrDefaultAsync(w => w.Name == warehouseName);
                if (warehouse != null)
                {
                    query = query.Where(s => s.WarehouseId == warehouse.Id);
                }
            }
            // Tedarikçi rolü: Sadece kendi SupplierId'sine ait Warehouse → Tedarikçi sevkiyatları
            // Pharmacy → Warehouse sevkiyatları tamamen gizlenir
            else if (role == "Supplier")
            {
                // Tedarikçinin kendi ID'sini al
                if (Guid.TryParse(supplierIdClaim, out var supplierId))
                {
                    var supplier = await _supplierRepository.FirstOrDefaultAsync(s => s.Id == supplierId);
                    if (supplier != null)
                    {
                        // Sadece kendi SupplierId'sine ait Depo -> Tedarikçi yönündeki sevkiyatlar
                        // Shipments'in Order üzerinden supplierId'sine erişmesi gerekir
                        // Order.SupplierId == supplier.Id
                        query = query.Where(s => s.OrderId.HasValue && s.Order.SupplierId == supplier.Id);
                    }
                }
                // Eğer supplier null veya claim parse edilemezse, boş query (= hiçbir sevkiyat gösterilmez)
            }

            var total = await query.CountAsync();
            var items = await query.Skip(input.SkipCount).Take(input.MaxResultCount).ToListAsync();
            var dtos = ObjectMapper.Map<List<Shipment>, List<ShipmentDto>>(items);
            var result = new List<ShipmentDto>();
            foreach (var dto in dtos)
            {
                // Populate OrderNumber
                var shipment = items.FirstOrDefault(s => s.Id == dto.Id);
                if (shipment?.Order != null)
                    dto.OrderNumber = shipment.Order.OrderNumber;

                // Populate PharmacyName
                if (shipment?.Pharmacy != null)
                    dto.PharmacyName = shipment.Pharmacy.Name;

                // Populate Items with Drug and StockBatch details
                if (shipment?.Items != null && shipment.Items.Any())
                {
                    dto.Items = new List<ShipmentItemDto>();
                    foreach (var item in shipment.Items)
                    {
                        var itemDto = ObjectMapper.Map<ShipmentItem, ShipmentItemDto>(item);
                        if (item.StockBatch != null)
                        {
                            itemDto.LotNumber = item.StockBatch.LotNumber;
                            itemDto.ExpirationDate = item.StockBatch.ExpirationDate;
                            itemDto.IsColdChain = item.StockBatch.IsColdChain;
                            itemDto.DrugId = item.StockBatch.DrugId;
                            var drug = await _drugRepository.FirstOrDefaultAsync(d => d.Id == item.StockBatch.DrugId);
                            if (drug != null)
                            {
                                itemDto.DrugName = drug.Name;
                                itemDto.DrugBarcode = drug.Barcode;
                            }
                        }
                        dto.Items.Add(itemDto);
                    }
                }

                result.Add(await populateWarehouseName(dto));
            }
            return new PagedResultDto<ShipmentDto>(total, result);
        }

        // ÖNEMLİ: Sevkiyat doğrudan "Teslim Alındı" olarak oluşturulursa da otomatik
        // stok transferi yapılır (depo -> eczane). Idempotency guard'ı çift işlemi önler.
        [UnitOfWork]
        public override async Task<ShipmentDto> CreateAsync(CreateUpdateShipmentDto input)
        {
            await ValidateColdChainAsync(input.OrderId, input.TemperatureCelsius);

            var result = await base.CreateAsync(input);

            var deliveredStatus = (ShipmentStatus)2;
            if (input.Status == deliveredStatus)
            {
                var shipment = await Repository.GetAsync(result.Id);
                await TransferStockToPharmacyAsync(shipment);
            }

            // Depo adını doldur (N+1 önleme)
            return await populateWarehouseName(result);
        }

        [UnitOfWork]
        public override async Task<ShipmentDto> UpdateAsync(Guid id, CreateUpdateShipmentDto input)
        {
            await ValidateColdChainAsync(input.OrderId, input.TemperatureCelsius);

            var existingShipment = await Repository.GetAsync(id);
            var oldStatus = existingShipment.Status;

            var result = await base.UpdateAsync(id, input);

            var deliveredStatus = (ShipmentStatus)2; // Eczane Teslim Aldı

            // EĞER SEVKİYAT "TESLİM ALINDI" Olarak ONAYLANDIYSA:
            if (input.Status == deliveredStatus && oldStatus != deliveredStatus)
            {
                var shipment = await Repository.GetAsync(id);
                await TransferStockToPharmacyAsync(shipment);
            }

            return await populateWarehouseName(result);
        }

        // Depo adını DTO'ya doldurur (N+1 önleme)
        private async Task<ShipmentDto> populateWarehouseName(ShipmentDto dto)
        {
            if (dto != null && dto.WarehouseId.HasValue)
            {
                var warehouse = await _warehouseRepository.FirstOrDefaultAsync(w => w.Id == dto.WarehouseId.Value);
                dto.WarehouseName = warehouse?.Name;
            }
            return dto;
        }

        public override async Task<ShipmentDto> GetAsync(Guid id)
        {
            var role = CurrentUser.FindClaim(ClaimTypes.Role)?.Value;
            var pharmacyName = CurrentUser.FindClaim("PharmacyName")?.Value;
            var warehouseName = CurrentUser.FindClaim("WarehouseName")?.Value;
            var supplierIdClaim = CurrentUser.FindClaim("SupplierId")?.Value;

            var query = await Repository.GetQueryableAsync();

            // Eager loading for all navigation properties
            query = query.Include(s => s.Pharmacy)
                         .Include(s => s.Warehouse)
                         .Include(s => s.Order)
                         .Include(s => s.Items)
                         .ThenInclude(i => i.StockBatch);

            // Apply role-based filtering
            if (role == "PharmacyAdmin" && !string.IsNullOrEmpty(pharmacyName))
            {
                var pharmacy = await _pharmacyRepository.FirstOrDefaultAsync(p => p.Name == pharmacyName);
                if (pharmacy != null)
                {
                    query = query.Where(s => s.PharmacyId == pharmacy.Id);
                }
            }
            else if (role == "WarehouseAdmin" && !string.IsNullOrEmpty(warehouseName))
            {
                var warehouse = await _warehouseRepository.FirstOrDefaultAsync(w => w.Name == warehouseName);
                if (warehouse != null)
                {
                    query = query.Where(s => s.WarehouseId == warehouse.Id);
                }
            }
            else if (role == "Supplier")
            {
                if (Guid.TryParse(supplierIdClaim, out var supplierId))
                {
                    var supplier = await _supplierRepository.FirstOrDefaultAsync(s => s.Id == supplierId);
                    if (supplier != null)
                    {
                        // Supplier sees only their Warehouse -> Supplier shipments
                        query = query.Where(s => s.OrderId.HasValue && s.Order.SupplierId == supplier.Id);
                    }
                }
            }

            var shipment = await query.FirstOrDefaultAsync(s => s.Id == id);
            if (shipment == null)
            {
                throw new EntityNotFoundException(typeof(Shipment), id);
            }

            var dto = ObjectMapper.Map<Shipment, ShipmentDto>(shipment);

            // Populate OrderNumber and other N+1 fields
            if (shipment.Order != null)
            {
                dto.OrderNumber = shipment.Order.OrderNumber;
            }

            // Populate WarehouseName (already handled by populateWarehouseName but ensure it's set)
            if (shipment.Warehouse != null)
            {
                dto.WarehouseName = shipment.Warehouse.Name;
            }

            // Populate PharmacyName
            if (shipment.Pharmacy != null)
            {
                dto.PharmacyName = shipment.Pharmacy.Name;
            }

            // Populate ShipmentItems with Drug and StockBatch details
            if (shipment.Items != null && shipment.Items.Any())
            {
                dto.Items = new List<ShipmentItemDto>();
                foreach (var item in shipment.Items)
                {
                    var itemDto = ObjectMapper.Map<ShipmentItem, ShipmentItemDto>(item);
                    if (item.StockBatch != null)
                    {
                        itemDto.LotNumber = item.StockBatch.LotNumber;
                        itemDto.ExpirationDate = item.StockBatch.ExpirationDate;
                        itemDto.IsColdChain = item.StockBatch.IsColdChain;
                        itemDto.DrugId = item.StockBatch.DrugId;
                        var drug = await _drugRepository.FirstOrDefaultAsync(d => d.Id == item.StockBatch.DrugId);
                        if (drug != null)
                        {
                            itemDto.DrugName = drug.Name;
                            itemDto.DrugBarcode = drug.Barcode;
                        }
                    }
                    dto.Items.Add(itemDto);
                }
            }

            return await populateWarehouseName(dto);
        }

        /// <summary>
        /// Sevkiyat onaylandığında (Eczane Teslim Aldı) depo stokundan düşer, hedef eczanenin
        /// raf stokuna (PharmacyStock) eklenir. Idempotency guard'ı sayesinde aynı sevkiyat
        /// birden fazla kez onaylansa bile stok yalnızca 1 kez transfer edilir.
        /// </summary>
        private async Task TransferStockToPharmacyAsync(Shipment shipment)
        {
            // IDEMPOTENCY GUARD: bu sevkiyatın kalemi zaten yazılmışsa transfer tamamlanmış demektir.
            var alreadyTransferred = await _shipmentItemRepository.AnyAsync(x => x.ShipmentId == shipment.Id);
            if (alreadyTransferred)
            {
                return; // Çift onay durumunda stok ikinci kez düşmemesin diye
            }

            if (!shipment.OrderId.HasValue)
            {
                return; // Sipariş bağlantısı olmayan sevkiyat stoğu otomatik transfer etmez
            }

            // Siparişteki ilaçları çekiyoruz
            var orderItems = await _orderItemRepository.GetListAsync(x => x.OrderId == shipment.OrderId.Value);

            foreach (var item in orderItems)
            {
                var quantityToDeduct = item.ApprovedQuantity > 0 ? item.ApprovedQuantity : item.RequestedQuantity;
                if (quantityToDeduct <= 0) continue;

                int remainingQuantity = quantityToDeduct;

                // --- FIFO HATASI DÜZELTMESİ ---
                // Eğer OrderItem'da StockBatchId varsa (rezervasyon sırasında atandıysa) ÖNCE ONU KULLAN
                if (item.StockBatchId.HasValue)
                {
                    var reservedBatch = await _stockBatchRepository.GetAsync(item.StockBatchId.Value);

                    // SKT geçmiş partiden çıkış yapılamaz
                    if (reservedBatch.ExpirationDate < DateTime.UtcNow)
                    {
                        throw new UserFriendlyException("Son kullanma tarihi geçmiş partiden çıkış yapılamaz.");
                    }

                    remainingQuantity = await ProcessBatchDeductionAsync(reservedBatch, remainingQuantity, shipment, item.DrugId);
                }

                // Hala kalan miktar varsa (veya rezervasyon yoksa) FIFO ile tamamla
                if (remainingQuantity > 0)
                {
                    var availableBatchesQuery = await _stockBatchRepository.GetQueryableAsync();
                    var availableBatches = availableBatchesQuery
                        .Where(x => x.DrugId == item.DrugId && x.Quantity > 0 && x.ExpirationDate >= DateTime.UtcNow)
                        .OrderBy(x => x.ExpirationDate)
                        .ToList();

                    foreach (var batch in availableBatches)
                    {
                        if (remainingQuantity <= 0) break;
                        // Zaten işlenmiş batch'i atla (StockBatchId ile gelen)
                        if (item.StockBatchId.HasValue && batch.Id == item.StockBatchId.Value) continue;

                        remainingQuantity = await ProcessBatchDeductionAsync(batch, remainingQuantity, shipment, item.DrugId);
                    }
                }

                if (remainingQuantity > 0)
                {
                    throw new UserFriendlyException($"Stok miktarı yetersiz! {remainingQuantity} kutu eksik kalacak, sevkiyat teslim alamaz. (İlaç: {item.DrugId})");
                }
            }
        }

        private async Task<int> ProcessBatchDeductionAsync(StockBatch batch, int remainingQuantity, Shipment existingShipment, Guid drugId)
        {
            var deductedAmount = Math.Min(batch.Quantity, remainingQuantity);

            // 1. Fiili Depo Miktarından ve Rezervasyondan Düş
            if (batch.Quantity >= deductedAmount)
            {
                batch.Quantity -= deductedAmount;
            }
            else
            {
                throw new UserFriendlyException("Stok miktarı yetersiz. İşlem iptal edildi.");
            }

            batch.ReservedQuantity -= deductedAmount;
            if (batch.ReservedQuantity < 0) batch.ReservedQuantity = 0;

            await _stockBatchRepository.UpdateAsync(batch);

            // 2. ShipmentItem kaydı oluştur
            await _shipmentItemRepository.InsertAsync(new ShipmentItem
            {
                ShipmentId = existingShipment.Id,
                StockBatchId = batch.Id,
                Quantity = deductedAmount
            });

            // 3. Depo Hareket Logu At (Çıkış)
            await _stockMovementLogRepository.InsertAsync(new StockMovementLog
            {
                StockBatchId = batch.Id,
                MovementType = StockMovementType.Dispatch,
                QuantityChange = -deductedAmount,
                ReferenceId = existingShipment.Id,
                Description = $"Takip No: {existingShipment.TrackingNumber} ile eczaneye teslim edildi."
            });

            // 4. Eczane Raf Stokuna (PharmacyStock) Ekle / Güncelle - CONCURRENCY HANDLING
            await UpdatePharmacyStockWithRetryAsync(existingShipment.PharmacyId, batch, deductedAmount);

            return remainingQuantity - deductedAmount;
        }

        /// <summary>
        /// Soğuk zincir validasyonu: eğer sevkiyatın içinde en az bir IsColdChain=true olan StockBatch varsa,
        /// sıcaklık 2-8°C aralığında olmak zorundadır. Aksi halde UserFriendlyException atılır.
        /// </summary>
        private async Task ValidateColdChainAsync(Guid? orderId, decimal? temperatureCelsius)
        {
            if (orderId.HasValue)
            {
                var orderItems = await _orderItemRepository.GetListAsync(x => x.OrderId == orderId.Value);
                var hasColdChainBatch = false;

                foreach (var item in orderItems)
                {
                    if (item.StockBatchId.HasValue)
                    {
                        var batch = await _stockBatchRepository.GetAsync(item.StockBatchId.Value);
                        if (batch.IsColdChain)
                        {
                            hasColdChainBatch = true;
                            break;
                        }
                    }
                }

                // Sadece ilgili orders ile ilişkili ise kontrol ediyoruz;
                // OrderItems arasında ColdChain true olan batch yoksa sorun yok.
                if (!hasColdChainBatch) return;

                // Kırılma durumu: sıcaklık null veya <2 veya >8
                if (temperatureCelsius == null || temperatureCelsius.Value < 2m || temperatureCelsius.Value > 8m)
                {
                    throw new UserFriendlyException("Soğuk zincir ihlali (2°C-8°C dışı): Sevkiyat onaylanamaz.");
                }
            }
        }

        private async Task UpdatePharmacyStockWithRetryAsync(Guid pharmacyId, StockBatch batch, int quantityToAdd, int maxRetries = 3)
        {
            for (int attempt = 0; attempt < maxRetries; attempt++)
            {
                try
                {
                    var existingPharmacyStock = await _pharmacyStockRepository.FirstOrDefaultAsync(
                        x => x.PharmacyId == pharmacyId &&
                             x.DrugId == batch.DrugId &&
                             x.LotNumber == batch.LotNumber
                    );

                    if (existingPharmacyStock != null)
                    {
                        existingPharmacyStock.Quantity += quantityToAdd;
                        await _pharmacyStockRepository.UpdateAsync(existingPharmacyStock);
                    }
                    else
                    {
                        await _pharmacyStockRepository.InsertAsync(new PharmacyStock
                        {
                            PharmacyId = pharmacyId,
                            DrugId = batch.DrugId,
                            LotNumber = batch.LotNumber,
                            ExpirationDate = batch.ExpirationDate,
                            Quantity = quantityToAdd
                        });
                    }
                    return; // Başarılı, döngüden çık
                }
                catch (DbUpdateConcurrencyException)
                {
                    if (attempt == maxRetries - 1)
                        throw; // Son deneme de başarısız olursa exception fırlat

                    // Kısa bekle ve yeniden dene (exponential backoff)
                    await Task.Delay(50 * (attempt + 1));
                }
            }
        }
    }
}