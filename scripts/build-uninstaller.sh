#!/bin/bash
set -eu
cd "$(dirname "$0")/.."
out='target/Uninstall MeetNote.app/Contents'
mkdir -p "$out/MacOS"
cat >"$out/Info.plist" <<'PLIST'
<?xml version="1.0" encoding="UTF-8"?>
<plist version="1.0"><dict>
<key>CFBundleIdentifier</key><string>local.meetnote.uninstaller</string>
<key>CFBundleName</key><string>Uninstall MeetNote</string>
<key>CFBundlePackageType</key><string>APPL</string>
<key>CFBundleExecutable</key><string>Uninstall</string>
<key>CFBundleVersion</key><string>1</string>
<key>LSMinimumSystemVersion</key><string>14.2</string>
</dict></plist>
PLIST
xcrun clang -fobjc-arc -arch arm64 -mmacosx-version-min=14.2 -framework Cocoa -framework Security scripts/Uninstall.m -o "$out/MacOS/Uninstall"
codesign --force --sign - "$out/.."
"$out/MacOS/Uninstall" --self-test
