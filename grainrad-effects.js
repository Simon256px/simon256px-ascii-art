/**
 * grainrad-effects.js — Grainrad.com inspired effects, retro palettes,
 * error-diffusion dithering, preprocessing, artistic filters & CRT/VHS post-processing.
 */
(() => {
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

  function hexToRgb(hex) {
    const h = (hex || "#000000").replace("#", "");
    const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h;
    const n = parseInt(full, 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  // Authentic Grainrad retro & artistic palettes + Simon Courtois Vermilion
  const RETRO_PALETTES_HEX = {
    "vermilion-sc": ["#0A0A0C", "#2A1512", "#8E2814", "#D84122", "#E8532F", "#E9E9E4"],
    "gameboy": ["#0F380F", "#306230", "#8BAC0F", "#9BBC0F"],
    "cga": ["#000000", "#0000AA", "#00AA00", "#00AAAA", "#AA0000", "#AA00AA", "#AA5500", "#AAAAAA", "#555555", "#5555FF", "#55FF55", "#55FFFF", "#FF5555", "#FF55FF", "#FFFF55", "#FFFFFF"],
    "pico8": ["#000000", "#1D2B53", "#7E2553", "#008751", "#AB5236", "#5F574F", "#C2C3C7", "#FFF1E8", "#FF004D", "#FFA300", "#FFEC27", "#00E436", "#29ADFF", "#83769C", "#FF77A8", "#FFCCAA"],
    "c64": ["#000000", "#FFFFFF", "#68372B", "#70A4B2", "#6F3D86", "#588D43", "#352879", "#B8C76F", "#6F4F25", "#433900", "#9A6759", "#444444", "#6C6C6C", "#9AD284", "#6C5EB5", "#959595"],
    "sepia": ["#261608", "#704214", "#8B6914", "#C19A6B", "#EFDCC3", "#FFF8DC"],
    "cyberpunk": ["#0D0221", "#0F084B", "#26081C", "#FF2A6D", "#05D9E8", "#D1F7FF"],
    "risograph": ["#0D1B2A", "#FF48B0", "#0078BF", "#FFE800", "#F7F3E9"],
    "newspaper": ["#141414", "#E8E4DA"],
  };

  const RETRO_PALETTES_RGB = {};
  for (const [key, list] of Object.entries(RETRO_PALETTES_HEX)) {
    RETRO_PALETTES_RGB[key] = list.map(hexToRgb);
  }

  function nearestPaletteColor(r, g, b, palRgb) {
    let best = palRgb[0];
    let bestDist = Infinity;
    for (let i = 0; i < palRgb.length; i++) {
      const p = palRgb[i];
      const dr = r - p[0];
      const dg = g - p[1];
      const db = b - p[2];
      // Weighted perceptual distance
      const d = dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114;
      if (d < bestDist) {
        bestDist = d;
        best = p;
      }
    }
    return best;
  }

  // 1. Preprocessing: Hue rotation, Gamma, Sharpness, Color Mode (color/grayscale/sepia)
  function applyPreprocessing(ctx, w, h, state) {
    const hue = state.grHue || 0;
    const gamma = state.grGamma || 1.0;
    const sharpness = state.grSharpness || 0;
    const colorMode = state.grColorMode || "color";
    if (Math.abs(hue) < 0.5 && Math.abs(gamma - 1.0) < 0.01 && sharpness < 0.01 && colorMode === "color") {
      return;
    }

    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const invGamma = 1 / Math.max(0.2, gamma);

    // Precompute gamma LUT
    const gLut = new Uint8Array(256);
    for (let i = 0; i < 256; i++) {
      gLut[i] = clamp255(Math.round(Math.pow(i / 255, invGamma) * 255));
    }

    // Hue rotation matrix
    const rad = (hue * Math.PI) / 180;
    const cosH = Math.cos(rad);
    const sinH = Math.sin(rad);
    const m00 = 0.213 + cosH * 0.787 - sinH * 0.213;
    const m01 = 0.715 - cosH * 0.715 - sinH * 0.715;
    const m02 = 0.072 - cosH * 0.072 + sinH * 0.928;
    const m10 = 0.213 - cosH * 0.213 + sinH * 0.143;
    const m11 = 0.715 + cosH * 0.285 + sinH * 0.140;
    const m12 = 0.072 - cosH * 0.072 - sinH * 0.283;
    const m20 = 0.213 - cosH * 0.213 - sinH * 0.787;
    const m21 = 0.715 - cosH * 0.715 + sinH * 0.715;
    const m22 = 0.072 + cosH * 0.928 + sinH * 0.072;
    const doHue = Math.abs(hue) >= 0.5;
    const doGamma = Math.abs(gamma - 1.0) >= 0.01;

    for (let i = 0; i < d.length; i += 4) {
      let r = d[i], g = d[i + 1], b = d[i + 2];
      if (doGamma) {
        r = gLut[r];
        g = gLut[g];
        b = gLut[b];
      }
      if (doHue) {
        const nr = r * m00 + g * m01 + b * m02;
        const ng = r * m10 + g * m11 + b * m12;
        const nb = r * m20 + g * m21 + b * m22;
        r = clamp255(nr);
        g = clamp255(ng);
        b = clamp255(nb);
      }
      if (colorMode === "grayscale") {
        const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        r = g = b = y;
      } else if (colorMode === "sepia") {
        const y = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        r = clamp255(y * 1.18 + 14);
        g = clamp255(y * 0.98 + 4);
        b = clamp255(y * 0.76);
      }
      d[i] = r;
      d[i + 1] = g;
      d[i + 2] = b;
    }

    // Unsharp mask / sharpen kernel
    if (sharpness >= 0.02) {
      const src = new Uint8ClampedArray(d);
      const amt = sharpness * 0.85;
      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const i = (y * w + x) * 4;
          const up = i - w * 4;
          const dn = i + w * 4;
          const lt = i - 4;
          const rt = i + 4;
          for (let c = 0; c < 3; c++) {
            const center = src[i + c];
            const blur = (src[up + c] + src[dn + c] + src[lt + c] + src[rt + c]) * 0.25;
            d[i + c] = clamp255(center + (center - blur) * amt);
          }
        }
      }
    }

    ctx.putImageData(img, 0, 0);
  }

  // 2. Error-diffusion dithering (Floyd-Steinberg, Atkinson, Stucki, Sierra) + Palette quantization
  const DIFFUSION_KERNELS = {
    "floyd-steinberg": {
      div: 16,
      taps: [[1, 0, 7], [-1, 1, 3], [0, 1, 5], [1, 1, 1]],
    },
    "atkinson": {
      div: 8,
      taps: [[1, 0, 1], [2, 0, 1], [-1, 1, 1], [0, 1, 1], [1, 1, 1], [0, 2, 1]],
    },
    "stucki": {
      div: 42,
      taps: [
        [1, 0, 8], [2, 0, 4],
        [-2, 1, 2], [-1, 1, 4], [0, 1, 8], [1, 1, 4], [2, 1, 2],
        [-2, 2, 1], [-1, 2, 2], [0, 2, 4], [1, 2, 2], [2, 2, 1],
      ],
    },
    "sierra": {
      div: 16,
      taps: [[1, 0, 4], [2, 0, 3], [-2, 1, 1], [-1, 1, 2], [0, 1, 3], [1, 1, 2], [2, 1, 1]],
    },
  };

  function applyErrorDiffusionDither(ctx, w, h, state) {
    const kernel = DIFFUSION_KERNELS[state.ditherAlgo];
    if (!kernel) return false;

    const scale = Math.max(1, Math.round(state.ditherPatternSize || 1));
    const dw = Math.max(16, Math.round(w / scale));
    const dh = Math.max(16, Math.round(h / scale));

    const tmp = document.createElement("canvas");
    tmp.width = dw;
    tmp.height = dh;
    const tctx = tmp.getContext("2d");
    tctx.drawImage(ctx.canvas, 0, 0, dw, dh);
    const img = tctx.getImageData(0, 0, dw, dh);
    const d = img.data;
    const orig = new Float32Array(dw * dh * 3);
    const buf = new Float32Array(dw * dh * 3);

    for (let i = 0, j = 0; i < d.length; i += 4, j += 3) {
      buf[j] = orig[j] = d[i];
      buf[j + 1] = orig[j + 1] = d[i + 1];
      buf[j + 2] = orig[j + 2] = d[i + 2];
    }

    const levels = Math.max(2, Math.min(16, Math.round(state.ditherLevels || 4)));
    const step = 255 / (levels - 1);
    const palKey = state.ditherPalette && state.ditherPalette !== "none" ? state.ditherPalette : null;
    const palRgb = palKey ? RETRO_PALETTES_RGB[palKey] : null;
    const isLuma = state.ditherQuantize === "luma" && !palRgb;
    const strength = clamp01(state.ditherStrength ?? 0.85);
    const div = kernel.div;
    const taps = kernel.taps;

    for (let y = 0; y < dh; y++) {
      for (let x = 0; x < dw; x++) {
        const j = (y * dw + x) * 3;
        const r = clamp255(buf[j]);
        const g = clamp255(buf[j + 1]);
        const b = clamp255(buf[j + 2]);
        let qr, qg, qb;

        if (palRgb) {
          const best = nearestPaletteColor(r, g, b, palRgb);
          qr = best[0]; qg = best[1]; qb = best[2];
        } else if (isLuma) {
          const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
          const ql = Math.round(luma / step) * step;
          const ratio = luma > 1 ? ql / luma : 0;
          qr = clamp255(r * ratio);
          qg = clamp255(g * ratio);
          qb = clamp255(b * ratio);
        } else {
          qr = Math.round(r / step) * step;
          qg = Math.round(g / step) * step;
          qb = Math.round(b / step) * step;
        }

        buf[j] = qr;
        buf[j + 1] = qg;
        buf[j + 2] = qb;

        const er = (r - qr) / div;
        const eg = (g - qg) / div;
        const eb = (b - qb) / div;

        for (let k = 0; k < taps.length; k++) {
          const nx = x + taps[k][0];
          const ny = y + taps[k][1];
          if (nx >= 0 && nx < dw && ny >= 0 && ny < dh) {
            const nj = (ny * dw + nx) * 3;
            const wt = taps[k][2];
            buf[nj] += er * wt;
            buf[nj + 1] += eg * wt;
            buf[nj + 2] += eb * wt;
          }
        }
      }
    }

    for (let i = 0, j = 0; i < d.length; i += 4, j += 3) {
      d[i] = clamp255(orig[j] * (1 - strength) + buf[j] * strength);
      d[i + 1] = clamp255(orig[j + 1] * (1 - strength) + buf[j + 1] * strength);
      d[i + 2] = clamp255(orig[j + 2] * (1 - strength) + buf[j + 2] * strength);
    }
    tctx.putImageData(img, 0, 0);

    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(tmp, 0, 0, w, h);
    ctx.restore();
    return true;
  }

  // 3. Pixel Sort (Grainrad)
  function applyPixelSort(ctx, w, h, state) {
    if (!state.grPixelSortEnabled) return;
    const strength = clamp01(state.grPixelSortStrength ?? 0.75);
    if (strength <= 0.01) return;

    const thresh = clamp01(state.grPixelSortThreshold ?? 0.35);
    const reverse = !!state.grPixelSortReverse;
    const vertical = state.grPixelSortDir === "vertical";
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;

    const lumaAt = (idx) => (0.2126 * d[idx] + 0.7152 * d[idx + 1] + 0.0722 * d[idx + 2]) / 255;

    const sortSpan = (indices) => {
      const n = indices.length;
      if (n < 3) return;
      const items = new Array(n);
      for (let k = 0; k < n; k++) {
        const idx = indices[k];
        items[k] = {
          l: lumaAt(idx),
          r: d[idx],
          g: d[idx + 1],
          b: d[idx + 2],
        };
      }
      items.sort((a, b) => (reverse ? b.l - a.l : a.l - b.l));
      for (let k = 0; k < n; k++) {
        const idx = indices[k];
        d[idx] = d[idx] * (1 - strength) + items[k].r * strength;
        d[idx + 1] = d[idx + 1] * (1 - strength) + items[k].g * strength;
        d[idx + 2] = d[idx + 2] * (1 - strength) + items[k].b * strength;
      }
    };

    if (!vertical) {
      for (let y = 0; y < h; y++) {
        let span = [];
        for (let x = 0; x < w; x++) {
          const idx = (y * w + x) * 4;
          const l = lumaAt(idx);
          if (l >= thresh && l <= 0.94) {
            span.push(idx);
          } else {
            if (span.length > 2) sortSpan(span);
            span = [];
          }
        }
        if (span.length > 2) sortSpan(span);
      }
    } else {
      for (let x = 0; x < w; x++) {
        let span = [];
        for (let y = 0; y < h; y++) {
          const idx = (y * w + x) * 4;
          const l = lumaAt(idx);
          if (l >= thresh && l <= 0.94) {
            span.push(idx);
          } else {
            if (span.length > 2) sortSpan(span);
            span = [];
          }
        }
        if (span.length > 2) sortSpan(span);
      }
    }

    ctx.putImageData(img, 0, 0);
  }

  // 4. Edge Detection (Sobel / Prewitt / Laplacian)
  function applyEdgeDetection(ctx, w, h, state) {
    if (!state.grEdgeEnabled) return;
    const mix = clamp01(state.grEdgeMix ?? 0.85);
    if (mix <= 0.01) return;

    const method = state.grEdgeMethod || "sobel";
    const thresh = clamp01(state.grEdgeThreshold ?? 0.18) * 255;
    const colorMode = state.grEdgeColor || "source";

    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const src = new Uint8ClampedArray(d);
    const gray = new Float32Array(w * h);

    for (let i = 0, p = 0; i < src.length; i += 4, p++) {
      gray[p] = 0.2126 * src[i] + 0.7152 * src[i + 1] + 0.0722 * src[i + 2];
    }

    for (let y = 1; y < h - 1; y++) {
      for (let x = 1; x < w - 1; x++) {
        const p = y * w + x;
        const tl = gray[p - w - 1], t = gray[p - w], tr = gray[p - w + 1];
        const l = gray[p - 1], c = gray[p], r = gray[p + 1];
        const bl = gray[p + w - 1], b = gray[p + w], br = gray[p + w + 1];

        let mag = 0;
        if (method === "laplacian") {
          mag = Math.abs(t + b + l + r - 4 * c) * 1.4;
        } else if (method === "prewitt") {
          const gx = (tr + r + br) - (tl + l + bl);
          const gy = (bl + b + br) - (tl + t + tr);
          mag = Math.sqrt(gx * gx + gy * gy) * 0.5;
        } else {
          const gx = (tr + 2 * r + br) - (tl + 2 * l + bl);
          const gy = (bl + 2 * b + br) - (tl + 2 * t + tr);
          mag = Math.sqrt(gx * gx + gy * gy) * 0.35;
        }

        const edge = mag > thresh ? clamp01((mag - thresh) / 140) : 0;
        const idx = p * 4;
        let er = 0, eg = 0, eb = 0;
        if (edge > 0) {
          if (colorMode === "accent") {
            er = 216 * edge + 17 * edge;
            eg = 65 * edge + 18 * edge;
            eb = 34 * edge;
          } else if (colorMode === "mono") {
            er = eg = eb = 233 * edge;
          } else {
            er = Math.min(255, src[idx] * 1.4 * edge);
            eg = Math.min(255, src[idx + 1] * 1.4 * edge);
            eb = Math.min(255, src[idx + 2] * 1.4 * edge);
          }
        }
        d[idx] = clamp255(src[idx] * (1 - mix) + er * mix);
        d[idx + 1] = clamp255(src[idx + 1] * (1 - mix) + eg * mix);
        d[idx + 2] = clamp255(src[idx + 2] * (1 - mix) + eb * mix);
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  // 5. Contour / Topographic Isolines
  function applyContour(ctx, w, h, state) {
    if (!state.grContourEnabled) return;
    const levels = Math.max(3, Math.min(18, Math.round(state.grContourLevels || 7)));
    const linesOnly = state.grContourFill === "lines";
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    const bands = new Uint8Array(w * h);

    for (let i = 0, p = 0; i < d.length; i += 4, p++) {
      const luma = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
      bands[p] = Math.min(levels - 1, Math.floor(luma * levels));
    }

    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const p = y * w + x;
        const b = bands[p];
        const isEdge =
          (x + 1 < w && bands[p + 1] !== b) ||
          (y + 1 < h && bands[p + w] !== b);
        const idx = p * 4;
        if (isEdge) {
          d[idx] = 233;
          d[idx + 1] = 233;
          d[idx + 2] = 228;
        } else if (linesOnly) {
          d[idx] = 10;
          d[idx + 1] = 10;
          d[idx + 2] = 12;
        } else {
          const v = (b / Math.max(1, levels - 1));
          d[idx] = clamp255(d[idx] * (0.3 + 0.85 * v));
          d[idx + 1] = clamp255(d[idx + 1] * (0.3 + 0.85 * v));
          d[idx + 2] = clamp255(d[idx + 2] * (0.3 + 0.85 * v));
        }
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  // 6. Crosshatch Engraving (Grainrad)
  function applyCrosshatch(ctx, w, h, state) {
    if (!state.grCrosshatchEnabled) return;
    const spacing = Math.max(4, Math.min(18, Math.round(state.grCrosshatchSpacing || 8)));
    const weight = Math.max(0.5, Math.min(2.5, state.grCrosshatchWeight || 1.1));
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;

    ctx.save();
    ctx.fillStyle = "#0a0a0c";
    ctx.fillRect(0, 0, w, h);
    ctx.lineWidth = weight;

    for (let y = 0; y < h; y += spacing) {
      for (let x = 0; x < w; x += spacing) {
        const cx = Math.min(w - 1, x + (spacing >> 1));
        const cy = Math.min(h - 1, y + (spacing >> 1));
        const idx = (cy * w + cx) * 4;
        const r = d[idx], g = d[idx + 1], b = d[idx + 2];
        const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
        if (luma < 0.12) continue;
        ctx.strokeStyle = "rgb(" + r + "," + g + "," + b + ")";
        ctx.beginPath();
        // Diagonal 1
        if (luma > 0.15) {
          ctx.moveTo(x, y + spacing);
          ctx.lineTo(x + spacing, y);
        }
        // Diagonal 2
        if (luma > 0.4) {
          ctx.moveTo(x, y);
          ctx.lineTo(x + spacing, y + spacing);
        }
        // Horizontal
        if (luma > 0.65) {
          ctx.moveTo(x, y + spacing * 0.5);
          ctx.lineTo(x + spacing, y + spacing * 0.5);
        }
        // Vertical
        if (luma > 0.85) {
          ctx.moveTo(x + spacing * 0.5, y);
          ctx.lineTo(x + spacing * 0.5, y + spacing);
        }
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  // 7. Threshold / Duotone (Grainrad)
  function applyThreshold(ctx, w, h, state) {
    if (!state.grThresholdEnabled) return;
    const pt = clamp01(state.grThresholdPoint ?? 0.5);
    const fg = hexToRgb(state.grThresholdFg || "#E9E9E4");
    const bg = hexToRgb(state.grThresholdBg || "#0A0A0C");
    const img = ctx.getImageData(0, 0, w, h);
    const d = img.data;
    for (let i = 0; i < d.length; i += 4) {
      const luma = (0.2126 * d[i] + 0.7152 * d[i + 1] + 0.0722 * d[i + 2]) / 255;
      const c = luma >= pt ? fg : bg;
      d[i] = c[0];
      d[i + 1] = c[1];
      d[i + 2] = c[2];
    }
    ctx.putImageData(img, 0, 0);
  }

  // 8. VHS Tape Effect (Grainrad)
  function applyVhs(ctx, w, h, state, timeSec) {
    if (!state.grVhsEnabled) return;
    const dist = clamp01(state.grVhsDistortion ?? 0.45);
    const bleed = clamp01(state.grVhsBleed ?? 0.5);
    const noise = clamp01(state.grVhsNoise ?? 0.28);
    const tracking = clamp01(state.grVhsTracking ?? 0.25);

    const img = ctx.getImageData(0, 0, w, h);
    const src = new Uint8ClampedArray(img.data);
    const dst = img.data;
    const t = timeSec || 0;
    const bleedPx = Math.round(bleed * 10);
    const trackBandY = ((t * 0.22) % 1) * h;
    const trackBandH = Math.max(8, h * 0.08 * tracking);

    for (let y = 0; y < h; y++) {
      const wave = Math.sin(y * 0.06 + t * 5.2) * dist * 5;
      const inTrack = tracking > 0.02 && Math.abs(y - trackBandY) < trackBandH;
      const trackShift = inTrack ? (Math.sin(y * 1.7 + t * 30) * 18 * tracking) : 0;
      const rowShift = Math.round(wave + trackShift);

      for (let x = 0; x < w; x++) {
        const sxR = Math.max(0, Math.min(w - 1, x + rowShift + bleedPx));
        const sxG = Math.max(0, Math.min(w - 1, x + rowShift));
        const sxB = Math.max(0, Math.min(w - 1, x + rowShift - bleedPx));

        const di = (y * w + x) * 4;
        let r = src[(y * w + sxR) * 4];
        let g = src[(y * w + sxG) * 4 + 1];
        let b = src[(y * w + sxB) * 4 + 2];

        if (noise > 0.01) {
          const n = (Math.sin(x * 12.9898 + y * 78.233 + t * 43.1) * 43758.5453) % 1;
          const v = (n - 0.5) * noise * (inTrack ? 150 : 75);
          r += v; g += v; b += v;
        }
        dst[di] = clamp255(r);
        dst[di + 1] = clamp255(g);
        dst[di + 2] = clamp255(b);
      }
    }
    ctx.putImageData(img, 0, 0);
  }

  // 9. Post-Processing: Glitch, Phosphor tint, CRT Scanlines, Vignette, CRT Curvature
  function applyPostProcessing(outCtx, w, h, state, timeSec) {
    const t = timeSec || 0;

    // Glitch horizontal slices
    if (state.grGlitchEnabled && (state.grGlitchAmount || 0) > 0.01) {
      const amt = clamp01(state.grGlitchAmount);
      const slices = Math.max(3, Math.round(4 + amt * 14));
      for (let i = 0; i < slices; i++) {
        const hSeed = Math.abs(Math.sin(i * 19.37 + Math.floor(t * 6) * 7.13));
        const sy = Math.floor(hSeed * h);
        const sh = Math.max(2, Math.floor((0.01 + amt * 0.04) * h * ((i % 3) + 1) * 0.5));
        const shift = Math.round((Math.sin(i * 41.2 + Math.floor(t * 8)) * 0.5) * w * 0.09 * amt);
        if (sy + sh <= h && shift !== 0) {
          outCtx.drawImage(outCtx.canvas, 0, sy, w, sh, shift, sy, w, sh);
        }
      }
    }

    // Phosphor Monitor Tint
    if (state.grPhosphorEnabled && (state.grPhosphorStrength || 0) > 0.01) {
      const colors = {
        green: "#33ff66",
        amber: "#ffb020",
        cyan: "#28f0e4",
        vermilion: "#d84122",
      };
      const tint = colors[state.grPhosphorColor] || "#33ff66";
      outCtx.save();
      outCtx.globalCompositeOperation = "color";
      outCtx.globalAlpha = clamp01(state.grPhosphorStrength ?? 0.65);
      outCtx.fillStyle = tint;
      outCtx.fillRect(0, 0, w, h);
      outCtx.restore();
    }

    // CRT Scanlines
    if (state.grScanlinesEnabled && (state.grScanlinesOpacity || 0) > 0.01) {
      const spacing = Math.max(2, Math.min(10, Math.round(state.grScanlinesSpacing || 4)));
      const opacity = clamp01(state.grScanlinesOpacity ?? 0.25);
      outCtx.save();
      outCtx.fillStyle = "rgba(0,0,0," + opacity.toFixed(3) + ")";
      for (let y = 0; y < h; y += spacing) {
        outCtx.fillRect(0, y, w, Math.max(1, Math.floor(spacing * 0.45)));
      }
      outCtx.restore();
    }

    // CRT Barrel Curvature + Bezel Vignette
    if (state.grCrtCurveEnabled && (state.grCrtCurveAmount || 0) > 0.01) {
      const amt = clamp01(state.grCrtCurveAmount ?? 0.18) * 0.35;
      const tmp = document.createElement("canvas");
      tmp.width = w;
      tmp.height = h;
      tmp.getContext("2d").drawImage(outCtx.canvas, 0, 0);

      // Fast strip-based barrel warp (super smooth at 24-60fps)
      const strips = 48;
      const sh = h / strips;
      outCtx.save();
      outCtx.fillStyle = "#050507";
      outCtx.fillRect(0, 0, w, h);
      for (let i = 0; i < strips; i++) {
        const ny = (i + 0.5) / strips * 2 - 1;
        const squeeze = 1 - amt * (ny * ny);
        const dw = w * squeeze;
        const dx = (w - dw) * 0.5;
        outCtx.drawImage(tmp, 0, i * sh, w, sh + 1, dx, i * sh, dw, sh + 1);
      }
      // Subtle curved glass reflection & bezel edge
      const grad = outCtx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.32, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(0.78, "rgba(0,0,0,0.18)");
      grad.addColorStop(1, "rgba(0,0,0,0.72)");
      outCtx.fillStyle = grad;
      outCtx.fillRect(0, 0, w, h);
      outCtx.restore();
    }

    // Radial Vignette (Grainrad post-process)
    if (state.grVignetteEnabled && (state.grVignetteIntensity || 0) > 0.01) {
      const inten = clamp01(state.grVignetteIntensity ?? 0.5);
      outCtx.save();
      const grad = outCtx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.25, w * 0.5, h * 0.5, Math.max(w, h) * 0.68);
      grad.addColorStop(0, "rgba(0,0,0,0)");
      grad.addColorStop(1, "rgba(0,0,0," + (inten * 0.88).toFixed(3) + ")");
      outCtx.fillStyle = grad;
      outCtx.fillRect(0, 0, w, h);
      outCtx.restore();
    }
  }

  window.GrainradEffects = {
    RETRO_PALETTES_HEX,
    RETRO_PALETTES_RGB,
    nearestPaletteColor,
    applyPreprocessing,
    applyErrorDiffusionDither,
    applyPixelSort,
    applyEdgeDetection,
    applyContour,
    applyCrosshatch,
    applyThreshold,
    applyVhs,
    applyPostProcessing,
  };
})();
