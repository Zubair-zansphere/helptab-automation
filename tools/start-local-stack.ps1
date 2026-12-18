<#
  Starts the local HelpTab test stack on Windows: Postgres (PostGIS) + Redis in WSL2, Razorpay mock, backend
  (NODE_ENV=development). Windows port of tools/start-local-stack.sh. Idempotent: running pieces are reused.

  Postgres 16 + PostGIS 3 and Redis run in the WSL2 distro "helptab-db" (one-time setup:
  wsl -d helptab-db -u root -- bash /mnt/c/.../automation/tools/wsl-setup-db.sh). systemd starts both when the
  distro boots; a hidden `sleep infinity` keeps the distro running. Native Windows Postgres is not used on this
  machine: Application Control blocks unsigned builds and PostGIS has no Windows conda package.

  Optional environment: HELPTAB_WSL_DISTRO (default helptab-db), HELPTAB_INFRA (logs; default ~\helptab-infra),
  HELPTAB_BACKEND_DIR (default ..\..\fixhub-backend\apps\backend). The backend reads apps\backend\.env
  (copy of backend.env.local).
  -Init       run prisma migrate deploy + seed before starting.
  -NoBackend  bring up everything except the backend (e.g. to migrate only).
#>
param([switch]$Init, [switch]$NoBackend)
$ErrorActionPreference = 'Stop'
$here = Split-Path -Parent $MyInvocation.MyCommand.Path
$I = if ($env:HELPTAB_INFRA) { $env:HELPTAB_INFRA } else { Join-Path $env:USERPROFILE 'helptab-infra' }
$B = if ($env:HELPTAB_BACKEND_DIR) { $env:HELPTAB_BACKEND_DIR } else { Resolve-Path (Join-Path $here '..\..\fixhub-backend\apps\backend') }
$distro = if ($env:HELPTAB_WSL_DISTRO) { $env:HELPTAB_WSL_DISTRO } else { 'helptab-db' }
$logs = Join-Path $I 'logs'
New-Item -ItemType Directory -Force $logs | Out-Null

function Test-Port([int]$port) { try { $c = New-Object Net.Sockets.TcpClient; $c.Connect('127.0.0.1', $port); $c.Close(); $true } catch { $false } }

# ── Postgres + Redis (WSL2) ──
# Always start a keep-alive owned by this (long-lived) terminal: one started from a short-lived shell dies with it,
# and WSL then stops the distro, taking Postgres and Redis down mid-run. Extra sleepers are harmless.
Start-Process -WindowStyle Hidden -FilePath 'C:\Program Files\WSL\wsl.exe' -ArgumentList "-d $distro -u root -- sleep infinity"
if (-not ((Test-Port 5432) -and (Test-Port 6379))) {
  $deadline = (Get-Date).AddSeconds(120)
  while (-not ((Test-Port 5432) -and (Test-Port 6379))) {
    if ((Get-Date) -gt $deadline) { throw "Postgres/Redis in WSL distro $distro did not come up on 5432/6379 within 120 s" }
    Start-Sleep 2
  }
}

# ── Razorpay mock ──
if (-not (Test-Port 4010)) {
  Start-Process -WindowStyle Hidden -FilePath node -ArgumentList "`"$here\razorpay-mock\server.mjs`"" `
    -RedirectStandardOutput (Join-Path $logs 'razorpay-mock.log') -RedirectStandardError (Join-Path $logs 'razorpay-mock.err.log')
}

Push-Location $B
# native tools write warnings to stderr; PowerShell 5.1 would turn those into terminating errors under Stop
$ErrorActionPreference = 'Continue'
# export apps\backend\.env into this process (as the zsh script's `set -a; source backend.env`)
Get-Content (Join-Path $B '.env') | Where-Object { $_ -match '^\s*[A-Za-z_][A-Za-z0-9_]*=' } | ForEach-Object {
  $k, $v = $_ -split '=', 2; Set-Item -Path "Env:$($k.Trim())" -Value $v.Trim().Trim('"')
}
$env:Path = "$(Join-Path $B 'node_modules\.bin');$env:Path" # prisma db seed spawns ts-node by name
try {
  if ($Init) {
    & .\node_modules\.bin\prisma.cmd migrate deploy | Out-Host
    if ($LASTEXITCODE) { throw 'prisma migrate deploy failed' }
    & .\node_modules\.bin\prisma.cmd db seed | Out-Host
    if ($LASTEXITCODE) { throw 'prisma db seed failed' }
  }
  if ($NoBackend) { return }
  $env:RAZORPAY_MOCK_URL = 'http://localhost:4010'
  # forward slashes: NODE_OPTIONS parsing treats backslashes as escapes
  $env:NODE_OPTIONS = "--require `"$(("$here\razorpay-mock\preload.cjs") -replace '\\', '/')`""
  & .\node_modules\.bin\nest.cmd start
} finally { Pop-Location }
