using System;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.Application.Dtos;
using Volo.Abp.AspNetCore.Mvc;
using MediFlow.Pharmacies;
using MediFlow.Permissions;

namespace MediFlow.HttpApi.Controllers;

[Area("admin")]
[Route("api/app/pharmacy-stock")]
[Authorize(MediFlowPermissions.Inventory)]
public class PharmacyStockController : AbpController
{
    private readonly IPharmacyStockAppService _pharmacyStockAppService;

    public PharmacyStockController(IPharmacyStockAppService pharmacyStockAppService)
    {
        _pharmacyStockAppService = pharmacyStockAppService;
    }

    [HttpGet]
    [Authorize(MediFlowPermissions.InventoryView)]
    public Task<PagedResultDto<PharmacyStockDto>> GetListAsync([FromQuery] PagedAndSortedResultRequestDto input)
    {
        return _pharmacyStockAppService.GetListAsync(input);
    }

    [HttpGet("{id}")]
    [Authorize(MediFlowPermissions.InventoryView)]
    public Task<PharmacyStockDto> GetAsync(Guid id)
    {
        return _pharmacyStockAppService.GetAsync(id);
    }

    [HttpPost]
    [Authorize(MediFlowPermissions.InventoryManage)]
    public Task<PharmacyStockDto> CreateAsync([FromBody] CreateUpdatePharmacyStockDto input)
    {
        return _pharmacyStockAppService.CreateAsync(input);
    }

    [HttpPut("{id}")]
    [Authorize(MediFlowPermissions.InventoryManage)]
    public Task<PharmacyStockDto> UpdateAsync(Guid id, [FromBody] CreateUpdatePharmacyStockDto input)
    {
        return _pharmacyStockAppService.UpdateAsync(id, input);
    }

    [HttpDelete("{id}")]
    [Authorize(MediFlowPermissions.InventoryManage)]
    public Task DeleteAsync(Guid id)
    {
        return _pharmacyStockAppService.DeleteAsync(id);
    }
}
