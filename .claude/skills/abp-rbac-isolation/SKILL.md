# ABP RBAC Kurum İzolasyonu & Güvenli Restart Skill

## Kapsam
`!CurrentUser.IsInRole("admin")` (yani `PharmacyAdmin`, `WarehouseAdmin`, `Supplier`)情况下ki tüm AppService metotları (GetListAsync, GetAsync, CreateAsync, UpdateAsync, DeleteAsync) için **sunucu tarafında zorunlu kurum filtresi** ve **otomatik kurum ID ataması** kuralını kullanılır.

## Role Bazlı Kurum Filtresi Kalları
- **PharmacyAdmin**: `PharmacyId` (claim: `PharmacyName` üzerinden resolve edilir). Tüm sorgularda `x.PharmacyId == currentPharmacyId` filtresi uygulanır.
- **WarehouseAdmin**: `WarehouseId` (claim: `WarehouseName` üzerinden resolve edilir). Tüm sorgularda `x.WarehouseId == currentWarehouseId` filtresi uygulanır.
- **Supplier**: `SupplierId` (entity üzerinden resolve edilir). Tüm sorgularda `x.SupplierId == currentSupplierId` veya `x.Invoice.SupplierId == currentSupplierId` filtresi uygulanır.

## CreateAsync / UpdateAsync Kalları
- Kurum ID otomatik olarak kullanıcı claimlerinden atanır; kullanıcı tarafından gelecek kurum ID yok sayılır veya değiştirilemez.
- `Supplier` rolünde `CreateAsync` ve `DeleteAsync` metodları kapalıdır.

## Güvenli Backend Restart Prosedürü
Yalnızca aşağıdaki sırayla:
1. `Stop-Process -Name "MediFlow.HttpApi.Host" -Force -ErrorAction SilentlyContinue`
2. `dotnet build src/MediFlow.HttpApi.Host`
3. `dotnet run --project src/MediFlow.HttpApi.Host --no-build`

`taskkill /F /IM dotnet.exe` **KESİNLİKLE YASAKTIR.**

## Admin Admin Rolleri
`admin` rolü herhangi bir kurum filtresi uygulanmaz ve tüm kayıtlara erişebilir. Admin katmanındaki kodlar asla dokunulmaz.
