#!/bin/bash
# Runs a PowerShell script (stdin or $1 file) on the Windows host "omen" over SSH, avoiding cmd.exe quoting.
script="\$ProgressPreference='SilentlyContinue'
$( [ -n "$1" ] && cat "$1" || cat )"
enc=$(printf '%s' "$script" | iconv -f UTF-8 -t UTF-16LE | base64 | tr -d '\n')
exec ssh -o BatchMode=yes -o ConnectTimeout=10 "${OMEN_HOST:-omen}" "powershell -NoProfile -NonInteractive -ExecutionPolicy Bypass -EncodedCommand $enc"
