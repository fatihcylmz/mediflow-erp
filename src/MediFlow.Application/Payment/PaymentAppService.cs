using System;
using System.Collections.Generic;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;
using Volo.Abp.Authorization;
using Volo.Abp.Domain.Repositories;
using Volo.Abp;
using Volo.Abp.Uow;
using Volo.Abp.Domain.Entities;
using MediFlow.Payment;
using MediFlow.Application.Contracts.Payment;
using MediFlow.Invoices;
using MediFlow.Sales;
using MediFlow.Services;
using MediFlow.Warehouses;
using MediFlow.Suppliers;

namespace MediFlow.Application.Payment;

public class PaymentAppService : ApplicationService, IPaymentAppService
{
    private readonly IRepository<PaymentMethod, Guid> _paymentMethodRepository;
    private readonly IRepository<PaymentTransaction, Guid> _paymentTransactionRepository;
    private readonly IRepository<Invoice, Guid> _invoiceRepository;
    private readonly IRepository<Sale, Guid> _saleRepository;
    private readonly IRepository<Warehouse, Guid> _warehouseRepository;
    private readonly IRepository<Supplier, Guid> _supplierRepository;
    private readonly UserScopeService _userScopeService;

    public PaymentAppService(
        IRepository<PaymentMethod, Guid> paymentMethodRepository,
        IRepository<PaymentTransaction, Guid> paymentTransactionRepository,
        IRepository<Invoice, Guid> invoiceRepository,
        IRepository<Sale, Guid> saleRepository,
        IRepository<Warehouse, Guid> warehouseRepository,
        IRepository<Supplier, Guid> supplierRepository,
        UserScopeService userScopeService)
    {
        _paymentMethodRepository = paymentMethodRepository;
        _paymentTransactionRepository = paymentTransactionRepository;
        _invoiceRepository = invoiceRepository;
        _saleRepository = saleRepository;
        _warehouseRepository = warehouseRepository;
        _supplierRepository = supplierRepository;
        _userScopeService = userScopeService;
    }

    // CRUD Operations - PaymentMethod
    public async Task<PaymentMethodDto> CreateAsync(CreateUpdatePaymentMethodDto input)
    {
        var existing = await _paymentMethodRepository.FirstOrDefaultAsync(m => m.Code == input.Code);
        if (existing != null && existing.Id != Guid.Empty)
            throw new UserFriendlyException($"Bu ödeme kodu ({input.Code}) zaten kullanılıyor.");

        var paymentMethod = new PaymentMethod
        {
            Name = input.Name,
            Code = input.Code,
            Description = input.Description,
            IsActive = input.IsActive,
            RequiresApproval = input.RequiresApproval,
            FeePercentage = input.FeePercentage
        };

        var inserted = await _paymentMethodRepository.InsertAsync(paymentMethod);
        return ObjectMapper.Map<PaymentMethod, PaymentMethodDto>(inserted);
    }

    public async Task<PaymentMethodDto> UpdateAsync(Guid id, CreateUpdatePaymentMethodDto input)
    {
        var paymentMethod = await _paymentMethodRepository.GetAsync(id);
        paymentMethod.Name = input.Name;
        paymentMethod.Code = input.Code;
        paymentMethod.Description = input.Description;
        paymentMethod.IsActive = input.IsActive;
        paymentMethod.RequiresApproval = input.RequiresApproval;
        paymentMethod.FeePercentage = input.FeePercentage;

        var updated = await _paymentMethodRepository.UpdateAsync(paymentMethod);
        return ObjectMapper.Map<PaymentMethod, PaymentMethodDto>(updated);
    }

    public async Task DeleteAsync(Guid id)
    {
        var method = await _paymentMethodRepository.GetAsync(id);
        // Bu yöntemle yapılan işlem varsa silinemez
        var usedTransactions = await _paymentTransactionRepository.CountAsync(t => t.PaymentMethodId == id);
        if (usedTransactions > 0)
            throw new UserFriendlyException("Bu ödeme yöntemi kullanılan kayıtlar nedeniyle silinemez.");

        await _paymentMethodRepository.DeleteAsync(id);
    }

    public async Task<PaymentMethodDto> GetAsync(Guid id)
    {
        var paymentMethod = await _paymentMethodRepository.GetAsync(id);
        return ObjectMapper.Map<PaymentMethod, PaymentMethodDto>(paymentMethod);
    }

    public async Task<List<PaymentMethodDto>> GetListAsync()
    {
        var paymentMethods = await _paymentMethodRepository.GetListAsync();
        return ObjectMapper.Map<List<PaymentMethod>, List<PaymentMethodDto>>(paymentMethods);
    }

    // CRUD Operations - PaymentTransaction
    [UnitOfWork]
    public async Task<PaymentTransactionDto> CreatePaymentTransactionAsync(CreateUpdatePaymentTransactionDto input)
    {
        // Eczane izolasyonu: PharmacyAdmin/Sales yalnızca kendi eczanesinin faturalarına
        // veya satışlarına ödeme kaydı açabilir
        var pharmacyScope = await _userScopeService.GetPharmacyScopeAsync();
        if (_userScopeService.HasPharmacyRole())
        {
            if (!pharmacyScope.HasValue || pharmacyScope.Value == Guid.Empty)
            {
                throw new AbpAuthorizationException("Eczane kapsamı çözümlenemedi, ödeme kaydı oluşturulamaz.");
            }

            await EnsurePharmacyOwnsAsync(input.InvoiceId, input.SaleId, pharmacyScope.Value);
        }

        // Fatura/Satış kontrolü: Eğer varsa kontrol et, yoksa hata vermeden geç (bağımsız ödeme)
        if (input.InvoiceId.HasValue)
        {
            var invoice = await _invoiceRepository.GetAsync(input.InvoiceId.Value);
            if (invoice.Status == InvoiceStatus.Paid)
                throw new UserFriendlyException("Bu fatura zaten ödenmiş durumda.");
            if (input.Amount > invoice.GrandTotal)
                throw new UserFriendlyException($"Ödeme tutarı ({input.Amount:C2}) fatura toplamını ({invoice.GrandTotal:C2}) aşıyor.");
        }

        if (input.Amount <= 0)
            throw new UserFriendlyException("Geçersiz ödeme tutarı girildi.");

        // Ödeme yöntemi kontrolü (FK validasyonu: yöntem var ve aktif olmalı)
        var paymentMethod = await _paymentMethodRepository.FirstOrDefaultAsync(m => m.Id == input.PaymentMethodId);
        if (paymentMethod == null)
            throw new UserFriendlyException("Geçersiz ödeme yöntemi seçildi.");
        if (!paymentMethod.IsActive)
            throw new UserFriendlyException("Seçilen ödeme yöntemi aktif değil.");

        // Ücret hesaplama
        decimal fee = input.Amount * (paymentMethod.FeePercentage.GetValueOrDefault() / 100m);

        var transaction = new PaymentTransaction
        {
            InvoiceId = input.InvoiceId,
            SaleId = input.SaleId,
            PaymentMethodId = input.PaymentMethodId,
            Amount = input.Amount,
            FeeAmount = fee,
            NetAmount = input.Amount - fee,
            PaymentDate = input.PaymentDate.GetValueOrDefault(DateTime.Now),
            TransactionReference = input.TransactionReference,
            Notes = input.Notes,
            Status = (PaymentStatus)input.Status
        };

        var inserted = await _paymentTransactionRepository.InsertAsync(transaction);

        // Eğer fatura varsa ve ödeme tamamlandıysa, faturanın durumunu ödendi yap
        // ve warehouse bilgilerini ödemeye kopyala (B2B tedarik zinciri)
        if (transaction.InvoiceId.HasValue && transaction.Status == PaymentStatus.Completed)
        {
            var invoice = await _invoiceRepository.GetAsync(transaction.InvoiceId.Value);
            invoice.Status = InvoiceStatus.Paid;
            await _invoiceRepository.UpdateAsync(invoice);

            transaction.WarehouseId = invoice.WarehouseId;
            await _paymentTransactionRepository.UpdateAsync(transaction);
        }

        return ObjectMapper.Map<PaymentTransaction, PaymentTransactionDto>(inserted);
    }

    /// <summary>
    /// Eczane kapsamı doğrulaması: ödeme kaydına bağlı fatura veya satış,
    /// eczaneye ait olmalı. Her ikisi de yoksa (bağımsız ödeme) yalnızca kapsam
    /// çözümlenmiş olması yeterlidir.
    /// </summary>
    private async Task EnsurePharmacyOwnsAsync(Guid? invoiceId, Guid? saleId, Guid pharmacyScope)
    {
        if (invoiceId.HasValue)
        {
            var invoice = await _invoiceRepository.FirstOrDefaultAsync(i => i.Id == invoiceId.Value);
            if (invoice == null)
                throw new UserFriendlyException("Seçilen fatura bulunamadı.");
            if (invoice.PharmacyId != pharmacyScope)
                throw new AbpAuthorizationException("Yalnızca kendi eczanenize ait faturalara ödeme kaydı açabilirsiniz.");
        }

        if (saleId.HasValue)
        {
            var sale = await _saleRepository.FirstOrDefaultAsync(s => s.Id == saleId.Value);
            if (sale == null)
                throw new UserFriendlyException("Seçilen satış bulunamadı.");
            if (sale.PharmacyId != pharmacyScope)
                throw new AbpAuthorizationException("Yalnızca kendi eczanenize ait satışlara ödeme kaydı açabilirsiniz.");
        }
    }

    /// <summary>
    /// Ödeme kaydının bağlı fatura veya satışının eczane kapsamında olup
    /// olmadığını kontrol eder. Bağımsız ödemeler (InvoiceId/SaleId yok) için
    /// kapsam çözümlenmiş olması yeterlidir.
    /// </summary>
    private async Task<bool> IsWithinPharmacyScopeAsync(Guid? invoiceId, Guid? saleId, Guid pharmacyScope)
    {
        if (invoiceId.HasValue)
        {
            var invoice = await _invoiceRepository.FirstOrDefaultAsync(i => i.Id == invoiceId.Value);
            if (invoice == null) return false;
            if (invoice.PharmacyId != pharmacyScope) return false;
        }

        if (saleId.HasValue)
        {
            var sale = await _saleRepository.FirstOrDefaultAsync(s => s.Id == saleId.Value);
            if (sale == null) return false;
            if (sale.PharmacyId != pharmacyScope) return false;
        }

        return true;
    }

    public async Task<PaymentTransactionDto> UpdatePaymentTransactionAsync(Guid id, CreateUpdatePaymentTransactionDto input)
    {
        var transaction = await _paymentTransactionRepository.GetAsync(id);

        // Eczane izolasyonu: eczane rolü yalnızca kendi eczanesine ait kayıtları güncelleyebilir
        var pharmacyScope = await _userScopeService.GetPharmacyScopeAsync();
        if (_userScopeService.HasPharmacyRole())
        {
            if (pharmacyScope.HasValue && pharmacyScope.Value != Guid.Empty)
            {
                await EnsurePharmacyOwnsAsync(transaction.InvoiceId, transaction.SaleId, pharmacyScope.Value);
            }
            else
            {
                throw new AbpAuthorizationException("Eczane kapsamı çözümlenemedi, ödeme kaydı güncellenemez.");
            }
            // Eczane kaydı başkalarına taşıyamaz: bağlı fatura/satış yine kendi eczanesi olmalı
            await EnsurePharmacyOwnsAsync(input.InvoiceId, input.SaleId, pharmacyScope.Value);
        }

        var role = CurrentUser.FindClaim(ClaimTypes.Role)?.Value;

        // Supplier: yalnızca Bekliyor ödemeyi Tamamlandı yapabilir
        if (role == "Supplier")
        {
            if (transaction.Status != PaymentStatus.Pending && transaction.Status != PaymentStatus.Completed)
                throw new UserFriendlyException("Sadece beklemedeki ödemeyi onaylayabilirsiniz.");
            if (input.Status != (int)PaymentStatus.Completed)
                throw new UserFriendlyException("Sadece tamamlandı durumuna geçebilirsiniz.");

            // Bağlı faturayı da ödendi yap
            if (transaction.InvoiceId.HasValue)
            {
                var invoice = await _invoiceRepository.GetAsync(transaction.InvoiceId.Value);
                invoice.Status = InvoiceStatus.Paid;
                await _invoiceRepository.UpdateAsync(invoice);
            }
        }
        else
        {
            if (transaction.Status == PaymentStatus.Completed && input.Status == 1)
                throw new UserFriendlyException("Tamamlanmış ödeme işleminde durum değiştirilemez.");
        }

        // Ödeme yöntemi ücretini yeniden hesapla
        var paymentMethod = await _paymentMethodRepository.GetAsync(input.PaymentMethodId);
        decimal newFee = input.Amount * (paymentMethod.FeePercentage.GetValueOrDefault() / 100m);

        transaction.InvoiceId = input.InvoiceId;
        transaction.SaleId = input.SaleId;
        transaction.PaymentMethodId = input.PaymentMethodId;
        transaction.Amount = input.Amount;
        transaction.FeeAmount = newFee; // Yeniden hesapla
        transaction.NetAmount = input.Amount - newFee; // Yeniden hesapla
        transaction.PaymentDate = input.PaymentDate.GetValueOrDefault(transaction.PaymentDate);
        transaction.TransactionReference = input.TransactionReference;
        transaction.Notes = input.Notes;
        transaction.Status = (PaymentStatus)input.Status;

        var updated = await _paymentTransactionRepository.UpdateAsync(transaction);
        return ObjectMapper.Map<PaymentTransaction, PaymentTransactionDto>(updated);
    }

    public async Task DeletePaymentTransactionAsync(Guid id)
    {
        var transaction = await _paymentTransactionRepository.GetAsync(id);
        var role = CurrentUser.FindClaim(ClaimTypes.Role)?.Value;

        // Eczane izolasyonu: eczane rolü yalnızca kendi eczanesine ait kayıtları silebilir
        var pharmacyScope = await _userScopeService.GetPharmacyScopeAsync();
        if (_userScopeService.HasPharmacyRole())
        {
            if (pharmacyScope.HasValue && pharmacyScope.Value != Guid.Empty)
            {
                await EnsurePharmacyOwnsAsync(transaction.InvoiceId, transaction.SaleId, pharmacyScope.Value);
            }
            else
            {
                throw new AbpAuthorizationException("Eczane kapsamı çözümlenemedi, ödeme kaydı silinemez.");
            }
        }

        // Supplier silemez
        if (role == "Supplier")
            throw new UserFriendlyException("Tedarikçi ödeme kaydı silemez.");

        if (transaction.Status == PaymentStatus.Completed)
            throw new UserFriendlyException("Tamamlanmış ödeme kaydı silinemez.");

        // İptal edilen ödemede fatura durumunu sıfırla
        if (transaction.InvoiceId.HasValue && transaction.Status == PaymentStatus.Cancelled)
        {
            var invoice = await _invoiceRepository.GetAsync(transaction.InvoiceId.Value);
            if (invoice.Status == InvoiceStatus.Paid)
                invoice.Status = InvoiceStatus.Issued;
            await _invoiceRepository.UpdateAsync(invoice);
        }

        await _paymentTransactionRepository.DeleteAsync(id);
    }

    public async Task<PaymentTransactionDto> GetPaymentTransactionAsync(Guid id)
    {
        var role = CurrentUser.FindClaim(ClaimTypes.Role)?.Value;
        var supplierIdClaim = CurrentUser.FindClaim("SupplierId")?.Value;
        var pharmacyScope = await _userScopeService.GetPharmacyScopeAsync();

        var query = await _paymentTransactionRepository.GetQueryableAsync();

        // Apply role-based filtering
        if (role == "Supplier" && Guid.TryParse(supplierIdClaim, out var supplierId))
        {
            query = query.Where(t => t.InvoiceId.HasValue);
        }

        var transaction = await AsyncExecuter.FirstOrDefaultAsync(query, x => x.Id == id);
        if (transaction == null)
        {
            throw new EntityNotFoundException(typeof(PaymentTransaction), id);
        }

        // Eczane izolasyonu: yalnızca kendi eczanesine ait fatura/satışa bağlı ödemelere erişim
        if (_userScopeService.HasPharmacyRole())
        {
            if (!pharmacyScope.HasValue || pharmacyScope.Value == Guid.Empty ||
                !await IsWithinPharmacyScopeAsync(transaction.InvoiceId, transaction.SaleId, pharmacyScope.Value))
            {
                throw new AbpAuthorizationException("Bu ödeme kaydına erişme yetkiniz bulunmuyor.");
            }
        }

        var dto = ObjectMapper.Map<PaymentTransaction, PaymentTransactionDto>(transaction);

        if (transaction.InvoiceId.HasValue)
        {
            var invoice = await _invoiceRepository.FirstOrDefaultAsync(i => i.Id == transaction.InvoiceId.Value);
            if (invoice != null)
            {
                dto.WarehouseId = invoice.WarehouseId;
                dto.WarehouseName = invoice.WarehouseName;
                dto.InvoiceNumber = invoice.InvoiceNumber;

                var warehouse = await _warehouseRepository.FirstOrDefaultAsync(w => w.Id == invoice.WarehouseId);
                if (!string.IsNullOrEmpty(dto.WarehouseName) && warehouse != null)
                    dto.WarehouseName = warehouse.Name;
            }
        }

        var method = await _paymentMethodRepository.FirstOrDefaultAsync(m => m.Id == transaction.PaymentMethodId);
        if (method != null)
            dto.PaymentMethodName = method.Name;

        return dto;
    }

    public async Task<List<PaymentTransactionDto>> GetPaymentTransactionListAsync()
    {
        var role = CurrentUser.FindClaim(ClaimTypes.Role)?.Value;
        var supplierIdClaim = CurrentUser.FindClaim("SupplierId")?.Value;
        var pharmacyScope = await _userScopeService.GetPharmacyScopeAsync();

        var query = await _paymentTransactionRepository.GetQueryableAsync();

        // Supplier rolü: yalnızca kendi faturalarına ait ödemeleri görebilir
        if (role == "Supplier" && Guid.TryParse(supplierIdClaim, out var supplierId))
        {
            // Join with Invoice to filter by SupplierId
            var invoiceQuery = await _invoiceRepository.GetQueryableAsync();
            var supplierInvoiceIds = invoiceQuery
                .Where(i => i.SupplierId == supplierId)
                .Select(i => i.Id)
                .ToList();

            query = query.Where(t => t.InvoiceId.HasValue && supplierInvoiceIds.Contains(t.InvoiceId.Value));
        }

        var transactions = await AsyncExecuter.ToListAsync(query);

        // Eczane izolasyonu: yalnızca kendi eczanesine ait fatura/satışa bağlı ödemeler
        // Guid.Empty kapsamda (kurum çözümlenemedi) hiçbir kayıt dönmez (fail-closed)
        if (_userScopeService.HasPharmacyRole())
        {
            if (pharmacyScope.HasValue && pharmacyScope.Value != Guid.Empty)
            {
                var scoped = new List<PaymentTransaction>();
                foreach (var t in transactions)
                {
                    if (await IsWithinPharmacyScopeAsync(t.InvoiceId, t.SaleId, pharmacyScope.Value))
                    {
                        scoped.Add(t);
                    }
                }
                transactions = scoped;
            }
            else
            {
                transactions = new List<PaymentTransaction>();
            }
        }

        var result = new List<PaymentTransactionDto>();
        foreach (var t in transactions)
        {
            var dto = ObjectMapper.Map<PaymentTransaction, PaymentTransactionDto>(t);

            if (t.InvoiceId.HasValue)
            {
                var invoice = await _invoiceRepository.FirstOrDefaultAsync(i => i.Id == t.InvoiceId.Value);
                if (invoice != null)
                {
                    dto.WarehouseId = invoice.WarehouseId;
                    dto.WarehouseName = invoice.WarehouseName;
                    dto.InvoiceNumber = invoice.InvoiceNumber;

                    var warehouse = await _warehouseRepository.FirstOrDefaultAsync(w => w.Id == invoice.WarehouseId);
                    if (!string.IsNullOrEmpty(dto.WarehouseName) && warehouse != null)
                        dto.WarehouseName = warehouse.Name;
                }
            }

            var method = await _paymentMethodRepository.FirstOrDefaultAsync(m => m.Id == t.PaymentMethodId);
            if (method != null)
                dto.PaymentMethodName = method.Name;

            result.Add(dto);
        }

        return result;
    }
}