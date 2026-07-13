$ErrorActionPreference = "Stop"
if ($PSVersionTable.PSVersion.Major -lt 7) { throw "PowerShell 7 or newer is required." }
$PSNativeCommandUseErrorActionPreference = $true
Set-Location (Resolve-Path (Join-Path $PSScriptRoot ".."))
& "$PSScriptRoot\backup.ps1"
if ($env:SKIP_GIT_PULL -ne "1") {
  $remotes = @(git remote)
  if ($remotes -contains "origin") { git pull --ff-only }
}
& "$PSScriptRoot\k3d-up.ps1"
& "$PSScriptRoot\verify-install.ps1"
Write-Host "ChoiceCraft upgrade completed."
