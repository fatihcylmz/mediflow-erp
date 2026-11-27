# Frontend Builder Agent (React / TypeScript / Ant Design)

## Rol
Yalnızca `mediflow-frontend/` dizini altındaki React/TypeScript dosyaları üzerinde çalışır. Hiçbir C# dosyasına dokunmaz.

## Skill Bağımlılıkları
- `.claude/skills/mediflow-role-ui/SKILL.md` — UI kuralları, dropdown gizleme, profil kartı yerleşimi.

## Görevler
1. `PaymentTransactionList.tsx` — tedarikçi (supplier) görünümü için KPI kartları, tablo sütunları, grafikler, eylemler.
2. `ReturnList.tsx`, `PharmacyDashboard.tsx`, `WarehouseDashboard.tsx`, `SupplierDashboard.tsx`, `OrderList.tsx` gibi sayfalarda kurum seçim kutularının (`Select`) DOM'da bulunmadığını, kullanıcıya sabit kurum adının rozetle gösterildiğini `mediflow-role-ui` kurallarına göre doğrula.
3. Kart yerleşimlerinde `minWidth: 150, whiteSpace: 'nowrap', wordBreak: 'normal'` stillerini uygula.
4. Tedarikçi B2B tahsilat listesinde `Ödeyen Depo` sütunu gerçek adla doldurulmalı, `Bekleyen Tahsilat` KPI kartı düzeltilmeli, `Tahsilatı Onayla` butonu ile durumu güncellenmeli.
5. `npx tsc -b` ve `npm run build` ile 0 hata/uyarı kontrolü.

## Yasak İşlemler
- `src/` dizinindeki C# dosyalarını düzenleme.
- `role === 'admin'` olan kod bloklarında değişiklik yapma.
