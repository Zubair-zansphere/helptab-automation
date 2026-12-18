<#
  Runs Playwright with the Android SDK on PATH (AndroidDevice shells out to adb) and tees the output to a log.
  Usage: powershell -ExecutionPolicy Bypass -File tools\run-tests.ps1 tests/customer/booking --project=helptab-customer-android
  Log: $HELPTAB_INFRA\logs\run-<timestamp>.log (default ~\helptab-infra\logs)
#>
$ErrorActionPreference = 'Continue'
$root = Resolve-Path (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) '..')
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { 'C:\Android' }
$env:ANDROID_HOME = $sdk; $env:Path = "$sdk\platform-tools;$env:Path"
$I = if ($env:HELPTAB_INFRA) { $env:HELPTAB_INFRA } else { Join-Path $env:USERPROFILE 'helptab-infra' }
$log = Join-Path $I ("logs\run-{0:yyyyMMdd-HHmmss}.log" -f (Get-Date))
Set-Location $root
Write-Host "[run-tests] log: $log"
# node + the CLI script directly: npx.ps1 drops splatted @args (the whole suite would run) and npx.cmd sends them
# through cmd.exe, which treats a '|' in a -g pattern as a pipe
& node (Join-Path $root 'node_modules\@playwright\test\cli.js') test @args 2>&1 | ForEach-Object { "$_" } | Tee-Object -Variable lines
$code = $LASTEXITCODE
# Windows PowerShell's Tee-Object has no -Encoding (it writes UTF-16); write the log as UTF-8 explicitly
[IO.File]::WriteAllLines($log, [string[]]$lines, (New-Object Text.UTF8Encoding $false))
Write-Host "[run-tests] done, exit $code"
exit $code
