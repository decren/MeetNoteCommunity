#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
version=$(sed -n 's/^version = "\(.*\)"/\1/p' frontend/src-tauri/Cargo.toml |head -1)
app='MeetNote Community.app'
staging=$(mktemp -d "$PWD/target/team.XXXXXX")
ditto "target/release/bundle/macos/$app" "$staging/$app"
p="$staging/$app/Contents"
cp target/release/meetily "$p/MacOS/meetily"
install -m 755 target/portable/ffmpeg-8.0.1/ffmpeg "$p/MacOS/ffmpeg"
mkdir -p "$p/Resources/Licenses"
cp LICENSE.md target/portable/ffmpeg-8.0.1/COPYING.LGPLv2.1 target/portable/ffmpeg-8.0.1.tar.xz scripts/build-portable-ffmpeg.sh "$p/Resources/Licenses/"
for key in CFBundleShortVersionString CFBundleVersion; do /usr/libexec/PlistBuddy -c "Set :$key $version" "$p/Info.plist"; done
bash scripts/build-uninstaller.sh
for bin in "$p"/MacOS/* "target/Uninstall MeetNote.app/Contents/MacOS/Uninstall"; do
  otool -L "$bin" | awk 'NR>1 && $1 !~ /^\/(System\/Library|usr\/lib)\// {print; bad=1} END{exit bad}'
  codesign --force --sign - "$bin"
done
codesign --force --sign - "target/Uninstall MeetNote.app"
codesign --force --sign - --entitlements frontend/src-tauri/entitlements.plist "$staging/$app"
codesign --verify --deep --strict "$staging/$app"
dmg="target/release/bundle/dmg/MeetNote-Community-$version-arm64.dmg"
mkdir -p "$(dirname "$dmg")"
target/dmg-env/bin/dmgbuild -s scripts/community-dmg.py -D "app=$staging/$app" "MeetNote Community $version" "$dmg"
hdiutil verify "$dmg" >/dev/null
hdiutil attach -nobrowse "$dmg"
