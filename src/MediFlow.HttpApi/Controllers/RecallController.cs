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
[Route("api/app/recall")]
[Authorize]
public class RecallController : AbpController
{
    private readonly IRecallAppService _appService;

    public RecallController(IRecallAppService appService)
    {
        _appService = appService;
    }

    [HttpGet("active")]
    public async Task<ActionResult<List<RecallDto>>> GetActive()
    {
        return Ok(await _appService.GetActiveAsync());
    }

    [HttpPost("create")]
    public async Task<ActionResult<RecallDto>> Create([FromBody] CreateRecallInputDto input)
    {
        var userId = CurrentUser.Id ?? Guid.Empty;
        return Ok(await _appService.CreateAsync(input.BatchId, input.Reason, userId));
    }

    [HttpPost("{id}/resolve")]
    public async Task<ActionResult<RecallDto>> Resolve(Guid id, [FromBody] ResolveRecallInputDto input)
    {
        return Ok(await _appService.ResolveAsync(id, input.Note));
    }
}

public class CreateRecallInputDto
{
    public Guid BatchId { get; set; }
    public string Reason { get; set; } = default!;
}

public class ResolveRecallInputDto
{
    public string Note { get; set; } = default!;
}
