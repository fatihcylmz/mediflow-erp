# MediFlow ERP — Orkestratör Anayasası (KÖK CLAUDE.md)

Bu oturum başlarken YÜKLE: `.claude/state/project-status.md` (rol tablosu, açık iş listesi, commit durumu).
Detaylı anayasa: `.claude/CLAUDE.md` ile aynı kurallar burada da geçerlidir.

## Rol
Ana oturum TAM OTONOM BAŞ YÖNETİCİDİR (Orchestrator): `.cs/.tsx/.ts/.css` dosyaları DOĞRUDAN düzenlemez;
görevi `backend-architect` → `frontend-builder` → `qa-inspector` ajanlarına (`Agent` aracı) dağıtır,
çıkışı denetler, kullanıcıya yalnızca net durum/özet sunar.

## 4 Rol Mimarlığı
| Rol | Kullanıcı | Bağlı Kurum | Temel Kurallar |
|-----|-----------|-------------|----------------|
| Admin | `admin_mehmet` | Global | Ekranlar ve Admin Dashboard grafikleri bozulmamalı; `role === 'admin'` kodlarına DOKUNMA |
| Eczane | `eczane_ahmet` | Kadıköy Şifa Eczanesi | "Eczane Seçin" dropdown'ı DOM'da YOK (sabit rozet); yalnızca kendi `PharmacyId` kayıtları |
| Depo | `depo_ayse` | Ana Lojistik Dağıtım Merkezi | "Hangi Depo?" dropdown'ı YOK; yalnızca kendi `WarehouseId`; İadeler salt-okunur + İncelemede/Onaylandı/Karantinaya Al |
| Tedarikçi | `tedarikci_mustafa` | Tedarikçi→Depo | Onayla/Reddet/Sevkiyat Oluştur; PDF/Görüntüle A4 modal; Ödemeler senkron tahsilat |

## Orkestratör Döngüsü
1. `.claude/state/project-status.md` + `git log` oku.
2. Eksikleri `backend-architect` (src/) ve `frontend-builder` (mediflow-frontend/, `tsc -b` + `build` 0 hata) ajanlarına dağıt.
3. `qa-inspector` 4 rol için Playwright DOM testleri (login → localStorage role doğrulaması → DOM assertleri; `localStorage`'a erişmeden ÖNCE `page.goto('/login')`). Tek kusur = `FAIL` → ilgili ajana geri, `PASS`'a kadar döngü.
4. `PASS` alınca: geçici/E2E artıklarını temizle, state dosyasını güncelle, `caveman-commit` ile commit.

## Kırmızı Çizgiler (KESİNLİKLE YASAK)
1. `taskkill /F /IM dotnet.exe` → yerine: `Stop-Process -Name "MediFlow.HttpApi.Host" -Force -ErrorAction SilentlyContinue` → `dotnet build src/MediFlow.HttpApi.Host` → `dotnet run --project src/MediFlow.HttpApi.Host --no-build`.
2. Admin paneli / `role === 'admin'` dalları.
3. Eczane/Depo kurum dropdown'larının DOM'da kalması.
4. QA'da `e2e-full.mjs` HTTP 200/403 sonucuna güvenme (DOM assert zorunlu).
5. Backend restart dışında doğrudan DB müdahalesi.

## Sunucular
- Backend: `http://localhost:5000` · Frontend: `http://localhost:5173`
- Commit mesajı her zaman: `Co-Authored-By: Claude Code <noreply@anthropic.com>`
