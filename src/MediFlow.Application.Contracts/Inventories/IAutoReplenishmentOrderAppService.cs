using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;

namespace MediFlow.Inventories;

public interface IAutoReplenishmentOrderAppService : IApplicationService
{
    Task<AutoReplenishmentOrderResultDto> CreateAutoReplenishmentOrderAsync(CreateAutoReplenishmentOrderInputDto input);
    Task<List<AutoReplenishmentOrderResultDto>> GetPendingAsync();
    Task<AutoReplenishmentOrderResultDto> ApproveAsync(Guid id, Guid userId);
    Task<AutoReplenishmentOrderResultDto> RejectAsync(Guid id, Guid userId);
    Task<AutoReplenishmentOrderResultDto> ConvertToOrderAsync(Guid id, Guid userId);
    Task<AutoReplenishmentOrderResultDto> GetByIdAsync(Guid id);
    Task<List<AutoReplenishmentOrderItemDto>> GetItemsAsync(Guid orderId);
}
