$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

$base = "http://localhost:5000"
$body = @{userName="admin"; password="Admin123!"} | ConvertTo-Json -Compress
$loginResp = Invoke-RestMethod -Uri "$base/api/app/auth/login" -Method POST -Body $body -ContentType "application/json"
$token = $loginResp.accessToken
$headers = @{Authorization = "Bearer $token"; "Content-Type" = "application/json; charset=utf-8"}

Write-Host "=== Creating tedarikci_ayse (ASCII name and surname) ==="
$uDto = @{
    UserName = "tedarikci_ayse"
    Email = "tedarikci_ayse@mediflow.local"
    Password = "Mediflow123!"
    Name = "Ayse"
    Surname = "Yilmaz"
    RoleName = "Supplier"
    SupplierName = "Marmara Biyoteknoloji Ilac San."
    SupplierTaxNumber = "34567890123"
}
try {
    $uRes = Invoke-RestMethod -Uri "$base/api/app/UserManagement/create-user" -Method POST -Headers $headers -Body ($uDto | ConvertTo-Json -Compress)
    Write-Host "OK: ID=$($uRes.id) UserName=$($uRes.userName) Role=$($uRes.roleDisplayName)"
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
