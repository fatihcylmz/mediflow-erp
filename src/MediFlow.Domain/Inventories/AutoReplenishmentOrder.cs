using System;
using System.Collections.Generic;
using Volo.Abp.Domain.Entities.Auditing;
using MediFlow.Drugs;

namespace MediFlow.Inventories;

public class AutoReplenishmentOrder : FullAuditedAggregateRoot<Guid>
{
    public DateTime CreatedAt { get; private set; }
    public DateTime? ApprovedAt { get; private set; }
    public DateTime? ConvertedAt { get; private set; }
    public Guid InitiatedByUserId { get; private set; }
    public Guid? ApprovedByUserId { get; private set; }
    public ReplenishmentOrderStatus Status { get; private set; }
    public List<AutoReplenishmentOrderItem> Items { get; private set; } = new();

    public AutoReplenishmentOrder()
    {
        CreatedAt = DateTime.UtcNow;
        Status = ReplenishmentOrderStatus.PendingApproval;
    }

    public AutoReplenishmentOrder(Guid initiatedByUserId)
    {
        CreatedAt = DateTime.UtcNow;
        Status = ReplenishmentOrderStatus.PendingApproval;
        InitiatedByUserId = initiatedByUserId;
    }

    public void Approve(Guid userId)
    {
        if (Status != ReplenishmentOrderStatus.PendingApproval)
            throw new InvalidOperationException("Only pending orders can be approved");

        Status = ReplenishmentOrderStatus.Approved;
        ApprovedByUserId = userId;
        ApprovedAt = DateTime.UtcNow;
    }

    public void Reject(Guid userId)
    {
        if (Status != ReplenishmentOrderStatus.PendingApproval)
            throw new InvalidOperationException("Only pending orders can be rejected");

        Status = ReplenishmentOrderStatus.Rejected;
        ApprovedByUserId = userId;
        ApprovedAt = DateTime.UtcNow;
    }

    public void ConvertToOrder(Guid userId)
    {
        if (Status != ReplenishmentOrderStatus.Approved)
            throw new InvalidOperationException("Only approved orders can be converted");

        Status = ReplenishmentOrderStatus.ConvertedToOrder;
        ApprovedByUserId = userId;
        ConvertedAt = DateTime.UtcNow;
    }
}

public enum ReplenishmentOrderStatus
{
    PendingApproval,
    Approved,
    Rejected,
    ConvertedToOrder
}

public class AutoReplenishmentOrderItem : FullAuditedAggregateRoot<Guid>
{
    public Guid AutoReplenishmentOrderId { get; private set; }
    public Guid DrugId { get; private set; }
    public Guid StockBatchId { get; private set; }
    public int RecommendedQuantity { get; private set; }
    public int ApprovedQuantity { get; private set; }

    // Navigation properties
    public AutoReplenishmentOrder AutoReplenishmentOrder { get; private set; } = null!;
    public Drug Drug { get; private set; } = null!;
    public StockBatch StockBatch { get; private set; } = null!;

    public AutoReplenishmentOrderItem()
    {
    }

    public AutoReplenishmentOrderItem(Guid autoReplenishmentOrderId, Guid drugId, Guid stockBatchId, int recommendedQuantity)
    {
        AutoReplenishmentOrderId = autoReplenishmentOrderId;
        DrugId = drugId;
        StockBatchId = stockBatchId;
        RecommendedQuantity = recommendedQuantity;
    }
}