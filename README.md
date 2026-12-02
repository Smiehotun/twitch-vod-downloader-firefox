# Twitch VOD Downloader for Firefox

Port of the Twitch VOD Downloader extension to Firefox (and Gecko-based browsers like Floorp, LibreWolf, and Zen) with fixes and enhancements.

## What's New (v1.0)
- **In-Page Local Downloader** — download full VODs or trimmed clips directly on the page without redirects (6-way parallel fetching + fMP4 fix), while keeping `voddownloader.com` as a secondary option.
- **Enhanced Hidden VOD Recovery** — multi-wave CDN scanner (`api.vodvod.top`, CloudFront + Twitch VOD origins, renamed channels, timezone offset, Wave 5 raw-chunk reconstruction) + Background Hidden VOD Radar with live previews.
- **Smart URL & Clip Recovery** — paste Twitch Clip URLs (including deleted-VOD clips), `twitch.tv/videos/<id>`, SullyGnome, or TwitchTracker links.
- **Audio, Chat & Speed** — smart fMP4 auto-unmute, archived chat replay for hidden VODs (`robotty.de`), passive local live loggers (Twitch & Kick), and 2-phase HEAD-first quality detection.
- **UI & Player Polish** — refined cinema player & scrubber, responsive navbar button tracking, and clean popup alignment.

## Installation

### Option 1 — Permanent install (Floorp, LibreWolf, Zen, Firefox Developer / Nightly / ESR)
1. Open `about:config` and set `xpinstall.signatures.required` to `false`.
2. Download `twitch-vod-downloader-firefox-v1.0.xpi` from **Releases** (or `dist/`).
3. Drag and drop the `.xpi` file into the browser window (or open `about:addons` → gear icon → **Install Add-on From File…**) and confirm.

### Option 2 — Temporary install (Standard Firefox)
1. Download or clone this repository.
2. Open `about:debugging#/runtime/this-firefox`.
3. Click **Load Temporary Add-on…** and select `extension/manifest.json`.

### Building `.xpi` from source
```bash
python build_xpi.py
```
