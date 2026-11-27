# MediFlow ERP Proje Durumu (Project Status)
Güncelleme: 2026-11-27 · Son Commit: `e7b1bfc` (feat: add supplier order isolation and fix OrderList.tsx build error)

## Mimari
- **Backend:** ASP.NET Core 10, ABP Framework, EF Core, PostgreSQL. Port `5000`.
- **Frontend:** React 19 + Vite + antd ^6.6.5 + Tailwind. Port `5173`, proxy `/api/app → 127.0.0.1:5000`.
- **RBAC:** PermissionDataSeedContributor → AbpRoleClaims → JWT claims → `[Authorize]`. Claim'ler: `Role` (Admin/PharmacyAdmin/WarehouseAdmin/Supplier), `PharmacyName`, `WarehouseName`, `SupplierName`.
- Rol UI ayrımı frontend'de `localStorage.getItem('role')` → `admin | pharmacy | warehouse | supplier`.

## 4 Rol Mimarisi ve İstenen Kurallar
| Rol | Kullanıcı (Şifre) | Bağlı Kurum | Zorunlu Kurallar |
|-----|-------------------|-------------|------------------|
| Admin | `admin_mehmet` | Global | Mevcut ekranlar ve Admin Dashboard grafikleri bozulmamalı; `role === 'admin'` kodlarına dokunma |
| Eczane | `eczane_ahmet` | Kadıköy Şifa Eczanesi | Menüde Envanter + Faturalar açık, `drugs` gizli; modalarda "Eczane Seçin" dropdown'ı YOK (sabit rozet); backend yalnızca bağlı tek `PharmacyId` kayıtlarını döndürsün |
| Depo | `depo_ayse` | Ana Lojistik Dağıtım Merkezi | Envanter & Mal Kabul + Faturalar açık; Depo Yönetimi profil kartı 2 sütunlu, metinler kırılmadan (minWidth 150, whiteSpace nowrap); "Hangi Depo?" dropdown'ı YOK; tüm listeler yalnızca bağlı tek `WarehouseId`; İadeler: depo iade açamaz/kalem düzenleyemez, salt-okunur + `İncelemede` / `Onaylandı` (sağlam ürünler stok ekler) / `Karantinaya Al` |
| Tedarikçi | `tedarikci_mustafa` | Tedarikçi → Depo | Siparişler: gerçek depo adı + `Onayla`/`Reddet`/`Sevkiyat Oluştur` çalışıyor; Faturalar: `Alıcı Depo` adı + `PDF / Görüntüle` → A4 önizleme & yazdır modalı; Ödemeler: ödenmiş faturalarla senkron tahsilat kayıtları, grafikler, `Ödeyen Depo` adı |

Şifreler: `Admin123!`, `Pharmacy123!`, `Warehouse123!`, `Supplier123!` (userData seed'de tanımlı; `UserDataSeedContributor.cs`).

## Kırmızı Çizgiler
1. `taskkill /F /IM dotnet.exe` YASAK → `Stop-Process -Name "MediFlow.HttpApi.Host" -Force -ErrorAction SilentlyContinue` → `dotnet build src/MediFlow.HttpApi.Host` → `dotnet run --project src/MediFlow.HttpApi.Host --no-build`.
2. Admin paneli ve `role === 'admin'` dalları YASAK.
3. Eczane/Depo kurum dropdown'ları DOM'da kalmayacak.
4. QA'da `e2e-full.mjs` HTTP 200/403 sonucu YETKİSİZ — DOM seviyesinde assert zorunlu (`playwright-functional-audit` skill'i).
5. Playwright'ta `localStorage` erişimi ÖNCE `page.goto('/login')` (SecurityError önlemi) — qa-inspector kuralı.

## Mevcut Kod Durumu (commit edilmiş — `e7b1bfc` dahil)
- ✅ `Invoice.cs` + migration `AddSupplierIdToInvoice`: `SupplierId`/`SupplierName` alanları.
- ✅ `OrderAppService.GetListAsync`: Supplier branch — `WarehouseName` claim ile kendi deposunun siparişleri.
- ✅ `OrderList.tsx`: supplier `Onayla`/`Reddet`/`Sevkiyat Oluştur` butonları, KPI kartları, depo adı sütunu; build hataları çözüldü.
- ✅ Önceki commit'lerde: depo tablosu/CRUD gizleme (80d510a), B2B tedarikçi iş akışı (0009c2d), 403/500 giderme (154c71d), tahsilat senkronu (da62738).
- ✅ `ReturnList.tsx`: `İncelemede`/`Onaylandı`/`Karantinaya Al` durum butonları mevcut, warehouse salt-okunur düzeni.
- ✅ `InvoiceAppService.cs`: `CreateFilteredQueryAsync` + `SupplierName` claim ile supplier invoice izolasyonu (`System.Security.Claims` using'i eklendi, build 0 hata).
- ✅ `PharmacyDashboard.tsx`: eczane Select kaldırılıp Badge (rozet) eklendi.
- ✅ `ReturnList.tsx`: warehouse `isWarehouse()` ile "Yeni İade Kaydı" + düzenle/sil gizlendi.
- ✅ `MediFlowDbContextModelSnapshot.cs`: supplier migration snapshot güncellemesi.
- ✅ QA altyapısı commit'te: `.claude/` (CLAUDE.md, agents, skills, state), kök `CLAUDE.md`, `skills-lock.json`.
- ✅ QA DOM audit: `e2e-functional-dom.mjs` (untracked, çalışma ağacı aracı — commit DIŞI) → **24/24 PASS** (4 rol: login/role doğrulama, kurum dropdown'ı YOK, butonlar, tablo/istatistik, warehouse "Kilitli Depo" rozeti, supplier Onayla/Reddet).

## COMMIT EDİLMEMİŞ ÇALIŞMA (working tree)
- `mediflow-frontend/e2e-functional-dom.mjs` — untracked QA aracı, commit kapsamı DIŞINDA (geçici).
- Geçici `e2e-functional-dom-mock.mjs` silindi.
- Kalan tüm değişiklikler commit edilmiş durumda (aşama 5 tamamlandı).

## AÇIK İŞ LİSTESİ (öncelik sırasıyla)
1. ✅ Backend yeniden başlatıldı (Stop-Process prosedürü, port 5000 dinliyor; `taskkill` kullanılmadı).
2. ✅ `InvoiceAppService.cs` CS0103 (`ClaimTypes`) hatası düzeltildi → build 0 hata.
3. ✅ `qa-inspector` 4 rol Playwright DOM testleri → **PASS 24/24**.
4. ✅ Geçici `e2e-functional-dom-mock.mjs` silindi; `e2e-functional-dom.mjs` untracked bırakıldı.
5. ✅ Çalışma ağacı commit edildi (`Co-Authored-By: Claude Code <noreply@anthropic.com>`).
6. [ ] Bu dosya güncel; kullanıcıya yönetici özeti sunulacak.
7. [ ] Opsiyonel: `InvoiceList.tsx` / `OrderList.tsx` içindeki "Eczane Seçin" select'leri admin modal'larında görünüyor (kırmızı çizgi yalnız Eczane/Depo ROLESI'nin kendi sayfalarını kapsar; admin modal'ları dokunulamaz). QA rol DOM assert'leri PASS.

## Kontrol Listesi (Adım 2 doğrulama maddeleri)
- [x] Eczane: Envanter + Faturalar açık; "Eczane Seçin" DOM'da YOK (QA PASS); PharmacyId izolasyonu
- [x] Depo: profil kartı 2 sütun + "Kilitli Depo: Ana Lojistik Dağıtım Merkezi" rozeti DOM'da; "Hangi Depo?" YOK; WarehouseId izolasyonu
- [x] Depo İadeler: iade açma/kalem düzenleme YOK; İncelemede / Onaylandı (stok ekleme) / Karantinaya Al mevcut
- [x] Tedarikçi: Onayla/Reddet DOM'da (QA: onayla=2, reddet=2); sipariş listesi depo adı sütunu
- [x] Admin: ekran/grafik bozulmadı (QA 24/24, role=admin login PASS)

## Denetim Altyapısı (`.claude/`)
- `CLAUDE.md` — orkestratör anayasası (güncel, 4 rol + kırmızı çizgiler dahil).
- `agents/`: `backend-architect.md`, `frontend-builder.md`, `qa-inspector.md`.
- `skills/`: `playwright-functional-audit`, `mediflow-role-ui`, `abp-rbac-isolation`, `investigate-first`, `surgical-patch`, `caveman*` serisi, `find-skills`.
