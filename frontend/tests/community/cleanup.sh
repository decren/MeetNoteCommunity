#!/bin/sh
# Exercise the exit barrier and path selection with disposable data only.
set -eu
cd "$(dirname "$0")/../.."
root=$(mktemp -d)
mkdir "$root/Mock recordings" "$root/Mock cache" "$root/Mock.app"
sed "s@/usr/bin/defaults delete local.meetnote.community@/usr/bin/true@" src-tauri/src/cleanup.sh > "$root/cleanup.sh"
sleep 2 &
parent=$!
/bin/sh "$root/cleanup.sh" "$parent" uninstall "$root/Mock cache" "$root/Mock.app" &
helper=$!
test -d "$root/Mock cache"
wait "$parent"
wait "$helper"
test ! -e "$root/Mock cache"
test ! -e "$root/Mock.app"
test -d "$root/Mock recordings"
echo 'Exit barrier and cleanup of temporary paths passed'
