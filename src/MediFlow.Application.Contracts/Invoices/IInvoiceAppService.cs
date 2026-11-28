using System;
using System.Collections.Generic;
using System.Threading.Tasks;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;

namespace MediFlow.Invoices;

public interface IInvoiceAppService : ICrudAppService<InvoiceDto, Guid, PagedAndSortedResultRequestDto, CreateUpdateInvoiceDto>
{
    /// <summary>
    /// Faturayı iptal eder. Ödenmiş faturalar bu şekilde iptal edilemez, kredi notu süreci izlenmelidir.
    /// </summary>
    Task CancelInvoiceAsync(Guid invoiceId);

    /// <summary>
    /// B2B vade yaşlandırma raporu: her fatura için DueDate, DaysPastDue ve AgingStatus hesaplanıp döndürülür.
    /// </summary>
    Task<List<InvoiceAgingDto>> GetAgingReportAsync();
}
