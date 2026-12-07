# Tetris 3D — Frosted Glass Edition

### ▶ [**PLAY NOW — metrotechs.github.io/tetris3d**](https://metrotechs.github.io/tetris3d/)

No install needed — runs instantly in your browser.

> 🤖 **Credits:** Built with Metrotechs, with hands-on design and debugging assistance from [Qwen4-35B-A3B](https://huggingface.co/unsloth/Qwen4-35B-A3B-GGUF) (UD-Q4_K_XL), running locally via Unsloth Studio. Every feature, bug fix, and flourish came out of our pair sessions.

A 3D Tetris game built with [three.js](https://threejs.org/).

## Repository layout

This folder is the **source of truth**: `index.html` + `css/` + `js/` (classic script tags — no bundler, no build step required).

A single-file distribution copy (`tetris3d_inline.html`, kept next to this repo) is **generated from** this folder — never edit it directly. Regenerate it after any change with:

```
python scripts/build_inline.py
```

Then open the .html file in any modern browser and play.

## Features

- **Frosted glass blocks** — physically-based transmission, procedural frost textures (bloom patches, clear pockets, ice-needle crystals), iridescent rim sheen
- **Crack-then-detonate line clears** — cleared rows crack, glow, then explode into firework particles with camera shake
- **Full modern-Tetris ruleset** — 7-bag randomizer, 3-piece next queue, hold piece (`C`), ghost piece, T-spin detection, combos & back-to-back bonuses
- **Level themes** — 6 color worlds that lerp the scene (background, fog, accent lights, exposure) as you level up
- **Procedural WebAudio sound** — no asset files; combo arpeggios, drops, clears, level fanfares. Mute with `M`
- **Persistence** — best score in `localStorage`, mute preference remembered
- **Touch controls** — swipe to move, swipe down soft-drop, swipe up rotate, tap hard-drop

## Controls

| Key | Action |
|---|---|
| ← / → | Move |
| ↓ | Soft drop |
| ↑ / X | Rotate CW |
| Z | Rotate CCW |
| Space | Hard drop |
| C | Hold piece |
| M | Mute |
| P / Esc | Pause |

## Run

Either serve this folder (e.g. `python -m http.server`) or double-click `index.html` — classic scripts work from `file://` too. Or just use the [live build](https://metrotechs.github.io/tetris3d/), which auto-deploys from `main`.
