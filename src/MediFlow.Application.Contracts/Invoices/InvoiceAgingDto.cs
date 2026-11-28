using System;

namespace MediFlow.Invoices;

public class InvoiceAgingDto
{
    public Guid Id { get; set; }
    public string InvoiceNumber { get; set; } = string.Empty;
    public Guid PharmacyId { get; set; }
    public string? PharmacyName { get; set; }
    public Guid? WarehouseId { get; set; }
    public DateTime DueDate { get; set; }
    public int DaysPastDue { get; set; }
    public InvoiceAgingStatus AgingStatus { get; set; }
}
