# MorningCanvas — Minimalist New-Tab Focus Dashboard

> Turns every New Tab into a serene, sub-30ms offline focus space with your Top 3 priorities, clock, quick dock, and 60s breathing orb.

**Manifest V3 (`v1.0.0`)** · Local-First · Zero Login · Zero Tracking

![MorningCanvas Preview](docs/preview.png)

## Overview
Serene offline New Tab dashboard with Top 3 daily priorities, speed-dial dock, and breathing reset. Built using `New Tab Page Override` with `chrome.storage.local` persistence and zero external dependencies.

## Features
- Sub-30ms offline New Tab override with 6 curated CSS ambient themes (with theme toast) & 12h/24h live clock
- Quick web search & URL bar with Google / DuckDuckGo selector
- Top 3 Daily Priorities with local-date automatic morning carry-over banner, inline editing, and Clear Done / Clear All controls
- Quick-Launch Dock with custom emoji icons, 1-9 single-key speed-dial shortcuts, and Restore Dock button
- Built-in 60-second 4-4-4-4 Box Breathing calm reset orb with completion chime
- Multi-tab synced slide-out persistent local scratchpad with Clear button

## Reset & Data Controls
Dedicated recovery and reset actions are built into the UI so you can clear state cleanly at any point:

- `Clear Done`
- `Clear All`
- `Clear`
- `Done`
- `Restore Dock`

## Permissions & Privacy
**Permissions declared in `manifest.json`:** `storage`

- **`storage`**: Persists user preferences, rules, and local data inside `chrome.storage` without external servers.

All data stays inside your browser profile. See [PRIVACY.md](PRIVACY.md).

## Install Locally (Developer Mode)
1. Clone or download this repository:
   ```bash
   git clone https://github.com/parthwagh9999/morningcanvas.git
   ```
2. Open Chrome and go to `chrome://extensions`.
3. Enable **Developer mode** in the top-right corner.
4. Click **Load unpacked** and select the cloned `morningcanvas` folder.

## Project Structure
```text
morningcanvas/
.gitignore
LICENSE.md
PRIVACY.md
README.md
manifest.json
docs/
  preview.png
icons/
  icon128.png
  icon16.png
  icon48.png
newtab/
  newtab.css
  newtab.html
  newtab.js
```

## License
Source-Available for **Personal, Non-Commercial Use Only**. See [LICENSE.md](LICENSE.md).
