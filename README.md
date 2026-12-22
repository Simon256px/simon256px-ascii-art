# 256px — Unified Visual & ASCII Engine

> **Live Studio**: https://simon256px.github.io/simon256px-ascii-art/  
> **Support the project**: https://ko-fi.com/simon256px

**256px** is a zero-dependency, real-time creative visual engine that unifies procedural shaders, optical glass refraction, glitch geometry, woodcut engraving, halftones, error-diffusion dithering, Unicode Braille & ASCII typography, anamorphic lens flares, and analog CRT/VHS post-processing inside a real-time **WebGL2 (`#version 300 es`) multi-pass ping-pong FBO GPU shader pipeline** (`webgl2-pipeline.js` + `engine-256px.js`, with automatic Canvas 2D fallback).

## Unified Reorderable GPU Pipeline (23 Modules)

Source modules run first, followed by 19 post-source GPU effect modules that can be **reordered live** via drag-and-drop or `←` / `→` controls in the **Active Stack** (with full Undo/Redo support):

1. **Source Layer** — Uploaded Media (MP4, WebM, animated GIF via `gif-decoder.js`, PNG/JPG/WebP), Procedural Gradients (Aurora FBM, Linear, Radial, Conic), Geometric Patterns (Grid, Dots, Stripes, Cross, Checker, Rings), and Animated Organic Blobs.
2. **Pre-Processing & Recoloring** — Adjust (Brightness, Contrast, Saturation, Hue, Gamma, Sharpness, Invert, Duotone Threshold) and **Gradient Map** (4-stop luminance color ramp with 8 sci-fi/abstract presets).
3. **Geometry & Optics** — Chromatic Aberration / Barrel / Prism Optics, Animated Waves (Ripple, Sine H/V, Swirl, Drift), Fluted / Mosaic / Ripple / Frosted Glass, Pixelate (Square, Mosaic, Diamond), Tartan Plaid, and Luminance-Threshold Pixel Sorting.
4. **Stylization & Quantization** — Edge Detection (Sobel, Prewitt, Laplacian, Contour Isolines, Crosshatch), Halftone Screening (Mono, Color, CMYK), Error-Diffusion & Ordered Dither (Floyd-Steinberg, Bayer 4×4, Atkinson, Stucki, Sierra across 10 retro palettes + **custom extracted media palette**), **Medieval Woodcut Engraving** (undulating gouge lines + cross-cut shadow hatching), **JPEG Glitch** (8×8 DCT macroblock crush, 4:2:0 chroma bleed & byte-shift slices), and Real-Time ASCII & 2×4 Braille with dual-pass GPU screen bloom.
5. **Post-FX & Analog** — Volumetric Light (God Rays, Glow, Iridescence, Caustics), **Lens Flare** (editable anchor, anamorphic streaks, multi-ring chromatic ghosts, starburst rays, **Epsilon Glow** & animated atmospheric particles), CRT Monitor, VHS Tape, and Analog Film Grain.

## Workflow & Exports

- **Auto Palette Extraction**: K-means++ dominant color extraction directly from loaded images, videos, GIFs, or the live canvas (`Extract Palette` in Media, `From Media` in Gradient, Gradient Map, and Dither).
- **Reorderable Active Stack**: Drag chips or use `←` / `→` to change shader execution order in real time (e.g. run Fluted Glass *after* ASCII, or Halftone *before* CRT).
- **Exports**: High-res **PNG**, **Black Vector SVG** (merged horizontal-run monochrome print/risograph vector path), **ASCII SVG / TXT / Standalone HTML**, **WebM video loops**, and portable **JSON presets**.
- **Local Archive**: Offline IndexedDB storage via **My Work** (`works-store.js`) + automatic session persistence.

## Run Locally

Open `index.html` via any local static server (or `start.bat` on Windows):

```bash
python3 -m http.server 8000
# open http://localhost:8000
```
