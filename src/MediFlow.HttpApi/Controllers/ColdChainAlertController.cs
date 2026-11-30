using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.Application.Dtos;
using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Users;
using MediFlow.Shipments;

namespace MediFlow.HttpApi.Controllers;

[Area("admin")]
[Route("api/app/cold-chain-alert")]
[Authorize]
public class ColdChainAlertController : AbpController
{
    private readonly IColdChainAlertAppService _appService;

    public ColdChainAlertController(IColdChainAlertAppService appService)
    {
        _appService = appService;
    }

    [HttpGet("shipment/{shipmentId}")]
    public async Task<ActionResult<List<ColdChainAlertDto>>> GetByShipment(Guid shipmentId)
    {
        return Ok(await _appService.GetActiveByShipmentAsync(shipmentId));
    }

    [HttpPost("{id}/resolve")]
    public async Task<ActionResult<ColdChainAlertDto>> Resolve(Guid id, [FromBody] ResolveColdChainAlertInputDto input)
    {
        return Ok(await _appService.ResolveAsync(id, input.Note));
    }
}

public class ResolveColdChainAlertInputDto
{
    public string Note { get; set; } = default!;
}
