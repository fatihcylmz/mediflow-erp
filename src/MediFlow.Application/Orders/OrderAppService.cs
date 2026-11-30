using System;
using System.Collections.Generic;
using System.Linq;
using System.Transactions;
using System.Threading.Tasks;
using System.Security.Claims;
using Microsoft.AspNetCore.Authorization;
using Microsoft.EntityFrameworkCore;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;
using Volo.Abp.Authorization;
using Volo.Abp.Domain.Repositories;
using Volo.Abp;
using Volo.Abp.Uow;
using Volo.Abp.Users;
using Volo.Abp.Domain.Entities;
using MediFlow.Services;
using MediFlow.Inventories;
using MediFlow.Warehouses;
using MediFlow.Pharmacies;
using MediFlow.Shipments;
using MediFlow.Suppliers;
using MediFlow.Drugs;
using MediFlow.Pricing;

namespace MediFlow.Orders
{
    [Authorize]
    public class OrderAppService : CrudAppService<
        Order,
        OrderDto,
        Guid,
        PagedAndSortedResultRequestDto,
        CreateUpdateOrderDto>, IOrderAppService
    {
        private readonly IRepository<OrderItem, Guid> _orderItemRepository;
        private readonly IRepository<StockBatch, Guid> _stockBatchRepository;
        private readonly IRepository<StockMovementLog, Guid> _stockMovementLogRepository;
        private readonly IRepository<Warehouse, Guid> _warehouseRepository;
        private readonly IRepository<Pharmacy, Guid> _pharmacyRepository;
        private readonly IRepository<Supplier, Guid> _supplierRepository;
        private readonly IRepository<Shipment, Guid> _shipmentRepository;
        private readonly IRepository<Drug, Guid> _drugRepository;
        private readonly IRepository<DrugPriceHistory, Guid> _priceHistoryRepository;
        private readonly UserScopeService _userScopeService;

        public OrderAppService(
            IRepository<Order, Guid> repository,
            IRepository<OrderItem, Guid> orderItemRepository,
            IRepository<StockBatch, Guid> stockBatchRepository,
            IRepository<StockMovementLog, Guid> stockMovementLogRepository,
            IRepository<Warehouse, Guid> warehouseRepository,
            IRepository<Pharmacy, Guid> pharmacyRepository,
            IRepository<Supplier, Guid> supplierRepository,
            IRepository<Shipment, Guid> shipmentRepository,
            IRepository<Drug, Guid> drugRepository,
            IRepository<DrugPriceHistory, Guid> priceHistoryRepository,
            UserScopeService userScopeService) : base(repository)
        {
            _orderItemRepository = orderItemRepository;
            _stockBatchRepository = stockBatchRepository;
            _stockMovementLogRepository = stockMovementLogRepository;
            _warehouseRepository = warehouseRepository;
            _pharmacyRepository = pharmacyRepository;
            _supplierRepository = supplierRepository;
            _shipmentRepository = shipmentRepository;
            _drugRepository = drugRepository;
            _priceHistoryRepository = priceHistoryRepository;
            _userScopeService = userScopeService;
        }

        // [B1] Sipariş oluştururken kalemleri de toplu oluştur + FIFO stok rezervasyonu (transaction ile)
        public override async Task<OrderDto> CreateAsync(CreateUpdateOrderDto input)
        {
            // Manuel TransactionScope kullanılmaz: ABP, bu metodun çevresinde
            // UnitOfWork interceptor'ıyla zaten ambient DB transaction'ı yönetir.
            // UoW bittiğinde ortamda "tamamlanmış" TransactionScope kalması,
            // sonrasında EF Core bağlantı açımında "The current TransactionScope is
            // already complete" hatasına yol açar.

            // Rol bazlı kapsam çözümü:
            // - Eczane rolleri (PharmacyAdmin/Sales): yalnızca kendi eczanesine ait, Eczane→Depo yönündeki siparişler
            // - Depo rolleri (WarehouseAdmin): kendi deposuna ait siparişler
            // - Tedarikçi (Supplier): Depo→Tedarikçi yönü, kendi SupplierId'sine ait siparişler
            // - Admin: tüm veriye erişim
            var pharmacyScope = await _userScopeService.GetPharmacyScopeAsync();
            var warehouseScope = await _userScopeService.GetWarehouseScopeAsync();

            // Eczane rolü: WarehouseToSupplier yönünde sipariş oluşturamaz
            if (_userScopeService.HasPharmacyRole() &&
                input.Direction == OrderDirection.WarehouseToSupplier)
            {
                throw new AbpAuthorizationException("Eczacı rolü yalnızca Eczane→Depo (PharmacyToWarehouse) yönünde sipariş oluşturabilir.");
            }

            Guid? pharmacyId = input.PharmacyId != Guid.Empty ? input.PharmacyId : null;

            // Eczane rolü: PharmacyId'i zorunlu olarak kendi eczanesine sabitle
            if (_userScopeService.HasPharmacyRole())
            {
                if (!pharmacyScope.HasValue || pharmacyScope.Value == Guid.Empty)
                {
                    throw new AbpAuthorizationException("Eczane kapsamı çözümlenemedi. Lütfen kullanıcı profilinizi kontrol edin.");
                }
                pharmacyId = pharmacyScope.Value;
                // Eczane rolü WarehouseToSupplier yönünde oluşturamaz — zaten yukarıda atıldı
                input.Direction = OrderDirection.PharmacyToWarehouse;
            }
            // Depo rolü: WarehouseId'i kendi deposuna sabitle
            else if (_userScopeService.HasWarehouseRole())
            {
                if (warehouseScope.HasValue && warehouseScope.Value != Guid.Empty)
                {
                    input.WarehouseId = warehouseScope.Value;
                }
            }

            var order = new Order
            {
                PharmacyId = pharmacyId ?? Guid.Empty,
                CustomerId = input.CustomerId,
                WarehouseId = input.WarehouseId,
                OrderNumber = input.OrderNumber,
                OrderDate = input.OrderDate,
                Status = input.Status,
                Notes = input.Notes,
                Direction = input.Direction
            };

            order = await Repository.InsertAsync(order);

            if (input.Items != null && input.Items.Any())
            {
                foreach (var itemInput in input.Items)
                {
                    var item = new OrderItem
                    {
                        OrderId = order.Id,
                        DrugId = itemInput.DrugId,
                        RequestedQuantity = itemInput.RequestedQuantity,
                        ApprovedQuantity = itemInput.ApprovedQuantity
                    };
                    item = await _orderItemRepository.InsertAsync(item);

                    // Stok rezervasyonu (FIFO)
                    if (item.ApprovedQuantity > 0)
                    {
                        await ReserveStockForOrderItemAsync(item);
                    }
                }
            }

            // DTO eşlemesi ve isim doldurma (populateNames) artık ABP'nin
            // UoW yönetimi içinde çalışır; ayrıca DB okuması istisna fırlatmaz.
            var result = ObjectMapper.Map<Order, OrderDto>(order);
            return await populateNames(result);
        }

        public override async Task<PagedResultDto<OrderDto>> GetListAsync(PagedAndSortedResultRequestDto input)
        {
            var pharmacyScope = await _userScopeService.GetPharmacyScopeAsync();
            var warehouseScope = await _userScopeService.GetWarehouseScopeAsync();

            // Sayfalama sorgusu: yalnızca WHERE filtresi (Include eklenmez).
            // Not: .Include(koleksiyon).ThenInclude() ile .Skip/.Take aynı sorguda
            // kullanılırsa LIMIT, Items join'ine iner ve distinct ana kayıt sayısı
            // düşer (total != items tutarsızlığı). Detaylar populateNames ile,
            // sayfadaki kayıtlar için ayrı ayrı yüklenir.
            var query = await Repository.GetQueryableAsync();

            // Eczane rolü (PharmacyAdmin/Sales): yalnızca kendi eczanesine ait,
            // Eczane→Depo yönündeki siparişler. Kurum çözümlenemezse (Guid.Empty)
            // fail-closed: hiçbir kayıt dönmez.
            if (_userScopeService.HasPharmacyRole())
            {
                if (pharmacyScope.HasValue && pharmacyScope.Value != Guid.Empty)
                {
                    query = query.Where(o => o.Direction == OrderDirection.PharmacyToWarehouse
                        && o.PharmacyId == pharmacyScope.Value);
                }
                else
                {
                    query = query.Where(o => false);
                }
            }
            // Depo rolü: yalnızca kendi deposuna ait siparişler
            else if (_userScopeService.HasWarehouseRole())
            {
                if (warehouseScope.HasValue && warehouseScope.Value != Guid.Empty)
                {
                    query = query.Where(o => o.WarehouseId == warehouseScope.Value);
                }
                else
                {
                    query = query.Where(o => false);
                }
            }
            // Tedarikçi rolü: Sadece kendi SupplierId'sine ait Warehouse→Supplier siparişleri
            // Pharmacy→Warehouse siparişleri tamamen gizlenir
            else if (_userScopeService.IsSupplier())
            {
                // Tedarikçinin kendi ID'sini SupplierId claim'inden al
                var supplierIdClaim = CurrentUser.FindClaim("SupplierId")?.Value;
                if (Guid.TryParse(supplierIdClaim, out var supplierIdGuid))
                {
                    query = query.Where(o => o.Direction == OrderDirection.WarehouseToSupplier && o.SupplierId == supplierIdGuid);
                }
                // claim yoksa: hiçbir sipariş gösterilmez
                else
                {
                    query = query.Where(o => false);
                }
            }

            var total = await query.CountAsync();
            var items = await query
                .OrderBy(o => o.OrderDate)
                .Skip(input.SkipCount)
                .Take(input.MaxResultCount)
                .ToListAsync();
            var dtos = ObjectMapper.Map<List<Order>, List<OrderDto>>(items);
            var result = new List<OrderDto>();
            foreach (var dto in dtos)
            {
                result.Add(await populateNames(dto));
            }
            return new PagedResultDto<OrderDto>(total, result);
        }

        public override async Task<OrderDto> GetAsync(Guid id)
        {
            var pharmacyScope = await _userScopeService.GetPharmacyScopeAsync();
            var warehouseScope = await _userScopeService.GetWarehouseScopeAsync();

            var query = await Repository.GetQueryableAsync();
            query = query.Include(o => o.Pharmacy)
                         .Include(o => o.Warehouse)
                         .Include(o => o.Supplier)
                         .Include(o => o.Items)
                         .ThenInclude(oi => oi.Drug);

            // Rol bazlı kapsam filtresi (fail-closed)
            if (_userScopeService.HasPharmacyRole())
            {
                if (pharmacyScope.HasValue && pharmacyScope.Value != Guid.Empty)
                {
                    query = query.Where(o => o.Direction == OrderDirection.PharmacyToWarehouse
                        && o.PharmacyId == pharmacyScope.Value);
                }
                else
                {
                    query = query.Where(o => false);
                }
            }
            else if (_userScopeService.HasWarehouseRole())
            {
                if (warehouseScope.HasValue && warehouseScope.Value != Guid.Empty)
                {
                    query = query.Where(o => o.WarehouseId == warehouseScope.Value);
                }
                else
                {
                    query = query.Where(o => false);
                }
            }
            else if (_userScopeService.IsSupplier())
            {
                var supplierIdClaim = CurrentUser.FindClaim("SupplierId")?.Value;
                if (Guid.TryParse(supplierIdClaim, out var supplierIdGuid))
                {
                    query = query.Where(o => o.Direction == OrderDirection.WarehouseToSupplier && o.SupplierId == supplierIdGuid);
                }
                else
                {
                    query = query.Where(o => false);
                }
            }

            var order = await query.FirstOrDefaultAsync(o => o.Id == id);
            if (order == null)
            {
                // Kapsam dışı veya hiç olmayan kayıtlar için yetkisizlik hatası (fail-closed)
                if (_userScopeService.HasPharmacyRole() || _userScopeService.HasWarehouseRole() || _userScopeService.IsSupplier())
                {
                    throw new AbpAuthorizationException("Bu siparişe erişme yetkiniz bulunmuyor.");
                }
                throw new EntityNotFoundException(typeof(Order), id);
            }

            var dto = ObjectMapper.Map<Order, OrderDto>(order);
            return await populateNames(dto);
        }

        public override async Task<OrderDto> UpdateAsync(Guid id, CreateUpdateOrderDto input)
        {
            // Kapsam kontrolü: GetAsync üzerinden geçer (fail-closed)
            var existing = await GetAsync(id);

            // Eczane rolü: siparişi başkaca eczaneye taşıyamaz ve yönü değiştiremez
            if (_userScopeService.HasPharmacyRole())
            {
                input.PharmacyId = existing.PharmacyId;
                input.Direction = OrderDirection.PharmacyToWarehouse;
            }

            var order = await Repository.GetAsync(id);
            order.CustomerId = input.CustomerId;
            order.WarehouseId = _userScopeService.HasPharmacyRole() ? order.WarehouseId : input.WarehouseId;
            order.OrderNumber = input.OrderNumber;
            order.OrderDate = input.OrderDate;
            order.Status = input.Status;
            order.Notes = input.Notes;
            if (!_userScopeService.HasPharmacyRole())
            {
                order.Direction = input.Direction;
            }

            order = await Repository.UpdateAsync(order);

            return await populateNames(ObjectMapper.Map<Order, OrderDto>(order));
        }

        public override async Task DeleteAsync(Guid id)
        {
            // Kapsam dışı sipariş silinemez (GetAsync fail-closed kontrolü)
            await GetAsync(id);
            await base.DeleteAsync(id);
        }

        /// <summary>
        /// Siparişi iptal eder ve rezerve edilmiş stokları serbest bırakır.
        /// Eğer sipariş zaten sevkiyata dönüşmüşse (Shipment.Delivered) iptal edilemez.
        /// </summary>
        [UnitOfWork]
        public async Task CancelOrderAsync(Guid orderId)
        {
            var order = await Repository.GetAsync(orderId);

            if (order.Status == OrderStatus.Cancelled)
            {
                return; // Already cancelled
            }

            // Check if shipment exists and is already dispatched/delivered
            var shipment = await _shipmentRepository.FirstOrDefaultAsync(s => s.OrderId == orderId);
            if (shipment != null && shipment.Status >= ShipmentStatus.Dispatched)
            {
                throw new UserFriendlyException("Bu sipariş sevkiyata çıkarıldı veya teslim edildi, iptal edilemez. İade sürecini kullanın.");
            }

            var orderItems = await _orderItemRepository.GetListAsync(i => i.OrderId == orderId);

            foreach (var item in orderItems)
            {
                if (item.ApprovedQuantity > 0)
                {
                    // Release reserved stock (FIFO - LIFO order for release to match reservation order)
                    await ReleaseStockReservationAsync(item.DrugId, item.ApprovedQuantity);
                }
            }

            // Mark as cancelled
            order.Status = OrderStatus.Cancelled;
            await Repository.UpdateAsync(order);
        }

        // [D5] 在返回 DTO 时补齐 PharmacyName / CustomerName / WarehouseName / SupplierName / Items, 避免前端 N+1 查询
        private async Task<OrderDto> populateNames(OrderDto dto)
        {
            if (dto != null)
            {
                var pharmacy = await _pharmacyRepository.FirstOrDefaultAsync(p => p.Id == dto.PharmacyId);
                dto.PharmacyName = pharmacy?.Name;
                if (dto.WarehouseId.HasValue)
                {
                    var warehouse = await _warehouseRepository.FirstOrDefaultAsync(w => w.Id == dto.WarehouseId.Value);
                    dto.WarehouseName = warehouse?.Name;
                }
                if (dto.SupplierId.HasValue)
                {
                    var supplier = await _supplierRepository.FirstOrDefaultAsync(s => s.Id == dto.SupplierId.Value);
                    dto.SupplierName = supplier?.Name;
                }

                // Load OrderItems with Drug names and UnitPrice
                var orderItems = await _orderItemRepository.GetListAsync(i => i.OrderId == dto.Id);
                foreach (var item in orderItems)
                {
                    var drug = await _drugRepository.FirstOrDefaultAsync(d => d.Id == item.DrugId);
                    // Get unit price from DrugPriceHistory (official price) or fall back to 0
                    var priceHistory = await _priceHistoryRepository.FirstOrDefaultAsync(p => p.DrugId == item.DrugId && p.ValidFrom <= DateTime.UtcNow && (p.ValidTo == null || p.ValidTo >= DateTime.UtcNow));

                    dto.Items.Add(new OrderItemDto
                    {
                        Id = item.Id,
                        OrderId = item.OrderId,
                        DrugId = item.DrugId,
                        DrugName = drug?.Name,
                        RequestedQuantity = item.RequestedQuantity,
                        ApprovedQuantity = item.ApprovedQuantity,
                        UnitPrice = priceHistory?.Price ?? 0m
                    });
                }
            }
            return dto;
        }

        private async Task ReserveStockForOrderItemAsync(OrderItem item)
        {
            var batches = (await _stockBatchRepository.GetListAsync(b => b.DrugId == item.DrugId))
                .OrderBy(b => b.ExpirationDate)
                .ToList();

            int remaining = item.ApprovedQuantity;
            foreach (var batch in batches.Where(b => (b.Quantity - b.ReservedQuantity) > 0))
            {
                if (remaining <= 0) break;

                int available = batch.Quantity - batch.ReservedQuantity;
                int reserveAmount = Math.Min(available, remaining);

                batch.ReservedQuantity += reserveAmount;
                await _stockBatchRepository.UpdateAsync(batch);

                var warehouse = await _warehouseRepository.FirstOrDefaultAsync(w => w.Id == batch.WarehouseId);
                string depoAdi = warehouse?.Name ?? "Merkez Depo";
                string sktTarihi = batch.ExpirationDate.ToString("dd.MM.yyyy");
                string aciklama = $"FIFO Onayı: {reserveAmount} kutu rezerve edildi. (Depo: {depoAdi}, Lot: {batch.LotNumber}, SKT: {sktTarihi})";

                await _stockMovementLogRepository.InsertAsync(new StockMovementLog
                {
                    StockBatchId = batch.Id,
                    MovementType = StockMovementType.Dispatch,
                    QuantityChange = -reserveAmount,
                    Description = aciklama
                });

                remaining -= reserveAmount;
            }

            if (remaining > 0)
            {
                throw new UserFriendlyException($"Yetersiz stok! {remaining} kutu eksik kalacak.");
            }
        }

        private async Task ReleaseStockReservationAsync(Guid drugId, int quantityToRelease, int maxRetries = 3)
        {
            for (int attempt = 0; attempt < maxRetries; attempt++)
            {
                try
                {
                    var batches = (await _stockBatchRepository.GetListAsync(b => b.DrugId == drugId && b.ReservedQuantity > 0))
                        .OrderBy(b => b.ExpirationDate)
                        .ToList();

                    int remainingToRelease = quantityToRelease;

                    foreach (var batch in batches)
                    {
                        if (remainingToRelease <= 0) break;

                        int releaseAmount = Math.Min(batch.ReservedQuantity, remainingToRelease);

                        batch.ReservedQuantity -= releaseAmount;
                        await _stockBatchRepository.UpdateAsync(batch);

                        var warehouse = await _warehouseRepository.FirstOrDefaultAsync(w => w.Id == batch.WarehouseId);
                        string depoAdi = warehouse?.Name ?? "Merkez Depo";
                        string sktTarihi = batch.ExpirationDate.ToString("dd.MM.yyyy");
                        string aciklama = $"Sipariş iptali: {releaseAmount} kutu rezerve serbest bırakıldı. (Depo: {depoAdi}, Lot: {batch.LotNumber}, SKT: {sktTarihi})";

                        await _stockMovementLogRepository.InsertAsync(new StockMovementLog
                        {
                            StockBatchId = batch.Id,
                            MovementType = StockMovementType.ReturnIn,
                            QuantityChange = releaseAmount,
                            Description = aciklama
                        });

                        remainingToRelease -= releaseAmount;
                    }

                    if (remainingToRelease > 0)
                    {
                        // This shouldn't happen if data is consistent, but log it
                        throw new UserFriendlyException($"Tüm rezerve miktar serbest bırakılamadı. {remainingToRelease} kutu hala rezerve.");
                    }

                    return; // Success
                }
                catch (DbUpdateConcurrencyException)
                {
                    if (attempt == maxRetries - 1)
                        throw;

                    await Task.Delay(50 * (attempt + 1));
                }
            }
        }
    }
}