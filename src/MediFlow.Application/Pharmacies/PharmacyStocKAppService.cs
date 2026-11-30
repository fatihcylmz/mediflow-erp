using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;
using Volo.Abp.Domain.Repositories;
using Volo.Abp;
using MediFlow.Services;
using MediFlow.Drugs;
using MediFlow.Suppliers;

namespace MediFlow.Pharmacies;

public class PharmacyStockAppService :
    CrudAppService<
        PharmacyStock, // Entity
        PharmacyStockDto, // DTO
        Guid, // PK
        PagedAndSortedResultRequestDto,
        CreateUpdatePharmacyStockDto>,
    IPharmacyStockAppService
{
    private readonly UserScopeService _userScopeService;
    private readonly IRepository<Pharmacy, Guid> _pharmacyRepository;
    private readonly IRepository<Drug, Guid> _drugRepository;
    private readonly IRepository<Supplier, Guid> _supplierRepository;

    public PharmacyStockAppService(
        IRepository<PharmacyStock, Guid> repository,
        UserScopeService userScopeService,
        IRepository<Pharmacy, Guid> pharmacyRepository,
        IRepository<Drug, Guid> drugRepository,
        IRepository<Supplier, Guid> supplierRepository)
        : base(repository)
    {
        _userScopeService = userScopeService;
        _pharmacyRepository = pharmacyRepository;
        _drugRepository = drugRepository;
        _supplierRepository = supplierRepository;
    }

    // Eczane kapsamı: PharmacyAdmin/Sales yalnızca kendi eczanesinin raf envanterini görür.
    public override async Task<PagedResultDto<PharmacyStockDto>> GetListAsync(PagedAndSortedResultRequestDto input)
    {
        var pharmacyScope = await _userScopeService.GetPharmacyScopeAsync();

        if (!pharmacyScope.HasValue)
        {
            var result = await base.GetListAsync(input);
            foreach (var dto in result.Items)
            {
                await FillDetailsAsync(dto);
            }
            return result;
        }

        // Fail-closed: Guid.Empty kapsamda hiçbir sonuç döndürülmez
        if (pharmacyScope.Value == Guid.Empty)
        {
            return new PagedResultDto<PharmacyStockDto>(0, new List<PharmacyStockDto>());
        }

        var all = await Repository.GetListAsync(s => s.PharmacyId == pharmacyScope.Value);

        var paged = all
            .OrderByDescending(s => s.CreationTime)
            .Skip(input.SkipCount)
            .Take(input.MaxResultCount)
            .ToList();

        var dtos = new List<PharmacyStockDto>();
        foreach (var stock in paged)
        {
            var dto = ObjectMapper.Map<PharmacyStock, PharmacyStockDto>(stock);
            await FillDetailsAsync(dto);
            dtos.Add(dto);
        }

        return new PagedResultDto<PharmacyStockDto>(all.Count, dtos);
    }

    public override async Task<PharmacyStockDto> GetAsync(Guid id)
    {
        var dto = await base.GetAsync(id);

        var pharmacyScope = await _userScopeService.GetPharmacyScopeAsync();
        if (pharmacyScope.HasValue)
        {
            // Fail-closed: kapsam çözümlenemezse (Guid.Empty) hiçbir kayda erişim yok
            if (pharmacyScope.Value == Guid.Empty || dto.PharmacyId != pharmacyScope.Value)
            {
                throw new UserFriendlyException("Bu envanter kaydına erişme yetkiniz bulunmuyor.");
            }
        }

        await FillDetailsAsync(dto);
        return dto;
    }

    /// <summary>
    /// DTO'ya ilaç adı, tedarikçi adı ve eczane adını doldurur.
    /// Tedarikçi adı, ilacın bağlı olduğu tedarikçiden (Drug.SupplierId) çözülür.
    /// </summary>
    private async Task FillDetailsAsync(PharmacyStockDto dto)
    {
        if (dto == null) return;

        var pharmacy = await _pharmacyRepository.FirstOrDefaultAsync(p => p.Id == dto.PharmacyId);
        dto.PharmacyName = pharmacy?.Name;

        var drug = await _drugRepository.FirstOrDefaultAsync(d => d.Id == dto.DrugId);
        dto.DrugName = drug?.Name;

        if (drug?.SupplierId != null && drug.SupplierId != Guid.Empty)
        {
            var supplier = await _supplierRepository.FirstOrDefaultAsync(s => s.Id == drug.SupplierId);
            dto.SupplierName = supplier?.Name;
        }
    }
}
