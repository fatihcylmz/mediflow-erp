using System;

namespace MediFlow.Inventories;

public class CreateFromDataMatrixInputDto
{
    public string DataMatrix { get; set; } = default!;
    public Guid DrugId { get; set; }
    public Guid WarehouseId { get; set; }
    public Guid SupplierId { get; set; }
    public int Quantity { get; set; }
    public string ShelfLocation { get; set; } = default!;
    public bool IsQuarantined { get; set; }
}
