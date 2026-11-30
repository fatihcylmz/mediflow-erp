$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

$base = "http://localhost:5000"
$body = @{userName="admin"; password="Admin123!"} | ConvertTo-Json -Compress
$loginResp = Invoke-RestMethod -Uri "$base/api/app/auth/login" -Method POST -Body $body -ContentType "application/json; charset=utf-8"
$token = $loginResp.accessToken
$headers = @{Authorization = "Bearer $token"; "Content-Type" = "application/json; charset=utf-8"}

# Test pharmacy create with explicit UTF-8 bytes
$phDto = @{
    name = "Kadıköy Şifa Eczanesi TEST"
    gln = "8690000000009"
    pharmacistName = "Zeynep Demir"
    address = "Caferağa Mah. Moda Cad. No:20, Kadıköy/İstanbul"
    phoneNumber = ""
    taxNumber = ""
}

$jsonBytes = [System.Text.Encoding]::UTF8.GetBytes(($phDto | ConvertTo-Json -Compress))
Write-Host "JSON length: $($jsonBytes.Length)"
Write-Host "First 100 bytes:"
[System.BitConverter]::ToString($jsonBytes, 0, [Math]::Min(100, $jsonBytes.Length))

try {
    $result = Invoke-WebRequest -Uri "$base/api/app/pharmacy" -Method POST -Headers $headers -Body $jsonBytes -ContentType "application/json; charset=utf-8"
    Write-Host "STATUS: $($result.StatusCode)"
    Write-Host "Response:"
    $result.Content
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
