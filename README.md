# 256px — Unified Visual & ASCII Engine

> **Live Studio**: https://simon256px.github.io/simon256px-ascii-art/  
> **Support the project**: https://ko-fi.com/simon256px

**256px** is a zero-dependency, real-time creative visual engine that unifies procedural shaders, optical glass refraction, glitch geometry, halftones, error-diffusion dithering, Unicode Braille & ASCII typography, and analog CRT/VHS post-processing inside a real-time **WebGL2 (`#version 300 es`) multi-pass ping-pong FBO GPU shader pipeline** (`webgl2-pipeline.js` + `engine-256px.js`, with automatic Canvas 2D fallback).

## Unified 5-Stage Pipeline

Every module runs in deterministic order on the live canvas and stacks cleanly in any combination:

1. **Source Layer** — Uploaded Media (MP4, WebM, animated GIF via `gif-decoder.js`, PNG/JPG/WebP), Procedural Gradients (Aurora, Linear, Radial, Conic), Geometric Patterns (Grid, Dots, Stripes, Cross, Checker, Rings), and Animated Organic Blobs.
2. **Pre-Processing** — Brightness, Contrast, Saturation, Hue, Gamma, Sharpness, Invert, and Duotone Threshold.
3. **Geometry & Optics** — Chromatic Aberration / Barrel / Prism Optics, Animated Waves (Ripple, Sine H/V, Swirl, Drift), Fluted / Mosaic / Frosted Glass, Pixelate (Square, Mosaic, Diamond), Tartan Plaid, and Luminance-Threshold Pixel Sorting.
4. **Stylization & Quantization** — Edge Detection (Sobel, Prewitt, Laplacian, Contour Isolines, Crosshatch), Halftone Screening (Mono, Color, CMYK), Error-Diffusion & Ordered Dither (Floyd-Steinberg, Bayer 4×4, Atkinson, Stucki, Sierra across 10 retro palettes), and Real-Time ASCII & 2×4 Braille with dual-layer screen bloom.
5. **Post-FX & Analog** — Volumetric Light (God Rays, Glow, Iridescence, Caustics), CRT Monitor (Scanlines, RGB Phosphor, Curvature, Vignette, Glitch), VHS Tape (Tracking Jitter, Chroma Bleed, Tape Noise, Head Switch), and Analog Film Grain.

## Features

- **12 Curated Editorial Looks** in the **INDEX** gallery (live-rendered previews).
- **My Work (IndexedDB)** — Save, search, open, rename, duplicate, export JSON, and delete creations locally with zero backend.
- **Full Export Drawer** — High-resolution PNG, scalable SVG, plain-text ASCII (.txt), standalone HTML, WebM video loops, and portable JSON presets.
- **Undo / Redo** history stack and 2-way synced slider + numeric inputs.

## Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| `Space` | Play / Pause animation |
| `R` | Randomize look |
| `E` | Toggle Export drawer |
| `Ctrl+S` | Save current look to My Work |
| `Ctrl+Z` / `Ctrl+Shift+Z` | Undo / Redo |

## Run Locally

Double-click `start.bat` on Windows, or serve the folder with any static HTTP server:

```bash
python3 -m http.server 8765
```

Then open `http://localhost:8765/`.
