$ErrorActionPreference = "Stop"
if ($PSVersionTable.PSVersion.Major -lt 7) { throw "PowerShell 7 or newer is required." }
$PSNativeCommandUseErrorActionPreference = $true
Set-Location (Resolve-Path (Join-Path $PSScriptRoot ".."))
. "$PSScriptRoot\lib\env.ps1"
Import-ChoiceCraftEnv ".env"

$cluster = if ($env:K3D_CLUSTER_NAME) { $env:K3D_CLUSTER_NAME } else { "choicecraft" }
$port = if ($env:K3D_HTTP_PORT) { $env:K3D_HTTP_PORT } else { "8080" }
$namespace = "vendorlens"
$pgUser = if ($env:POSTGRES_USER) { $env:POSTGRES_USER } else { "ahp" }
$pgPassword = if ($env:POSTGRES_PASSWORD) { $env:POSTGRES_PASSWORD } else { "ahp-local-only" }
if ($pgUser -notmatch '^[A-Za-z0-9._-]+$' -or $pgPassword -notmatch '^[A-Za-z0-9._-]+$') {
  throw "POSTGRES_USER and POSTGRES_PASSWORD may contain letters, numbers, dot, underscore and hyphen only."
}

$clusters = k3d cluster list --no-headers
if ($clusters -notmatch "(?m)^$([regex]::Escape($cluster))\s") {
  k3d cluster create $cluster --servers 1 --agents 0 --port "${port}:80@loadbalancer" --k3s-arg "--disable=metrics-server@server:0" --wait
}
kubectl apply -f k8s/namespace.yaml

$existingKey = ""
$secrets = kubectl -n $namespace get secrets -o name
if ($secrets -contains "secret/vendorlens-secrets" -and -not $env:OPENAI_API_KEY) {
  $encoded = kubectl -n $namespace get secret vendorlens-secrets -o jsonpath='{.data.openai-api-key}'
  if ($encoded) { $existingKey = [Text.Encoding]::UTF8.GetString([Convert]::FromBase64String($encoded)) }
}
$apiKey = if ($env:OPENAI_API_KEY) { $env:OPENAI_API_KEY } else { $existingKey }

docker build -t choicecraft-ahp:local .
k3d image import choicecraft-ahp:local --cluster $cluster
kubectl -n $namespace create secret generic vendorlens-secrets `
  --from-literal="postgres-user=$pgUser" `
  --from-literal="postgres-password=$pgPassword" `
  --from-literal="database-url=postgres://${pgUser}:${pgPassword}@postgres:5432/ahp" `
  --from-literal="openai-api-key=$apiKey" `
  --dry-run=client -o yaml | kubectl apply -f -
kubectl apply -k k8s
kubectl -n $namespace set env deployment/vendorlens `
  "OPENAI_MODEL_QUALITY=$($env:OPENAI_MODEL_QUALITY ?? 'gpt-5.6')" `
  "OPENAI_MODEL_BALANCED=$($env:OPENAI_MODEL_BALANCED ?? 'gpt-5.6-terra')" `
  "OPENAI_MODEL_ECONOMY=$($env:OPENAI_MODEL_ECONOMY ?? 'gpt-5.6-luna')"
kubectl -n $namespace rollout restart deployment/vendorlens
kubectl -n $namespace rollout status deployment/postgres --timeout=180s
kubectl -n $namespace rollout status deployment/vendorlens --timeout=180s
Write-Host "ChoiceCraft is ready at http://localhost:$port"
