using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Users;
using MediFlow.EntityFrameworkCore;
using MediFlow.Shipments;

namespace MediFlow.Application.Shipments;

public class ColdChainAlertAppService : ApplicationService, IColdChainAlertAppService
{
    private readonly IRepository<ColdChainAlert, Guid> _alertRepository;

    public ColdChainAlertAppService(IRepository<ColdChainAlert, Guid> alertRepository)
    {
        _alertRepository = alertRepository;
    }

    public async Task<List<ColdChainAlertDto>> GetActiveByShipmentAsync(Guid shipmentId)
    {
        var alerts = await _alertRepository.GetListAsync(a => a.ShipmentId == shipmentId && !a.IsResolved);
        return alerts.Select(a => new ColdChainAlertDto
        {
            Id = a.Id,
            ShipmentId = a.ShipmentId,
            RecordedTemp = a.RecordedTemp,
            Severity = a.Severity.ToString(),
            IsResolved = a.IsResolved,
            ResolutionNote = a.ResolutionNote,
            RecordedAt = a.RecordedAt
        }).ToList();
    }

    public async Task<ColdChainAlertDto> ResolveAsync(Guid id, string note)
    {
        var alert = await _alertRepository.GetAsync(id);
        alert.Resolve(note);
        await _alertRepository.UpdateAsync(alert);
        return new ColdChainAlertDto
        {
            Id = alert.Id,
            ShipmentId = alert.ShipmentId,
            RecordedTemp = alert.RecordedTemp,
            Severity = alert.Severity.ToString(),
            IsResolved = alert.IsResolved,
            ResolutionNote = alert.ResolutionNote,
            RecordedAt = alert.RecordedAt
        };
    }
}
