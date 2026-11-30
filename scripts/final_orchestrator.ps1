$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

$base = "http://localhost:5000"

# ============================================================
# 1. LOGIN
# ============================================================
$body = @{userName="admin"; password="Admin123!"} | ConvertTo-Json -Compress
$loginResp = Invoke-RestMethod -Uri "$base/api/app/auth/login" -Method POST -Body $body -ContentType "application/json"
$token = $loginResp.accessToken
$headers = @{Authorization = "Bearer $token"; "Content-Type" = "application/json; charset=utf-8"}

Write-Host "Logged in as $($loginResp.userName) (Role: Admin)"
Write-Host ""

# Helper: check if name exists in list (case-insensitive)
function NameExists($list, $name) {
    foreach ($item in $list) {
        if ($item.name.Trim().ToLower() -eq $name.Trim().ToLower()) { return $true }
    }
    return $false
}

# ============================================================
# 2. LIST EXISTING ENTITIES
# ============================================================
$suppResp = Invoke-RestMethod -Uri "$base/api/app/supplier?MaxResultCount=50" -Headers $headers
$existingSuppliers = @($suppResp.Items)

$whResp = Invoke-RestMethod -Uri "$base/api/app/warehouse?MaxResultCount=50" -Headers $headers
$existingWarehouses = @($whResp.Items)

$phResp = Invoke-RestMethod -Uri "$base/api/app/pharmacy?MaxResultCount=50" -Headers $headers
$existingPharmacies = @($phResp.Items)

Write-Host "=== MEVCUT TEDARİKÇİLER ==="
foreach ($s in $existingSuppliers) { Write-Host "  ID=$($s.id) | Name=$($s.name)" }

Write-Host ""
Write-Host "=== MEVCUT DEPOLAR ==="
foreach ($w in $existingWarehouses) { Write-Host "  ID=$($w.id) | Name=$($w.name) | Manager=$($w.managerName)" }

Write-Host ""
Write-Host "=== MEVCUT ECZANELER ==="
foreach ($p in $existingPharmacies) { Write-Host "  ID=$($p.id) | Name=$($p.name) | GLN=$($p.gln) | Pharmacist=$($p.pharmacistName)" }

# ============================================================
# 3. DEFINITIONS
# ============================================================
$targetSuppliers = @(
    @{ name="Anadolu Ecza Tedarik A.Ş."; taxNumber="123456789012"; contactName="Mehmet"; contactSurname="Kaya"; phoneNumber="+90 532 111 2233"; email="info@anadolucza.com" },
    @{ name="Marmara Biyoteknoloji İlaç San."; taxNumber="34567890123"; contactName="Ayşe"; contactSurname="Yılmaz"; phoneNumber="+90 533 222 3344"; email="info@marmarabiyo.com" }
)

$targetWarehouses = @(
    @{ name="Mehmet Kaya Depo"; locationAddress="Ostim OSB, Ankara"; managerName="Mehmet Kaya"; hasColdStorage=$false;
       userName="depocu_mehmet"; userDisplayName="Mehmet"; userSurname="Kaya" },
    @{ name="Selin Arslan Depo"; locationAddress="Tuzla OSB, İstanbul"; managerName="Selin Arslan"; hasColdStorage=$true;
       userName="depocu_selin"; userDisplayName="Selin"; userSurname="Arslan" }
)

$targetPharmacies = @(
    @{ name="Kadıköy Şifa"; gln="8690000000002"; taxNumber="1112223334"; pharmacistName="Zeynep Demir"; pharmacistLicenseNumber="LIC-KAD-01"; address="Caferağa Mah. Moda Cad. No:15, Kadıköy/İstanbul"; phoneNumber="02163334455";
       userName="eczaci_zeynep"; userDisplayName="Zeynep"; userSurname="Demir" },
    @{ name="Beşiktaş Hayat"; gln="8680001000013"; taxNumber="2223334445"; pharmacistName="Caner Yılmaz"; pharmacistLicenseNumber="LIC-BES-02"; address="Beşiktaş Mah. Barbaros Cad. No:5, Beşiktaş/İstanbul"; phoneNumber="02122223344";
       userName="eczaci_caner"; userDisplayName="Caner"; userSurname="Yılmaz" }
)

$addedSuppliers = @()
$addedWarehouses = @()
$addedPharmacies = @()
$addedUsers = @()

# ============================================================
# 4. CREATE SUPPLIERS + USER
# ============================================================
Write-Host ""
Write-Host "========== TEDARİKÇİLER =========="
foreach ($ts in $targetSuppliers) {
    if (NameExists $existingSuppliers $ts.name) {
        Write-Host "[MEVCUT] Tedarikçi: $($ts.name)"
        continue
    }

    $dto = @{
        name = $ts.name
        taxNumber = $ts.taxNumber
        contactName = $ts.contactName
        contactSurname = $ts.contactSurname
        phoneNumber = $ts.phoneNumber
        email = $ts.email
    }
    try {
        $res = Invoke-RestMethod -Uri "$base/api/app/supplier" -Method POST -Headers $headers -Body ($dto | ConvertTo-Json -Compress)
        Write-Host "[YENİ] Tedarikçi: $($ts.name) (ID: $($res.id))"
        $addedSuppliers += @{ name=$ts.name; id=$res.id }
    } catch {
        Write-Host "[HATA] Tedarikçi eklenemedi: $($ts.name) - $_"
    }
}

Write-Host ""
Write-Host "========== TEDARİKÇİ KULLANICILARI =========="
foreach ($ts in $targetSuppliers) {
    $uname = "tedarikci_$($ts.contactName.ToLower())"
    Write-Host "  -> Creating user: $uname (Role: Tedarikçi)"
    try {
        $uDto = @{
            UserName = $uname
            Email = "$uname@mediflow.local"
            Password = "Mediflow123!"
            Name = $ts.contactName
            Surname = $ts.contactSurname
            RoleName = "Supplier"
            SupplierName = $ts.name
            SupplierTaxNumber = $ts.taxNumber
        }
        $uRes = Invoke-RestMethod -Uri "$base/api/app/UserManagement/create-user" -Method POST -Headers $headers -Body ($uDto | ConvertTo-Json -Compress)
        Write-Host "     OK: ID=$($uRes.id) UserName=$($uRes.userName) Role=$($uRes.roleDisplayName)"
        $addedUsers += @{ username=$uname; password="Mediflow123!"; role="Tedarikçi (Supplier)"; display="$($ts.contactName) $($ts.contactSurname)" }
    } catch {
        Write-Host "     HATA: Kullanıcı oluşturulamadı: $uname - $_"
    }
}

# ============================================================
# 5. CREATE WAREHOUSES + USERS
# ============================================================
Write-Host ""
Write-Host "========== DEPOLAR =========="
foreach ($tw in $targetWarehouses) {
    if (NameExists $existingWarehouses $tw.name) {
        Write-Host "[MEVCUT] Depo: $($tw.name)"
        continue
    }

    $dto = @{
        name = $tw.name
        locationAddress = $tw.locationAddress
        managerName = $tw.managerName
        hasColdStorage = $tw.hasColdStorage
    }
    try {
        $res = Invoke-RestMethod -Uri "$base/api/app/warehouse" -Method POST -Headers $headers -Body ($dto | ConvertTo-Json -Compress)
        Write-Host "[YENİ] Depo: $($tw.name) (ID: $($res.id))"
        $addedWarehouses += @{ name=$tw.name; id=$res.id; manager=$tw.managerName }
    } catch {
        Write-Host "[HATA] Depo eklenemedi: $($tw.name) - $_"
    }
}

Write-Host ""
Write-Host "========== DEPOCU KULLANICILARI =========="
foreach ($tw in $targetWarehouses) {
    Write-Host "  -> Creating user: $($tw.userName) (Role: Depocu / WarehouseAdmin)"
    try {
        $uDto = @{
            UserName = $tw.userName
            Email = "$($tw.userName)@mediflow.local"
            Password = "Mediflow123!"
            Name = $tw.userDisplayName
            Surname = $tw.userSurname
            RoleName = "WarehouseAdmin"
            WarehouseName = $tw.name
            WarehouseLocation = $tw.locationAddress
        }
        $uRes = Invoke-RestMethod -Uri "$base/api/app/UserManagement/create-user" -Method POST -Headers $headers -Body ($uDto | ConvertTo-Json -Compress)
        Write-Host "     OK: ID=$($uRes.id) UserName=$($uRes.userName) Role=$($uRes.roleDisplayName)"
        $addedUsers += @{ username=$tw.userName; password="Mediflow123!"; role="Depocu (WarehouseAdmin)"; display="$($tw.userDisplayName) $($tw.userSurname)" }
    } catch {
        Write-Host "     HATA: Kullanıcı oluşturulamadı: $($tw.userName) - $_"
    }
}

# ============================================================
# 6. CREATE PHARMACIES + USERS
# ============================================================
Write-Host ""
Write-Host "========== ECZANELER =========="
foreach ($tp in $targetPharmacies) {
    if (NameExists $existingPharmacies $tp.name) {
        Write-Host "[MEVCUT] Eczane: $($tp.name)"
        continue
    }

    $dto = @{
        name = $tp.name
        gln = $tp.gln
        taxNumber = $tp.taxNumber
        pharmacistName = $tp.pharmacistName
        pharmacistLicenseNumber = $tp.pharmacistLicenseNumber
        address = $tp.address
        phoneNumber = $tp.phoneNumber
    }
    try {
        $res = Invoke-RestMethod -Uri "$base/api/app/pharmacy" -Method POST -Headers $headers -Body ($dto | ConvertTo-Json -Compress)
        Write-Host "[YENİ] Eczane: $($tp.name) (ID: $($res.id))"
        $addedPharmacies += @{ name=$tp.name; id=$res.id; gln=$tp.gln }
    } catch {
        Write-Host "[HATA] Eczane eklenemedi: $($tp.name) - $_"
    }
}

Write-Host ""
Write-Host "========== ECZACI KULLANICILARI =========="
foreach ($tp in $targetPharmacies) {
    Write-Host "  -> Creating user: $($tp.userName) (Role: Eczacı / PharmacyAdmin)"
    try {
        $parts = $tp.pharmacistName.Split(' ')
        $uDto = @{
            UserName = $tp.userName
            Email = "$($tp.userName)@mediflow.local"
            Password = "Mediflow123!"
            Name = $parts[0]
            Surname = if ($parts.Length -gt 1) { $parts[1] } else { "Eczaci" }
            RoleName = "PharmacyAdmin"
            PharmacyName = $tp.name
            PharmacyGln = $tp.gln
        }
        $uRes = Invoke-RestMethod -Uri "$base/api/app/UserManagement/create-user" -Method POST -Headers $headers -Body ($uDto | ConvertTo-Json -Compress)
        Write-Host "     OK: ID=$($uRes.id) UserName=$($uRes.userName) Role=$($uRes.roleDisplayName)"
        $addedUsers += @{ username=$tp.userName; password="Mediflow123!"; role="Eczacı (PharmacyAdmin)"; display=$tp.pharmacistName }
    } catch {
        Write-Host "     HATA: Kullanıcı oluşturulamadı: $($tp.userName) - $_"
    }
}

# ============================================================
# 7. FINAL VERIFICATION
# ============================================================
Write-Host ""
Write-Host "=========================================="
Write-Host "  FINAL DOĞRULAMA"
Write-Host "=========================================="

Write-Host ""
Write-Host "--- TEDARİKÇİLER ---"
$supp2 = Invoke-RestMethod -Uri "$base/api/app/supplier?MaxResultCount=50" -Headers $headers
foreach ($s in $supp2.Items) { Write-Host "  ID=$($s.id) | Name=$($s.name)" }

Write-Host ""
Write-Host "--- DEPOLAR ---"
$wh2 = Invoke-RestMethod -Uri "$base/api/app/warehouse?MaxResultCount=50" -Headers $headers
foreach ($w in $wh2.Items) { Write-Host "  ID=$($w.id) | Name=$($w.name) | Manager=$($w.managerName)" }

Write-Host ""
Write-Host "--- ECZANELER ---"
$ph2 = Invoke-RestMethod -Uri "$base/api/app/pharmacy?MaxResultCount=50" -Headers $headers
foreach ($p in $ph2.Items) { Write-Host "  ID=$($p.id) | Name=$($p.name) | GLN=$($p.gln) | Pharmacist=$($p.pharmacistName)" }

Write-Host ""
Write-Host "=== KULLANICILAR (TÜMÜ) ==="
try {
    $users2 = Invoke-RestMethod -Uri "$base/api/app/UserManagement/get-users-by-role" -Method POST -Headers $headers -Body (@{ RoleName = "" } | ConvertTo-Json -Compress)
    foreach ($u in $users2) { Write-Host "  ID=$($u.id) | UserName=$($u.userName) | Name=$($u.name) $($u.surname) | Role=$($u.roleDisplayName)" }
} catch {
    Write-Host "  HATA: Kullanıcılar listelenemedi: $_"
}

Write-Host ""
Write-Host "=========================================="
Write-Host "  ÖZET - YENİ EKLENENLER"
Write-Host "=========================================="
Write-Host ""
Write-Host "Yeni Tedarikçiler:"
foreach ($s in $addedSuppliers) { Write-Host "  - $($s.name) (ID: $($s.id))" }
if ($addedSuppliers.Count -eq 0) { Write-Host "  (hiçbiri - hepsi zaten mevcuttu)" }

Write-Host ""
Write-Host "Yeni Depolar:"
foreach ($w in $addedWarehouses) { Write-Host "  - $($w.name) (ID: $($w.id)) | Yönetici: $($w.manager)" }
if ($addedWarehouses.Count -eq 0) { Write-Host "  (hiçbiri - hepsi zaten mevcuttu)" }

Write-Host ""
Write-Host "Yeni Depocu Kullanıcıları:"
foreach ($u in $addedUsers | Where-Object { $_.role -eq "Depocu (WarehouseAdmin)" }) { Write-Host "  - $($u.username) / Mediflow123! / Depocu (ID: $($u.id), İsim: $($u.display))" }
Write-Host ""

Write-Host "Yeni Eczaneler:"
foreach ($p in $addedPharmacies) { Write-Host "  - $($p.name) (ID: $($p.id)) | GLN: $($p.gln)" }
if ($addedPharmacies.Count -eq 0) { Write-Host "  (hiçbiri - hepsi zaten mevcuttu)" }

Write-Host ""
Write-Host "Yeni Eczacı Kullanıcıları:"
foreach ($u in $addedUsers | Where-Object { $_.role -eq "Eczacı (PharmacyAdmin)" }) { Write-Host "  - $($u.username) / Mediflow123! / Eczacı (ID: $($u.id), İsim: $($u.display))" }
Write-Host ""

Write-Host "Yeni Tedarikçi Kullanıcıları:"
foreach ($u in $addedUsers | Where-Object { $_.role -eq "Tedarikçi (Supplier)" }) { Write-Host "  - $($u.username) / Mediflow123! / Tedarikçi (ID: $($u.id), İsim: $($u.display))" }
Write-Host ""

Write-Host "Backend base URL: $base"
Write-Host "İŞLEM TAMAMLANDI."
