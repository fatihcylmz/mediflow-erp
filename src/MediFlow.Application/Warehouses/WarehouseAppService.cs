using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Users;

namespace MediFlow.Warehouses;

[Authorize]
public class WarehouseAppService : CrudAppService<
    Warehouse,
    WarehouseDto,
    Guid,
    PagedAndSortedResultRequestDto,
    CreateUpdateWarehouseDto>, IWarehouseAppService
{
    public WarehouseAppService(IRepository<Warehouse, Guid> repository) : base(repository)
    {
    }

    public override async Task<PagedResultDto<WarehouseDto>> GetListAsync(PagedAndSortedResultRequestDto input)
    {
        // Depo rolü: yalnızca kendi deposuna ait veriler dönsün
        var warehouseName = CurrentUser.FindClaim("WarehouseName")?.Value;
        if (!string.IsNullOrEmpty(warehouseName))
        {
            var all = await Repository.GetListAsync();
            var filtered = all.Where(w => w.Name == warehouseName).Skip(input.SkipCount).Take(input.MaxResultCount).ToList();
            var total = all.Count(w => w.Name == warehouseName);
            return new PagedResultDto<WarehouseDto>(total, ObjectMapper.Map<List<Warehouse>, List<WarehouseDto>>(filtered));
        }
        return await base.GetListAsync(input);
    }
}