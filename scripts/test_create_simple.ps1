$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

$base = "http://localhost:5000"
$body = @{userName="admin"; password="Admin123!"} | ConvertTo-Json -Compress
$loginResp = Invoke-RestMethod -Uri "$base/api/app/auth/login" -Method POST -Body $body -ContentType "application/json"
$token = $loginResp.accessToken
$headers = @{Authorization = "Bearer $token"; "Content-Type" = "application/json; charset=utf-8"}

Write-Host "=== DEFINING PHARMACY ==="
$dto = @{
    name = "Kadikoy Sifa Eczanesi TEST2"
    gln = "8690000000008"
    taxNumber = "1112223334"
    pharmacistName = "Zeynep Demir"
    pharmacistLicenseNumber = "LIC-KAD-01"
    address = "Caferaga Mah. Moda Cad. No:15, Kadikoy/Istanbul"
    phoneNumber = "02163334455"
}
Write-Host ($dto | ConvertTo-Json -Depth 5)

try {
    $res = Invoke-RestMethod -Uri "$base/api/app/pharmacy" -Method POST -Headers $headers -Body ($dto | ConvertTo-Json -Compress)
    Write-Host "SUCCESS: ID=$($res.id) Name=$($res.name) GLN=$($res.gln)"
} catch {
    Write-Host "FAILED: $_"
    $response = $_.Exception.Response
    if ($response) {
        $stream = $response.GetResponseStream()
        $reader = New-Object System.IO.StreamReader($stream)
        $reader.BaseStream.Position = 0
        Write-Host "Body: $($reader.ReadToEnd())"
    }
}

Write-Host ""
Write-Host "=== DEFINING SUPPLIER ==="
$sDto = @{
    name = "Marmara Biyoteknoloji Ilac San."
    taxNumber = "34567890123"
    contactName = "Ayse"
    contactSurname = "Yilmaz"
    phoneNumber = "+90 533 222 3344"
    email = "info@marmarabiyo.com"
}

try {
    $res = Invoke-RestMethod -Uri "$base/api/app/supplier" -Method POST -Headers $headers -Body ($sDto | ConvertTo-Json -Compress)
    Write-Host "SUCCESS: ID=$($res.id) Name=$($res.name)"
} catch {
    Write-Host "FAILED: $_"
    $response = $_.Exception.Response
    if ($response) {
        $stream = $response.GetResponseStream()
        $reader = New-Object System.IO.StreamReader($stream)
        $reader.BaseStream.Position = 0
        Write-Host "Body: $($reader.ReadToEnd())"
    }
}
