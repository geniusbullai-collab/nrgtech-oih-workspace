#!/usr/bin/env python3
"""NAIGES transcription: Whisper (faster-whisper, CPU int8, no system ffmpeg).

  python transcribe.py                    -> every media file in catalogue.csv not yet transcribed
  python transcribe.py path/to/file.m4a   -> one file (any audio/video; also her own exports)
  python transcribe.py --model medium     -> faster, slightly less accurate (default large-v3)

Writes transcripts/<id>.txt, .srt and .json (segments with language + timing) and
fills the catalogue's language/transcript columns. Language is auto-detected per
file; Farsi/English code-switching inside a file is kept as spoken.
"""
import argparse, csv, json, sys, time
from pathlib import Path

HERE = Path(__file__).resolve().parent
TRANSCRIPTS = HERE / "transcripts"
CATALOGUE = HERE / "catalogue.csv"
sys.path.insert(0, str(HERE))
from harvest import load_catalogue, save_catalogue  # noqa: E402


def fmt_ts(s):
    h, rem = divmod(s, 3600); m, s = divmod(rem, 60)
    return f"{int(h):02d}:{int(m):02d}:{s:06.3f}".replace(".", ",")


def transcribe_file(model, path: Path, out_stem: str):
    TRANSCRIPTS.mkdir(exist_ok=True)
    t0 = time.time()
    segments, info = model.transcribe(str(path), beam_size=5, vad_filter=True,
                                      condition_on_previous_text=False)
    segs = [{"start": round(s.start, 2), "end": round(s.end, 2), "text": s.text.strip()}
            for s in segments]
    txt = "\n".join(s["text"] for s in segs)
    (TRANSCRIPTS / f"{out_stem}.txt").write_text(txt, encoding="utf-8")
    with open(TRANSCRIPTS / f"{out_stem}.srt", "w", encoding="utf-8") as f:
        for i, s in enumerate(segs, 1):
            f.write(f"{i}\n{fmt_ts(s['start'])} --> {fmt_ts(s['end'])}\n{s['text']}\n\n")
    meta = {"file": str(path), "language": info.language,
            "language_probability": round(info.language_probability, 3),
            "duration_s": round(info.duration, 1), "segments": segs,
            "wall_s": round(time.time() - t0, 1)}
    (TRANSCRIPTS / f"{out_stem}.json").write_text(json.dumps(meta, ensure_ascii=False, indent=1),
                                                  encoding="utf-8")
    print(f"{out_stem}: {info.language} ({info.language_probability:.2f}) "
          f"{info.duration/60:.1f} min in {meta['wall_s']} s")
    return info.language


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="*")
    ap.add_argument("--model", default="large-v3-turbo")  # large-v3 swaps on an 8 GB Mac
    ap.add_argument("--compute", default="int8")
    a = ap.parse_args()
    from faster_whisper import WhisperModel
    model = WhisperModel(a.model, device="cpu", compute_type=a.compute)
    if a.files:
        for f in a.files:
            p = Path(f)
            transcribe_file(model, p, p.stem)
        return
    rows = load_catalogue()
    todo = [r for r in rows.values() if (r.get("audio_file") or r.get("video_file")) and not r.get("transcript")]
    print(f"{len(todo)} files to transcribe")
    for r in todo:
        p = HERE / (r.get("audio_file") or r.get("video_file"))
        if not p.exists():
            print("missing", p); continue
        lang = transcribe_file(model, p, r["id"])
        r["language"] = lang
        r["transcript"] = f"transcripts/{r['id']}.txt"
        save_catalogue(rows)


if __name__ == "__main__":
    main()
