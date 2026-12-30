#!/bin/bash
set -euo pipefail
vol="/Volumes/MeetNote Community ${1:-0.7.1}"
app="$vol/MeetNote Community.app"
bin="$app/Contents/MacOS"
tmp=$(mktemp -d)
model="$HOME/Library/Application Support/local.meetnote.community/models/summary/Qwen3.5-2B-Q4_K_M.gguf"
for a in "$vol"/*.app; do codesign --verify --deep --strict "$a"; done
for exe in "$bin"/* "$vol/Uninstall MeetNote.app/Contents/MacOS/Uninstall"; do
  otool -L "$exe" | awk 'NR>1 && $1 !~ /^\/(System\/Library|usr\/lib)\// {print; bad=1} END{exit bad}'
done
cd "$tmp"
export PATH=/usr/bin:/bin HOME="$tmp"
"$vol/Uninstall MeetNote.app/Contents/MacOS/Uninstall" --self-test
python3 -c 'import math,struct,sys;sys.stdout.buffer.write(b"".join(struct.pack("<f",0.15*math.sin(2*math.pi*440*i/48000)) for i in range(96000)))' | "$bin/ffmpeg" -v error -f f32le -ar 48000 -ac 1 -i pipe:0 -c:a aac -b:a 192k -profile:a aac_low -movflags +faststart -f mp4 audio.mp4
"$bin/ffmpeg" -v error -i audio.mp4 -ar 16000 -ac 1 -f s16le out.pcm
python3 -c 'import os; n=os.stat("out.pcm").st_size;print("PCM bytes",n);assert 63000<=n<=66000'
if [[ ! -f "$model" ]]; then
  printf '%s\n' '{"type":"ping"}' '{"type":"shutdown"}' | "$bin/llama-helper" | grep -i pong
  exit 0
fi
python3 - "$bin/llama-helper" "$model" <<'PY'
import json,subprocess,sys
req=[dict(type='ping'),dict(type='generate',model_path=sys.argv[2],prompt='请用一句中文概括：小王周五前提交测试报告。',max_tokens=90,context_size=2048),dict(type='shutdown')]
r=subprocess.run([sys.argv[1]],input=''.join(json.dumps(q)+'\n' for q in req),text=True,capture_output=True,timeout=100)
print(r.stdout[:400],r.stderr[-250:])
assert r.returncode==0 and any(json.loads(s).get('text') for s in r.stdout.splitlines() if s.startswith('{'))
PY
