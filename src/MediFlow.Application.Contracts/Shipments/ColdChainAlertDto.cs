using System;
using Volo.Abp.Application.Dtos;

namespace MediFlow.Shipments;

public class ColdChainAlertDto : EntityDto<Guid>
{
    public Guid ShipmentId { get; set; }
    public decimal RecordedTemp { get; set; }
    public string Severity { get; set; } = default!;
    public bool IsResolved { get; set; }
    public string? ResolutionNote { get; set; }
    public DateTime RecordedAt { get; set; }
}
