$ErrorActionPreference = "Stop"
if ($PSVersionTable.PSVersion.Major -lt 7) { throw "PowerShell 7 or newer is required." }
$PSNativeCommandUseErrorActionPreference = $true
Set-Location (Resolve-Path (Join-Path $PSScriptRoot ".."))
. "$PSScriptRoot\lib\env.ps1"
Import-ChoiceCraftEnv ".env"
$namespace = "vendorlens"
$user = if ($env:POSTGRES_USER) { $env:POSTGRES_USER } else { "ahp" }
$backupDir = Join-Path (Get-Location) "backups"
New-Item -ItemType Directory -Force $backupDir | Out-Null
$file = Join-Path $backupDir "choicecraft-$(Get-Date -Format 'yyyyMMdd-HHmmss').sql"
kubectl -n $namespace exec deployment/postgres -- pg_dump -U $user -d ahp --clean --if-exists | Set-Content -Encoding utf8 $file
Write-Host "Backup created: $file"
