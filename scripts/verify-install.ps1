$ErrorActionPreference = "Stop"
if ($PSVersionTable.PSVersion.Major -lt 7) { throw "PowerShell 7 or newer is required." }
$PSNativeCommandUseErrorActionPreference = $true
Set-Location (Resolve-Path (Join-Path $PSScriptRoot ".."))
. "$PSScriptRoot\lib\env.ps1"
Import-ChoiceCraftEnv ".env"
$cluster = if ($env:K3D_CLUSTER_NAME) { $env:K3D_CLUSTER_NAME } else { "choicecraft" }
$port = if ($env:K3D_HTTP_PORT) { $env:K3D_HTTP_PORT } else { "8080" }
$namespace = "vendorlens"

k3d cluster get $cluster | Out-Null
kubectl -n $namespace rollout status deployment/postgres --timeout=120s
kubectl -n $namespace rollout status deployment/vendorlens --timeout=120s
$pvc = kubectl -n $namespace get pvc postgres-data -o jsonpath='{.status.phase}'
if ($pvc -ne "Bound") { throw "PostgreSQL persistent volume is not bound." }
curl.exe --fail --retry 10 --retry-delay 1 "http://localhost:$port/healthz" | Out-Null
curl.exe --fail --retry 10 --retry-delay 1 "http://localhost:$port/readyz" | Out-Null
curl.exe --fail --retry 10 --retry-delay 1 "http://localhost:$port/api/evaluations" | Out-Null
Write-Host "Installation verified at http://localhost:$port"
