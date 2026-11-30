#!/usr/bin/env python3
"""Speak one line with Kokoro (the voice of the original NRG Agent ads: af_heart).
Run by render_videos.py through _venv-kokoro/bin/python:  kokoro_tts.py <voice> <speed> <out.wav> < text
<voice> is a Kokoro voice name or a blend "af_heart+af_nova" (equal weights)."""
import sys, os
import soundfile as sf
from kokoro_onnx import Kokoro
HERE = os.path.dirname(os.path.abspath(__file__))
voice, speed, out = sys.argv[1], float(sys.argv[2]), sys.argv[3]
text = sys.stdin.read().strip()
k = Kokoro(os.path.join(HERE, "_models", "kokoro-v1.0.onnx"), os.path.join(HERE, "_models", "voices-v1.0.bin"))
names = voice.split("+")
style = k.get_voice_style(names[0]) if len(names) == 1 else sum(k.get_voice_style(n) for n in names) / len(names)
lang = "en-gb" if names[0].startswith("b") else "en-us"
samples, sr = k.create(text, voice=style, speed=speed, lang=lang)
sf.write(out, samples, sr)
