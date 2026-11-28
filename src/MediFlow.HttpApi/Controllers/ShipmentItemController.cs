using System;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.Application.Dtos;
using Volo.Abp.AspNetCore.Mvc;
using MediFlow.Shipments;
using MediFlow.Permissions;

namespace MediFlow.HttpApi.Controllers;

[Area("admin")]
[Route("api/app/shipment-item")]
[Authorize(MediFlowPermissions.Shipments)]
public class ShipmentItemController : AbpController
{
    private readonly ShipmentItemAppService _shipmentItemAppService;

    public ShipmentItemController(ShipmentItemAppService shipmentItemAppService)
    {
        _shipmentItemAppService = shipmentItemAppService;
    }

    [HttpGet]
    [Authorize(MediFlowPermissions.ShipmentsView)]
    public Task<PagedResultDto<ShipmentItemDto>> GetListAsync([FromQuery] PagedAndSortedResultRequestDto input)
    {
        return _shipmentItemAppService.GetListAsync(input);
    }

    [HttpGet("{id}")]
    [Authorize(MediFlowPermissions.ShipmentsView)]
    public Task<ShipmentItemDto> GetAsync(Guid id)
    {
        return _shipmentItemAppService.GetAsync(id);
    }

    [HttpPost]
    [Authorize(MediFlowPermissions.ShipmentsCreate)]
    public Task<ShipmentItemDto> CreateAsync([FromBody] CreateUpdateShipmentItemDto input)
    {
        return _shipmentItemAppService.CreateAsync(input);
    }

    [HttpPut("{id}")]
    [Authorize(MediFlowPermissions.ShipmentsEdit)]
    public Task<ShipmentItemDto> UpdateAsync(Guid id, [FromBody] CreateUpdateShipmentItemDto input)
    {
        return _shipmentItemAppService.UpdateAsync(id, input);
    }

    [HttpDelete("{id}")]
    [Authorize(MediFlowPermissions.ShipmentsDelete)]
    public Task DeleteAsync(Guid id)
    {
        return _shipmentItemAppService.DeleteAsync(id);
    }
}
