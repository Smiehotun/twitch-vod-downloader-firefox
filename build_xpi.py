import json
import os
import zipfile

ROOT = os.path.dirname(os.path.abspath(__file__))
EXT_DIR = os.path.join(ROOT, "extension")
DIST_DIR = os.path.join(ROOT, "dist")


def main():
    with open(os.path.join(EXT_DIR, "manifest.json"), "r", encoding="utf-8") as f:
        manifest = json.load(f)
    version = manifest.get("version", "1.0")
    os.makedirs(DIST_DIR, exist_ok=True)
    out_xpi = os.path.join(DIST_DIR, f"twitch-vod-downloader-firefox-v{version}.xpi")
    if os.path.exists(out_xpi):
        os.remove(out_xpi)

    count = 0
    with zipfile.ZipFile(out_xpi, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=9) as zf:
        for base, dirs, files in os.walk(EXT_DIR):
            dirs.sort()
            files.sort()
            for fn in files:
                full = os.path.join(base, fn)
                rel = os.path.relpath(full, EXT_DIR).replace("\\", "/")
                zf.write(full, rel)
                count += 1

    with zipfile.ZipFile(out_xpi, "r") as zf:
        bad = zf.testzip()
        assert bad is None, f"Corrupt ZIP entry: {bad}"
        assert "manifest.json" in zf.namelist(), "manifest.json missing at root"

    print(f"Built {out_xpi} ({count} files, {os.path.getsize(out_xpi):,} bytes)")


if __name__ == "__main__":
    main()
