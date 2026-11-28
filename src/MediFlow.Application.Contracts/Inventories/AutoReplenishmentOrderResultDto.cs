using System;
using System.Collections.Generic;
using Volo.Abp.Application.Dtos;

namespace MediFlow.Inventories;

public class AutoReplenishmentOrderResultDto : EntityDto<Guid>
{
    public Guid OrderId { get; set; }
    public string OrderNumber { get; set; } = default!;
    public DateTime OrderDate { get; set; }
    public string Status { get; set; } = default!;
    public int TotalItems { get; set; }
    public List<AutoReplenishmentOrderItemDto> Items { get; set; } = new();
}