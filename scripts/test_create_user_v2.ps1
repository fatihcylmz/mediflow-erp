$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8

$base = "http://localhost:5000"
$body = @{userName="admin"; password="Admin123!"} | ConvertTo-Json -Compress
$loginResp = Invoke-RestMethod -Uri "$base/api/app/auth/login" -Method POST -Body $body -ContentType "application/json"
$token = $loginResp.accessToken
$headers = @{Authorization = "Bearer $token"; "Content-Type" = "application/json; charset=utf-8"}

Write-Host "=== TEST CREATE USER (proper casing) ==="
$uDto = @{
    UserName = "test_mehmet_xyz"
    Email = "testmehmet@test.local"
    Password = "Mediflow123!"
    Name = "Test"
    Surname = "User"
    RoleName = "Supplier"
    SupplierName = "Test Supplier"
    SupplierTaxNumber = "1234567890"
}

try {
    $res = Invoke-RestMethod -Uri "$base/api/app/UserManagement/create-user" -Method POST -Headers $headers -Body ($uDto | ConvertTo-Json -Compress)
    Write-Host "SUCCESS: ID=$($res.id) UserName=$($res.userName) Role=$($res.roleDisplayName)"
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
Write-Host "=== TEST GET USERS BY ROLE ==="
try {
    $users = Invoke-RestMethod -Uri "$base/api/app/UserManagement/get-users-by-role?roleName=Supplier" -Method POST -Headers $headers -Body ([byte[]][char[]]'')
    Write-Host "SUCCESS - Got users"
    foreach ($u in $users) { Write-Host "  $($u.userName) / $($u.roleName) / $($u.roleDisplayName)" }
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
