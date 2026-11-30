---
name: playwright-functional-audit
description: MediFlow ERP için Playwright DOM-fonksiyonel denetim protokolü — yalnızca HTTP 200'a bakmak yasak, tüm modal/buton/tablo/kurum-adı sızıntıları DOM'da tek tek assert edilir.
---

# Playwright Fonksiyonel Denetim Skill

## Kural: HTTP 200 YASAKTIR
Playwright testlerinde "HTTP 200 döndü" kontrolü yeterli sayılmaz ve **KESİNLİKLE YASAKTIR**. Tek başına HTTP durum kodu, DOM seviyesindeki hata veya veri sızıntısını gizler.

## Zorunlu Denetim Noktaları
Playwright testleri aşağıdakilerin her birini gerçek DOM elementleriyle **tek tek assert** etmelidir:

1. **DOM Elementleri**: Modal içerikleri, buton görünürlükleri (gizli/görünür), tablo satırları, input alanları.
2. **Kurum Adı Sızdırma**: Tablo satırlarında kurum adlarının doğru gösterildiği; yanlış kurum verisinin DOM'da çıkıp çıkmadığı.
3. **403 / 500 Ağ Yanıtları**: Ağ katmanındaki `403 Forbidden` ve `500 Internal Server Error` yanıtlarının tek tek kontrolü.
4. **Dropdown / Select Gizliliği**: Kurum seçim dropdown'larının ("Eczane Seçin", "Hangi Depo?") DOM'da bulunmaması.
5. **Buton Eylemleri**: `Onayla` / `Reddet` / `Sevkiyat Oluştur` / `Tahsilatı Onayla` gibi butonların doğru rol için görünür ve çalışır durumda olması.
6. **PDF / Fatura Modalı**: `PDF / Görüntüle` butonuna basıldığında A4 Fatura Önizleme & Yazdır modalının gerçekten açılması.

## Başarı Kriteri
Tek bir DOM hatası veya veri sızıntısı hatası bulunursa **`FAIL`** döner. Tüm fonksiyonel kontroller **`PASS`** olana kadar döngü sürer.
