$ErrorActionPreference = "Continue"
[Console]::OutputEncoding = [System.Text.Encoding]::UTF8
$OutputEncoding = [System.Text.Encoding]::UTF8
$base = "http://localhost:5000"

$body = @{userName="admin"; password="Admin123!"} | ConvertTo-Json -Compress
$loginResp = Invoke-RestMethod -Uri "$base/api/app/auth/login" -Method POST -Body $body -ContentType "application/json"
$token = $loginResp.accessToken
$headers = @{Authorization = "Bearer $token"; "Content-Type" = "application/json"}

Write-Host "=== TEST CREATE USER ==="
$userDto = @{
    userName = "test_eczac_testuser"
    email = "test@test.local"
    password = "Mediflow123!"
    name = "Test"
    surname = "User"
    roleName = "PharmacyAdmin"
    pharmacyName = "Test Pharmacy"
    pharmacyGln = "8690000000001"
}
Write-Host "Payload:"
$userDto | ConvertTo-Json -Depth 5
Write-Host ""

try {
    $result = Invoke-RestMethod -Uri "$base/api/app/user-management/create-user" -Method POST -Headers $headers -Body ($userDto | ConvertTo-Json -Compress)
    Write-Host "SUCCESS: ID=$($result.Id) UserName=$($result.UserName) Role=$($result.RoleDisplayName)"
} catch {
    Write-Host "FAILED: $_"
    if ($_.Exception.Response) {
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        $reader.BaseStream.Position = 0
        $errBody = $reader.ReadToEnd()
        Write-Host "Response body: $errBody"
    }
}

Write-Host ""
Write-Host "=== TEST GET USERS BY ROLE (POST with empty JSON) ==="
try {
    $result = Invoke-RestMethod -Uri "$base/api/app/user-management/get-users-by-role" -Method POST -Headers $headers -Body ([byte[]][char[]]'')
    Write-Host "SUCCESS - Got $($result.Count) users"
    foreach ($u in $result) { Write-Host "  $($u.UserName) / $($u.RoleDisplayName)" }
} catch {
    Write-Host "FAILED: $_"
    if ($_.Exception.Response) {
        $reader = New-Object System.IO.StreamReader($_.Exception.Response.GetResponseStream())
        $reader.BaseStream.Position = 0
        $errBody = $reader.ReadToEnd()
        Write-Host "Response body: $errBody"
    }
}
