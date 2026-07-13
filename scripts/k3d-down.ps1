$ErrorActionPreference = "Stop"
if ($PSVersionTable.PSVersion.Major -lt 7) { throw "PowerShell 7 or newer is required." }
$PSNativeCommandUseErrorActionPreference = $true
Set-Location (Resolve-Path (Join-Path $PSScriptRoot ".."))
. "$PSScriptRoot\lib\env.ps1"
Import-ChoiceCraftEnv ".env"
$cluster = if ($env:K3D_CLUSTER_NAME) { $env:K3D_CLUSTER_NAME } else { "choicecraft" }
k3d cluster delete $cluster
