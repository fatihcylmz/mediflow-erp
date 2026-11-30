using System;
using Volo.Abp.Application.Dtos;

namespace MediFlow.Inventories;

public class RecallDto : EntityDto<Guid>
{
    public Guid BatchId { get; set; }
    public string Reason { get; set; } = default!;
    public Guid InitiatedByUserId { get; set; }
    public int AffectedCount { get; set; }
    public string Status { get; set; } = default!;
    public DateTime InitiatedAt { get; set; }
    public DateTime? ResolvedAt { get; set; }
}
