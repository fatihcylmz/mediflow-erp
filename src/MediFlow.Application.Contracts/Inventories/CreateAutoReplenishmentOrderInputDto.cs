using System;
using System.Collections.Generic;
using Volo.Abp.Application.Dtos;

namespace MediFlow.Inventories;

public class CreateAutoReplenishmentOrderInputDto
{
    public List<Guid> StockBatchIds { get; set; } = new();
}