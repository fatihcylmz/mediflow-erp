using System;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.Application.Dtos;
using Volo.Abp.AspNetCore.Mvc;
using MediFlow.Returns;
using MediFlow.Permissions;

namespace MediFlow.HttpApi.Controllers;

[Area("admin")]
[Route("api/app/[controller]")]
public class ReturnController : AbpController
{
    private readonly ReturnAppService _returnAppService;

    public ReturnController(ReturnAppService returnAppService)
    {
        _returnAppService = returnAppService;
    }

    [HttpGet]
    public Task<PagedResultDto<ReturnDto>> GetListAsync([FromQuery] PagedAndSortedResultRequestDto input)
    {
        return _returnAppService.GetListAsync(input);
    }

    [HttpGet("{id}")]
    public Task<ReturnDto> GetAsync(Guid id)
    {
        return _returnAppService.GetAsync(id);
    }

    [HttpPost]
    public Task<ReturnDto> CreateAsync([FromBody] CreateUpdateReturnDto input)
    {
        return _returnAppService.CreateAsync(input);
    }

    [HttpPut("{id}")]
    public Task<ReturnDto> UpdateAsync(Guid id, [FromBody] CreateUpdateReturnDto input)
    {
        return _returnAppService.UpdateAsync(id, input);
    }

    [HttpDelete("{id}")]
    public Task DeleteAsync(Guid id)
    {
        return _returnAppService.DeleteAsync(id);
    }
}