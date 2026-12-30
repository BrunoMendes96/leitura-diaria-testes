#!/usr/bin/env bash
adb wait-for-device; adb install -r app-teste/app.apk >/dev/null || exit 1
adb shell settings put system font_scale "$FONT"; [ "$DARK" = 1 ] && adb shell cmd uimode night yes; [ -n "$LOC" ] && adb shell cmd locale set-app-locales pt.bruno.leituradiaria.teste --locales "$LOC"
adb shell settings put global hide_error_dialogs 1; sleep 20; timeout 1100 node guiao/teste.mjs || echo "guiao parou"
