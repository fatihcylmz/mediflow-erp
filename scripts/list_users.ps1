$base = "http://localhost:5000"
$body = @{userName="admin"; password="Admin123!"} | ConvertTo-Json -Compress
$loginResp = Invoke-RestMethod -Uri "$base/api/app/auth/login" -Method POST -Body $body -ContentType "application/json"
$token = $loginResp.accessToken
$headers = @{Authorization = "Bearer $token"}

# List users
Write-Host "=== KULLANICILAR ==="
try {
    $users = Invoke-RestMethod -Uri "$base/api/app/user-management/get-users-by-role?roleName=" -Headers $headers -Method POST -Body ([byte[]][char[]] "")
    $users | ForEach-Object { Write-Host "ID=$($_.id) UserName=$($_.userName) Name=$($_.name) Role=$($_.roles)" }
} catch {
    # Try different approach
    try {
        $resp = Invoke-RestMethod -Uri "$base/identity/users?Filter=&SortExpression=name&MaxResultCount=50&SkipCount=0&RoleName=" -Headers $headers
        $resp.Items | ForEach-Object { Write-Host "ID=$($_.Id) UserName=$($_.UserName) Name=$($_.Name)" }
    } catch {
        Write-Host "Error fetching users: $_"
    }
}
