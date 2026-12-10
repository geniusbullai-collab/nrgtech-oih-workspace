#!/usr/bin/env python3
"""Voice-over for a demo video (any plan). Reads <folder>/narration.json, speaks each cue with Kokoro (af_heart, the voice of
the NRGTech ads, through NRGTech-Google-Ads/video/kokoro_tts.py and its venv), checks every line fits its slot (scene
durations parsed from <folder>/index.html), assembles narration.wav, and with --mux writes <out>.mp4 = <out>-silent.mp4 + voice.
  python3 demo-video-kit/make_voice.py <folder>            # synth (cached in <folder>/_voice/), check, build narration.wav
  python3 demo-video-kit/make_voice.py <folder> --mux      # also mux (loudness -16 LUFS); <out> comes from config.json
"""
import json, os, re, sys, subprocess, hashlib, wave, struct
KIT = os.path.dirname(os.path.abspath(__file__))
HERE = os.path.abspath(sys.argv[1])
cfgp = json.load(open(os.path.join(HERE, "config.json")))
OUT = cfgp["out"]
ADS = os.path.join(KIT, "..", "..", "NRGTech-Google-Ads", "video")
PY = os.path.join(ADS, "_venv-kokoro", "bin", "python")
TTS = os.path.join(ADS, "kokoro_tts.py")
cfg = json.load(open(os.path.join(HERE, "narration.json")))
html = open(os.path.join(HERE, "index.html")).read()
scenes = [(m.group(1), int(m.group(2))) for m in re.finditer(r'scene\("(\w+)",\s*(\d+),', html)]
start = {}; acc = 0
for sid, dur in scenes: start[sid] = (acc, dur); acc += dur
total = acc
os.makedirs(os.path.join(HERE, "_voice"), exist_ok=True)

def read_wav(p):
    w = wave.open(p); n = w.getnframes(); sr = w.getframerate(); data = w.readframes(n); w.close()
    assert w.getnchannels() == 1 and w.getsampwidth() == 2, p
    return sr, data

cues = []
for c in cfg["cues"]:
    key = hashlib.sha1((cfg["voice"] + str(cfg["speed"]) + c["text"]).encode()).hexdigest()[:12]
    wav = os.path.join(HERE, "_voice", key + ".wav")
    if not os.path.exists(wav):
        subprocess.run([PY, TTS, cfg["voice"], str(cfg["speed"]), wav], input=c["text"].encode(), check=True)
    sr, data = read_wav(wav)
    assert c["scene"] in start, "unknown scene " + c["scene"]
    s0, dur = start[c["scene"]]
    cues.append({"abs": s0 + c["at"], "end": s0 + c["at"] + len(data) / 2 / sr * 1000, "scene_end": s0 + dur, "sr": sr, "data": data, "text": c["text"], "scene": c["scene"], "at": c["at"]})

ok = True
for i, c in enumerate(cues):
    nxt = cues[i + 1]["abs"] if i + 1 < len(cues) else total
    limit = min(nxt - 400, c["scene_end"] - 300)
    secs = (c["end"] - c["abs"]) / 1000
    flag = "" if c["end"] <= limit else "  <-- OVER by %.1f s" % ((c["end"] - limit) / 1000)
    if flag: ok = False
    print("%-8s %6.1fs  %5.1fs  slot %5.1fs%s" % (c["scene"], c["abs"] / 1000, secs, (limit - c["abs"]) / 1000, flag))
print("video %.1f s, %d cues, speech %.1f s" % (total / 1000, len(cues), sum((c["end"] - c["abs"]) for c in cues) / 1000))
if not ok: print("Some lines do not fit: shorten them or lengthen the scene."); sys.exit(1)

sr = cues[0]["sr"]
out = bytearray(b"\x00\x00" * int(total / 1000 * sr))
for c in cues:
    off = int(c["abs"] / 1000 * sr) * 2
    out[off:off + len(c["data"])] = c["data"]
samples = struct.unpack("<%dh" % (len(out) // 2), bytes(out)); peak = max(1, max(abs(s) for s in samples))
gain = min(4.0, 0.89 * 32767 / peak)
samples = [max(-32768, min(32767, int(s * gain))) for s in samples]
w = wave.open(os.path.join(HERE, "narration.wav"), "wb"); w.setnchannels(1); w.setsampwidth(2); w.setframerate(sr); w.writeframes(struct.pack("<%dh" % len(samples), *samples)); w.close()
print("narration.wav written (gain %.2f)" % gain)
if "--mux" in sys.argv:
    ff = subprocess.run(["python3", "-c", "import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())"], capture_output=True, text=True).stdout.strip()
    src = os.path.join(HERE, OUT + "-silent.mp4"); dst = os.path.join(HERE, OUT + ".mp4")
    subprocess.run([ff, "-y", "-loglevel", "error", "-i", src, "-i", os.path.join(HERE, "narration.wav"), "-map", "0:v", "-map", "1:a", "-c:v", "copy", "-af", "loudnorm=I=-16:TP=-1.5:LRA=11", "-ar", "48000", "-c:a", "aac", "-b:a", "160k", "-shortest", "-movflags", "+faststart", dst], check=True)
    print("wrote", dst)
