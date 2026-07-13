$allowed = @(
  "K3D_CLUSTER_NAME", "K3D_HTTP_PORT", "POSTGRES_USER", "POSTGRES_PASSWORD",
  "OPENAI_API_KEY", "OPENAI_MODEL_QUALITY", "OPENAI_MODEL_BALANCED", "OPENAI_MODEL_ECONOMY"
)

function Import-ChoiceCraftEnv {
  param([string]$Path = ".env")
  if (-not (Test-Path $Path)) { return }
  Get-Content $Path | ForEach-Object {
    if ($_ -match '^\s*([A-Z0-9_]+)=(.*)$') {
      $name = $Matches[1]
      if ($allowed -notcontains $name) {
        Write-Warning "Ignoring unknown .env key: $name"
        return
      }
      $value = $Matches[2].Trim().Trim('"').Trim("'")
      if (-not [Environment]::GetEnvironmentVariable($name)) {
        [Environment]::SetEnvironmentVariable($name, $value, "Process")
      }
    }
  }
}
