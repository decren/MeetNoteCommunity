#!/bin/bash
set -euo pipefail
export PATH="$PATH:$HOME/.cargo/bin"
cd "$(dirname "$0")/.."
[[ "$(uname -sm)" == "Darwin arm64" ]] || { echo "请使用 Apple Silicon Mac 原生终端"; exit 1; }
if ! xcodebuild -version >/dev/null 2>&1; then
  echo "请安装完整 Xcode 并在 Xcode 设置中选择命令行工具版本。用 xcodebuild -version 确认后重试。"
  exit 1
fi
for tool in cargo rustc node pnpm cmake; do
  command -v "$tool" >/dev/null || { echo "缺少 ${tool}，请查看 README"; exit 1; }
done
export CARGO_TARGET_DIR="$PWD/target"
export CARGO_PROFILE_DEV_DEBUG=0 CARGO_INCREMENTAL=0
host=$(rustc -vV | awk '/^host:/ {print $2}')
[[ "$host" == aarch64-apple-darwin ]] || exit 1
(cd frontend && pnpm install --frozen-lockfile)
mkdir -p frontend/src-tauri/binaries
bin=frontend/src-tauri/binaries
ff=target/portable/ffmpeg-8.0.1/ffmpeg
if [[ ! -x "$ff" ]]; then bash scripts/build-portable-ffmpeg.sh; fi
install -m755 "$ff" "$bin/ffmpeg-$host"
CMAKE_PROJECT_INCLUDE="$PWD/scripts/local-llama.cmake" cargo build --target-dir target/helper-build --release --locked -p llama-helper
install -m755 target/helper-build/release/llama-helper "$bin/llama-helper-$host"
(cd frontend && pnpm exec tauri build --bundles app -- --locked)
if [[ ${MN_HEADLESS:-0} != 1 ]]; then open -R "target/release/bundle/macos/MeetNote Community.app"; fi
