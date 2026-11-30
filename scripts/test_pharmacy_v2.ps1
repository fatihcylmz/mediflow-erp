$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

$base = "http://localhost:5000"
$body = @{userName="admin"; password="Admin123!"} | ConvertTo-Json -Compress
$loginResp = Invoke-RestMethod -Uri "$base/api/app/auth/login" -Method POST -Body $body -ContentType "application/json"
$token = $loginResp.accessToken
$headers = @{Authorization = "Bearer $token"; "Content-Type" = "application/json; charset=utf-8"}

Write-Host "=== TEST PHARMACY CREATE (with License Number) ==="
$phDto = @{
    name = "Kadikoy Sifa Eczanesi TEST"
    gln = "8690000000009"
    pharmacistName = "Zeynep Demir"
    pharmacistLicenseNumber = "LIC12345"
    address = "Caferaga Mah. Moda Cad. No:20, Kadikoy/Istanbul"
    phoneNumber = "02120000000"
    taxNumber = "1234567890"
}

$json = $phDto | ConvertTo-Json -Compress

try {
    $result = Invoke-RestMethod -Uri "$base/api/app/pharmacy" -Method POST -Headers $headers -Body $json
    Write-Host "SUCCESS: ID=$($result.id) Name=$($result.name)"
} catch {
    Write-Host "FAILED: $_"
    $response = $_.Exception.Response
    if ($response) {
        $reader = New-Object System.IO.StreamReader($response.GetResponseStream())
        $reader.BaseStream.Position = 0
        Write-Host "Body: $($reader.ReadToEnd())"
    }
}
