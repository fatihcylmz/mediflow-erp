using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;

namespace MediFlow.Shipments;

public interface IColdChainAlertAppService : IApplicationService
{
    Task<List<ColdChainAlertDto>> GetActiveByShipmentAsync(Guid shipmentId);
    Task<ColdChainAlertDto> ResolveAsync(Guid id, string note);
}
