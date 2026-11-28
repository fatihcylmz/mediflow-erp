using System;
using System.Threading.Tasks;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Volo.Abp.Application.Dtos;
using Volo.Abp.AspNetCore.Mvc;
using MediFlow.Inventories;
using MediFlow.Permissions;

namespace MediFlow.HttpApi.Controllers;

[Area("admin")]
[Route("api/app/stock-batch")]
[Authorize(MediFlowPermissions.Inventory)]
public class StockBatchController : AbpController
{
    private readonly StockBatchAppService _stockBatchAppService;

    public StockBatchController(StockBatchAppService stockBatchAppService)
    {
        _stockBatchAppService = stockBatchAppService;
    }

    [HttpGet]
    [Authorize(MediFlowPermissions.InventoryView)]
    public Task<PagedResultDto<StockBatchDto>> GetListAsync([FromQuery] PagedAndSortedResultRequestDto input)
    {
        return _stockBatchAppService.GetListAsync(input);
    }

    [HttpGet("expiry-status")]
    [Authorize(MediFlowPermissions.InventoryView)]
    public Task<StockBatchesWithExpiryResult> GetStockBatchesWithExpiryStatusAsync()
    {
        return _stockBatchAppService.GetStockBatchesWithExpiryStatusAsync();
    }

    [HttpGet("{id}")]
    [Authorize(MediFlowPermissions.InventoryView)]
    public Task<StockBatchDto> GetAsync(Guid id)
    {
        return _stockBatchAppService.GetAsync(id);
    }

    [HttpPost]
    [Authorize(MediFlowPermissions.InventoryManage)]
    public Task<StockBatchDto> CreateAsync([FromBody] CreateUpdateStockBatchDto input)
    {
        return _stockBatchAppService.CreateAsync(input);
    }

    [HttpPut("{id}")]
    [Authorize(MediFlowPermissions.InventoryManage)]
    public Task<StockBatchDto> UpdateAsync(Guid id, [FromBody] CreateUpdateStockBatchDto input)
    {
        return _stockBatchAppService.UpdateAsync(id, input);
    }

    [HttpDelete("{id}")]
    [Authorize(MediFlowPermissions.InventoryManage)]
    public Task DeleteAsync(Guid id)
    {
        return _stockBatchAppService.DeleteAsync(id);
    }

    [HttpPost("recall")]
    [Authorize(MediFlowPermissions.InventoryManage)]
    public Task<RecallBatchResultDto> RecallBatchAsync([FromBody] RecallBatchInputDto input)
    {
        return _stockBatchAppService.RecallBatchAsync(input.BatchNumber, input.Reason);
    }

    [HttpGet("distribution")]
    [Authorize(MediFlowPermissions.InventoryView)]
    public Task<BatchDistributionResultDto> GetBatchDistributionAsync([FromQuery] string batchNumber)
    {
        return _stockBatchAppService.GetBatchDistributionAsync(batchNumber);
    }

    [HttpPost("parse-data-matrix")]
    [Authorize(MediFlowPermissions.InventoryManage)]
    public Task<GS1ParseResultDto> ParseDataMatrixAsync([FromBody] ParseDataMatrixInputDto input)
    {
        return Task.FromResult(_stockBatchAppService.ParseDataMatrix(input.DataMatrix));
    }

    [HttpPost("create-from-data-matrix")]
    [Authorize(MediFlowPermissions.InventoryManage)]
    public async Task<StockBatchDto> CreateFromDataMatrixAsync([FromBody] CreateFromDataMatrixInputDto input)
    {
        var parsed = _stockBatchAppService.ParseDataMatrix(input.DataMatrix);

        var createDto = new CreateUpdateStockBatchDto
        {
            DrugId = input.DrugId,
            WarehouseId = input.WarehouseId,
            SupplierId = input.SupplierId,
            LotNumber = parsed.BatchNumber,
            ExpirationDate = parsed.ExpirationDate ?? DateTime.UtcNow.AddYears(1), // Default 1 year
            Quantity = input.Quantity,
            ReservedQuantity = 0,
            ShelfLocation = input.ShelfLocation,
            IsQuarantined = input.IsQuarantined,
            Gtin = parsed.Gtin
        };

        return await _stockBatchAppService.CreateAsync(createDto);
    }
}