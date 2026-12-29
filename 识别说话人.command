#!/bin/zsh
set -eu
cd "${0:A:h}"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
folder=$(osascript -e 'POSIX path of (choose folder with prompt "选择包含 audio.mp4 和 transcripts.json 的会议目录")')
.speaker-env/bin/python scripts/speakers.py "$folder"
open "$folder"
