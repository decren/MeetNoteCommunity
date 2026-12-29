"""Offline segment-level speaker attribution for MeetNote Community."""
import json, subprocess, sys, wave, tempfile
from pathlib import Path
import sherpa_onnx as so
import numpy as np

def classify(audio, segments, model):
    extractor = so.SpeakerEmbeddingExtractor(so.SpeakerEmbeddingExtractorConfig(model=str(model), num_threads=2))
    centers = []
    labels = {}
    with tempfile.TemporaryDirectory() as tmp:
        wav = Path(tmp)/'speech.wav'
        subprocess.run(['ffmpeg','-loglevel','error','-i',str(audio),'-vn','-ar','16000','-ac','1',str(wav)],check=True)
        with wave.open(str(wav)) as f:
            for seg in segments:
                start, end = seg.get('audio_start_time'), seg.get('audio_end_time')
                if start is None or end is None or end-start < 1.2 or start < 0 or start*16000 >= f.getnframes():
                    continue
                f.setpos(int(start*16000))
                x = np.frombuffer(f.readframes(int(min(end-start,8)*16000)),dtype='<i2').astype('float32')/32768
                if len(x)<19200 or np.mean(x*x)<1e-6:
                    continue
                stream = extractor.create_stream()
                stream.accept_waveform(16000,x)
                stream.input_finished()
                if not extractor.is_ready(stream):
                    continue
                v = np.asarray(extractor.compute(stream))
                if not np.isfinite(v).all() or np.linalg.norm(v)<1e-8:
                    continue
                v /= np.linalg.norm(v)
                scores = [float(v @ c) for c in centers]
                if not scores or max(scores)<0.42:
                    index = len(centers)
                    centers.append(v)
                else:
                    index = int(np.argmax(scores))
                    c = centers[index]*4+v
                    centers[index] = c/np.linalg.norm(c)
                labels[str(round(start*1000))] = index+1
    return labels

if __name__ == '__main__':
    folder = Path(sys.argv[1]).expanduser()
    segments = json.loads((folder/'transcripts.json').read_text())['segments']
    labels = classify(folder/'audio.mp4',segments,Path(sys.prefix)/'model.onnx')
    if not labels:
        sys.exit('没有足够的有效语音')
    lines = ['# 逐字稿（说话人由本机估算，需核对）','']
    for s in segments:
        t = s.get('audio_start_time') or 0
        n = labels.get(str(round(t*1000)), '待确认')
        lines.append(f"[{int(t)//60:02}:{int(t)%60:02}] **说话人 {n}** {s['text']}\n")
    (folder/'speakers.json').write_text(json.dumps(labels))
    (folder/'说话人逐字稿.md').write_text('\n'.join(lines))
    print('已标注',len(labels),'段，结果保存在',folder)
