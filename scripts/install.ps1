$ErrorActionPreference = "Stop"
if ($PSVersionTable.PSVersion.Major -lt 7) { throw "PowerShell 7 or newer is required." }
$PSNativeCommandUseErrorActionPreference = $true
Set-Location (Resolve-Path (Join-Path $PSScriptRoot ".."))

$required = @("docker", "k3d", "kubectl", "curl.exe")
$missing = @($required | Where-Object { -not (Get-Command $_ -ErrorAction SilentlyContinue) })
if ($missing.Count -gt 0) {
  throw "Missing requirements: $($missing -join ', '). See docs/installation.md."
}
docker info | Out-Null
if (-not (Test-Path ".env")) {
  Copy-Item ".env.example" ".env"
  Write-Host "Created .env from .env.example. Review it to enable OpenAI or change defaults."
}

& "$PSScriptRoot\k3d-up.ps1"
& "$PSScriptRoot\verify-install.ps1"
Write-Host "ChoiceCraft portable installation completed."
