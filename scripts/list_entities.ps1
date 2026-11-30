$base = "http://localhost:5000"

# Login
$body = @{userName="admin"; password="Admin123!"} | ConvertTo-Json -Compress
$loginResp = Invoke-RestMethod -Uri "$base/api/app/auth/login" -Method POST -Body $body -ContentType "application/json"
$token = $loginResp.accessToken

$headers = @{Authorization = "Bearer $token"}

Write-Host "=== TEDARİKÇİLER ==="
$suppliers = Invoke-RestMethod -Uri "$base/api/app/supplier" -Headers $headers
$suppliers.items | ForEach-Object { Write-Host "ID=$($_.id) Name=$($_.name) TaxNumber=$($_.taxNumber) Contact=$($_.contactName) $($_.contactSurname)" }

Write-Host ""
Write-Host "=== DEPOLAR ==="
$warehouses = Invoke-RestMethod -Uri "$base/api/app/warehouse" -Headers $headers
$warehouses.items | ForEach-Object { Write-Host "ID=$($_.id) Name=$($_.name) LocationAddress=$($_.locationAddress) ManagerName=$($_.managerName) HasColdStorage=$($_.hasColdStorage)" }

Write-Host ""
Write-Host "=== ECZANELER ==="
$pharmacies = Invoke-RestMethod -Uri "$base/api/app/pharmacy" -Headers $headers
$pharmacies.items | ForEach-Object { Write-Host "ID=$($_.id) Name=$($_.name) GLN=$($_.gln) PharmacistName=$($_.pharmacistName) Address=$($_.address)" }
