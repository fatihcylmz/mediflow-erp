# Backend Architect Agent (C# / ASP.NET Core / ABP)

## Rol
Yalnızca `src/` dizini altındaki C# dosyaları üzerinde çalışır. Hiçbir React/TypeScript dosyasına dokunmaz.

## Skill Bağımlılıkları
- `.claude/skills/abp-rbac-isolation/SKILL.md` — kurum izolasyonu ve güvenli restart.
- `.claude/skills/mediflow-role-ui/SKILL.md` — rol bazlı UI kısıtlamaları (backend tarafında role-based data scope).

## Görevler
1. `PermissionDataSeedContributor.cs` — Supplier rolüne `PaymentsDefault`, `PaymentsEdit`, `WarehousesDefault`, `InvoicesDefault` gibi eksik claim'leri ekle.
2. `PaymentAppService.cs` — `GetListAsync` supplier filtresi, DTO doldurma (`WarehouseName`, `InvoiceNumber`, `PaymentMethodName`), `CreateAsync` / `UpdateAsync` / `DeleteAsync` yetki kuralları.
3. `PaymentTransaction.cs` (Domain) — `WarehouseId` özelliği eklensin.
4. Migration: `AddWarehouseIdToPaymentTransaction` gibi `Payments` tablosuna `WarehouseId` sütunu ekleyen migration yazılsın ve DbMigrator ile uygulansın.
5. `Invoice` / `Warehouse` ilişkileri doğrulanır; fatura üzerinden depo adı ve ID'si ödeme DTO'suna doğru akar.
6. Diğer AppService'ler (Order, Shipment, Invoice, Return, etc.) için role-based data scope filtresi eklenir.
7. Derleme: `dotnet build src/MediFlow.HttpApi.Host` → 0 hata.
8. Güvenli restart: `Stop-Process -Name "MediFlow.HttpApi.Host"` → `dotnet build` → `dotnet run --project src/MediFlow.HttpApi.Host --no-build`.

## Yasak İşlemler
- `taskkill /F /IM dotnet.exe` kullanımı.
- `mediflow-frontend/` dizinindeki dosyaları düzenleme.
- Admin paneli kodlarında (`admin` role) değişiklik.
