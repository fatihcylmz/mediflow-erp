using System;
using System.Linq;
using System.Security.Claims;
using System.Threading.Tasks;
using Volo.Abp.DependencyInjection;
using Volo.Abp.Domain.Repositories;
using Volo.Abp.Identity;
using Volo.Abp.Users;
using MediFlow.Pharmacies;
using MediFlow.Warehouses;

namespace MediFlow.Services;

/// <summary>
/// Rol bazlı veri kapsamı (row-level scoping) yardımcı servisi.
///
/// - Admin / Supplier      : kapsam yok (null) — sınırsız erişim
/// - PharmacyAdmin / Sales : yalnızca kendi eczanesi (kullanıcının ExtraProperties)
/// - WarehouseAdmin        : yalnızca kendi deposu (kullanıcının ExtraProperties)
///
/// Eşleşen kurum bulunamazsa Guid.Empty döner: bu, kullanıcının hiçbir kayda
/// erişememesi anlamına gelir (fail-closed).
///
/// NOT: Bu host'un JWT token'ı rolleri Microsoft claim tipiyle
/// (ClaimTypes.Role / ClaimTypes.NameIdentifier) taşır; ABP'nin ICurrentUser
/// .Roles/.Id özellikleri bu token ile doldurulmaz. Bu yüzden roller ve
/// kullanıcı kimliği, JWT claim'lerinden (ICurrentUser.FindClaim) okunur.
/// </summary>
public class UserScopeService : ITransientDependency
{
    private readonly ICurrentUser _currentUser;
    private readonly IdentityUserManager _userManager;
    private readonly IRepository<Pharmacy, Guid> _pharmacyRepository;
    private readonly IRepository<Warehouse, Guid> _warehouseRepository;

    public UserScopeService(
        ICurrentUser currentUser,
        IdentityUserManager userManager,
        IRepository<Pharmacy, Guid> pharmacyRepository,
        IRepository<Warehouse, Guid> warehouseRepository)
    {
        _currentUser = currentUser;
        _userManager = userManager;
        _pharmacyRepository = pharmacyRepository;
        _warehouseRepository = warehouseRepository;
    }

    public bool IsAdmin() => HasRole("Admin");

    public bool IsSupplier() => HasRole("Supplier");

    public bool HasPharmacyRole() => HasRole("PharmacyAdmin") || HasRole("Sales");

    public bool HasWarehouseRole() => HasRole("WarehouseAdmin");

    private bool HasRole(string role)
    {
        // JWT rolleri hem ClaimTypes.Role (uzun URI) hem de kısa "role" tipiyle taşınabilir
        var roleValue = _currentUser.FindClaim(ClaimTypes.Role)?.Value
            ?? _currentUser.FindClaim("role")?.Value;
        return roleValue == role;
    }

    /// <summary>
    /// Güncel kullanıcının eczane kapsamı (PharmacyId).
    /// Admin/Supplier/Tedarikçi için null; eczane rolleri için eczane GUID'u;
    /// kurum eşleşmesi yoksa Guid.Empty (erişim kapalı).
    ///
    /// Çözüm sırası (deterministik):
    /// 1) Kullanıcının PharmacyGln ExtraProperty'si var ise GLN ile kesin eşleşme
    ///    (aynı adı taşıyan birden fazla eczane olabileceği için en doğru çözüm).
    /// 2) Yoksa PharmacyName ile eşleşme; adı aynı olan birden fazla eczane
    ///    varsa en eski kayıt (CreationTime) seçilir — belirsizlik ortadan kalkar.
    /// </summary>
    public async Task<Guid?> GetPharmacyScopeAsync()
    {
        if (IsAdmin() || IsSupplier())
        {
            return null;
        }

        if (!HasPharmacyRole())
        {
            return null;
        }

        // 1) GLN ile kesin çözüm (öncelikli)
        var gln = await GetUserExtraPropertyAsync("PharmacyGln");
        if (!string.IsNullOrWhiteSpace(gln))
        {
            var byGln = await _pharmacyRepository.FirstOrDefaultAsync(p => p.GLN == gln);
            if (byGln != null)
            {
                return byGln.Id;
            }
        }

        // 2) Ad ile çözüm — aynı ada sahip birden fazla eczane varsa en eski kayıt seçilir
        var pharmacyName = await GetUserExtraPropertyAsync("PharmacyName");
        if (string.IsNullOrWhiteSpace(pharmacyName))
        {
            return Guid.Empty;
        }

        var byName = (await _pharmacyRepository.GetListAsync(p => p.Name == pharmacyName))
            .OrderBy(p => p.CreationTime)
            .FirstOrDefault();
        return byName?.Id ?? Guid.Empty;
    }

    /// <summary>
    /// Güncel kullanıcının depo kapsamı (WarehouseId).
    /// Admin/Supplier için null; WarehouseAdmin için depo GUID'u;
    /// kurum eşleşmesi yoksa Guid.Empty (erişim kapalı).
    /// </summary>
    public async Task<Guid?> GetWarehouseScopeAsync()
    {
        if (IsAdmin() || IsSupplier())
        {
            return null;
        }

        if (!HasWarehouseRole())
        {
            return null;
        }

        var warehouseName = await GetUserExtraPropertyAsync("WarehouseName");
        if (string.IsNullOrWhiteSpace(warehouseName))
        {
            return Guid.Empty;
        }

        var warehouse = await _warehouseRepository.FirstOrDefaultAsync(w => w.Name == warehouseName);
        return warehouse?.Id ?? Guid.Empty;
    }

    private async Task<string> GetUserExtraPropertyAsync(string key)
    {
        // JWT token'ı kullanıcı kimliğini ClaimTypes.NameIdentifier claim'inde taşır
        var idValue = _currentUser.FindClaim(ClaimTypes.NameIdentifier)?.Value
            ?? _currentUser.FindClaim("nameid")?.Value;
        if (string.IsNullOrWhiteSpace(idValue))
        {
            return null;
        }

        var user = await _userManager.FindByIdAsync(idValue);
        if (user == null)
        {
            return null;
        }

        return user.ExtraProperties.TryGetValue(key, out var value) ? value?.ToString() : null;
    }
}
