#!/usr/bin/env python3
"""NAIGES library harvest.

Catalogue (metadata only) or download Narges's own public videos for persona
analysis and transcription.

  python harvest.py catalogue URL [URL ...]      -> writes/updates catalogue.csv (no downloads)
  python harvest.py download  URL [URL ...]      -> downloads audio (m4a) + 720p video into media/
  python harvest.py download --audio-only URL    -> audio only (enough for transcription)

URL can be a channel (https://www.youtube.com/@ottawaidealhomes), a playlist, a single
video, or an Instagram profile/post. Instagram often needs a logged-in cookie
file: pass --cookies cookies.txt (export from the browser) — or prefer the
Instagram data export, which gives original-quality files; drop those into
media/instagram/ and run transcribe.py on them directly.

Uses the yt-dlp Python API. No system ffmpeg needed: audio is fetched as a
ready-made m4a stream and video as a single pre-muxed mp4 stream.
"""
import argparse, csv, datetime as dt, json, os, sys
from pathlib import Path

HERE = Path(__file__).resolve().parent
MEDIA = HERE / "media"
CATALOGUE = HERE / "catalogue.csv"
FIELDS = ["id", "source", "url", "title", "upload_date", "duration_s", "view_count",
          "language", "topic", "setting", "audio_file", "video_file", "transcript", "notes"]


def load_catalogue():
    rows = {}
    if CATALOGUE.exists():
        with open(CATALOGUE, newline="", encoding="utf-8") as f:
            for r in csv.DictReader(f):
                rows[r["id"]] = r
    return rows


def save_catalogue(rows):
    with open(CATALOGUE, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=FIELDS)
        w.writeheader()
        for r in sorted(rows.values(), key=lambda r: r.get("upload_date") or ""):
            w.writerow({k: r.get(k, "") for k in FIELDS})


def js_runtimes():
    """yt-dlp needs a JS runtime for YouTube; use node if present (no deno on this Mac)."""
    import shutil
    node = shutil.which("node") or (os.path.expanduser("~/.local/node/bin/node")
                                     if os.path.exists(os.path.expanduser("~/.local/node/bin/node")) else None)
    return {"node": {"path": node}} if node else {}


def source_of(url):
    if "instagram.com" in url:
        return "instagram"
    if "youtube.com" in url or "youtu.be" in url:
        return "youtube"
    return "other"


def flat_entries(info):
    """Yield video entries from a channel/playlist/single-video info dict."""
    if info is None:
        return
    if info.get("_type") in ("playlist", "multi_video") or "entries" in info:
        for e in info.get("entries") or []:
            yield from flat_entries(e)
    else:
        yield info


def catalogue(urls, cookies=None):
    import yt_dlp
    rows = load_catalogue()
    opts = {"quiet": True, "extract_flat": "in_playlist", "skip_download": True,
            "ignoreerrors": True, "js_runtimes": js_runtimes()}
    if cookies:
        opts["cookiefile"] = cookies
    added = 0
    with yt_dlp.YoutubeDL(opts) as ydl:
        for url in urls:
            info = ydl.extract_info(url, download=False)
            for e in flat_entries(info):
                vid = e.get("id")
                if not vid:
                    continue
                row = rows.get(vid, {"id": vid})
                row.update({
                    "source": source_of(e.get("webpage_url") or e.get("url") or url),
                    "url": e.get("webpage_url") or e.get("url") or "",
                    "title": (e.get("title") or "").strip(),
                    "upload_date": e.get("upload_date") or row.get("upload_date", ""),
                    "duration_s": e.get("duration") or row.get("duration_s", ""),
                    "view_count": e.get("view_count") or row.get("view_count", ""),
                })
                if vid not in rows:
                    added += 1
                rows[vid] = row
    # second pass: flat listings often lack date/duration -> fetch full metadata per video
    full = dict(opts, extract_flat=False)
    with yt_dlp.YoutubeDL(full) as ydl:
        for r in rows.values():
            if r.get("upload_date") and r.get("duration_s"):
                continue
            e = ydl.extract_info(r["url"], download=False) or {}
            r["upload_date"] = e.get("upload_date") or r.get("upload_date", "")
            r["duration_s"] = e.get("duration") or r.get("duration_s", "")
            r["view_count"] = e.get("view_count") or r.get("view_count", "")
            r["language"] = r.get("language") or (e.get("language") or "")
    save_catalogue(rows)
    total_s = sum(float(r["duration_s"] or 0) for r in rows.values())
    print(f"catalogue: {len(rows)} videos ({added} new), {total_s/3600:.1f} h total -> {CATALOGUE}")


def download(urls, audio_only=False, cookies=None):
    import yt_dlp
    rows = load_catalogue()
    MEDIA.mkdir(exist_ok=True)
    base = {"quiet": True, "ignoreerrors": True, "noplaylist": False,
            "outtmpl": str(MEDIA / "%(id)s.%(ext)s"), "js_runtimes": js_runtimes()}
    if cookies:
        base["cookiefile"] = cookies
    audio_opts = dict(base, format="251/ba[ext=webm]/ba[ext=m4a]/ba",
                      extractor_args={"youtube": {"formats": ["missing_pot"]}})  # m4a 403s on older videos; opus works
    video_opts = dict(base, format="best[ext=mp4][height<=720]/best[height<=720]/best")
    for url in urls:
        with yt_dlp.YoutubeDL(audio_opts) as ydl:
            info = ydl.extract_info(url, download=True)
        for e in flat_entries(info):
            vid = e.get("id")
            if not vid:
                continue
            row = rows.get(vid, {"id": vid, "url": e.get("webpage_url", url),
                                 "title": e.get("title", ""), "source": source_of(url),
                                 "upload_date": e.get("upload_date", ""),
                                 "duration_s": e.get("duration", "")})
            f = e.get("requested_downloads", [{}])[0].get("filepath") or e.get("filepath")
            if f:
                row["audio_file"] = os.path.relpath(f, HERE)
            rows[vid] = row
        if not audio_only:
            with yt_dlp.YoutubeDL(video_opts) as ydl:
                info = ydl.extract_info(url, download=True)
            for e in flat_entries(info):
                vid = e.get("id")
                f = e.get("requested_downloads", [{}])[0].get("filepath") or e.get("filepath")
                if vid in rows and f:
                    rows[vid]["video_file"] = os.path.relpath(f, HERE)
    save_catalogue(rows)
    print(f"downloaded into {MEDIA}; catalogue updated")


def instagram(urls):
    """Download public Instagram posts/reels (best mp4) + caption/date into media/instagram/, update catalogue."""
    import yt_dlp, socket, re
    socket.setdefaulttimeout(40)
    rows = load_catalogue()
    (MEDIA / "instagram").mkdir(parents=True, exist_ok=True)
    for u in urls:
        m = re.search(r"instagram\.com/(?:p|reel|reels)/([A-Za-z0-9_-]+)", u)
        sc = m.group(1) if m else None
        if not sc:
            print("skip (not a post url):", u); continue
        if sc in rows and rows[sc].get("video_file") and (HERE / rows[sc]["video_file"]).exists():
            print("have", sc); continue
        info, f = {}, None
        for attempt in range(3):
            try:
                with yt_dlp.YoutubeDL({"quiet": True, "no_warnings": True, "format": "best", "socket_timeout": 40,
                                       "outtmpl": str(MEDIA / "instagram" / "%(id)s.%(ext)s")}) as y:
                    info = y.extract_info(u, download=True)
                f = info.get("requested_downloads", [{}])[0].get("filepath")
                break
            except Exception as e:
                print(f"  attempt {attempt+1} failed:", str(e).splitlines()[0][:100])
        if not f:
            print("FAIL", sc); continue
        dur = ""
        try:
            import av
            c = av.open(f); dur = round(float(c.duration) / av.time_base, 1); c.close()
        except Exception:
            pass
        r = rows.get(sc, {"id": sc})
        r.update({"source": "instagram", "url": u, "title": (info.get("description") or "").replace("\n", " ")[:120],
                  "upload_date": info.get("upload_date") or "", "duration_s": dur,
                  "view_count": info.get("view_count") or info.get("like_count") or "",
                  "video_file": os.path.relpath(f, HERE)})
        rows[sc] = r
        print("OK", sc, r["upload_date"], dur, "s |", r["title"][:70])
    save_catalogue(rows)


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("mode", choices=["catalogue", "download", "instagram"])
    ap.add_argument("urls", nargs="+")
    ap.add_argument("--audio-only", action="store_true")
    ap.add_argument("--cookies")
    a = ap.parse_args()
    if a.mode == "catalogue":
        catalogue(a.urls, a.cookies)
    elif a.mode == "instagram":
        instagram(a.urls)
    else:
        download(a.urls, a.audio_only, a.cookies)
