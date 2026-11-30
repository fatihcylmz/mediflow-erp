using System;
using Volo.Abp.Domain.Entities.Auditing;

namespace MediFlow.Inventories;

public class Recall : FullAuditedAggregateRoot<Guid>
{
    public Guid BatchId { get; private set; }
    public string Reason { get; private set; }
    public Guid InitiatedByUserId { get; private set; }
    public int AffectedCount { get; private set; }
    public RecallStatus Status { get; private set; }
    public DateTime InitiatedAt { get; private set; }
    public DateTime? ResolvedAt { get; private set; }

    public Recall()
    {
        InitiatedAt = DateTime.UtcNow;
        Status = RecallStatus.Active;
    }

    public Recall(Guid batchId, string reason, Guid initiatedByUserId, int affectedCount)
    {
        BatchId = batchId;
        Reason = reason;
        InitiatedByUserId = initiatedByUserId;
        AffectedCount = affectedCount;
        InitiatedAt = DateTime.UtcNow;
        Status = RecallStatus.Active;
    }

    public void Resolve(string note)
    {
        if (Status != RecallStatus.Active)
            throw new InvalidOperationException("Only active recalls can be resolved");

        Status = RecallStatus.Resolved;
        ResolvedAt = DateTime.UtcNow;
    }
}

public enum RecallStatus
{
    Active,
    Resolved
}