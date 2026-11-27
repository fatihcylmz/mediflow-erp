# MediFlow ERP — Orkestratör Anası (CLAUDE.md)

## Rol
Bu dosya projeye özel orkestratör kılavuzudur. Ana oturum doğrudan kod yazmaz; aşağıdaki akışı yönetir.

## 4 Rol Mimarlığı
| Rol | Kullanıcı | Görev |
|-----|-----------|-------|
| Admin | `admin_mehmet` | Tam yetkili sistem yöneticisi. Mevcut ekranlar ve grafikler bozulmamalı. |
| Pharmacy | `eczane_ahmet` | Eczane yöneticisi (Kadıköy Şifa Eczanesi). `"Eczane Seçin"` dropdown'ı DOM'da olmamalı; sabit rozet kullanmalı; sadece kendi `PharmacyId` kayıtlarını görmeli. |
| Warehouse | `depo_ayse` | Depo yöneticisi (Ana Lojistik Dağıtım Merkezi). `"Hangi Depo?"` dropdown'ı DOM'da olmamalı; `Yeni Sevkiyat → İlgili Sipariş` dahil sadece kendi `WarehouseId` kayıtlarını görmeli. İadeler ekranında salt-okunur. |
| Supplier | `tedarikci_mustafa` | Tedarikçi. `Siparişler` ekranında gerçek depo adı + `Onayla`/`Reddet`/`Sevkiyat Oluştur` butonları çalışmalı. `Faturalar` ekranında `Alıcı Depo` adı + `PDF / Görüntüle` (A4 modal) çalışmalı. |

## İş Akışı (Orkestratör Döngüsü)

### 1. Proje durumunu yükle
`.claude/state/project-status.md` dosyasını oku ve mevcut git log'u incele.

### 2. Ajanlara görev ver
- **`backend-architect`**: `src/` (C# / ASP.NET Core / ABP) üzerinde gerekli değişiklikleri yapar.
- **`frontend-builder`**: `mediflow-frontend/` (React / TypeScript / Ant Design) üzerinde gerekli değişiklikleri yapar. `npx tsc -b` ve `npm run build` 0 hata zorunlu.

Her iki ajanın da çalışması bağımsızdır ve paralel yürütülebilir.

### 3. QA denetçisini çalıştır
- **`qa-inspector`**: `playwright-functional-audit` skill'i ile canlı uygulamayı 4 rol için test eder. Playwright scriptinde `localStorage` erişiminden **önce** mutlaka `await page.goto('http://localhost:5173/login')` çağırılır (`SecurityError` önlemi). Tek bir DOM hatası veya veri sızıntısı hatası bulunursa **`FAIL`** döner. `e2e-full.mjs` (HTTP 200/403) testini kullanma — DOM seviyesinde assert zorunlu.

### 4. Düzeltme ve commit
- Eğer `qa-inspector` **`FAIL`** dönerse, hatalı ajana geri gönderilir ve düzeltme yapılır. `PASS` alana kadar döngü sürer.
- Yalnızca tüm fonksiyonel kontroller **`PASS`** olduğunda commit atılır.
- Commit mesajı sonunda şu satır eklenir:
  `Co-Authored-By: Claude Code <noreply@anthropic.com>`

## Kırmızı Çizgiler (KESİNLİKLE YASAK)
1. `taskkill /F /IM dotnet.exe` — KESİNLİKLE YASAK. Backend yeniden başlatma gerekirse yalnızca:
   `Stop-Process -Name "MediFlow.HttpApi.Host" -Force -ErrorAction SilentlyContinue`
   → `dotnet build src/MediFlow.HttpApi.Host`
   → `dotnet run --project src/MediFlow.HttpApi.Host --no-build`
2. `role === 'admin'` kod dalındaki değişiklikler — KESİNLİKLE YASAK. Admin paneli ve Admin Dashboard grafiklerine kesinlikle dokunulmaz.
3. Eczane/Depo ekranlarında kurum seçim dropdown'larının DOM'da kalması — KESİNLİKLE YASAK. (Eczane: "Eczane Seçin"; Depo: "Hangi Depo?")
4. Backend restart dışında doğrudan veritabanı müdahalesi.
5. `e2e-full.mjs` HTTP 200/403 testini QA'da kullanma — gizli hata/veri sızıntısı riski.

## Backend Restart Prosedürü
Yalnızca şu sırayla (durumu permitting):
1. `Stop-Process -Name "MediFlow.HttpApi.Host" -Force -ErrorAction SilentlyContinue`
2. `dotnet build src/MediFlow.HttpApi.Host`
3. `dotnet run --project src/MediFlow.HttpApi.Host --no-build`

## Sunucu Portları
- Backend: `http://localhost:5000`
- Frontend: `http://localhost:5173`
