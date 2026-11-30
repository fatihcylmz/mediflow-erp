using MediFlow.Drugs;
using System;
using System.Collections.Generic;
using System.Linq;
using System.Threading.Tasks;
using Microsoft.EntityFrameworkCore;
using Volo.Abp;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Users;
using MediFlow.Drugs;
using MediFlow.EntityFrameworkCore;
using MediFlow.Inventories;

namespace MediFlow.Application.Inventories;

public class AutoReplenishmentOrderAppService : ApplicationService, IAutoReplenishmentOrderAppService
{
    private readonly IRepository<AutoReplenishmentOrder, Guid> _orderRepository;
    private readonly IRepository<AutoReplenishmentOrderItem, Guid> _itemRepository;
    private readonly IRepository<StockBatch, Guid> _stockBatchRepository;
    private readonly IRepository<Drug, Guid> _drugRepository;
    private readonly ICurrentUser _currentUser;

    public AutoReplenishmentOrderAppService(
        IRepository<AutoReplenishmentOrder, Guid> orderRepository,
        IRepository<AutoReplenishmentOrderItem, Guid> itemRepository,
        IRepository<StockBatch, Guid> stockBatchRepository,
        IRepository<Drug, Guid> drugRepository,
        ICurrentUser currentUser)
    {
        _orderRepository = orderRepository;
        _itemRepository = itemRepository;
        _stockBatchRepository = stockBatchRepository;
        _drugRepository = drugRepository;
        _currentUser = currentUser;
    }

    public async Task<List<AutoReplenishmentOrderResultDto>> GetPendingAsync()
    {
        var orders = await _orderRepository.GetListAsync(o => o.Status == MediFlow.Inventories.ReplenishmentOrderStatus.PendingApproval);
        var result = new List<AutoReplenishmentOrderResultDto>();
        foreach (var o in orders)
        {
            var items = await _itemRepository.GetListAsync(i => i.AutoReplenishmentOrderId == o.Id);
            result.Add(new AutoReplenishmentOrderResultDto
            {
                Id = o.Id,
                OrderId = o.Id,
                OrderNumber = o.Id.ToString("N").Substring(0, 8).ToUpper(),
                OrderDate = o.CreationTime,
                Status = o.Status.ToString(),
                TotalItems = items.Count,
                Items = items.Select(i => new AutoReplenishmentOrderItemDto
                {
                    OrderItemId = i.Id,
                    DrugId = i.DrugId,
                    DrugName = i.Drug?.Name ?? "Diğer",
                    StockBatchId = i.StockBatchId,
                    LotNumber = i.StockBatch?.LotNumber ?? "-",
                    RequestedQuantity = i.RecommendedQuantity,
                    ApprovedQuantity = i.ApprovedQuantity
                }).ToList()
            });
        }
        return result;
    }

    public async Task<AutoReplenishmentOrderResultDto> CreateAutoReplenishmentOrderAsync(CreateAutoReplenishmentOrderInputDto input)
    {
        if (input.StockBatchIds == null || input.StockBatchIds.Count == 0)
            throw new UserFriendlyException("En az bir stok batch ID'si zorunludur.");

        var userId = _currentUser.Id ?? Guid.Empty;

        // Seçilen batch'leri yükle (eklenecek ürünler)
        var batches = await _stockBatchRepository.GetListAsync(b => input.StockBatchIds.Contains(b.Id));
        if (batches.Count == 0)
            throw new UserFriendlyException("Geçerli stok batch'i bulunamadı.");

        // Sipariş numarası üret
        var orderNumber = $"ORD-AUTO-{DateTime.UtcNow:yyyyMMddHHmmss}";

        var order = new AutoReplenishmentOrder(userId);

        order = await _orderRepository.InsertAsync(order, autoSave: true);

        var items = new List<AutoReplenishmentOrderItemDto>();

        foreach (var batch in batches)
        {
            var drug = await _drugRepository.GetAsync(batch.DrugId);

            var item = new AutoReplenishmentOrderItem(
                order.Id,
                batch.DrugId,
                batch.Id,
                Math.Max(0, batch.MinimumStockLevel - (batch.Quantity - batch.ReservedQuantity))
            );

            item = await _itemRepository.InsertAsync(item, autoSave: true);

            items.Add(new AutoReplenishmentOrderItemDto
            {
                OrderItemId = item.Id,
                DrugId = batch.DrugId,
                DrugName = drug?.Name ?? "Diğer İlaç",
                StockBatchId = batch.Id,
                LotNumber = batch.LotNumber,
                RequestedQuantity = item.RecommendedQuantity,
                ApprovedQuantity = item.ApprovedQuantity
            });
        }

        return new AutoReplenishmentOrderResultDto
        {
            Id = order.Id,
            OrderId = order.Id,
            OrderNumber = orderNumber,
            OrderDate = order.CreationTime,
            Status = order.Status.ToString(),
            TotalItems = items.Count,
            Items = items
        };
    }

    public async Task<AutoReplenishmentOrderResultDto> ApproveAsync(Guid id, Guid userId)
    {
        var order = await _orderRepository.GetAsync(id);
        order.Approve(userId);
        await _orderRepository.UpdateAsync(order);
        return await GetByIdAsync(id);
    }

    public async Task<AutoReplenishmentOrderResultDto> RejectAsync(Guid id, Guid userId)
    {
        var order = await _orderRepository.GetAsync(id);
        order.Reject(userId);
        await _orderRepository.UpdateAsync(order);
        return await GetByIdAsync(id);
    }

    public async Task<AutoReplenishmentOrderResultDto> ConvertToOrderAsync(Guid id, Guid userId)
    {
        var order = await _orderRepository.GetAsync(id);
        order.ConvertToOrder(userId);
        await _orderRepository.UpdateAsync(order);
        return await GetByIdAsync(id);
    }

    public async Task<AutoReplenishmentOrderResultDto> GetByIdAsync(Guid id)
    {
        var order = await _orderRepository.GetAsync(id);
        var items = await _itemRepository.GetListAsync(i => i.AutoReplenishmentOrderId == id);
        return new AutoReplenishmentOrderResultDto
        {
            Id = order.Id,
            OrderId = order.Id,
            OrderNumber = order.Id.ToString("N").Substring(0, 8).ToUpper(),
            OrderDate = order.CreationTime,
            Status = order.Status.ToString(),
            TotalItems = items.Count,
            Items = items.Select(i => new AutoReplenishmentOrderItemDto
            {
                OrderItemId = i.Id,
                DrugId = i.DrugId,
                DrugName = i.Drug?.Name ?? "Diğer",
                StockBatchId = i.StockBatchId,
                LotNumber = i.StockBatch?.LotNumber ?? "-",
                RequestedQuantity = i.RecommendedQuantity,
                ApprovedQuantity = i.ApprovedQuantity
            }).ToList()
        };
    }

    public async Task<List<AutoReplenishmentOrderItemDto>> GetItemsAsync(Guid orderId)
    {
        var items = await _itemRepository.GetListAsync(i => i.AutoReplenishmentOrderId == orderId);
        return items.Select(i => new AutoReplenishmentOrderItemDto
        {
            OrderItemId = i.Id,
            DrugId = i.DrugId,
            DrugName = i.Drug?.Name ?? "Diğer",
            StockBatchId = i.StockBatchId,
            LotNumber = i.StockBatch?.LotNumber ?? "-",
            RequestedQuantity = i.RecommendedQuantity,
            ApprovedQuantity = i.ApprovedQuantity
        }).ToList();
    }
}


