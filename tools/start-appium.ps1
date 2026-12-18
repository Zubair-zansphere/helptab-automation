<#
  Boots the emulator (if no device is attached) and starts Appium 4 with the uiautomator2 driver from automation\.appium.
  Typing uses `adb shell input text` (Flutter only fires onChanged for IME input), hence the adb_shell insecure feature.
  Optional environment: ANDROID_HOME (default C:\Android), HELPTAB_AVD (default Pixel_6_API_35).
#>
$ErrorActionPreference = 'Continue'
$root = Resolve-Path (Join-Path (Split-Path -Parent $MyInvocation.MyCommand.Path) '..')
$sdk = if ($env:ANDROID_HOME) { $env:ANDROID_HOME } else { 'C:\Android' }
$avd = if ($env:HELPTAB_AVD) { $env:HELPTAB_AVD } else { 'Pixel_6_API_35' }
$env:ANDROID_HOME = $sdk; $env:ANDROID_SDK_ROOT = $sdk
$env:Path = "$sdk\platform-tools;$sdk\emulator;$env:Path"
$env:APPIUM_HOME = Join-Path $root '.appium'

if (-not ((& adb devices) -match 'emulator-\d+\s+device')) {
  # -gpu host: swiftshader_indirect (software GL, JIT) crashed qemu with 0xc0000005 on this machine (VBS/HVCI on)
  $gpu = if ($env:HELPTAB_EMU_GPU) { $env:HELPTAB_EMU_GPU } else { 'host' }
  Start-Process -FilePath "$sdk\emulator\emulator.exe" -ArgumentList "-avd $avd -no-snapshot-save -no-boot-anim -gpu $gpu" -WindowStyle Minimized
  & adb wait-for-device
  while ((& adb shell getprop sys.boot_completed 2>$null) -ne '1') { Start-Sleep 3 }
  Write-Host '[start-appium] emulator booted'
}
Set-Location $root
& npx appium --port 4723 --allow-insecure uiautomator2:adb_shell
