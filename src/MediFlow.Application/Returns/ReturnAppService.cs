using System;
using System.Collections.Generic;
using System.Linq;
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
using MediFlow.Inventories;
using MediFlow.Orders;
using MediFlow.Pharmacies;
using MediFlow.Services;
using MediFlow.Invoices;
using MediFlow.Warehouses;
using MediFlow.Shipments;

using MediFlow.Permissions;

namespace MediFlow.Returns;

public class ReturnAppService : CrudAppService<
    Return,
    ReturnDto,
    Guid,
    PagedAndSortedResultRequestDto,
    CreateUpdateReturnDto>, IReturnAppService
{
    private readonly IRepository<ReturnItem, Guid> _returnItemRepository;
    private readonly IRepository<StockBatch, Guid> _stockBatchRepository;
    private readonly IRepository<StockMovementLog, Guid> _stockMovementLogRepository;
    private readonly IRepository<OrderItem, Guid> _orderItemRepository;
    private readonly IRepository<PharmacyStock, Guid> _pharmacyStockRepository;
    private readonly IRepository<InvoiceItem, Guid> _invoiceItemRepository;
    private readonly IRepository<Pharmacy, Guid> _pharmacyRepository;
    private readonly IRepository<Invoice, Guid> _invoiceRepository;
    private readonly IRepository<Shipment, Guid> _shipmentRepository;
    private readonly PriceValidationService _priceValidationService;
    private readonly UserScopeService _userScopeService;

    public ReturnAppService(
        IRepository<Return, Guid> repository,
        IRepository<ReturnItem, Guid> returnItemRepository,
        IRepository<StockBatch, Guid> stockBatchRepository,
        IRepository<StockMovementLog, Guid> stockMovementLogRepository,
        IRepository<OrderItem, Guid> orderItemRepository,
        IRepository<PharmacyStock, Guid> pharmacyStockRepository,
        IRepository<InvoiceItem, Guid> invoiceItemRepository,
        IRepository<Pharmacy, Guid> pharmacyRepository,
        IRepository<Invoice, Guid> invoiceRepository,
        IRepository<Shipment, Guid> shipmentRepository,
        PriceValidationService priceValidationService,
        UserScopeService userScopeService) : base(repository)
    {
        _returnItemRepository = returnItemRepository;
        _stockBatchRepository = stockBatchRepository;
        _stockMovementLogRepository = stockMovementLogRepository;
        _orderItemRepository = orderItemRepository;
        _pharmacyStockRepository = pharmacyStockRepository;
        _invoiceItemRepository = invoiceItemRepository;
        _pharmacyRepository = pharmacyRepository;
        _invoiceRepository = invoiceRepository;
        _shipmentRepository = shipmentRepository;
        _priceValidationService = priceValidationService;
        _userScopeService = userScopeService;
    }

    // Eczane kapsamı: PharmacyAdmin/Sales yalnızca kendi eczanesinin iadelerini görür.
    // Fail-closed: kurum çözümlenemezse (Guid.Empty) hiçbir kayıt dönmez.
    public override async Task<PagedResultDto<ReturnDto>> GetListAsync(PagedAndSortedResultRequestDto input)
    {
        var pharmacyScope = await _userScopeService.GetPharmacyScopeAsync();

        var query = await Repository.GetQueryableAsync();

        if (_userScopeService.HasPharmacyRole())
        {
            if (pharmacyScope.HasValue && pharmacyScope.Value != Guid.Empty)
            {
                query = query.Where(o => o.PharmacyId == pharmacyScope.Value);
            }
            else
            {
                query = query.Where(o => false);
            }
        }

        var total = await query.CountAsync();
        var items = await query.Skip(input.SkipCount).Take(input.MaxResultCount).ToListAsync();
        var dtos = ObjectMapper.Map<List<Return>, List<ReturnDto>>(items);
        var result = new List<ReturnDto>();
        foreach (var dto in dtos)
        {
            result.Add(await populateNames(dto));
        }
        return new PagedResultDto<ReturnDto>(total, result);
    }

    public override async Task<ReturnDto> GetAsync(Guid id)
    {
        var dto = await base.GetAsync(id);

        // Eczane izolasyonu: kapsam dışı iadeye erişim engellenir (fail-closed)
        var pharmacyScope = await _userScopeService.GetPharmacyScopeAsync();
        if (_userScopeService.HasPharmacyRole())
        {
            if (!pharmacyScope.HasValue || pharmacyScope.Value == Guid.Empty ||
                dto.PharmacyId != pharmacyScope.Value)
            {
                throw new AbpAuthorizationException("Bu iade kaydına erişme yetkiniz bulunmuyor.");
            }
        }

        await populateNames(dto);
        return dto;
    }

    public override async Task<ReturnDto> CreateAsync(CreateUpdateReturnDto input)
    {
        var pharmacyScope = await _userScopeService.GetPharmacyScopeAsync();

        // Eczane rolleri yalnızca kendi eczanesine ait, teslim edilmiş faturalara iade açabilir
        if (_userScopeService.HasPharmacyRole())
        {
            if (!pharmacyScope.HasValue || pharmacyScope.Value == Guid.Empty)
            {
                throw new AbpAuthorizationException("Eczane kapsamı çözümlenemedi, iade kaydı oluşturulamaz.");
            }

            input.PharmacyId = pharmacyScope.Value;
            await EnsureReturnableInvoiceAsync(input.InvoiceId, pharmacyScope.Value);
        }

        return await base.CreateAsync(input);
    }

    public override async Task<ReturnDto> UpdateAsync(Guid id, CreateUpdateReturnDto input)
    {
        // Kapsam kontrolü GetAsync üzerinden geçer (fail-closed)
        var existing = await GetAsync(id);

        // Eczane rolü iadeyi başka eczaneye taşıyamaz ve başka faturaya bağlayamaz
        if (_userScopeService.HasPharmacyRole())
        {
            var pharmacyScope = await _userScopeService.GetPharmacyScopeAsync();
            input.PharmacyId = pharmacyScope.Value;
            if (input.InvoiceId != existing.InvoiceId)
            {
                await EnsureReturnableInvoiceAsync(input.InvoiceId, pharmacyScope.Value);
            }
            else
            {
                input.InvoiceId = existing.InvoiceId;
            }
        }

        return await base.UpdateAsync(id, input);
    }

    public override async Task DeleteAsync(Guid id)
    {
        // Kapsam dışı iade silinemez (GetAsync fail-closed kontrolü)
        await GetAsync(id);
        await base.DeleteAsync(id);
    }

    /// <summary>
    /// İade açılacak faturanın eczaneye ait olduğunu ve ilgili sevkiyatın
    /// teslim edilmiş (Delivered) olduğunu doğrular. Aksi halde yetki hatası verir.
    /// </summary>
    private async Task EnsureReturnableInvoiceAsync(Guid invoiceId, Guid pharmacyScope)
    {
        var invoice = await _invoiceRepository.FirstOrDefaultAsync(i => i.Id == invoiceId);
        if (invoice == null)
        {
            throw new UserFriendlyException("Seçilen fatura bulunamadı.");
        }
        if (invoice.PharmacyId != pharmacyScope)
        {
            throw new AbpAuthorizationException("Yalnızca kendi eczanenize ait faturalara iade açabilirsiniz.");
        }

        // Faturanın bağlı sevkiyatı teslim edilmiş olmalı (teslim edilmemiş sevkiyata iade açılamaz)
        if (invoice.ShipmentId != Guid.Empty)
        {
            var shipment = await _shipmentRepository.FirstOrDefaultAsync(s => s.Id == invoice.ShipmentId);
            if (shipment == null || shipment.PharmacyId != pharmacyScope)
            {
                throw new AbpAuthorizationException("İade yalnızca kendi eczanenize teslim edilmiş sevkiyatlar için açılabilir.");
            }
            if (shipment.Status < ShipmentStatus.Delivered)
            {
                throw new UserFriendlyException("Teslim edilmemiş sevkiyata iade açılamaz. Önce sevkiyat teslim edilmelidir.");
            }
        }
    }

    /// <summary>
    /// İade işlemini işler: iade edilen stokları depoya ve eczane rafına geri ekler ve hareket logu oluşturur.
    /// Çağırma: İade durumu "Approved" olduğunda çağrılmalıdır.
    /// </summary>
    [UnitOfWork]
    public async Task ProcessReturnAsync(Guid returnId)
    {
        var @return = await Repository.GetAsync(returnId);

        // Already processed - skip
        if (@return.Status == ReturnStatus.Approved || @return.Status == ReturnStatus.Rejected || @return.Status == ReturnStatus.Quarantine)
            return;

        var items = await _returnItemRepository.GetListAsync(i => i.ReturnId == returnId);

        foreach (var item in items)
        {
            // StockBatchId'yi çöz: ReturnItem'da boşsa InvoiceItem'dan bul
            Guid? stockBatchId = item.StockBatchId;
            if (stockBatchId == Guid.Empty && @return.InvoiceId != Guid.Empty)
            {
                var invoiceItem = await _invoiceItemRepository.FirstOrDefaultAsync(ii =>
                    ii.InvoiceId == @return.InvoiceId && ii.DrugId == item.DrugId);

                if (invoiceItem != null && invoiceItem.StockBatchId != null && invoiceItem.StockBatchId != Guid.Empty)
                {
                    stockBatchId = invoiceItem.StockBatchId;
                    // ReturnItem'ı güncelle ki ileride tekrar bulmaya gerek kalmasın
                    item.StockBatchId = stockBatchId.Value;
                    await _returnItemRepository.UpdateAsync(item);
                }
            }

            if (stockBatchId != null && stockBatchId != Guid.Empty)
            {
                // Fiyat validasyonu
                var batch = await _stockBatchRepository.GetAsync(stockBatchId.Value);
                var validationResult = await _priceValidationService.ValidatePriceAsync(
                    batch.DrugId,
                    @return.ReturnDate,
                    item.UnitPrice,
                    item.TaxRate);

                if (!validationResult.IsValid)
                {
                    throw new UserFriendlyException($"İade fiyat doğrulama hatası: {validationResult.Message}");
                }

                // 1. Merkez Depo Stoğu Artır - Concurrency retry ile
                await UpdateStockBatchWithRetryAsync(stockBatchId.Value, item.Quantity);

                // 2. Depo Hareket Logu (Giriş)
                await _stockMovementLogRepository.InsertAsync(new StockMovementLog
                {
                    StockBatchId = batch.Id,
                    MovementType = StockMovementType.Entry,
                    QuantityChange = item.Quantity,
                    ReferenceId = returnId,
                    Description = $"İade ile stoğa geri eklendi. İade No: {@return.TrackingNumber}, İlaç: {item.DrugId}"
                });

                // 3. [KRİTİK] Eczane Raf Stoğu Artır - Concurrency retry ile
                await UpdatePharmacyStockWithRetryAsync(@return.PharmacyId, batch, item.Quantity);

                // 4. Eczane Raf Hareket Logu (Giriş)
                await _stockMovementLogRepository.InsertAsync(new StockMovementLog
                {
                    StockBatchId = stockBatchId.Value,
                    MovementType = StockMovementType.Entry,
                    QuantityChange = item.Quantity,
                    ReferenceId = returnId,
                    Description = $"İade ile eczane raf stokuna eklendi. İade No: {@return.TrackingNumber}"
                });
            }
        }

        // Mark as approved
        @return.Status = ReturnStatus.Approved;
        await Repository.UpdateAsync(@return);
    }

    private async Task<ReturnDto> populateNames(ReturnDto dto)
    {
        if (dto != null)
        {
            var pharmacy = await _pharmacyRepository.FirstOrDefaultAsync(p => p.Id == dto.PharmacyId);
            dto.PharmacyName = pharmacy?.Name;
        }
        return dto;
    }

    private async Task UpdateStockBatchWithRetryAsync(Guid stockBatchId, int quantityToAdd, int maxRetries = 3)
    {
        for (int attempt = 0; attempt < maxRetries; attempt++)
        {
            try
            {
                var batch = await _stockBatchRepository.GetAsync(stockBatchId);
                batch.Quantity += quantityToAdd;
                await _stockBatchRepository.UpdateAsync(batch);
                return;
            }
            catch (DbUpdateConcurrencyException)
            {
                if (attempt == maxRetries - 1)
                    throw;

                await Task.Delay(50 * (attempt + 1));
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
                return;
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