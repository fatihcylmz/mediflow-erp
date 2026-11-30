$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

$base = "http://localhost:5000"
$body = @{userName="admin"; password="Admin123!"} | ConvertTo-Json -Compress
$loginResp = Invoke-RestMethod -Uri "$base/api/app/auth/login" -Method POST -Body $body -ContentType "application/json"
$token = $loginResp.accessToken
$headers = @{Authorization = "Bearer $token"; "Content-Type" = "application/json; charset=utf-8"}

Write-Host "=== TEST CREATE USER ==="
$uDto = @{
    userName = "test_ewfqw"
    email = "test@ewfqw.local"
    password = "Mediflow123!"
    name = "Test"
    surname = "User"
    roleName = "Supplier"
    supplierName = "Test Supplier"
    supplierTaxNumber = "1234567890"
}
Write-Host ($uDto | ConvertTo-Json -Depth 5)

try {
    $res = Invoke-RestMethod -Uri "$base/api/app/user-management/create-user" -Method POST -Headers $headers -Body ($uDto | ConvertTo-Json -Compress)
    Write-Host "SUCCESS: ID=$($res.Id) UserName=$($res.UserName) Role=$($res.RoleDisplayName)"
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
