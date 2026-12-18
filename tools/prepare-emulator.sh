#!/usr/bin/env bash
# Prepares an Android emulator for the HelpTab customer suite. Idempotent; safe to re-run.
#  - disables stock apps the suite never uses (frees RAM, prevents their ANR dialogs covering the app)
#  - hides system error dialogs and turns off animations (stable, faster UI automation)
#  - resets Wi-Fi and verifies the backend is reachable from the device (headless boots can come up
#    with a dead route to 10.0.2.2 — the app then shows "Failed to send OTP")
set -euo pipefail
SERIAL=${ANDROID_UDID:-emulator-5554}
BACKEND_HOST=${BACKEND_DEVICE_HOST:-10.0.2.2}
BACKEND_PORT=${BACKEND_PORT:-3000}
adb() { command adb -s "$SERIAL" "$@"; }

adb wait-for-device
until [ "$(adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = "1" ]; do sleep 2; done

for p in com.google.android.apps.messaging com.google.android.youtube com.google.android.apps.youtube.music \
         com.google.android.apps.photos com.google.android.apps.maps com.google.android.gm com.google.android.apps.docs \
         com.google.android.apps.wellbeing com.android.chrome com.google.android.calendar com.google.android.apps.restore \
         com.google.android.apps.safetyhub; do
  adb shell pm disable-user --user 0 "$p" >/dev/null 2>&1 || true
done
adb shell settings put global hide_error_dialogs 1
for k in window_animation_scale transition_animation_scale animator_duration_scale; do adb shell settings put global $k 0; done
adb shell settings put system font_scale 1.0
# no soft keyboard while a hardware keyboard is present (AVD hw.keyboard=yes): hideKeyboard() would otherwise send
# Back, which on API 35 closes the Flutter app. `input text` still goes through the IME, so onChanged fires.
adb shell settings put secure show_ime_with_hard_keyboard 0
adb shell cmd uimode night no >/dev/null
adb shell cmd location set-location-enabled true || true

adb root >/dev/null 2>&1 || true; sleep 2; adb wait-for-device
reachable() { adb shell "nc -z -w 3 $BACKEND_HOST $BACKEND_PORT" >/dev/null 2>&1; }
for attempt in 1 2 3; do
  if reachable; then echo "[prepare-emulator] backend $BACKEND_HOST:$BACKEND_PORT reachable"; exit 0; fi
  echo "[prepare-emulator] backend unreachable (attempt $attempt) — resetting Wi-Fi"
  adb shell svc wifi disable; sleep 3; adb shell svc wifi enable; sleep 8
done
echo "[prepare-emulator] ERROR: backend not reachable from $SERIAL" >&2; exit 1
