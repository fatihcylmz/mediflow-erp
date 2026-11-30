$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

$base = "http://localhost:5000"
$body = @{userName="admin"; password="Admin123!"} | ConvertTo-Json -Compress
$loginResp = Invoke-RestMethod -Uri "$base/api/app/auth/login" -Method POST -Body $body -ContentType "application/json"
$token = $loginResp.accessToken
$headers = @{Authorization = "Bearer $token"; "Content-Type" = "application/json; charset=utf-8"}

# ============================================================
# 1. LIST EXISTING ENTITIES
# ============================================================

Write-Host "=== TEDARİKÇİLER ==="
$suppResp = Invoke-RestMethod -Uri "$base/api/app/supplier?MaxResultCount=50" -Headers $headers
foreach ($s in $suppResp.Items) { Write-Host "ID=$($s.id) Name=$($s.name)" }
$existingSuppliers = @($suppResp.Items | ForEach-Object { $_.name.Trim().ToLower() })

Write-Host ""
Write-Host "=== DEPOLAR ==="
$whResp = Invoke-RestMethod -Uri "$base/api/app/warehouse?MaxResultCount=50" -Headers $headers
foreach ($w in $whResp.Items) { Write-Host "ID=$($w.id) Name=$($w.name)" }
$existingWarehouses = @($whResp.Items | ForEach-Object { $_.name.Trim().ToLower() })

Write-Host ""
Write-Host "=== ECZANELER ==="
$phResp = Invoke-RestMethod -Uri "$base/api/app/pharmacy?MaxResultCount=50" -Headers $headers
foreach ($p in $phResp.Items) { Write-Host "ID=$($p.id) Name=$($p.name) GLN=$($p.gln)" }
$existingPharmacies = @($phResp.Items | ForEach-Object { $_.name.Trim().ToLower() })

# ============================================================
# 2. DEFINITIONS TO ENSURE
# ============================================================

$targetSuppliers = @(
    @{ name="Anadolu Ecza Tedarik A.Ş."; taxNumber="123456789012"; contactName="Mehmet"; contactSurname="Kaya"; phoneNumber="+90 532 111 2233"; email="info@anadolucza.com" },
    @{ name="Marmara Biyoteknoloji İlaç San."; taxNumber="34567890123"; contactName="Ayşe"; contactSurname="Yılmaz"; phoneNumber="+90 533 222 3344"; email="info@marmarabiyo.com" }
)

$targetWarehouses = @(
    @{ name="Mehmet Kaya Depo"; locationAddress="Ostim OSB, Ankara"; managerName="Mehmet Kaya"; hasColdStorage=$false;
       userUserName="depocu_mehmet"; nameUser="Mehmet"; surnameUser="Kaya" },
    @{ name="Selin Arslan Depo"; locationAddress="Tuzla OSB, İstanbul"; managerName="Selin Arslan"; hasColdStorage=$true;
       userUserName="depocu_selin"; nameUser="Selin"; surnameUser="Arslan" }
)

$targetPharmacies = @(
    @{ name="Kadıköy Şifa"; gln="8690000000002"; taxNumber="1112223334"; pharmacistName="Zeynep Demir"; pharmacistLicenseNumber="LIC-KAD-01"; address="Caferağa Mah. Moda Cad. No:15, Kadıköy/İstanbul"; phoneNumber="02163334455" },
    @{ name="Beşiktaş Hayat"; gln="8680001000013"; taxNumber="2223334445"; pharmacistName="Caner Yılmaz"; pharmacistLicenseNumber="LIC-BES-02"; address="Beşiktaş Mah. Barbaros Cad. No:5, Beşiktaş/İstanbul"; phoneNumber="02122223344" }
)

$addedSuppliers = @()
$addedWarehouses = @()
$addedPharmacies = @()
$addedUsers = @()

# ============================================================
# 3. CREATE SUPPLIERS
# ============================================================
Write-Host ""
Write-Host "=== TEDARİKÇİ KONTROL & EKLEME ==="
foreach ($ts in $targetSuppliers) {
    $found = $false
    foreach ($en in $existingSuppliers) {
        if ($en -eq $ts.name.Trim().ToLower()) { $found = $true; break }
    }
    if ($found) {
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
        Write-Host "[YENİ EKLENDİ] Tedarikçi: $($ts.name) (ID: $($res.id))"
        $addedSuppliers += @{ name=$ts.name; id=$res.id }

        # Also create supplier user
        $uDto = @{
            userName = "tedarikci_$($ts.contactName.ToLower())"
            email = "tedarikci_$($ts.contactName.ToLower())@mediflow.local"
            password = "Mediflow123!"
            name = $ts.contactName
            surname = $ts.contactSurname
            roleName = "Supplier"
            supplierName = $ts.name
            supplierTaxNumber = $ts.taxNumber
        }
        try {
            $uRes = Invoke-RestMethod -Uri "$base/api/app/user-management/create-user" -Method POST -Headers $headers -Body ($uDto | ConvertTo-Json -Compress)
            Write-Host "  -> Kullanıcı oluşturuldu: $($uDto.userName) (ID: $($uRes.Id))"
            $addedUsers += @{ username=$uDto.userName; password="Mediflow123!"; role="Supplier (Tedarikçi)"; display="$($ts.contactName) $($ts.contactSurname)" }
        } catch {
            Write-Host "  -> Kullanıcı oluşturma hatası: $_"
        }

    } catch {
        Write-Host "[HATA] Tedarikçi eklenemedi: $($ts.name) - $_"
    }
}

# ============================================================
# 4. CREATE WAREHOUSES + WORKERS
# ============================================================
Write-Host ""
Write-Host "=== DEPO & DEPOCU KONTROL & EKLEME ==="
foreach ($tw in $targetWarehouses) {
    $found = $false
    foreach ($en in $existingWarehouses) {
        if ($en -eq $tw.name.Trim().ToLower()) { $found = $true; break }
    }
    if ($found) {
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
        Write-Host "[YENİ EKLENDİ] Depo: $($tw.name) (ID: $($res.id))"
        $addedWarehouses += @{ name=$tw.name; id=$res.id; manager=$tw.managerName }

        # Create warehouse worker user
        $uDto = @{
            userName = $tw.userUserName
            email = "$($tw.userUserName)@mediflow.local"
            password = "Mediflow123!"
            name = $tw.nameUser
            surname = $tw.surnameUser
            roleName = "WarehouseAdmin"
            warehouseName = $tw.name
            warehouseLocation = $tw.locationAddress
        }
        try {
            $uRes = Invoke-RestMethod -Uri "$base/api/app/user-management/create-user" -Method POST -Headers $headers -Body ($uDto | ConvertTo-Json -Compress)
            Write-Host "  -> Depocu kullanıcı oluşturuldu: $($tw.userUserName) (ID: $($uRes.Id))"
            $addedUsers += @{ username=$tw.userUserName; password="Mediflow123!"; role="WarehouseAdmin (Depocu)"; display="$($tw.nameUser) $($tw.surnameUser)" }
        } catch {
            Write-Host "  -> Depocu kullanıcı oluşturma hatası: $_"
        }

    } catch {
        Write-Host "[HATA] Depo eklenemedi: $($tw.name) - $_"
    }
}

# ============================================================
# 5. CREATE PHARMACIES + PHARMACISTS
# ============================================================
Write-Host ""
Write-Host "=== ECZANE & ECZACI KONTROL & EKLEME ==="
foreach ($tp in $targetPharmacies) {
    $found = $false
    foreach ($en in $existingPharmacies) {
        if ($en -eq $tp.name.Trim().ToLower()) { $found = $true; break }
    }
    if ($found) {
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
        Write-Host "[YENİ EKLENDİ] Eczane: $($tp.name) (ID: $($res.id))"
        $addedPharmacies += @{ name=$tp.name; id=$res.id; gln=$tp.gln }

        # Create pharmacist user
        # Derive username from pharmacistName
        $parts = $tp.pharmacistName.Split(' ')
        $uname = "eczaci_$($parts[0].ToLower())"
        $uDto = @{
            userName = $uname
            email = "$uname@mediflow.local"
            password = "Mediflow123!"
            name = $parts[0]
            surname = if ($parts.Length -gt 1) { $parts[1] } else { "Eczaci" }
            roleName = "PharmacyAdmin"
            pharmacyName = $tp.name
            pharmacyGln = $tp.gln
        }
        try {
            $uRes = Invoke-RestMethod -Uri "$base/api/app/user-management/create-user" -Method POST -Headers $headers -Body ($uDto | ConvertTo-Json -Compress)
            Write-Host "  -> Eczacı kullanıcı oluşturuldu: $($uDto.userName) (ID: $($uRes.Id))"
            $addedUsers += @{ username=$uDto.userName; password="Mediflow123!"; role="PharmacyAdmin (Eczacı)"; display=$tp.pharmacistName }
        } catch {
            Write-Host "  -> Eczacı kullanıcı oluşturma hatası: $_"
        }

    } catch {
        Write-Host "[HATA] Eczane eklenemedi: $($tp.name) - $_"
    }
}

Write-Host ""
Write-Host "=== İŞLEM TAMAMLANDI ==="
