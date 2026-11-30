$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
$base = "http://localhost:5000"

$body = @{userName="admin"; password="Admin123!"} | ConvertTo-Json -Compress
$loginResp = Invoke-RestMethod -Uri "$base/api/app/auth/login" -Method POST -Body $body -ContentType "application/json"
$token = $loginResp.accessToken
$headers = @{Authorization = "Bearer $token"; "Content-Type" = "application/json"}

Write-Host "Logged in as $($loginResp.userName)"
Write-Host ""

# Test pharmacy create
Write-Host "=== TEST PHARMACY CREATE ==="
$phDto = @{
    name = "Kadıköy Şifa Eczanesi TEST"
    gln = "8690000000009"
    pharmacistName = "Zeynep Demir"
    address = "Caferağa Mah. Moda Cad. No:20, Kadıköy/İstanbul"
    phoneNumber = ""
    taxNumber = ""
}
Write-Host "Payload:"
$phDto | ConvertTo-Json -Depth 5
Write-Host ""

try {
    $result = Invoke-RestMethod -Uri "$base/api/app/pharmacy" -Method POST -Headers $headers -Body ($phDto | ConvertTo-Json -Compress)
    Write-Host "SUCCESS: ID=$($result.id) Name=$($result.name)"
} catch {
    Write-Host "FAILED: $_"
    if ($_.Exception.Response) {
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        $reader.BaseStream.Position = 0
        $errBody = $reader.ReadToEnd()
        Write-Host "Response body: $errBody"
    }
}
