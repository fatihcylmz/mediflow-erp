using System;
using Volo.Abp.Domain.Entities.Auditing;

namespace MediFlow.Shipments;

public class ColdChainAlert : FullAuditedAggregateRoot<Guid>
{
    public Guid ShipmentId { get; private set; }
    public decimal RecordedTemp { get; private set; }
    public AlertSeverity Severity { get; private set; }
    public bool IsResolved { get; private set; }
    public string? ResolutionNote { get; private set; }
    public DateTime RecordedAt { get; private set; }

    public ColdChainAlert()
    {
        RecordedAt = DateTime.UtcNow;
        IsResolved = false;
    }

    public void Resolve(string note)
    {
        if (IsResolved)
            throw new InvalidOperationException("Alert already resolved");

        IsResolved = true;
        ResolutionNote = note;
    }
}

public enum AlertSeverity
{
    Warning,
    Critical
}