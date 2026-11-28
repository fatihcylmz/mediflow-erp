namespace MediFlow.Invoices;

public enum InvoiceAgingStatus
{
    Paid = 0,
    Overdue = 1,
    DueSoon7Days = 2,
    Current = 3
}
