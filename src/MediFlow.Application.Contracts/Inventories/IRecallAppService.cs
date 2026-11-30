using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;

namespace MediFlow.Inventories;

public interface IRecallAppService : IApplicationService
{
    Task<List<RecallDto>> GetActiveAsync();
    Task<RecallDto> ResolveAsync(Guid id, string note);
    Task<RecallDto> CreateAsync(Guid batchId, string reason, Guid userId);
}
