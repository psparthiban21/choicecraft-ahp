$ErrorActionPreference = "Stop"
$failed = $false
Get-ChildItem -Path $PSScriptRoot -Filter "*.ps1" | ForEach-Object {
  $tokens = $null
  $errors = $null
  [void][System.Management.Automation.Language.Parser]::ParseFile(
    $_.FullName,
    [ref]$tokens,
    [ref]$errors
  )
  foreach ($parseError in $errors) {
    Write-Error "$($_.Name): $($parseError.Message)"
    $failed = $true
  }
}
if ($failed) { throw "PowerShell syntax validation failed." }
Write-Host "PowerShell syntax validation passed."
