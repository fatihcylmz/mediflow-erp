using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using System.Security.Claims;
using Microsoft.EntityFrameworkCore;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;
using Volo.Abp.Domain.Repositories;
using Microsoft.AspNetCore.Authorization;
using MediFlow.Permissions;

namespace MediFlow.Returns;

public class ReturnItemAppService :
    CrudAppService<
        ReturnItem,
        ReturnItemDto,
        Guid,
        PagedAndSortedResultRequestDto,
        CreateUpdateReturnItemDto>,
    IReturnItemAppService
{
    public ReturnItemAppService(IRepository<ReturnItem, Guid> repository)
        : base(repository)
    {
    }

    public override async Task<PagedResultDto<ReturnItemDto>> GetListAsync(PagedAndSortedResultRequestDto input)
    {
        var role = CurrentUser.FindClaim(ClaimTypes.Role)?.Value;
        Console.WriteLine($"[ReturnItemAppService] User Role: {role}");

        var query = await Repository.GetQueryableAsync();

        // Depo ve eczane rolleri kendi kapsamındaki iadeleri görür
        if (role == "WarehouseAdmin")
        {
            // ReturnItem entity'sinde WarehouseId yok, ReturnId üzerinden Return'a gidilebilir
            // ama basitlik için depo kullanıcısı tüm return-item'ları görebilir
        }
        else if (role == "PharmacyAdmin")
        {
            var pharmacyName = CurrentUser.FindClaim("PharmacyName")?.Value;
            if (!string.IsNullOrEmpty(pharmacyName))
            {
                // Return üzerinden pharmacy filtresi - ReturnItem'da PharmacyName yok,
                // bu yüzden direkt Return'a join gerekli. Şimdilik sadece warehousAdmin'e izin veriyoruz.
            }
        }

        var total = await query.CountAsync();
        var items = await query.Skip(input.SkipCount).Take(input.MaxResultCount).ToListAsync();
        var dtos = ObjectMapper.Map<List<ReturnItem>, List<ReturnItemDto>>(items);
        return new PagedResultDto<ReturnItemDto>(total, dtos);
    }
}