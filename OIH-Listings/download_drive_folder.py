#!/usr/bin/env python3
"""Downloads every file in a link-shared Google Drive folder to <dest>/ (skips existing, retries).
Usage: python3 download_drive_folder.py <folderId> <dest> [--sub NAME=ID ...]
Reads names/ids from the public embedded folder view, then pulls bytes straight to disk
(nothing passes through any model context)."""
import html, os, re, sys, time, urllib.request, concurrent.futures as cf

UA = {"User-Agent": "Mozilla/5.0"}

def list_folder(folder_id):
    url = f"https://drive.google.com/embeddedfolderview?id={folder_id}#list"
    page = urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=30).read().decode("utf-8", "ignore")
    return [(i, html.unescape(n)) for i, n in re.findall(
        r'<div class="flip-entry" id="entry-([^"]+)".*?<div class="flip-entry-title">([^<]*)</div>', page, flags=re.S)]

def fetch(fid, out, tries=4):
    url = f"https://drive.usercontent.google.com/download?id={fid}&export=download&confirm=t"
    for t in range(tries):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=120) as r:
                head = r.read(4096)
                if head.lstrip()[:15].lower().startswith((b"<!doctype html", b"<html")):
                    raise RuntimeError("got an HTML page instead of the file (quota/permission)")
                with open(out + ".part", "wb") as f:
                    f.write(head)
                    while True:
                        chunk = r.read(1 << 20)
                        if not chunk: break
                        f.write(chunk)
            os.replace(out + ".part", out)
            return True, os.path.getsize(out)
        except Exception as e:
            err = str(e)
            time.sleep(2 + 3 * t)
    return False, err

def main():
    folder, dest = sys.argv[1], sys.argv[2]
    os.makedirs(dest, exist_ok=True)
    jobs = []
    for fid, name in list_folder(folder):
        if "." not in name:  # sub-folder: recurse one level into dest/<name>/
            sub = os.path.join(dest, name)
            os.makedirs(sub, exist_ok=True)
            for sfid, sname in list_folder(fid):
                jobs.append((sfid, os.path.join(sub, sname)))
        else:
            jobs.append((fid, os.path.join(dest, name)))
    print(f"{len(jobs)} files", flush=True)
    todo = [(f, o) for f, o in jobs if not os.path.exists(o) or os.path.getsize(o) == 0]
    print(f"{len(todo)} to download", flush=True)
    bad = 0
    with cf.ThreadPoolExecutor(6) as ex:
        futs = {ex.submit(fetch, f, o): o for f, o in todo}
        for n, fu in enumerate(cf.as_completed(futs), 1):
            ok, info = fu.result()
            if not ok:
                bad += 1
                print("FAIL", futs[fu], info, flush=True)
            elif n % 10 == 0 or n == len(todo):
                print(f"{n}/{len(todo)} done", flush=True)
    print("FAILED:", bad, flush=True)
    sys.exit(1 if bad else 0)

main()
