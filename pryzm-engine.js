/**
 * pryzm-engine.js — Combined leo-code-art ASCII + Pryzm visual studio pipeline
 *
 * Pipeline order (faithful to pryzm.design/docs#effects-overview):
 *   1. Layers: Gradient (Linear, Radial, Conic, Mesh, Warped Field) + Media/Image (adjustments, filters, transform, blend)
 *   2. Optics (Softness, Chromatic Aberration)
 *   3. Waves (Concentric ripple displacement)
 *   4. Glass Distortion (Fluted, Mosaic, Ripple, Frosted)
 *   5. Light (Glow, Light Rays, Iridescence, Caustics)
 *   6. Pixelate (Square block quantization)
 *   7. Dither (Ordered Bayer 2/4/8, White Noise, Blue Noise — Luma or RGB)
 *   8. Halftone (Dots, Rings, Squares, Triangles, Rhombus)
 *   9. Plaid (Woven color bands)
 *  10. ASCII (leo-code-art Hero engine + Pryzm styles: Characters, Blocks, Dots, Lines, Cross, Diagonal)
 *  11. Grain (Film grain, always last)
 *  12. Pattern Layer (Designer tile masks: Bento, Rounded, Mosaic, Circle)
 */
(() => {
  const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
  const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v);

  // Exact spatial hash P(x, y) from leo-code-art.vercel.app zg(o)
  function leoHash(x, y) {
    const m = Math.sin(x * 34.1239 + y * 109.573 + 7.53) * 48517.927;
    return m - Math.floor(m);
  }

  // Exact 128-entry LUT builder from leo-code-art.vercel.app
  function buildLut(fn) {
    return Array.from({ length: 128 }, (_, i) => {
      const m = i / 127;
      const [r, g, b] = fn(m).map((v) => Math.max(0, Math.min(255, Math.round(v))));
      return { css: "rgb(" + r + "," + g + "," + b + ")", r, g, b };
    });
  }

  const PALETTES = {
    "leo-mint": buildLut((m) => [
      8 + 238 * Math.pow(m, 3.15),
      11 + 244 * Math.pow(m, 0.66),
      13 + 225 * Math.pow(m, 0.69),
    ]),
    "leo-warm": buildLut((m) => [
      12 + 243 * Math.pow(m, 0.62),
      10 + 215 * Math.pow(m, 1.18),
      8 + 185 * Math.pow(m, 2.85),
    ]),
    "mono-white": buildLut((m) => {
      const v = 8 + 244 * Math.pow(m, 0.85);
      return [v, v, v];
    }),
    "cyber-pink": buildLut((m) => [
      12 + 243 * Math.pow(m, 0.65),
      8 + 210 * Math.pow(m, 2.55),
      16 + 239 * Math.pow(m, 0.78),
    ]),
    "pryzm-aurora": buildLut((m) => [
      18 + 220 * Math.pow(m, 1.85),
      16 + 230 * Math.pow(m, 0.82),
      35 + 220 * Math.pow(m, 0.58),
    ]),
  };

  // Grainrad retro & editorial palettes as 128-entry LUTs
  if (typeof window !== "undefined" && window.GrainradEffects) {
    const grPals = window.GrainradEffects.RETRO_PALETTES_RGB;
    for (const [key, stops] of Object.entries(grPals)) {
      PALETTES[key] = buildLut((m) => sampleStopColor(stops, m));
    }
  }

  const RAMPS = {
    "leo-hero": " .:;i=+xvAX80#@",
    "leo-water": " .:-~=+*#%",
    standard: " .:-=+*#%@",
    detailed: " .'\u0060^\",:;Il!i><~+_-?][}{1)(|\\/tfjrxnuvczXYUJCLQ0OZmwqpdbkhao*#MW&8%B@$",
    minimal: " .:+*#",
    blocks: " ░▒▓█",
    braille: " ⠁⠂⠃⠄⠅⠆⠇⠈⠉⠊⠋⠌⠍⠎⠏⠐⠑⠒⠓⠔⠕⠖⠗⠘⠙⠚⠛⠜⠝⠞⠟⠠⠡⠢⠣⠤⠥⠦⠧⠨⠩⠪⠫⠬⠭⠮⠯⠰⠱⠲⠳⠴⠵⠶⠷⠸⠹⠺⠻⠼⠽⠾⠿",
    matrix: " 01ｦｧｨｩｪｫｬｭｮｯｰｱｲｳｴｵｶｷｸｹｺｻｼｽｾｿﾀﾁﾂﾃﾄ",
  };

  function resolveRamp(state) {
    if (state.ramp === "custom" && state.customRamp && state.customRamp.length >= 2) {
      return state.customRamp;
    }
    return RAMPS[state.ramp] || RAMPS["leo-hero"];
  }

  const GRADIENT_PRESETS = {
    "leo-cyan": ["#061116", "#0d3b46", "#23a89a", "#b8fff1"],
    "graphite": ["#0b0c0e", "#20232a", "#4b5263", "#c8d0dc"],
    "aurora": ["#0c0724", "#2d1b69", "#00b4d8", "#90f1ef"],
    "sunset": ["#1a0a1e", "#8f1d4c", "#e85d04", "#ffdd88"],
    "iridescent": ["#14132b", "#6c3ce9", "#00d4ff", "#ff6bd6"],
    "forest": ["#071410", "#133c2e", "#2d8a64", "#b4f8c8"],
  };

  // Bayer matrices normalized to [0, 1)
  const BAYER_2 = [0, 2, 3, 1].map((v) => (v + 0.5) / 4);
  const BAYER_4 = [
    0, 8, 2, 10,
    12, 4, 14, 6,
    3, 11, 1, 9,
    15, 7, 13, 5,
  ].map((v) => (v + 0.5) / 16);
  const BAYER_8 = (() => {
    const out = new Array(64);
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        const bx = x & 3;
        const by = y & 3;
        const q = ((x >> 2) & 1) * 2 + ((y >> 2) & 1);
        const qOrder = [0, 3, 2, 1][q];
        out[y * 8 + x] = (BAYER_4[by * 4 + bx] * 16 - 0.5) * 4 + qOrder;
      }
    }
    return out.map((v) => (v + 0.5) / 64);
  })();

  function hexToRgb(hex) {
    const h = (hex || "#000000").replace("#", "");
    const n = parseInt(h.length === 3 ? h.split("").map((c) => c + c).join("") : h, 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function sampleStopColor(stopsRgb, t) {
    const n = stopsRgb.length;
    if (n === 0) return [0, 0, 0];
    if (n === 1) return stopsRgb[0];
    const u = clamp01(t) * (n - 1);
    const i = Math.min(n - 2, Math.floor(u));
    const f = u - i;
    const s = f * f * (3 - 2 * f);
    const a = stopsRgb[i];
    const b = stopsRgb[i + 1];
    return [
      a[0] + (b[0] - a[0]) * s,
      a[1] + (b[1] - a[1]) * s,
      a[2] + (b[2] - a[2]) * s,
    ];
  }

  function createEngine() {
    const workCanvas = document.createElement("canvas");
    const workCtx = workCanvas.getContext("2d", { willReadFrequently: true });
    const tempCanvas = document.createElement("canvas");
    const tempCtx = tempCanvas.getContext("2d", { willReadFrequently: true });
    const gradCanvas = document.createElement("canvas");
    const gradCtx = gradCanvas.getContext("2d", { willReadFrequently: true });
    const sampleCanvas = document.createElement("canvas");
    const sampleCtx = sampleCanvas.getContext("2d", { willReadFrequently: true });
    const lightCanvas = document.createElement("canvas");
    const lightCtx = lightCanvas.getContext("2d");
    const farCanvas = document.createElement("canvas");
    const farCtx = farCanvas.getContext("2d");
    const grainCanvas = document.createElement("canvas");
    const grainCtx = grainCanvas.getContext("2d");

    function ensureSize(c, w, h) {
      if (c.width !== w) c.width = w;
      if (c.height !== h) c.height = h;
    }

    // 1. Gradient Layer (Linear, Radial, Conic, Mesh, Warped Field)
    function renderGradient(ctx, w, h, state, timeSec) {
      const gw = Math.max(96, Math.min(320, Math.round(w * 0.35)));
      const gh = Math.max(64, Math.min(240, Math.round(h * 0.35)));
      ensureSize(gradCanvas, gw, gh);
      const img = gradCtx.createImageData(gw, gh);
      const data = img.data;

      const stops = [
        hexToRgb(state.gradColor1),
        hexToRgb(state.gradColor2),
        hexToRgb(state.gradColor3),
        hexToRgb(state.gradColor4),
      ];

      const mode = state.gradShape;
      const warp = state.gradWarp;
      const flow = state.gradFlow;
      const scale = Math.max(0.25, state.gradScale);
      const angleRad = (state.gradAngle * Math.PI) / 180;
      const cosA = Math.cos(angleRad);
      const sinA = Math.sin(angleRad);
      const cx = state.gradCenterX + Math.sin(timeSec * 0.55) * 0.08 * flow;
      const cy = state.gradCenterY + Math.cos(timeSec * 0.43) * 0.08 * flow;
      const tFlow = timeSec * (0.4 + flow * 0.9);

      for (let y = 0; y < gh; y++) {
        const ny = y / gh;
        for (let x = 0; x < gw; x++) {
          const nx = x / gw;
          let u = nx;
          let v = ny;

          if (warp > 0.001 || mode === "warped") {
            const wAmt = mode === "warped" ? Math.max(0.35, warp) : warp;
            const sx = u * 3.2 * scale;
            const sy = v * 3.2 * scale;
            const dx =
              Math.sin(sy + tFlow) * 0.35 +
              Math.cos(sx * 1.3 - sy * 0.9 + tFlow * 0.7) * 0.25 +
              Math.sin((sx + sy) * 1.7 - tFlow * 0.5) * 0.15;
            const dy =
              Math.cos(sx - tFlow * 0.85) * 0.35 +
              Math.sin(sy * 1.4 + sx * 0.8 + tFlow * 0.6) * 0.25 +
              Math.cos((sx - sy) * 1.5 + tFlow * 0.4) * 0.15;
            u += dx * wAmt * 0.55;
            v += dy * wAmt * 0.55;
          }

          let rgb;
          if (mode === "mesh") {
            const mx = clamp01(u);
            const my = clamp01(v);
            const c00 = stops[0];
            const c10 = stops[1];
            const c01 = stops[2];
            const c11 = stops[3];
            const top0 = c00[0] * (1 - mx) + c10[0] * mx;
            const top1 = c00[1] * (1 - mx) + c10[1] * mx;
            const top2 = c00[2] * (1 - mx) + c10[2] * mx;
            const bot0 = c01[0] * (1 - mx) + c11[0] * mx;
            const bot1 = c01[1] * (1 - mx) + c11[1] * mx;
            const bot2 = c01[2] * (1 - mx) + c11[2] * mx;
            rgb = [
              top0 * (1 - my) + bot0 * my,
              top1 * (1 - my) + bot1 * my,
              top2 * (1 - my) + bot2 * my,
            ];
          } else {
            let rampT = 0;
            if (mode === "linear") {
              rampT = (u - 0.5) * cosA + (v - 0.5) * sinA + 0.5;
            } else if (mode === "radial") {
              const dx = (u - cx) * scale;
              const dy = (v - cy) * scale;
              rampT = Math.sqrt(dx * dx + dy * dy) * 1.45;
            } else if (mode === "conic") {
              const a = Math.atan2(v - cy, u - cx) + angleRad + tFlow * 0.25;
              rampT = ((a / (Math.PI * 2)) % 1 + 1) % 1;
            } else {
              const f =
                0.5 +
                0.28 * Math.sin(u * 3.4 * scale + tFlow * 0.7) +
                0.24 * Math.cos(v * 3.1 * scale - tFlow * 0.55) +
                0.18 * Math.sin((u + v) * 4.2 * scale + tFlow * 0.4);
              rampT = clamp01(f);
            }
            rgb = sampleStopColor(stops, clamp01(rampT));
          }

          const idx = (y * gw + x) * 4;
          data[idx] = clamp255(rgb[0]);
          data[idx + 1] = clamp255(rgb[1]);
          data[idx + 2] = clamp255(rgb[2]);
          data[idx + 3] = 255;
        }
      }
      gradCtx.putImageData(img, 0, 0);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.drawImage(gradCanvas, 0, 0, w, h);
      ctx.restore();
    }

    // 2. Build CSS filter string for Image/Media Adjustments (Pryzm Image Layer)
    function buildMediaFilter(state) {
      const parts = [];
      const b = Math.max(0, 1 + state.imgBrightness + state.imgExposure * 0.45);
      const c = Math.max(0, state.imgContrast);
      const s = Math.max(0, state.imgSaturation);
      if (Math.abs(b - 1) > 0.01) parts.push("brightness(" + b.toFixed(3) + ")");
      if (Math.abs(c - 1) > 0.01) parts.push("contrast(" + c.toFixed(3) + ")");
      if (Math.abs(s - 1) > 0.01) parts.push("saturate(" + s.toFixed(3) + ")");
      if (state.imgBlur > 0.1) parts.push("blur(" + state.imgBlur.toFixed(1) + "px)");
      if (state.imgFilter === "grayscale") parts.push("grayscale(1)");
      else if (state.imgFilter === "sepia") parts.push("sepia(0.9)");
      else if (state.imgFilter === "warm") parts.push("sepia(0.35) saturate(1.25) hue-rotate(-10deg)");
      else if (state.imgFilter === "cool") parts.push("saturate(1.1) hue-rotate(18deg) brightness(1.03)");
      else if (state.imgFilter === "invert") parts.push("invert(1)");
      return parts.length ? parts.join(" ") : "none";
    }

    // 3. Draw Base Layers (Media + Gradient) into workCanvas
    function drawBaseComposite(src, srcW, srcH, w, h, state, timeSec) {
      ensureSize(workCanvas, w, h);
      workCtx.save();
      workCtx.globalCompositeOperation = "source-over";
      workCtx.globalAlpha = 1;
      workCtx.filter = "none";
      workCtx.fillStyle = state.pureBlack ? "#000000" : "#08090a";
      workCtx.fillRect(0, 0, w, h);

      const hasMedia = !!src && state.mediaEnabled && srcW > 0 && srcH > 0;
      const showGrad = state.gradEnabled || !hasMedia;

      if (showGrad && !hasMedia) {
        renderGradient(workCtx, w, h, state, timeSec);
      }

      if (hasMedia) {
        const srcAspect = srcW / srcH;
        const dstAspect = w / h;
        let drawW, drawH;
        if (srcAspect > dstAspect) {
          drawH = h;
          drawW = h * srcAspect;
        } else {
          drawW = w;
          drawH = w / srcAspect;
        }
        drawW *= state.imgScale;
        drawH *= state.imgScale;
        const dx = (w - drawW) * 0.5 + state.imgPosX * w * 0.5;
        const dy = (h - drawH) * 0.5 + state.imgPosY * h * 0.5;

        if (state.gradEnabled && state.imgScale < 1) {
          renderGradient(workCtx, w, h, state, timeSec);
        }

        workCtx.save();
        workCtx.filter = buildMediaFilter(state);
        workCtx.drawImage(src, dx, dy, drawW, drawH);
        workCtx.restore();

        if (state.gradEnabled && state.gradOpacity > 0.005) {
          ensureSize(tempCanvas, w, h);
          renderGradient(tempCtx, w, h, state, timeSec);
          workCtx.save();
          workCtx.globalAlpha = clamp01(state.gradOpacity);
          workCtx.globalCompositeOperation = state.gradBlend || "overlay";
          workCtx.drawImage(tempCanvas, 0, 0);
          workCtx.restore();
        }
      }

      workCtx.restore();
    }

    // 4. Pixel-level spatial effects: Optics, Pixelate, Waves, Glass Distortion, Dither
    function applyPixelEffects(w, h, state, timeSec) {
      if (state.opticsEnabled && state.opticsSoftness > 0.01) {
        ensureSize(tempCanvas, w, h);
        tempCtx.clearRect(0, 0, w, h);
        tempCtx.drawImage(workCanvas, 0, 0);
        workCtx.save();
        workCtx.filter = "blur(" + (state.opticsSoftness * 14).toFixed(1) + "px)";
        workCtx.drawImage(tempCanvas, 0, 0);
        workCtx.restore();
      }

      if (state.pixelateEnabled && state.pixelateSize >= 4) {
        const blocks = Math.max(4, Math.min(240, Math.round(state.pixelateSize)));
        const pw = w >= h ? blocks : Math.max(4, Math.round(blocks * (w / h)));
        const ph = h > w ? blocks : Math.max(4, Math.round(blocks * (h / w)));
        ensureSize(tempCanvas, pw, ph);
        tempCtx.imageSmoothingEnabled = true;
        tempCtx.drawImage(workCanvas, 0, 0, pw, ph);
        workCtx.save();
        workCtx.imageSmoothingEnabled = false;
        workCtx.drawImage(tempCanvas, 0, 0, pw, ph, 0, 0, w, h);
        workCtx.restore();
      }

      const doWaves = state.wavesEnabled && state.wavesDisplace > 0.005;
      const doGlass = state.glassEnabled && state.glassMode !== "none" && state.glassAmount > 0.005;
      const doAberration = state.opticsEnabled && state.opticsAberration > 0.005;
      const isErrorDiff = state.ditherAlgo === "floyd-steinberg" || state.ditherAlgo === "atkinson" || state.ditherAlgo === "stucki" || state.ditherAlgo === "sierra";
      const doDither = state.ditherEnabled && !isErrorDiff && state.ditherStrength > 0.005;

      if (!doWaves && !doGlass && !doAberration && !doDither) return;

      const srcImg = workCtx.getImageData(0, 0, w, h);
      const srcData = srcImg.data;
      const outImg = workCtx.createImageData(w, h);
      const outData = outImg.data;

      const wOx = state.wavesOriginX * w;
      const wOy = state.wavesOriginY * h;
      const wFreq = 0.015 + state.wavesFrequency * 0.14;
      const wPhase = state.wavesPhase * Math.PI * 2 - timeSec * 2.6;
      const wAmp = state.wavesDisplace * Math.min(w, h) * 0.055;
      const wSharp = 1 + state.wavesSharpness * 2.2;
      const wFalloff = state.wavesFalloff * 2.6;
      const diag = Math.hypot(w, h) * 0.5;

      const gMode = state.glassMode;
      const gAmt = state.glassAmount;
      const gStrips = Math.max(4, Math.round(state.glassStrips));
      const gShad = state.glassShadows;
      const gHigh = state.glassHighlights;
      const stripW = w / gStrips;
      const cellS = Math.max(8, Math.min(w, h) / Math.max(4, gStrips * 0.55));

      const abShift = doAberration ? state.opticsAberration * Math.max(4, w * 0.018) : 0;

      const dAlgo = state.ditherAlgo;
      const dMatSize = Number(state.ditherMatrix) || 4;
      const dMat = dMatSize === 2 ? BAYER_2 : dMatSize === 8 ? BAYER_8 : BAYER_4;
      const dPat = Math.max(1, Math.round(state.ditherPatternSize));
      const dLevels = Math.max(2, Math.round(state.ditherLevels));
      const dStr = state.ditherStrength;
      const dLuma = state.ditherQuantize === "luma";

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let sx = x;
          let sy = y;
          let shade = 1.0;
          let spec = 0.0;

          if (doWaves) {
            const dx = x - wOx;
            const dy = y - wOy;
            const dist = Math.hypot(dx, dy) + 0.001;
            const atten = Math.exp(-(dist / diag) * wFalloff);
            let s = Math.sin(dist * wFreq + wPhase);
            if (wSharp > 1.05) {
              s = Math.sign(s) * Math.pow(Math.abs(s), 1 / wSharp);
            }
            const push = s * wAmp * atten;
            sx += (dx / dist) * push;
            sy += (dy / dist) * push;
          }

          if (doGlass) {
            if (gMode === "fluted") {
              const u = ((x % stripW) / stripW) * 2 - 1;
              const refract = Math.sin(u * Math.PI) * stripW * 0.45 * gAmt;
              sx += refract;
              if (u < -0.65) shade -= gShad * 0.35 * ((-0.65 - u) / 0.35);
              if (u > 0.68) spec += gHigh * 55 * ((u - 0.68) / 0.32);
            } else if (gMode === "mosaic") {
              const ux = ((x % cellS) / cellS) * 2 - 1;
              const uy = ((y % cellS) / cellS) * 2 - 1;
              sx += Math.sin(ux * Math.PI) * cellS * 0.38 * gAmt;
              sy += Math.sin(uy * Math.PI) * cellS * 0.38 * gAmt;
              const edge = Math.max(Math.abs(ux), Math.abs(uy));
              if (edge > 0.82) {
                shade -= gShad * 0.32 * ((edge - 0.82) / 0.18);
                spec += gHigh * 35 * ((edge - 0.82) / 0.18);
              }
            } else if (gMode === "ripple") {
              const dx = x - wOx;
              const dy = y - wOy;
              const dist = Math.hypot(dx, dy) + 0.001;
              const ring = Math.sin(dist * (0.04 + gStrips * 0.004) - timeSec * 1.8);
              const push = ring * gAmt * 22;
              sx += (dx / dist) * push;
              sy += (dy / dist) * push;
              spec += Math.max(0, ring) * gHigh * 32;
              shade -= Math.max(0, -ring) * gShad * 0.18;
            } else if (gMode === "frosted") {
              const fScale = 0.03 + (gStrips / 60) * 0.15;
              const n1 = Math.sin(x * fScale * 1.7 + Math.cos(y * fScale * 1.3) * 2.1);
              const n2 = Math.cos(y * fScale * 1.9 + Math.sin(x * fScale * 1.5) * 2.3);
              const jitter = (leoHash(x * 0.37, y * 0.37) - 0.5) * 1.2;
              sx += (n1 + jitter) * gAmt * 18;
              sy += (n2 - jitter) * gAmt * 18;
            }
          }

          let r, g, b;
          const ix = Math.max(0, Math.min(w - 1, Math.round(sx)));
          const iy = Math.max(0, Math.min(h - 1, Math.round(sy)));

          if (doAberration) {
            const nx = (x / w - 0.5) * 2;
            const ny = (y / h - 0.5) * 2;
            const rad = Math.hypot(nx, ny);
            const ox = Math.round(nx * abShift * rad);
            const oy = Math.round(ny * abShift * rad * 0.5);
            const rx = Math.max(0, Math.min(w - 1, ix + ox));
            const ry = Math.max(0, Math.min(h - 1, iy + oy));
            const bx = Math.max(0, Math.min(w - 1, ix - ox));
            const by = Math.max(0, Math.min(h - 1, iy - oy));
            r = srcData[(ry * w + rx) * 4];
            g = srcData[(iy * w + ix) * 4 + 1];
            b = srcData[(by * w + bx) * 4 + 2];
          } else {
            const pIdx = (iy * w + ix) * 4;
            r = srcData[pIdx];
            g = srcData[pIdx + 1];
            b = srcData[pIdx + 2];
          }

          r = clamp255(r * shade + spec);
          g = clamp255(g * shade + spec);
          b = clamp255(b * shade + spec);

          if (doDither) {
            const dx = Math.floor(x / dPat);
            const dy = Math.floor(y / dPat);
            let thresh;
            if (dAlgo === "white") {
              thresh = leoHash(dx * 1.13, dy * 1.71);
            } else if (dAlgo === "blue") {
              const ign = 52.9829189 * ((0.06711056 * dx + 0.00583715 * dy) % 1);
              thresh = ign - Math.floor(ign);
            } else {
              thresh = dMat[(dy % dMatSize) * dMatSize + (dx % dMatSize)];
            }
            const spread = (thresh - 0.5) * (255 / (dLevels - 1));
            const step = 255 / (dLevels - 1);
            const grPalKey = state.ditherPalette && state.ditherPalette !== "none" ? state.ditherPalette : null;
            const grPalRgb = grPalKey && window.GrainradEffects ? window.GrainradEffects.RETRO_PALETTES_RGB[grPalKey] : null;
            if (grPalRgb) {
              const best = window.GrainradEffects.nearestPaletteColor(
                clamp255(r + spread),
                clamp255(g + spread),
                clamp255(b + spread),
                grPalRgb
              );
              r = r + (best[0] - r) * dStr;
              g = g + (best[1] - g) * dStr;
              b = b + (best[2] - b) * dStr;
            } else if (dLuma) {
              const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
              const qLum = clamp255(Math.round((lum + spread) / step) * step);
              const ratio = lum > 1 ? qLum / lum : 0;
              const nr = clamp255(r * ratio);
              const ng = clamp255(g * ratio);
              const nb = clamp255(b * ratio);
              r = r + (nr - r) * dStr;
              g = g + (ng - g) * dStr;
              b = b + (nb - b) * dStr;
            } else {
              const nr = clamp255(Math.round((r + spread) / step) * step);
              const ng = clamp255(Math.round((g + spread) / step) * step);
              const nb = clamp255(Math.round((b + spread) / step) * step);
              r = r + (nr - r) * dStr;
              g = g + (ng - g) * dStr;
              b = b + (nb - b) * dStr;
            }
          }

          const oIdx = (y * w + x) * 4;
          outData[oIdx] = r;
          outData[oIdx + 1] = g;
          outData[oIdx + 2] = b;
          outData[oIdx + 3] = 255;
        }
      }

      workCtx.putImageData(outImg, 0, 0);
    }

    // 5. Light Effect (Glow, Light Rays, Iridescence, Caustics)
    function applyLight(w, h, state, timeSec) {
      if (!state.lightEnabled || state.lightMode === "none" || state.lightIntensity <= 0.005) return;
      const mode = state.lightMode;
      const intensity = state.lightIntensity;
      const radius = Math.max(0.15, state.lightRadius);
      const sx = state.lightSourceX * w;
      const sy = state.lightSourceY * h;

      workCtx.save();
      if (mode === "glow") {
        workCtx.globalCompositeOperation = "screen";
        const r = Math.hypot(w, h) * radius * 0.65;
        const grad = workCtx.createRadialGradient(sx, sy, 0, sx, sy, r);
        grad.addColorStop(0, "rgba(180, 255, 240, " + (0.75 * intensity).toFixed(3) + ")");
        grad.addColorStop(0.35, "rgba(95, 244, 219, " + (0.38 * intensity).toFixed(3) + ")");
        grad.addColorStop(1, "rgba(0, 0, 0, 0)");
        workCtx.fillStyle = grad;
        workCtx.fillRect(0, 0, w, h);
      } else if (mode === "rays") {
        workCtx.globalCompositeOperation = "screen";
        const rayCount = Math.round(10 + radius * 18);
        const len = Math.hypot(w, h) * 1.2;
        for (let i = 0; i < rayCount; i++) {
          const baseAngle = (i / rayCount) * Math.PI * 2 + timeSec * 0.14;
          const shimmer = 0.55 + 0.45 * Math.sin(i * 2.7 + timeSec * 1.3);
          const spread = (Math.PI / rayCount) * (0.45 + 0.35 * radius);
          workCtx.beginPath();
          workCtx.moveTo(sx, sy);
          workCtx.lineTo(sx + Math.cos(baseAngle - spread) * len, sy + Math.sin(baseAngle - spread) * len);
          workCtx.lineTo(sx + Math.cos(baseAngle + spread) * len, sy + Math.sin(baseAngle + spread) * len);
          workCtx.closePath();
          const g = workCtx.createRadialGradient(sx, sy, 0, sx, sy, len * 0.85);
          g.addColorStop(0, "rgba(210, 255, 248, " + (0.28 * intensity * shimmer).toFixed(3) + ")");
          g.addColorStop(0.6, "rgba(95, 244, 219, " + (0.08 * intensity * shimmer).toFixed(3) + ")");
          g.addColorStop(1, "rgba(0, 0, 0, 0)");
          workCtx.fillStyle = g;
          workCtx.fill();
        }
      } else if (mode === "iridescence") {
        const lw = Math.max(80, Math.round(w * 0.25));
        const lh = Math.max(60, Math.round(h * 0.25));
        ensureSize(tempCanvas, lw, lh);
        const img = tempCtx.createImageData(lw, lh);
        const d = img.data;
        const bands = 2.5 + radius * 8;
        for (let y = 0; y < lh; y++) {
          for (let x = 0; x < lw; x++) {
            const nx = x / lw;
            const ny = y / lh;
            const phase = (nx * 1.2 + ny * 0.8 + Math.sin(nx * 4 + timeSec * 0.7) * 0.25) * bands + timeSec * 0.9;
            const idx = (y * lw + x) * 4;
            d[idx] = Math.round((0.5 + 0.5 * Math.sin(phase)) * 255);
            d[idx + 1] = Math.round((0.5 + 0.5 * Math.sin(phase + 2.094)) * 255);
            d[idx + 2] = Math.round((0.5 + 0.5 * Math.sin(phase + 4.188)) * 255);
            d[idx + 3] = Math.round(clamp01(intensity * 0.75) * 255);
          }
        }
        tempCtx.putImageData(img, 0, 0);
        workCtx.globalCompositeOperation = "color-dodge";
        workCtx.drawImage(tempCanvas, 0, 0, w, h);
      } else if (mode === "caustics") {
        const lw = Math.max(96, Math.round(w * 0.3));
        const lh = Math.max(72, Math.round(h * 0.3));
        ensureSize(tempCanvas, lw, lh);
        const img = tempCtx.createImageData(lw, lh);
        const d = img.data;
        const sc = 4.5 + (1 - radius) * 10;
        for (let y = 0; y < lh; y++) {
          const ny = (y / lh) * sc;
          for (let x = 0; x < lw; x++) {
            const nx = (x / lw) * sc;
            const v1 = Math.sin(nx + Math.sin(ny * 1.2 + timeSec * 0.9));
            const v2 = Math.cos(ny - Math.cos(nx * 1.1 - timeSec * 0.7));
            const v3 = Math.sin((nx + ny) * 0.75 + timeSec * 0.6);
            const web = Math.pow(Math.max(0, 1 - Math.abs(v1 + v2 + v3) * 0.55), 3.2);
            const idx = (y * lw + x) * 4;
            d[idx] = Math.round(web * 170 * intensity);
            d[idx + 1] = Math.round(web * 255 * intensity);
            d[idx + 2] = Math.round(web * 235 * intensity);
            d[idx + 3] = 255;
          }
        }
        tempCtx.putImageData(img, 0, 0);
        workCtx.globalCompositeOperation = "screen";
        workCtx.drawImage(tempCanvas, 0, 0, w, h);
      }
      workCtx.restore();
    }

    // 6. Halftone (Dots, Rings, Squares, Triangles, Rhombus)
    function applyHalftone(w, h, state) {
      if (!state.halftoneEnabled) return;
      const cell = Math.max(5, Math.round((state.halftoneCellSize / 1080) * Math.max(w, h)));
      const cols = Math.ceil(w / cell) + 1;
      const rows = Math.ceil(h / cell) + 1;
      const srcImg = workCtx.getImageData(0, 0, w, h).data;

      ensureSize(tempCanvas, w, h);
      tempCtx.save();
      tempCtx.clearRect(0, 0, w, h);
      if (state.halftonePaper > 0.005) {
        tempCtx.drawImage(workCanvas, 0, 0);
        tempCtx.globalAlpha = clamp01(state.halftonePaper);
        tempCtx.fillStyle = state.halftonePaperColor || "#0d0f12";
        tempCtx.fillRect(0, 0, w, h);
        tempCtx.globalAlpha = 1;
      } else {
        tempCtx.drawImage(workCanvas, 0, 0);
      }

      const style = state.halftoneStyle;
      const maxR = cell * 0.5 * state.halftoneDotScale;
      const stagger = state.halftoneStagger;
      const mono = state.halftoneColor === "mono";

      for (let ry = 0; ry < rows; ry++) {
        const yOff = ry * cell + cell * 0.5;
        const xShift = stagger && (ry & 1) ? cell * 0.5 : 0;
        for (let rx = 0; rx < cols; rx++) {
          const xOff = rx * cell + cell * 0.5 - xShift;
          const sx = Math.max(0, Math.min(w - 1, Math.round(xOff)));
          const sy = Math.max(0, Math.min(h - 1, Math.round(yOff)));
          const idx = (sy * w + sx) * 4;
          const r = srcImg[idx];
          const g = srcImg[idx + 1];
          const b = srcImg[idx + 2];
          const luma = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
          const rad = luma * maxR;
          if (rad < 0.6) continue;

          tempCtx.fillStyle = mono ? "#5ff4db" : "rgb(" + r + "," + g + "," + b + ")";
          tempCtx.strokeStyle = tempCtx.fillStyle;

          if (style === "dots") {
            tempCtx.beginPath();
            tempCtx.arc(xOff, yOff, rad, 0, Math.PI * 2);
            tempCtx.fill();
          } else if (style === "rings") {
            tempCtx.lineWidth = Math.max(1, rad * 0.35);
            tempCtx.beginPath();
            tempCtx.arc(xOff, yOff, rad * 0.85, 0, Math.PI * 2);
            tempCtx.stroke();
          } else if (style === "squares") {
            tempCtx.fillRect(xOff - rad, yOff - rad, rad * 2, rad * 2);
          } else if (style === "triangles") {
            tempCtx.beginPath();
            tempCtx.moveTo(xOff, yOff - rad * 1.15);
            tempCtx.lineTo(xOff + rad * 1.05, yOff + rad * 0.85);
            tempCtx.lineTo(xOff - rad * 1.05, yOff + rad * 0.85);
            tempCtx.closePath();
            tempCtx.fill();
          } else if (style === "rhombus") {
            tempCtx.beginPath();
            tempCtx.moveTo(xOff, yOff - rad * 1.15);
            tempCtx.lineTo(xOff + rad * 1.15, yOff);
            tempCtx.lineTo(xOff, yOff + rad * 1.15);
            tempCtx.lineTo(xOff - rad * 1.15, yOff);
            tempCtx.closePath();
            tempCtx.fill();
          }
        }
      }

      tempCtx.restore();
      workCtx.drawImage(tempCanvas, 0, 0);
    }

    // 7. Plaid (Woven horizontal + vertical color bands)
    function applyPlaid(w, h, state) {
      if (!state.plaidEnabled) return;
      const colSize = Math.max(8, Math.round((state.plaidColSize / 1080) * Math.max(w, h)));
      const rowSize = Math.max(8, Math.round((state.plaidRowSize / 1080) * Math.max(w, h)));
      const bandRatio = clamp01(state.plaidBandWidth);
      const srcImg = workCtx.getImageData(0, 0, w, h).data;

      ensureSize(tempCanvas, w, h);
      tempCtx.save();
      tempCtx.fillStyle = state.pureBlack ? "#000000" : "#0b0d10";
      tempCtx.fillRect(0, 0, w, h);

      tempCtx.translate(w * 0.5, h * 0.5);
      tempCtx.rotate((state.plaidAngle * Math.PI) / 180);
      tempCtx.translate(-w * 0.5, -h * 0.5);
      tempCtx.globalCompositeOperation = state.plaidBlend || "screen";

      const mono = state.plaidColor === "mono";
      const pad = Math.hypot(w, h) * 0.25;

      for (let x = -pad; x < w + pad; x += colSize) {
        const sx = Math.max(0, Math.min(w - 1, Math.round(x + colSize * 0.5)));
        const sy = Math.floor(h * 0.5);
        const idx = (sy * w + sx) * 4;
        const r = srcImg[idx], g = srcImg[idx + 1], b = srcImg[idx + 2];
        tempCtx.fillStyle = mono ? "rgba(95,244,219,0.55)" : "rgba(" + r + "," + g + "," + b + ",0.65)";
        tempCtx.fillRect(x, -pad, Math.max(1, colSize * bandRatio), h + pad * 2);
      }

      for (let y = -pad; y < h + pad; y += rowSize) {
        const sx = Math.floor(w * 0.5);
        const sy = Math.max(0, Math.min(h - 1, Math.round(y + rowSize * 0.5)));
        const idx = (sy * w + sx) * 4;
        const r = srcImg[idx], g = srcImg[idx + 1], b = srcImg[idx + 2];
        tempCtx.fillStyle = mono ? "rgba(180,255,240,0.55)" : "rgba(" + r + "," + g + "," + b + ",0.65)";
        tempCtx.fillRect(-pad, y, w + pad * 2, Math.max(1, rowSize * bandRatio));
      }

      tempCtx.restore();
      workCtx.drawImage(tempCanvas, 0, 0);
    }

    // 8. ASCII Engine (Exact leo-code-art Hero + Pryzm ASCII Styles)
    function applyAscii(outCtx, outW, outH, state) {
      const cols = Math.max(24, Math.min(240, Math.round(state.cols)));
      const cellAspect = state.cellRatio || 1.61;
      const rows = Math.max(10, Math.round(cols / ((outW / outH) * cellAspect)));
      const cw = outW / cols;
      const ch = outH / rows;

      ensureSize(sampleCanvas, cols, rows);
      sampleCtx.drawImage(workCanvas, 0, 0, cols, rows);
      const imgData = sampleCtx.getImageData(0, 0, cols, rows).data;

      outCtx.save();
      outCtx.globalCompositeOperation = "source-over";
      if (state.asciiBg === "transparent") {
        outCtx.drawImage(workCanvas, 0, 0, outW, outH);
        outCtx.fillStyle = "rgba(8, 9, 10, 0.55)";
        outCtx.fillRect(0, 0, outW, outH);
      } else {
        outCtx.fillStyle = state.pureBlack ? "#000000" : "#08090a";
        outCtx.fillRect(0, 0, outW, outH);
      }

      const style = state.asciiStyle || "characters";
      const ramp = resolveRamp(state);
      const rampMax = ramp.length - 1;
      const lut = PALETTES[state.palette] || PALETTES["leo-mint"];
      const useOriginalRgb = state.palette === "original-rgb";
      const doBloom = state.bloom > 0;

      if (style === "characters") {
        outCtx.font = "500 " + (cw * 1.62).toFixed(2) + "px Plex, ui-monospace, monospace";
        outCtx.textBaseline = "middle";
        outCtx.textAlign = "center";
      }

      let lightImg = null;
      let farImg = null;
      if (doBloom) {
        ensureSize(lightCanvas, cols, rows);
        ensureSize(farCanvas, cols, rows);
        lightImg = lightCtx.createImageData(cols, rows);
        farImg = farCtx.createImageData(cols, rows);
      }

      const lines = new Array(rows);

      for (let y = 0; y < rows; y++) {
        let rowStr = "";
        for (let x = 0; x < cols; x++) {
          const idx = (y * cols + x) * 4;
          const sr = imgData[idx];
          const sg = imgData[idx + 1];
          const sb = imgData[idx + 2];

          let luma = (0.2126 * sr + 0.7152 * sg + 0.0722 * sb) / 255;
          if (state.invert) luma = 1 - luma;
          luma = clamp01((luma - 0.5) * state.contrast + 0.5 + state.brightness);

          if (state.vignette) {
            const dl = clamp01((x - 3) / 29) * clamp01((cols - x) / 15);
            luma *= dl;
          }

          const ditherVal = state.dither ? (leoHash(x, y) * 0.18 - 0.05) : 0;
          const charMetric = clamp01(luma * 0.95 + ditherVal);
          const charIdx = Math.floor(charMetric * rampMax);
          const chGlyph = ramp[charIdx];
          rowStr += chGlyph;

          if (chGlyph === " " || luma < state.threshold) {
            continue;
          }

          let r, g, b, fillCss;
          if (useOriginalRgb) {
            const boost = clamp01(luma * 1.15);
            r = Math.min(255, Math.round(sr * (0.4 + 0.85 * boost)));
            g = Math.min(255, Math.round(sg * (0.4 + 0.85 * boost)));
            b = Math.min(255, Math.round(sb * (0.4 + 0.85 * boost)));
            fillCss = "rgb(" + r + "," + g + "," + b + ")";
          } else {
            const lutIdx = Math.round(clamp01(luma * 1.13) * 127);
            const entry = lut[lutIdx];
            r = entry.r;
            g = entry.g;
            b = entry.b;
            fillCss = entry.css;
          }

          const cx = (x + 0.5) * cw;
          const cy = (y + 0.52) * ch;

          if (style === "characters") {
            outCtx.fillStyle = fillCss;
            outCtx.fillText(chGlyph, cx, cy);
          } else if (style === "blocks") {
            outCtx.fillStyle = fillCss;
            const bw = cw * (0.25 + 0.72 * luma);
            const bh = ch * (0.25 + 0.72 * luma);
            outCtx.fillRect(cx - bw * 0.5, cy - bh * 0.5, bw, bh);
          } else if (style === "dots") {
            outCtx.fillStyle = fillCss;
            const rad = Math.min(cw, ch) * 0.48 * luma;
            outCtx.beginPath();
            outCtx.arc(cx, cy, Math.max(0.6, rad), 0, Math.PI * 2);
            outCtx.fill();
          } else if (style === "lines") {
            outCtx.strokeStyle = fillCss;
            outCtx.lineWidth = Math.max(1, ch * 0.28 * luma);
            outCtx.beginPath();
            outCtx.moveTo(x * cw + cw * 0.1, cy);
            outCtx.lineTo((x + 1) * cw - cw * 0.1, cy);
            outCtx.stroke();
          } else if (style === "cross") {
            outCtx.strokeStyle = fillCss;
            outCtx.lineWidth = Math.max(1, Math.min(cw, ch) * 0.22 * luma);
            const arm = Math.min(cw, ch) * 0.42 * luma;
            outCtx.beginPath();
            outCtx.moveTo(cx - arm, cy);
            outCtx.lineTo(cx + arm, cy);
            outCtx.moveTo(cx, cy - arm);
            outCtx.lineTo(cx, cy + arm);
            outCtx.stroke();
          } else if (style === "diagonal") {
            outCtx.strokeStyle = fillCss;
            outCtx.lineWidth = Math.max(1, Math.min(cw, ch) * 0.25 * luma);
            const arm = Math.min(cw, ch) * 0.45 * luma;
            outCtx.beginPath();
            if (luma > 0.5) {
              outCtx.moveTo(cx - arm, cy + arm);
              outCtx.lineTo(cx + arm, cy - arm);
            } else {
              outCtx.moveTo(cx - arm, cy - arm);
              outCtx.lineTo(cx + arm, cy + arm);
            }
            outCtx.stroke();
          }

          if (doBloom) {
            const cov = 0.12 + 0.72 * (charIdx / rampMax);
            const lr = r * cov;
            const lg = g * cov;
            const lb = b * cov;
            lightImg.data[idx] = Math.min(255, lr);
            lightImg.data[idx + 1] = Math.min(255, lg);
            lightImg.data[idx + 2] = Math.min(255, lb);
            lightImg.data[idx + 3] = 255;

            farImg.data[idx] = Math.min(255, (lr * lr) / 255);
            farImg.data[idx + 1] = Math.min(255, (lg * lg) / 255);
            farImg.data[idx + 2] = Math.min(255, (lb * lb) / 255);
            farImg.data[idx + 3] = 255;
          }
        }
        lines[y] = rowStr;
      }

      if (doBloom) {
        lightCtx.putImageData(lightImg, 0, 0);
        farCtx.putImageData(farImg, 0, 0);

        const strength = state.bloom / 100;
        outCtx.save();
        outCtx.globalCompositeOperation = "screen";

        outCtx.globalAlpha = Math.min(1, 0.42 * strength);
        outCtx.filter = "blur(" + Math.max(2, cw * 1.1).toFixed(1) + "px)";
        outCtx.drawImage(lightCanvas, 0, 0, outW, outH);

        outCtx.globalAlpha = Math.min(1, 0.92 * strength);
        outCtx.filter = "blur(" + Math.max(6, cw * 3.4).toFixed(1) + "px)";
        outCtx.drawImage(farCanvas, 0, 0, outW, outH);

        outCtx.restore();
      }

      outCtx.restore();
      return { cols, rows, lines };
    }

    // 9. Film Grain (Always last, Pryzm)
    function applyGrain(outCtx, w, h, state, timeSec) {
      if (!state.grainEnabled || state.grainAmount <= 0.002) return;
      const gSize = Math.max(0.5, state.grainSize || 1.2);
      const gw = Math.max(64, Math.min(360, Math.round(w / (gSize * 2.2))));
      const gh = Math.max(48, Math.min(270, Math.round(h / (gSize * 2.2))));
      ensureSize(grainCanvas, gw, gh);
      const img = grainCtx.createImageData(gw, gh);
      const d = img.data;
      const seed = Math.floor(timeSec * 24) * 19.37;
      for (let i = 0; i < d.length; i += 4) {
        const p = i >> 2;
        const v = Math.floor(leoHash((p % gw) + seed, Math.floor(p / gw) - seed) * 255);
        d[i] = v;
        d[i + 1] = v;
        d[i + 2] = v;
        d[i + 3] = 255;
      }
      grainCtx.putImageData(img, 0, 0);
      outCtx.save();
      outCtx.globalCompositeOperation = "overlay";
      outCtx.globalAlpha = clamp01(state.grainAmount * 2.2);
      outCtx.imageSmoothingEnabled = gSize < 1.2;
      outCtx.drawImage(grainCanvas, 0, 0, w, h);
      outCtx.restore();
    }

    // 10. Pattern Layer Mask (Bento, Rounded, Mosaic, Circle)
    function applyPatternMask(outCtx, w, h, state) {
      if (!state.patternEnabled) return;
      ensureSize(tempCanvas, w, h);
      tempCtx.clearRect(0, 0, w, h);
      tempCtx.drawImage(outCtx.canvas, 0, 0, w, h);

      outCtx.save();
      outCtx.globalCompositeOperation = "source-over";
      outCtx.fillStyle = state.patternGapColor || "#08090a";
      outCtx.fillRect(0, 0, w, h);

      const cols = Math.max(2, Math.min(10, Math.round(state.patternCols)));
      const rows = Math.max(2, Math.min(10, Math.round(state.patternRows)));
      const gap = Math.max(0, state.patternGap);
      const rad = Math.max(0, state.patternRadius);
      const layout = state.patternLayout || "bento";
      const seed = state.patternSeed || 1;

      const cellW = (w - gap * (cols + 1)) / cols;
      const cellH = (h - gap * (rows + 1)) / rows;

      function drawRoundedClip(x, y, rw, rh, r, isCircle) {
        outCtx.save();
        outCtx.beginPath();
        if (isCircle) {
          outCtx.ellipse(x + rw * 0.5, y + rh * 0.5, rw * 0.5, rh * 0.5, 0, 0, Math.PI * 2);
        } else {
          const cr = Math.min(r, rw * 0.5, rh * 0.5);
          outCtx.moveTo(x + cr, y);
          outCtx.arcTo(x + rw, y, x + rw, y + rh, cr);
          outCtx.arcTo(x + rw, y + rh, x, y + rh, cr);
          outCtx.arcTo(x, y + rh, x, y, cr);
          outCtx.arcTo(x, y, x + rw, y, cr);
          outCtx.closePath();
        }
        outCtx.clip();
        outCtx.drawImage(tempCanvas, 0, 0, w, h);
        outCtx.restore();
      }

      if (layout === "rounded" || layout === "circle") {
        const isCircle = layout === "circle";
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            const x = gap + c * (cellW + gap);
            const y = gap + r * (cellH + gap);
            drawRoundedClip(x, y, cellW, cellH, rad, isCircle);
          }
        }
      } else {
        const used = Array.from({ length: rows }, () => new Array(cols).fill(false));
        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            if (used[r][c]) continue;
            const hVal = leoHash(c * 3.1 + seed * 7.3, r * 5.7 + seed * 2.9);
            let spanC = 1;
            let spanR = 1;
            if (layout === "bento") {
              if (hVal > 0.68 && c + 1 < cols && !used[r][c + 1]) spanC = 2;
              if (hVal > 0.82 && r + 1 < rows && !used[r + 1][c] && (spanC === 1 || !used[r + 1][c + 1])) spanR = 2;
            } else {
              if (hVal > 0.55 && c + 1 < cols && !used[r][c + 1]) spanC = 2;
              else if (hVal < 0.3 && r + 1 < rows && !used[r + 1][c]) spanR = 2;
            }
            for (let rr = r; rr < r + spanR; rr++) {
              for (let cc = c; cc < c + spanC; cc++) used[rr][cc] = true;
            }
            const x = gap + c * (cellW + gap);
            const y = gap + r * (cellH + gap);
            const rw = spanC * cellW + (spanC - 1) * gap;
            const rh = spanR * cellH + (spanR - 1) * gap;
            drawRoundedClip(x, y, rw, rh, rad, false);
          }
        }
      }

      outCtx.restore();
    }

    // Master frame render
    function render(outCtx, outW, outH, src, srcW, srcH, state, timeSec) {
      const gr = window.GrainradEffects;
      const heavyPixel =
        (state.wavesEnabled && state.wavesDisplace > 0.005) ||
        (state.glassEnabled && state.glassMode !== "none" && state.glassAmount > 0.005) ||
        (state.opticsEnabled && state.opticsAberration > 0.005) ||
        (state.ditherEnabled && state.ditherStrength > 0.005) ||
        state.grPixelSortEnabled ||
        state.grEdgeEnabled ||
        state.grContourEnabled ||
        state.grCrosshatchEnabled ||
        state.grVhsEnabled;

      const maxWorkW = state._exporting ? outW : (heavyPixel ? 640 : Math.min(outW, 960));
      const scale = outW > maxWorkW ? maxWorkW / outW : 1;
      const workW = Math.max(64, Math.round(outW * scale));
      const workH = Math.max(48, Math.round(outH * scale));

      drawBaseComposite(src, srcW, srcH, workW, workH, state, timeSec);
      if (gr) gr.applyPreprocessing(workCtx, workW, workH, state);
      applyPixelEffects(workW, workH, state, timeSec);
      if (gr && state.ditherEnabled) {
        gr.applyErrorDiffusionDither(workCtx, workW, workH, state);
      }
      if (gr) {
        gr.applyPixelSort(workCtx, workW, workH, state);
        gr.applyEdgeDetection(workCtx, workW, workH, state);
        gr.applyContour(workCtx, workW, workH, state);
        gr.applyCrosshatch(workCtx, workW, workH, state);
        gr.applyThreshold(workCtx, workW, workH, state);
        gr.applyVhs(workCtx, workW, workH, state, timeSec);
      }
      applyLight(workW, workH, state, timeSec);
      applyHalftone(workW, workH, state);
      applyPlaid(workW, workH, state);

      let asciiInfo = { cols: state.cols, rows: Math.round(state.cols / ((outW / outH) * (state.cellRatio || 1.61))), lines: [] };

      if (state.asciiEnabled) {
        asciiInfo = applyAscii(outCtx, outW, outH, state);
      } else {
        outCtx.save();
        outCtx.globalCompositeOperation = "source-over";
        outCtx.imageSmoothingEnabled = !state.pixelateEnabled;
        outCtx.drawImage(workCanvas, 0, 0, outW, outH);
        outCtx.restore();
      }

      applyGrain(outCtx, outW, outH, state, timeSec);
      if (gr) gr.applyPostProcessing(outCtx, outW, outH, state, timeSec);
      applyPatternMask(outCtx, outW, outH, state);

      return asciiInfo;
    }

    // Crisp Vector SVG export of current ASCII frame
    function buildAsciiSvg(outW, outH, state) {
      const cols = Math.max(24, Math.min(240, Math.round(state.cols)));
      const cellAspect = state.cellRatio || 1.61;
      const rows = Math.max(10, Math.round(cols / ((outW / outH) * cellAspect)));
      const cw = outW / cols;
      const ch = outH / rows;

      ensureSize(sampleCanvas, cols, rows);
      sampleCtx.drawImage(workCanvas, 0, 0, cols, rows);
      const imgData = sampleCtx.getImageData(0, 0, cols, rows).data;

      const ramp = resolveRamp(state);
      const rampMax = ramp.length - 1;
      const lut = PALETTES[state.palette] || PALETTES["leo-mint"];
      const useOriginalRgb = state.palette === "original-rgb";
      const bg = state.pureBlack ? "#000000" : "#08090a";
      const fontSize = (cw * 1.62).toFixed(2);
      const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

      const parts = [
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + outW + " " + outH + '" width="' + outW + '" height="' + outH + '">',
        '<rect width="100%" height="100%" fill="' + bg + '"/>',
        '<g font-family="IBM Plex Mono, ui-monospace, monospace" font-weight="500" font-size="' + fontSize + '" text-anchor="middle" dominant-baseline="central">',
      ];

      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          const idx = (y * cols + x) * 4;
          const sr = imgData[idx], sg = imgData[idx + 1], sb = imgData[idx + 2];
          let luma = (0.2126 * sr + 0.7152 * sg + 0.0722 * sb) / 255;
          if (state.invert) luma = 1 - luma;
          luma = clamp01((luma - 0.5) * state.contrast + 0.5 + state.brightness);
          if (state.vignette) {
            luma *= clamp01((x - 3) / 29) * clamp01((cols - x) / 15);
          }
          const ditherVal = state.dither ? (leoHash(x, y) * 0.18 - 0.05) : 0;
          const charIdx = Math.floor(clamp01(luma * 0.95 + ditherVal) * rampMax);
          const chGlyph = ramp[charIdx];
          if (chGlyph === " " || luma < state.threshold) continue;

          let fillCss;
          if (useOriginalRgb) {
            const boost = clamp01(luma * 1.15);
            const r = Math.min(255, Math.round(sr * (0.4 + 0.85 * boost)));
            const g = Math.min(255, Math.round(sg * (0.4 + 0.85 * boost)));
            const b = Math.min(255, Math.round(sb * (0.4 + 0.85 * boost)));
            fillCss = "rgb(" + r + "," + g + "," + b + ")";
          } else {
            fillCss = lut[Math.round(clamp01(luma * 1.13) * 127)].css;
          }
          const cx = ((x + 0.5) * cw).toFixed(1);
          const cy = ((y + 0.52) * ch).toFixed(1);
          parts.push('<text x="' + cx + '" y="' + cy + '" fill="' + fillCss + '">' + esc(chGlyph) + "</text>");
        }
      }
      parts.push("</g></svg>");
      return parts.join("");
    }

    return { render, buildAsciiSvg };
  }

  window.PryzmEngine = {
    createEngine,
    PALETTES,
    RAMPS,
    GRADIENT_PRESETS,
  };
})();
