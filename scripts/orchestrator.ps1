$ErrorActionPreference = "Continue"
$base = "http://localhost:5000"

# ============================================================
# 1. LOGIN — fresh JWT every run
# ============================================================
$body = @{userName="admin"; password="Admin123!"} | ConvertTo-Json -Compress
$loginResp = Invoke-RestMethod -Uri "$base/api/app/auth/login" -Method POST -Body $body -ContentType "application/json"
$token = $loginResp.accessToken
$headers = @{Authorization = "Bearer $token"; "Content-Type" = "application/json"}

Write-Host "Logged in as $($loginResp.userName)"
Write-Host ""

# ============================================================
# 2. LIST EXISTING ENTITIES
# ============================================================

Write-Host "=== TEDARİKÇİLER ==="
$suppResp = Invoke-RestMethod -Uri "$base/api/app/supplier?MaxResultCount=50&SortExpression=name" -Headers $headers
foreach ($s in $suppResp.Items) { Write-Host "ID=$($s.id) Name=$($s.name) TaxNr=$($s.taxNumber) Contact=$($s.contactName) $($s.contactSurname)" }
$existingSuppliers = [PSCustomObject[]]($suppResp.Items | ForEach-Object { $_.name.ToLower().Trim() })

Write-Host ""
Write-Host "=== DEPOLAR ==="
$whResp = Invoke-RestMethod -Uri "$base/api/app/warehouse?MaxResultCount=50&SortExpression=name" -Headers $headers
foreach ($w in $whResp.Items) { Write-Host "ID=$($w.id) Name=$($w.name) Manager=$($w.managerName) Addr=$($w.locationAddress) Cold=$($w.hasColdStorage)" }
$existingWarehouses = [PSCustomObject[]]($whResp.Items | ForEach-Object { $_.name.ToLower().Trim() })

Write-Host ""
Write-Host "=== ECZANELER ==="
$phResp = Invoke-RestMethod -Uri "$base/api/app/pharmacy?MaxResultCount=50&SortExpression=name" -Headers $headers
foreach ($p in $phResp.Items) { Write-Host "ID=$($p.id) Name=$($p.name) GLN=$($p.gln) Pharmacist=$($p.pharmacistName)" }
$existingPharmacies = [PSCustomObject[]]($phResp.Items | ForEach-Object { $_.name.ToLower().Trim() })

Write-Host ""
Write-Host "=== KULLANICILAR (TÜMÜ) ==="
try {
    # Try role-based filter first; empty string should return all
    $userResp = Invoke-RestMethod -Uri "$base/api/app/user-management/get-users-by-role" -Method POST -Headers $headers -Body '{}'
    foreach ($u in $userResp) { Write-Host "ID=$($u.Id) UserName=$($u.UserName) Name=$($u.Name) Role=$($u.roleDisplayName)" }
    $existingUserNames = [PSCustomObject[]]($userResp | ForEach-Object { $_.UserName.ToLower().Trim() })
} catch {
    Write-Host "get-users-by-role failed: $_"
    $existingUserNames = @()
}

# ============================================================
# 3. NEW SUPPLIERS TO CREATE (if not existing)
# ============================================================
$newSuppliers = @(
    @{ name="Anadolu Ecza Tedarik A.Ş."; taxNumber="1234567890"; contactName="Mehmet"; contactSurname="Kaya"; phoneNumber="+90 532 111 2233"; email="info@anadolucza.com" },
    @{ name="Marmara Biyoteknoloji İlaç San."; taxNumber="3456789012"; contactName="Ayşe"; contactSurname="Yılmaz"; phoneNumber="+90 533 222 3344"; email="info@marmarabiyo.com" }
)
# Note: if names above already exist (different spelling), we still skip duplicates based on lowercased exact match

# Check which are new
$toCreateSuppliers = @()
foreach ($ns in $newSuppliers) {
    $found = $false
    foreach ($en in $existingSuppliers) {
        if ($ns.name.ToLower().Trim() -eq $en) { $found = $true; break }
    }
    if (-not $found) { $toCreateSuppliers += $ns }
    else { Write-Host "[SKIP] Tedarikçi mevcut: $($ns.name)" }
}

foreach ($ns in $toCreateSuppliers) {
    $dto = @{
        name = $ns.name
        taxNumber = $ns.taxNumber
        contactName = $ns.contactName
        contactSurname = $ns.contactSurname
        phoneNumber = $ns.phoneNumber
        email = $ns.email
    }
    Write-Host "--- Oluşturuluyor: $($ns.name)"
    try {
        $r = Invoke-RestMethod -Uri "$base/api/app/supplier" -Method POST -Headers $headers -Body ($dto | ConvertTo-Json -Compress)
        Write-Host "  OK ID=$($r.id)"
    } catch {
        Write-Host "  HATA: $_"
    }
}

# ============================================================
# 4. NEW WAREHOUSES + USER CREATİON
# ============================================================
# Two warehouses, each with one worker user (role: WarehouseAdmin / Depocu)
$warehousesToCreate = @(
    @{ name="Mehmet Kaya Depo"; locationAddress="Organize Sanayi Bölgesi, Ankara"; managerName="Mehmet Kaya"; hasColdStorage=$false;
      userUserName="depocu_mehmet"; displayName="Mehmet"; surname="Kaya"; pharmacyGln="" }
    ,@{ name="Selin Arslan Depo"; locationAddress="Kocaeli OSB, Gebze"; managerName="Selin Arslan"; hasColdStorage=$true;
      userUserName="depocu_selin"; displayName="Selin"; surname="Arslan"; pharmacyGln="" }
)

$toCreateWarehouses = @()
foreach ($nw in $warehousesToCreate) {
    $found = $false
    foreach ($en in $existingWarehouses) {
        if ($nw.name.ToLower().Trim() -eq $en) { $found = $true; break }
    }
    if ($found) { Write-Host "[SKIP] Depo mevcut: $($nw.name)"; continue }
    $toCreateWarehouses += $nw
}

$warehouseUsers = @()  # collect for later report

foreach ($nw in $toCreateWarehouses) {
    $whDto = @{ name=$nw.name; locationAddress=$nw.locationAddress; managerName=$nw.managerName; hasColdStorage=$nw.hasColdStorage }
    Write-Host "--- Oluşturuluyor: Depo $($nw.name)"
    try {
        $whR = Invoke-RestMethod -Uri "$base/api/app/warehouse" -Method POST -Headers $headers -Body ($whDto | ConvertTo-Json -Compress)
        Write-Host "  Depo OK ID=$($whR.id)"
    } catch {
        Write-Host "  Depo HATA: $_"; continue
    }

    # Create warehouse worker user
    $userDto = @{
        userName = $nw.userUserName
        email = "$($nw.userUserName)@mediflow.local"
        password = "Mediflow123!"
        name = $nw.displayName
        surname = $nw.surname
        roleName = "WarehouseAdmin"
        warehouseName = $nw.name
        warehouseLocation = $nw.locationAddress
    }
    Write-Host "--- Oluşturuluyor: Kullanıcı $($nw.userUserName)"
    try {
        $ur = Invoke-RestMethod -Uri "$base/api/app/user-management/create-user" -Method POST -Headers $headers -Body ($userDto | ConvertTo-Json -Compress)
        Write-Host "  Kullanıcı OK ID=$($ur.Id)"
        $warehouseUsers += @{ username=$nw.userUserName; display="$($nw.displayName) $($nw.surname)"; id=$ur.Id; role="WarehouseAdmin (Depocu)" }
    } catch {
        Write-Host "  Kullanıcı HATA: $_"
    }
}

# ============================================================
# 5. NEW PHARMACIES + USER CREATİON
# ============================================================
# Each pharmacy has a pharmacist user (role: PharmacyAdmin / Eczacı)
$pharmaciesToCreate = @(
    @{ name="Kadıköy Şifa Eczanesi"; gln="8690000000003"; pharmacistName="Zeynep Demir"; address="Caferağşa Mah. Moda Cad. No:20, Kadıköy/İstanbul";
      userUserName="eczaci_zeynep"; displayName="Zeynep"; surname="Demir" }
    ,@{ name="Beşiktaş Hayat Eczanesi"; gln="8680001000014"; pharmacistName="Caner Yılmaz"; address="Beşiktaş Mah. Barbaros Cad. No:10, Beşiktaş/İstanbul";
      userUserName="eczaci_caner"; displayName="Caner"; surname="Yılmaz" }
)

$toCreatePharmacies = @()
foreach ($np in $pharmaciesToCreate) {
    $found = $false
    foreach ($en in $existingPharmacies) {
        if ($np.name.ToLower().Trim() -eq $en) { $found = $true; break }
    }
    if ($found) { Write-Host "[SKIP] Eczane mevcut: $($np.name)"; continue }
    $toCreatePharmacies += $np
}

$pharmacyUsers = @()

foreach ($np in $toCreatePharmacies) {
    $phDto = @{
        name = $np.name
        gln = $np.gln
        pharmacistName = $np.pharmacistName
        address = $np.address
        phoneNumber = ""
        taxNumber = ""
    }
    Write-Host "--- Oluşturuluyor: Eczane $($np.name)"
    try {
        $pr = Invoke-RestMethod -Uri "$base/api/app/pharmacy" -Method POST -Headers $headers -Body ($phDto | ConvertTo-Json -Compress)
        Write-Host "  Eczane OK ID=$($pr.id)"
    } catch {
        Write-Host "  Eczane HATA: $_"; continue
    }

    $userDto = @{
        userName = $np.userUserName
        email = "$($np.userUserName)@mediflow.local"
        password = "Mediflow123!"
        name = $np.displayName
        surname = $np.surname
        roleName = "PharmacyAdmin"
        pharmacyName = $np.name
        pharmacyGln = $np.gln
    }
    Write-Host "--- Oluşturuluyor: Kullanıcı $($np.userUserName)"
    try {
        $ur = Invoke-RestMethod -Uri "$base/api/app/user-management/create-user" -Method POST -Headers $headers -Body ($userDto | ConvertTo-Json -Compress)
        Write-Host "  Kullanıcı OK ID=$($ur.Id)"
        $pharmacyUsers += @{ username=$np.userUserName; display="$($np.displayName) $($np.surname)"; id=$ur.Id; role="PharmacyAdmin (Eczacı)" }
    } catch {
        Write-Host "  Kullanıcı HATA: $_"
    }
}

# ============================================================
# 6. CREATE SUPPLIER USERS (ROLE Supplier/Tedarikçi)
# ============================================================
$supplierUsers = @()
foreach ($ns in $toCreateSuppliers) {
    $userDto = @{
        userName = "tedarikci_$($ns.contactName.ToLower())"
        email = "tedarikci_$($ns.contactName.ToLower())@mediflow.local"
        password = "Mediflow123!"
        name = $ns.contactName
        surname = $ns.contactSurname
        roleName = "Supplier"
        supplierName = $ns.name
        supplierTaxNumber = $ns.taxNumber
    }
    Write-Host "--- Oluşturuluyor: Tedarikçi kullanıcı $($userDto.userName)"
    try {
        $ur = Invoke-RestMethod -Uri "$base/api/app/user-management/create-user" -Method POST -Headers $headers -Body ($userDto | ConvertTo-Json -Compress)
        Write-Host "  Kullanıcı OK ID=$($ur.Id)"
        $supplierUsers += @{ username=$userDto.userName; display="$($ns.contactName) $($ns.contactSurname)"; id=$ur.Id; role="Supplier (Tedarikçi)" }
    } catch {
        Write-Host "  Kullanıcı HATA: $_"
    }
}

# ============================================================
# 7. FINAL VERIFICATION — re-list everything
# ============================================================
Write-Host ""
Write-Host "===== SON DOĞRULAMA ====="
Write-Host ""
Write-Host "--- TEDARİKÇİLER ---"
$supp2 = Invoke-RestMethod -Uri "$base/api/app/supplier?MaxResultCount=50&SortExpression=name" -Headers $headers
foreach ($s in $supp2.Items) { Write-Host "ID=$($s.id) Name=$($s.name)" }

Write-Host ""
Write-Host "--- DEPOLAR ---"
$wh2 = Invoke-RestMethod -Uri "$base/api/app/warehouse?MaxResultCount=50&SortExpression=name" -Headers $headers
foreach ($w in $wh2.Items) { Write-Host "ID=$($w.id) Name=$($w.name) Manager=$($w.managerName)" }

Write-Host ""
Write-Host "--- ECZANELER ---"
$ph2 = Invoke-RestMethod -Uri "$base/api/app/pharmacy?MaxResultCount=50&SortExpression=name" -Headers $headers
foreach ($p in $ph2.Items) { Write-Host "ID=$($p.id) Name=$($p.name) GLN=$($p.gln) Pharmacist=$($p.pharmacistName)" }

Write-Host ""
Write-Host "--- KULLANICILAR ---"
try {
    $users2 = Invoke-RestMethod -Uri "$base/api/app/user-management/get-users-by-role" -Method POST -Headers $headers -Body '{}'
    foreach ($u in $users2) { Write-Host "ID=$($u.Id) UserName=$($u.UserName) DisplayName=$($u.Name) $($u.Surname) Role=$($u.roleDisplayName)" }
} catch {
    Write-Host "getUser error: $_"
}

Write-Host ""
Write-Host "===== ÖZET ====="
Write-Host "Yeni tedarikçiler eklendi:"
foreach ($s in $toCreateSuppliers) { Write-Host "  - $($s.name)" }
Write-Host "Yeni depo + depocu kullanıcıları:"
foreach ($wu in $warehouseUsers) { Write-Host "  - $($wu.display) (ID=$($wu.id)) / username=$($wu.username) / role=$($wu.role)" }
Write-Host "Yeni eczane + eczacı kullanıcıları:"
foreach ($pu in $pharmacyUsers) { Write-Host "  - $($pu.display) (ID=$($pu.id)) / username=$($pu.username) / role=$($pu.role)" }
Write-Host "Yeni tedarikçi kullanıcıları:"
foreach ($su in $supplierUsers) { Write-Host "  - $($su.display) (ID=$($su.id)) / username=$($su.username) / role=$($su.role)" }
