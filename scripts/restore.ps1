param([Parameter(Mandatory = $true)][string]$BackupFile)
$ErrorActionPreference = "Stop"
if ($PSVersionTable.PSVersion.Major -lt 7) { throw "PowerShell 7 or newer is required." }
$PSNativeCommandUseErrorActionPreference = $true
Set-Location (Resolve-Path (Join-Path $PSScriptRoot ".."))
. "$PSScriptRoot\lib\env.ps1"
Import-ChoiceCraftEnv ".env"
if (-not (Test-Path $BackupFile)) { throw "Backup file not found: $BackupFile" }
$namespace = "vendorlens"
$user = if ($env:POSTGRES_USER) { $env:POSTGRES_USER } else { "ahp" }
Get-Content -Raw $BackupFile | kubectl -n $namespace exec -i deployment/postgres -- psql -v ON_ERROR_STOP=1 -U $user -d ahp
kubectl -n $namespace rollout restart deployment/vendorlens
kubectl -n $namespace rollout status deployment/vendorlens --timeout=120s
Write-Host "Restore completed."
