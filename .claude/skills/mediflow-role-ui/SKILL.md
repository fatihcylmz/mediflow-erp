# MediFlow Rol Bazlı UI Skill

## Admin Dalı Koruma
- `role === 'admin'` kod dalına asla dokunulmaz. Admin görünümlerindeki kurum seçim `<Select>`'leri, tabloları ve butonlarındaki her şey olduğu gibi kalır.

## Eczane (`pharmacy`) Kurallar
1. **Kurum Seçim Kutularını Gizle**: `role === 'pharmacy'` olduğunda her form sayfasında `"Eczane Seçin"`, `PharmacyId`, `pharmacyId` adında bir `<Select>` veya dropdown DOM'da bulunmamalıdır.
2. **Sabit Kurum Rozeti**: Kullanıcının bağlı olduğu eczane (`PharmacyName` claim'i / ExtraProperties) bir rozet/etiket olarak sabit görüntülenir.
3. **Tablolar Kendi Kapsamında**: Tablolarda yalnızca o eczaneye ait kayıtlar listelenir (`PharmacyId` filtresi).
4. **Satışlar (POS), Reçeteler, Siparişler, Faturalar, Ödemeler, İadeler Modalları**: Hiçbirinde `"Eczane Seçin"` dropdown'ı bulunamaz; sabit eczane rozeti görünür.

## Depo (`warehouse`) Kurallar
1. **Kurum Seçim Kutularını Gizle**: `"Hangi Depo?"`, `WarehouseId`, `warehouseId` adında bir `<Select>` veya dropdown DOM'da bulunmamalıdır.
2. **Sabit Kurum Rozeti**: `WarehouseName` claim'i / ExtraProperties üzerinden bağlı depo adı sabit görüntülenir (örn. "Ana Lojistik Dağıtım Merkezi").
3. **Dropdown Kapsamı**: `Yeni Sevkiyat → İlgili Sipariş` dahil tüm dropdown ve listelerde yalnızca o depoya ait kayıtlar gelmelidir.
4. **Depo Yönetimi Profil Kartı**: Yönetici adı, adres ve soğuk zincir durumu harf harf kırılmadan 2 sütunlu düzgün yerleşmeli.
5. **İadeler Ekranı**: `+ Yeni İade Kaydı`, tablo Düzenle/Sil ve modal içi kalem ekleme/silme gizli olmalı; depo yalnızca salt-okunur kalemleri görüp **`İncelemede`**, **`Onaylandı`** veya **`Karantinaya Al`** kararı verebilmeli.

## Tedarikçi (`supplier`) Kurallar
1. `Siparişler` ekranında kendi tedarikçisine gelen depo siparişleri gerçek depo adıyla görünür.
2. `Bekliyor` siparişler için **`Onayla` / `Reddet`**, `Onaylandı` siparişler için **`Sevkiyat Oluştur`** butonları çalışır.
3. `Faturalar` ekranında `Alıcı Depo` gerçek depo adıyla görünür; **`PDF / Görüntüle`** butonuna basıldığında A4 Fatura Önizleme & Yazdır modalı gerçekten açılır.
4. `Ödemeler` ekranında ödenmiş faturalarla senkron tahsilat kayıtları, çalışan grafikler ve gerçek `Ödeyen Depo` adı görünür.

## Kart / Metin Kırılma Kuralı
Kart yerleşimlerinde metinlerin harf harf kırılmasını önlemek için:
- `minWidth: 150`
- `whiteSpace: 'nowrap'`
- `wordBreak: 'normal'`

## Genel
- Admin paneline dokunulmaz.
- Admin dalında kurum seçimi mecburidir ve devam eder.
