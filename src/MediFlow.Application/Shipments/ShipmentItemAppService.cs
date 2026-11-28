using System;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using Volo.Abp.Application.Dtos;
using Volo.Abp.Application.Services;
using Volo.Abp.Domain.Repositories;
using Volo.Abp;
using Volo.Abp.Uow;
using Volo.Abp.Users;
using MediFlow.Inventories;
using MediFlow.Warehouses;
using MediFlow.Suppliers;

namespace MediFlow.Shipments;

public class ShipmentItemAppService :
    CrudAppService<
        ShipmentItem,
        ShipmentItemDto,
        Guid,
        PagedAndSortedResultRequestDto,
        CreateUpdateShipmentItemDto>,
    IShipmentItemAppService
{
    private readonly IRepository<StockBatch, Guid> _stockBatchRepository;
    private readonly IRepository<Warehouse, Guid> _warehouseRepository;
    private readonly IRepository<Supplier, Guid> _supplierRepository;

    public ShipmentItemAppService(
        IRepository<ShipmentItem, Guid> repository,
        IRepository<StockBatch, Guid> stockBatchRepository,
        IRepository<Warehouse, Guid> warehouseRepository,
        IRepository<Supplier, Guid> supplierRepository)
        : base(repository)
    {
        _stockBatchRepository = stockBatchRepository;
        _warehouseRepository = warehouseRepository;
        _supplierRepository = supplierRepository;
    }

    [UnitOfWork]
    public override async Task<ShipmentItemDto> CreateAsync(CreateUpdateShipmentItemDto input)
    {
        // 1. SKT kilidi: geçmiş son kullanma tarihine sahip partiden sevkiyat kalemi oluşturulamaz.
        var batch = await _stockBatchRepository.GetAsync(input.StockBatchId);
        if (batch.ExpirationDate < DateTime.UtcNow)
        {
            throw new UserFriendlyException("Son kullanma tarihi geçmiş partiden sevkiyat kalemi oluşturulamaz.");
        }

        // 2. Kurum izolasyonu: kullanıcının rolüne göre batch'in depoya/satıcıya aitliği zorunlu kılınır.
        var role = CurrentUser.FindClaim(ClaimTypes.Role)?.Value;

        if (role == "WarehouseAdmin")
        {
            var warehouseName = CurrentUser.FindClaim("WarehouseName")?.Value;
            if (!string.IsNullOrEmpty(warehouseName))
            {
                var warehouse = (await _warehouseRepository.GetListAsync(w => w.Name == warehouseName)).FirstOrDefault();
                if (warehouse == null || batch.WarehouseId != warehouse.Id)
                {
                    throw new UserFriendlyException("Bu parti yalnızca kendi deposuna ait stoktan oluşturulabilir.");
                }
            }
        }
        else if (role == "Supplier")
        {
            var supplierName = CurrentUser.FindClaim("SupplierName")?.Value;
            if (!string.IsNullOrEmpty(supplierName))
            {
                var supplier = (await _supplierRepository.GetListAsync(s => s.Name == supplierName)).FirstOrDefault();
                if (supplier == null || batch.SupplierId != supplier.Id)
                {
                    throw new UserFriendlyException("Bu parti yalnızca kendi satıcısına ait stoktan oluşturulabilir.");
                }
            }
        }

        return await base.CreateAsync(input);
    }
}