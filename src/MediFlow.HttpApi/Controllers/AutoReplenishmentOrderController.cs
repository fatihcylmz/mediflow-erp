using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.Application.Dtos;
using Volo.Abp.AspNetCore.Mvc;
using Volo.Abp.Users;
using MediFlow.Inventories;

namespace MediFlow.HttpApi.Controllers;

[Area("admin")]
[Route("api/app/auto-replenishment")]
[Authorize]
public class AutoReplenishmentOrderController : AbpController
{
    private readonly IAutoReplenishmentOrderAppService _appService;

    public AutoReplenishmentOrderController(IAutoReplenishmentOrderAppService appService)
    {
        _appService = appService;
    }

    [HttpPost]
    [Authorize]
    public async Task<ActionResult<AutoReplenishmentOrderResultDto>> Create([FromBody] CreateAutoReplenishmentOrderInputDto input)
    {
        return Ok(await _appService.CreateAutoReplenishmentOrderAsync(input));
    }

    [HttpGet("pending")]
    public async Task<ActionResult<List<AutoReplenishmentOrderResultDto>>> GetPending()
    {
        return Ok(await _appService.GetPendingAsync());
    }

    [HttpPost("{id}/approve")]
    public async Task<ActionResult<AutoReplenishmentOrderResultDto>> Approve(Guid id)
    {
        var userId = CurrentUser.Id ?? Guid.Empty;
        return Ok(await _appService.ApproveAsync(id, userId));
    }

    [HttpPost("{id}/reject")]
    public async Task<ActionResult<AutoReplenishmentOrderResultDto>> Reject(Guid id)
    {
        var userId = CurrentUser.Id ?? Guid.Empty;
        return Ok(await _appService.RejectAsync(id, userId));
    }

    [HttpPost("{id}/convert")]
    public async Task<ActionResult<AutoReplenishmentOrderResultDto>> ConvertToOrder(Guid id)
    {
        var userId = CurrentUser.Id ?? Guid.Empty;
        return Ok(await _appService.ConvertToOrderAsync(id, userId));
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<AutoReplenishmentOrderResultDto>> GetById(Guid id)
    {
        return Ok(await _appService.GetByIdAsync(id));
    }

    [HttpGet("{orderId}/items")]
    public async Task<ActionResult<List<AutoReplenishmentOrderItemDto>>> GetItems(Guid orderId)
    {
        return Ok(await _appService.GetItemsAsync(orderId));
    }
}
