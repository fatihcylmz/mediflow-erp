using System;
using Volo.Abp.Application.Dtos;

namespace MediFlow.Orders;

public class OrderItemDto : EntityDto<Guid>
{
    public Guid OrderId { get; set; }
    public Guid DrugId { get; set; }
    public string? DrugName { get; set; } // [D5] Join ile doldurulur, N+1 önlenir
    public int RequestedQuantity { get; set; }
    public int ApprovedQuantity { get; set; }
    public decimal UnitPrice { get; set; } // [D5] Birim fiyat (tedarikçi fiyat listesi veya son alış fiyatı)
}