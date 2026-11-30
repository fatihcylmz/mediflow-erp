$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

$base = "http://localhost:5000"
$body = @{userName="admin"; password="Admin123!"} | ConvertTo-Json -Compress
$loginResp = Invoke-RestMethod -Uri "$base/api/app/auth/login" -Method POST -Body $body -ContentType "application/json"
$token = $loginResp.accessToken
$headers = @{Authorization = "Bearer $token"; "Content-Type" = "application/json; charset=utf-8"}

Write-Host "================ FINAL ENVENTORY REPORT ================"

Write-Host ""
Write-Host "--- TEDARİKÇİLER ---"
$supp = Invoke-RestMethod -Uri "$base/api/app/supplier?MaxResultCount=50" -Headers $headers
foreach ($s in $supp.Items) { Write-Host "  ID=$($s.id) | Name=$($s.name) | Tax=$($s.taxNumber) | Contact=$($s.contactName) $($s.contactSurname)" }

Write-Host ""
Write-Host "--- DEPOLAR ---"
$wh = Invoke-RestMethod -Uri "$base/api/app/warehouse?MaxResultCount=50" -Headers $headers
foreach ($w in $wh.Items) { Write-Host "  ID=$($w.id) | Name=$($w.name) | Manager=$($w.managerName) | Addr=$($w.locationAddress)" }

Write-Host ""
Write-Host "--- ECZANELER ---"
$ph = Invoke-RestMethod -Uri "$base/api/app/pharmacy?MaxResultCount=50" -Headers $headers
foreach ($p in $ph.Items) { Write-Host "  ID=$($p.id) | Name=$($p.name) | GLN=$($p.gln) | Pharmacist=$($p.pharmacistName)" }

Write-Host ""
Write-Host "--- TÜM KULLANICILAR ---"
$users = Invoke-RestMethod -Uri "$base/api/app/UserManagement/get-users-by-role" -Method POST -Headers $headers -Body '{}'
foreach ($u in $users) { Write-Host "  ID=$($u.id) | UserName=$($u.userName) | FullName=$($u.name) $($u.surname) | Role=$($u.roleDisplayName) ($($u.roleName))" }
