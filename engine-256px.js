/**
 * engine-256px.js — 256px Unified Real-Time Visual & ASCII Engine
 * Single deterministic pipeline:
 *   1. Source Layer     : media (video / animated GIF / image), gradient, pattern, blobs
 *   2. Pre-Processing   : brightness, contrast, saturation, hue, gamma, sharpness, invert, threshold/duotone
 *   3. Geometry & Optics: optics (chromatic / barrel / prism), waves, glass, pixelate, plaid, pixelSort
 *   4. Stylization      : edge (sobel / prewitt / laplacian / contour / crosshatch), halftone, dither, ascii
 *   5. Post-FX & Analog : light (rays / glow / iridescence / caustics), crt, vhs, grain
 */
(function (global) {
  "use strict";

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
  const clamp255 = (v) => (v < 0 ? 0 : v > 255 ? 255 : v | 0);
  const lerp = (a, b, t) => a + (b - a) * t;

  function hexToRgb(hex) {
    const h = String(hex || "#ffffff").replace("#", "").trim();
    const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.padEnd(6, "0");
    const n = parseInt(full.slice(0, 6), 16) || 0;
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  }

  function rgbToHex(r, g, b) {
    return (
      "#" +
      ((1 << 24) | (clamp255(r) << 16) | (clamp255(g) << 8) | clamp255(b))
        .toString(16)
        .slice(1)
        .toUpperCase()
    );
  }

  // ---- Color Palettes ----
  const PALETTES = {
    monochrome: [[8, 8, 12], [244, 244, 240]],
    gameboy: [[15, 56, 15], [48, 98, 48], [139, 172, 15], [155, 188, 15]],
    cga: [[0, 0, 0], [85, 255, 255], [255, 85, 255], [255, 255, 255]],
    pico8: [
      [0, 0, 0], [29, 43, 83], [126, 37, 83], [0, 135, 81],
      [171, 82, 54], [95, 87, 79], [194, 195, 199], [255, 241, 232],
      [255, 0, 77], [255, 163, 0], [255, 236, 39], [0, 228, 54],
      [41, 173, 255], [131, 118, 156], [255, 119, 168], [255, 204, 170],
    ],
    c64: [
      [0, 0, 0], [255, 255, 255], [136, 0, 0], [170, 255, 238],
      [204, 68, 204], [0, 204, 85], [0, 0, 170], [238, 238, 119],
      [221, 136, 85], [102, 68, 0], [255, 119, 119], [51, 51, 51],
      [119, 119, 119], [170, 255, 102], [0, 136, 255], [187, 187, 187],
    ],
    cyberpunk: [[11, 8, 24], [62, 16, 108], [255, 42, 133], [0, 245, 212], [255, 240, 124]],
    risograph: [[18, 24, 42], [0, 120, 191], [255, 72, 176], [255, 232, 0], [248, 244, 234]],
    luminescent: [[14, 12, 20], [124, 58, 237], [244, 114, 182], [251, 182, 206], [255, 241, 248]],
    sepia: [[24, 16, 11], [82, 54, 34], [156, 115, 78], [218, 187, 148], [247, 235, 216]],
    rgb4: [
      [0, 0, 0], [255, 0, 0], [0, 255, 0], [0, 0, 255],
      [255, 255, 0], [255, 0, 255], [0, 255, 255], [255, 255, 255],
    ],
  };

  // Hero Mint/Cyan 128-level LUT
  const HERO_MINT_LUT = new Array(128);
  for (let i = 0; i < 128; i++) {
    const t = i / 127;
    let r, g, b;
    if (t < 0.35) {
      const k = t / 0.35;
      r = lerp(6, 18, k);
      g = lerp(24, 128, k);
      b = lerp(34, 116, k);
    } else if (t < 0.72) {
      const k = (t - 0.35) / 0.37;
      r = lerp(18, 112, k);
      g = lerp(128, 242, k);
      b = lerp(116, 204, k);
    } else {
      const k = (t - 0.72) / 0.28;
      r = lerp(112, 232, k);
      g = lerp(242, 255, k);
      b = lerp(204, 248, k);
    }
    HERO_MINT_LUT[i] = [r | 0, g | 0, b | 0];
  }

  const BAYER_4X4 = [
    [0, 8, 2, 10],
    [12, 4, 14, 6],
    [3, 11, 1, 9],
    [15, 7, 13, 5],
  ];

  const SOURCE_MODULE_IDS = ["gradient", "pattern", "blobs", "media"];

  const DEFAULT_PIPELINE_ORDER = [
    "adjust",
    "gradientMap",
    "optics",
    "waves",
    "glass",
    "pixelate",
    "plaid",
    "pixelSort",
    "edge",
    "halftone",
    "dither",
    "woodcut",
    "jpegGlitch",
    "ascii",
    "light",
    "flare",
    "crt",
    "vhs",
    "grain",
  ];

  const GRADIENT_MAP_PRESETS = {
    thermal:      { label: "Thermal",      colors: ["#07031A", "#8F1D78", "#FF6B2B", "#FFF7B2"] },
    cyberViolet:  { label: "Cyber Violet", colors: ["#080416", "#4C1D95", "#EC4899", "#FDE7F3"] },
    infrared:     { label: "Infrared",     colors: ["#050914", "#1D4ED8", "#FF2A5F", "#FFE66D"] },
    acidLime:     { label: "Acid Lime",    colors: ["#070B08", "#14532D", "#84CC16", "#F7FEE7"] },
    scVermilion:  { label: "SC Vermilion", colors: ["#0B090A", "#660708", "#E5383B", "#FFF1EB"] },
    chromeNoir:   { label: "Chrome Noir",  colors: ["#050507", "#3F3F46", "#D4D4D8", "#FFFFFF"] },
    sunsetGold:   { label: "Sunset Gold",  colors: ["#12061A", "#9A3412", "#F59E0B", "#FEF3C7"] },
    deepOcean:    { label: "Deep Ocean",   colors: ["#020B16", "#0E4D78", "#22D3EE", "#E0F9FF"] },
  };

  function normalizePipelineOrder(order) {
    const valid = new Set(DEFAULT_PIPELINE_ORDER);
    const out = [];
    const seen = new Set();
    if (Array.isArray(order)) {
      for (let i = 0; i < order.length; i++) {
        const id = order[i];
        if (valid.has(id) && !seen.has(id)) {
          seen.add(id);
          out.push(id);
        }
      }
    }
    for (let i = 0; i < DEFAULT_PIPELINE_ORDER.length; i++) {
      const id = DEFAULT_PIPELINE_ORDER[i];
      if (!seen.has(id)) {
        seen.add(id);
        out.push(id);
      }
    }
    return out;
  }

  // ---- Module Registry (for UI Index & Inspector) ----
  const MODULES = [
    { id: "gradient",    label: "Gradient",     group: "Source",   desc: "Linear, radial, conic & aurora shaders" },
    { id: "pattern",     label: "Pattern",      group: "Source",   desc: "Procedural geometric grids, dots & rings" },
    { id: "blobs",       label: "Blobs",        group: "Source",   desc: "Animated organic plasma metaballs" },
    { id: "media",       label: "Media",        group: "Source",   desc: "Image, video & animated GIF transform" },
    { id: "adjust",      label: "Adjust",       group: "Pre-FX",   desc: "Color grading, gamma, sharpen & duotone" },
    { id: "gradientMap", label: "Gradient Map", group: "Pre-FX",   desc: "4-stop luminance color ramp recoloring" },
    { id: "optics",      label: "Optics",       group: "Geometry", desc: "Chromatic RGB split, barrel & prism" },
    { id: "waves",       label: "Waves",        group: "Geometry", desc: "Animated sine, ripple, swirl & drift" },
    { id: "glass",       label: "Glass",        group: "Geometry", desc: "Fluted glass ribs, mosaic & frosted blur" },
    { id: "pixelate",    label: "Pixelate",     group: "Geometry", desc: "Square, mosaic & diamond pixelation" },
    { id: "plaid",       label: "Plaid",        group: "Geometry", desc: "Woven horizontal & vertical tartan streaks" },
    { id: "pixelSort",   label: "Pixel Sort",   group: "Geometry", desc: "Luminance-threshold directional sorting" },
    { id: "edge",        label: "Edge",         group: "Stylize",  desc: "Sobel, Prewitt, Laplacian, contour & hatch" },
    { id: "halftone",    label: "Halftone",     group: "Stylize",  desc: "Mono, color & CMYK dot/line screening" },
    { id: "dither",      label: "Dither",       group: "Stylize",  desc: "Floyd-Steinberg, Bayer, Atkinson & palettes" },
    { id: "woodcut",     label: "Woodcut",      group: "Stylize",  desc: "Medieval woodblock engraving & cross-hatch" },
    { id: "jpegGlitch",  label: "JPEG Glitch",  group: "Stylize",  desc: "8×8 DCT block crush, chroma bleed & slices" },
    { id: "ascii",       label: "ASCII",        group: "Stylize",  desc: "Real-time typography, Braille & bloom LUTs" },
    { id: "light",       label: "Light",        group: "Post-FX",  desc: "God rays, bloom glow, iridescence & caustics" },
    { id: "flare",       label: "Lens Flare",   group: "Post-FX",  desc: "Anamorphic streaks, ghosts, particles & Epsilon Glow" },
    { id: "crt",         label: "CRT",          group: "Post-FX",  desc: "Scanlines, phosphor mask, curvature & glitch" },
    { id: "vhs",         label: "VHS",          group: "Post-FX",  desc: "Tracking jitter, chroma bleed & tape noise" },
    { id: "grain",       label: "Grain",        group: "Post-FX",  desc: "Analog film grain overlay & additive noise" },
  ];

  function createDefaultState() {
    return {
      aspect: "fill",
      animate: true,
      speed: 1.0,
      pipelineOrder: DEFAULT_PIPELINE_ORDER.slice(),
      extractedPalette: ["#090910", "#4A2C7A", "#FF4D9D", "#9B7BFF", "#7EF5CE"],
      media: {
        enabled: false,
        fit: "cover",
        scale: 1.0,
        panX: 0.0,
        panY: 0.0,
        opacity: 1.0,
      },
      gradient: {
        enabled: true,
        mode: "aurora",
        color1: "#090910",
        color2: "#FF4D9D",
        color3: "#7B4DFF",
        color4: "#7EF5CE",
        angle: 135,
        warp: 0.55,
        flow: 0.7,
        scale: 1.0,
        contrast: 1.15,
        blend: "normal",
        opacity: 1.0,
        // Pryzm-compatible extras (stops = up to 6 colours; null keeps the 4-colour ramp)
        stops: null,
        centerX: 0.5,
        centerY: 0.5,
        detail: 3,
        reach: 1.3,
        stretch: 1,
        bias: 0,
      },
      pattern: {
        enabled: false,
        mode: "grid",
        scale: 28,
        thickness: 0.18,
        opacity: 0.65,
        rotation: 0,
        color: "#FFFFFF",
        blend: "screen",
      },
      blobs: {
        enabled: false,
        count: 5,
        size: 0.34,
        softness: 0.55,
        speed: 0.85,
        opacity: 0.92,
        blend: "screen",
        color1: "#FF4D9D",
        color2: "#5CE1E6",
        color3: "#A855F7",
      },
      adjust: {
        enabled: false,
        brightness: 0,
        contrast: 1.0,
        saturation: 1.0,
        hue: 0,
        gamma: 1.0,
        sharpness: 0,
        invert: false,
        threshold: false,
        thresholdLevel: 0.5,
        duotoneDark: "#0A0A0F",
        duotoneLight: "#FF72B6",
      },
      optics: {
        enabled: false,
        chromatic: 10,
        barrel: 0.15,
        prism: 0.35,
        softness: 0,
      },
      waves: {
        enabled: false,
        mode: "ripple",
        amplitude: 18,
        frequency: 4.5,
        speed: 1.0,
      },
      glass: {
        enabled: false,
        mode: "fluted",
        ribs: 26,
        refraction: 0.7,
        highlight: 0.45,
        shadow: 0.35,
        blur: 3,
        bump: 0,
      },
      pixelate: {
        enabled: false,
        mode: "square",
        size: 12,
        rows: 0,
      },
      plaid: {
        enabled: false,
        scale: 24,
        strength: 0.7,
        mix: 0.72,
        mode: "weave",
        columnSize: 21,
        columnStrength: 1,
      },
      pixelSort: {
        enabled: false,
        direction: "horizontal",
        thresholdLow: 0.2,
        thresholdHigh: 0.82,
        reverse: false,
        strength: 0.95,
      },
      edge: {
        enabled: false,
        mode: "sobel",
        strength: 1.8,
        threshold: 0.1,
        mix: 0.9,
        color: "#F5F5F0",
        bgColor: "#060609",
        invertBg: false,
      },
      halftone: {
        enabled: false,
        mode: "color",
        shape: "dot",
        cellSize: 8,
        angle: 30,
        contrast: 1.25,
        bgColor: "#08080C",
        inkColor: "#FFFFFF",
        style: "classic",
        dotScale: 1,
        paper: 0,
        emboss: 0,
        mix: 1,
        over: false,
      },
      dither: {
        enabled: false,
        algorithm: "floyd",
        palette: "luminescent",
        scale: 2,
        strength: 1.0,
        levels: 4,
        matrix: "bayer8",
        quantize: "luma",
      },
      ascii: {
        enabled: false,
        style: "hero",
        charset: " .:-=+*#%@",
        customCharset: " .,:;+*?%S#@",
        cols: 92,
        cellRatio: 0.56,
        bloom: 0.48,
        contrast: 1.18,
        brightness: 0.0,
        threshold: 0.07,
        spatialDither: true,
        sideVignette: 0.15,
        pureBlack: true,
        mix: 1.0,
      },
      light: {
        enabled: false,
        mode: "rays",
        intensity: 0.65,
        radius: 0.55,
        angle: 35,
        color: "#FF8DC7",
      },
      crt: {
        enabled: false,
        scanlines: 0.55,
        phosphor: 0.48,
        curvature: 0.22,
        vignette: 0.42,
        glitch: 0.25,
      },
      vhs: {
        enabled: false,
        jitter: 0.55,
        chromaBleed: 0.68,
        tapeNoise: 0.35,
        headSwitch: 0.55,
      },
      gradientMap: {
        enabled: false,
        preset: "thermal",
        c1: "#07031A",
        c2: "#8F1D78",
        c3: "#FF6B2B",
        c4: "#FFF7B2",
        intensity: 1.0,
        contrast: 1.1,
        invert: false,
      },
      woodcut: {
        enabled: false,
        density: 54,
        waviness: 0.45,
        angle: 14,
        crosshatch: 0.55,
        inkColor: "#14110E",
        paperColor: "#EFE7D6",
      },
      jpegGlitch: {
        enabled: false,
        blockSize: 8,
        crush: 0.65,
        chromaCrush: 0.72,
        slices: 10,
        shift: 0.35,
        animate: true,
      },
      flare: {
        enabled: false,
        centerX: 0.5,
        centerY: 0.42,
        anamorphic: 0.75,
        ghosts: 0.65,
        starburst: 0.55,
        epsilonGlow: 0.6,
        particles: 0.55,
        color: "#7CE8FF",
      },
      grain: {
        enabled: false,
        mode: "overlay",
        amount: 0.34,
        size: 1,
      },
    };
  }

  function deepMerge(base, patch) {
    const out = JSON.parse(JSON.stringify(base));
    if (!patch || typeof patch !== "object") return out;
    for (const key of Object.keys(patch)) {
      const val = patch[key];
      if (val && typeof val === "object" && !Array.isArray(val) && out[key] && typeof out[key] === "object") {
        Object.assign(out[key], val);
      } else if (val !== undefined) {
        out[key] = Array.isArray(val) ? val.slice() : val;
      }
    }
    out.pipelineOrder = normalizePipelineOrder(out.pipelineOrder);
    return out;
  }

  // ---- Curated Editorial Presets ----
  const PRESETS = [
    {
      id: "luminescent",
      name: "Luminescent",
      tag: "Signature",
      swatches: ["#090910", "#7B4DFF", "#FF4D9D", "#FFA6D2", "#7EF5CE"],
      patch: {
        gradient: { enabled: true, mode: "aurora", color1: "#090910", color2: "#FF4D9D", color3: "#7B4DFF", color4: "#7EF5CE", warp: 0.6, flow: 0.75, contrast: 1.2 },
        glass: { enabled: true, mode: "fluted", ribs: 28, refraction: 0.55, highlight: 0.4, shadow: 0.25 },
        light: { enabled: true, mode: "glow", intensity: 0.45, radius: 0.6, color: "#FF8DC7" },
        grain: { enabled: true, mode: "overlay", amount: 0.22, size: 1 },
      },
    },
    {
      id: "hero-mint",
      name: "Hero Mint",
      tag: "ASCII LUT",
      swatches: ["#05090C", "#0F4C4C", "#2DD4BF", "#7EF5CE", "#E8FFF8"],
      patch: {
        gradient: { enabled: true, mode: "aurora", color1: "#04080B", color2: "#0D9488", color3: "#22D3EE", color4: "#A7F3D0", warp: 0.65, flow: 0.8 },
        blobs: { enabled: true, count: 4, size: 0.36, softness: 0.6, color1: "#2DD4BF", color2: "#38BDF8", color3: "#A7F3D0", opacity: 0.75 },
        ascii: { enabled: true, style: "hero", cols: 94, bloom: 0.55, contrast: 1.22, spatialDither: true, pureBlack: true },
      },
    },
    {
      id: "chromakey-noir",
      name: "Chromakey Noir",
      tag: "Editorial",
      swatches: ["#050507", "#1C1C22", "#52525E", "#A1A1AA", "#FFFFFF"],
      patch: {
        gradient: { enabled: true, mode: "radial", color1: "#050507", color2: "#2C2C38", color3: "#8E8E9E", color4: "#FFFFFF", warp: 0.5, contrast: 1.35 },
        pattern: { enabled: true, mode: "grid", scale: 36, thickness: 0.08, opacity: 0.35, color: "#FFFFFF", blend: "screen" },
        edge: { enabled: true, mode: "contour", strength: 2.0, threshold: 0.12, mix: 0.88, color: "#FFFFFF", bgColor: "#050507" },
        grain: { enabled: true, mode: "overlay", amount: 0.28, size: 1 },
      },
    },
    {
      id: "fluted-prism",
      name: "Fluted Prism",
      tag: "Optics",
      swatches: ["#0B0718", "#4F46E5", "#EC4899", "#F59E0B", "#38BDF8"],
      patch: {
        gradient: { enabled: true, mode: "conic", color1: "#0B0718", color2: "#EC4899", color3: "#38BDF8", color4: "#F59E0B", warp: 0.45, contrast: 1.2 },
        optics: { enabled: true, chromatic: 14, barrel: 0.12, prism: 0.55 },
        glass: { enabled: true, mode: "fluted", ribs: 32, refraction: 0.8, highlight: 0.55, shadow: 0.35 },
        light: { enabled: true, mode: "iridescence", intensity: 0.55, radius: 0.6 },
      },
    },
    {
      id: "braille-matrix",
      name: "Braille Matrix",
      tag: "Unicode 2×4",
      swatches: ["#020905", "#064E3B", "#10B981", "#34D399", "#D1FAE5"],
      patch: {
        gradient: { enabled: true, mode: "aurora", color1: "#020A05", color2: "#059669", color3: "#10B981", color4: "#6EE7B7", warp: 0.7 },
        waves: { enabled: true, mode: "swirl", amplitude: 22, frequency: 3.5, speed: 1.1 },
        ascii: { enabled: true, style: "braille", cols: 88, bloom: 0.5, contrast: 1.25, pureBlack: true },
      },
    },
    {
      id: "liquid-blobs",
      name: "Liquid Blobs",
      tag: "Organic",
      swatches: ["#0A0614", "#FF3D8B", "#7C3AED", "#22D3EE", "#FDE047"],
      patch: {
        gradient: { enabled: true, mode: "radial", color1: "#090612", color2: "#2E1065", color3: "#0F172A", color4: "#1E1B4B", warp: 0.3 },
        blobs: { enabled: true, count: 6, size: 0.38, softness: 0.58, speed: 1.0, opacity: 1.0, blend: "screen", color1: "#FF3D8B", color2: "#22D3EE", color3: "#A855F7" },
        waves: { enabled: true, mode: "ripple", amplitude: 14, frequency: 4.0, speed: 1.0 },
        light: { enabled: true, mode: "caustics", intensity: 0.5, radius: 0.55, color: "#7DD3FC" },
      },
    },
    {
      id: "vhs-tape",
      name: "VHS Tape",
      tag: "Analog",
      swatches: ["#0B0714", "#E11D48", "#3B82F6", "#22D3EE", "#F8FAFC"],
      patch: {
        gradient: { enabled: true, mode: "linear", color1: "#0F0A1E", color2: "#E11D48", color3: "#2563EB", color4: "#22D3EE", angle: 120, warp: 0.35 },
        pattern: { enabled: true, mode: "stripes", scale: 32, thickness: 0.25, opacity: 0.35, rotation: -15, color: "#FFFFFF" },
        vhs: { enabled: true, jitter: 0.65, chromaBleed: 0.8, tapeNoise: 0.42, headSwitch: 0.65 },
        crt: { enabled: true, scanlines: 0.6, phosphor: 0.4, curvature: 0.2, vignette: 0.45, glitch: 0.3 },
      },
    },
    {
      id: "risograph-ink",
      name: "Risograph Ink",
      tag: "Print",
      swatches: ["#12182A", "#0078BF", "#FF48B0", "#FFE800", "#F8F4EA"],
      patch: {
        gradient: { enabled: true, mode: "aurora", color1: "#12182A", color2: "#0078BF", color3: "#FF48B0", color4: "#FFE800", warp: 0.55 },
        halftone: { enabled: true, mode: "cmyk", shape: "dot", cellSize: 9, angle: 28, contrast: 1.25, bgColor: "#101420" },
        grain: { enabled: true, mode: "overlay", amount: 0.32, size: 1 },
      },
    },
    {
      id: "pixel-sort",
      name: "Pixel Sort",
      tag: "Glitch",
      swatches: ["#090814", "#6366F1", "#EC4899", "#F97316", "#FEF08A"],
      patch: {
        gradient: { enabled: true, mode: "aurora", color1: "#090814", color2: "#6366F1", color3: "#EC4899", color4: "#F97316", warp: 0.65, contrast: 1.25 },
        blobs: { enabled: true, count: 5, size: 0.32, softness: 0.45, color1: "#FEF08A", color2: "#EC4899", color3: "#38BDF8" },
        pixelSort: { enabled: true, direction: "horizontal", thresholdLow: 0.22, thresholdHigh: 0.85, strength: 1.0 },
        optics: { enabled: true, chromatic: 8, barrel: 0, prism: 0.2 },
      },
    },
    {
      id: "gameboy-89",
      name: "GameBoy 89",
      tag: "8-Bit Dither",
      swatches: ["#0F380F", "#306230", "#6B8E23", "#8BAC0F", "#9BBC0F"],
      patch: {
        gradient: { enabled: true, mode: "radial", color1: "#0F380F", color2: "#306230", color3: "#8BAC0F", color4: "#9BBC0F", warp: 0.5 },
        blobs: { enabled: true, count: 4, size: 0.36, softness: 0.5, color1: "#9BBC0F", color2: "#8BAC0F", color3: "#306230" },
        dither: { enabled: true, algorithm: "atkinson", palette: "gameboy", scale: 3, strength: 1.0 },
      },
    },
    {
      id: "sc-vermilion",
      name: "SC Vermilion",
      tag: "Mono Ink",
      swatches: ["#0A0A0C", "#4A160B", "#9E2A14", "#D84122", "#F4EBE6"],
      patch: {
        gradient: { enabled: true, mode: "aurora", color1: "#0A0A0C", color2: "#7C1D0D", color3: "#D84122", color4: "#FF9F7A", warp: 0.6 },
        ascii: { enabled: true, style: "vermilion", cols: 90, bloom: 0.45, contrast: 1.2, pureBlack: true },
        crt: { enabled: true, scanlines: 0.42, phosphor: 0.25, curvature: 0.14, vignette: 0.38, glitch: 0.08 },
      },
    },
    {
      id: "tartan-plaid",
      name: "Tartan Plaid",
      tag: "Textile",
      swatches: ["#0D0A14", "#BE123C", "#EA580C", "#FACC15", "#0EA5E9"],
      patch: {
        gradient: { enabled: true, mode: "conic", color1: "#0D0A14", color2: "#BE123C", color3: "#FACC15", color4: "#0EA5E9", warp: 0.4 },
        plaid: { enabled: true, scale: 26, strength: 0.85, mix: 0.82 },
        light: { enabled: true, mode: "rays", intensity: 0.5, radius: 0.6, angle: 40, color: "#FDE68A" },
      },
    },
    {
      id: "woodcut-print",
      name: "Woodcut Print",
      tag: "Engraving",
      swatches: ["#14110E", "#3B342B", "#786E5F", "#C8BEA8", "#EFE7D6"],
      patch: {
        gradient: { enabled: true, mode: "radial", color1: "#0B0A08", color2: "#4A4339", color3: "#B4AA98", color4: "#FAF5EA", warp: 0.62, contrast: 1.32 },
        blobs: { enabled: true, count: 4, size: 0.36, softness: 0.52, color1: "#EAE2D0", color2: "#998F7D", color3: "#FFFFFF", opacity: 0.85 },
        woodcut: { enabled: true, density: 56, waviness: 0.48, angle: 16, crosshatch: 0.58, inkColor: "#14110E", paperColor: "#EFE7D6" },
      },
    },
    {
      id: "anamorphic-flare",
      name: "Anamorphic Flare",
      tag: "Cinema FX",
      swatches: ["#050914", "#123456", "#38BDF8", "#7CE8FF", "#F0F9FF"],
      patch: {
        gradient: { enabled: true, mode: "aurora", color1: "#040711", color2: "#1D4ED8", color3: "#0F172A", color4: "#38BDF8", warp: 0.5, contrast: 1.2 },
        blobs: { enabled: true, count: 3, size: 0.32, softness: 0.6, color1: "#7CE8FF", color2: "#818CF8", color3: "#E0F2FE", opacity: 0.72 },
        flare: { enabled: true, centerX: 0.52, centerY: 0.44, anamorphic: 0.88, ghosts: 0.72, starburst: 0.62, epsilonGlow: 0.68, particles: 0.66, color: "#7CE8FF" },
        grain: { enabled: true, mode: "overlay", amount: 0.18, size: 1 },
      },
    },
    {
      id: "jpeg-databend",
      name: "JPEG Databend",
      tag: "DCT 8×8",
      swatches: ["#090812", "#4F46E5", "#FF2A85", "#00F5D4", "#FFF07C"],
      patch: {
        gradient: { enabled: true, mode: "conic", color1: "#090812", color2: "#FF2A85", color3: "#00F5D4", color4: "#FFF07C", warp: 0.55, contrast: 1.25 },
        optics: { enabled: true, chromatic: 12, barrel: 0.08, prism: 0.25 },
        jpegGlitch: { enabled: true, blockSize: 8, crush: 0.74, chromaCrush: 0.82, slices: 12, shift: 0.42, animate: true },
      },
    },
    {
      id: "thermal-map",
      name: "Thermal Map",
      tag: "Gradient Map",
      swatches: ["#07031A", "#8F1D78", "#D93B4E", "#FF6B2B", "#FFF7B2"],
      patch: {
        gradient: { enabled: true, mode: "aurora", color1: "#08080D", color2: "#555566", color3: "#AAAAAA", color4: "#FFFFFF", warp: 0.68, flow: 0.8, contrast: 1.22 },
        blobs: { enabled: true, count: 5, size: 0.36, softness: 0.58, color1: "#FFFFFF", color2: "#B0B0B0", color3: "#E5E5E5", opacity: 0.82 },
        gradientMap: { enabled: true, preset: "thermal", c1: "#07031A", c2: "#8F1D78", c3: "#FF6B2B", c4: "#FFF7B2", intensity: 1.0, contrast: 1.15, invert: false },
        glass: { enabled: true, mode: "fluted", ribs: 24, refraction: 0.42, highlight: 0.32, shadow: 0.2 },
        grain: { enabled: true, mode: "overlay", amount: 0.2, size: 1 },
      },
    },
  ];

  // ---- Main Engine Class ----
  class Engine256px {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext("2d", { willReadFrequently: true });

      this._work = document.createElement("canvas");
      this._workCtx = this._work.getContext("2d", { willReadFrequently: true });

      this._tmp = document.createElement("canvas");
      this._tmpCtx = this._tmp.getContext("2d", { willReadFrequently: true });

      this._bloom = document.createElement("canvas");
      this._bloomCtx = this._bloom.getContext("2d", { willReadFrequently: true });

      this._lastAsciiGrid = null;
      this._frameCounter = 0;

      this._glPipeline = global.WebGL2Pipeline256px ? global.WebGL2Pipeline256px.getShared() : null;
      this.backend = this._glPipeline && this._glPipeline.ready ? "webgl2" : "canvas2d";
    }

    _ensureSize(c, w, h) {
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
    }

    getActivePaletteSwatches(state) {
      if (!state) return PRESETS[0].swatches.slice();
      if (state.ascii && state.ascii.enabled) {
        const st = state.ascii.style;
        if (st === "hero") return ["#05090C", "#0F5E56", "#2DD4BF", "#7EF5CE", "#E8FFF8"];
        if (st === "vermilion") return ["#0A0A0C", "#5E190C", "#B83318", "#D84122", "#FFE5DC"];
        if (st === "matrix" || st === "braille") return ["#020905", "#065F46", "#10B981", "#34D399", "#D1FAE5"];
        if (st === "gameboy") return ["#0F380F", "#306230", "#628228", "#8BAC0F", "#9BBC0F"];
        if (st === "cga") return ["#000000", "#3B1D5A", "#55FFFF", "#FF55FF", "#FFFFFF"];
        if (st === "cyberpunk") return ["#0B0818", "#3E106C", "#FF2A85", "#00F5D4", "#FFF07C"];
        if (st === "risograph") return ["#12182A", "#0078BF", "#FF48B0", "#FFE800", "#F8F4EA"];
        if (st === "sepia") return ["#18100B", "#523622", "#9C734E", "#DABB94", "#F7EBD8"];
        if (st === "newspaper") return ["#141414", "#454545", "#888888", "#CCCCCC", "#F4F1EA"];
      }
      if (state.woodcut && state.woodcut.enabled) {
        const ink = hexToRgb(state.woodcut.inkColor || "#14110E");
        const pap = hexToRgb(state.woodcut.paperColor || "#EFE7D6");
        return [0, 0.25, 0.5, 0.75, 1].map((k) =>
          rgbToHex(lerp(ink[0], pap[0], k), lerp(ink[1], pap[1], k), lerp(ink[2], pap[2], k))
        );
      }
      if (state.gradientMap && state.gradientMap.enabled) {
        const gm = state.gradientMap;
        const c2 = hexToRgb(gm.c2 || "#8F1D78");
        const c3 = hexToRgb(gm.c3 || "#FF6B2B");
        const mid = rgbToHex((c2[0] + c3[0]) >> 1, (c2[1] + c3[1]) >> 1, (c2[2] + c3[2]) >> 1);
        return [gm.c1, gm.c2, mid, gm.c3, gm.c4];
      }
      if (state.dither && state.dither.enabled) {
        if (state.dither.palette === "custom" && Array.isArray(state.extractedPalette) && state.extractedPalette.length >= 2) {
          const ep = state.extractedPalette;
          return [0, 1, 2, 3, 4].map((i) => ep[Math.min(ep.length - 1, i)]);
        }
        const pal = PALETTES[state.dither.palette];
        if (pal && pal.length) {
          const out = [];
          for (let i = 0; i < 5; i++) {
            const idx = Math.min(pal.length - 1, Math.round((i / 4) * (pal.length - 1)));
            const [r, g, b] = pal[idx];
            out.push(rgbToHex(r, g, b));
          }
          return out;
        }
      }
      if (state.blobs && state.blobs.enabled && (!state.gradient || !state.gradient.enabled)) {
        return ["#090910", state.blobs.color1, state.blobs.color2, state.blobs.color3, "#FFFFFF"];
      }
      if (state.gradient && state.gradient.enabled && Array.isArray(state.gradient.stops) && state.gradient.stops.length >= 2) {
        const st = state.gradient.stops;
        return [0, 1, 2, 3, 4].map((i) => st[Math.min(st.length - 1, Math.round((i / 4) * (st.length - 1)))]);
      }
      if (state.gradient && state.gradient.enabled) {
        const g = state.gradient;
        const c2 = hexToRgb(g.color2);
        const c3 = hexToRgb(g.color3);
        const mid = rgbToHex((c2[0] + c3[0]) >> 1, (c2[1] + c3[1]) >> 1, (c2[2] + c3[2]) >> 1);
        return [g.color1, g.color3, mid, g.color2, g.color4];
      }
      return ["#09090F", "#3B3B48", "#717182", "#B4B4C2", "#FFFFFF"];
    }

    /**
     * Render one frame through the entire unified 256px pipeline.
     * @param {object} state - Full 256px state
     * @param {HTMLImageElement|HTMLVideoElement|HTMLCanvasElement|null} mediaEl
     * @param {number} timeSec - Animation clock in seconds
     * @param {object} [opts] - { width, height, highRes }
     */
    render(state, mediaEl, timeSec = 0, opts = {}) {
      this._frameCounter++;
      const w = Math.max(64, Math.round(opts.width || this.canvas.width || 720));
      const h = Math.max(64, Math.round(opts.height || this.canvas.height || 540));
      this._ensureSize(this.canvas, w, h);
      this._ensureSize(this._work, w, h);
      this._ensureSize(this._tmp, w, h);

      const ctx = this.ctx;
      const t = (timeSec || 0) * (state.speed || 1);

      const customPalRgb =
        Array.isArray(state.extractedPalette) && state.extractedPalette.length >= 2
          ? state.extractedPalette.map((hx) => hexToRgb(hx))
          : PALETTES.luminescent;
      const runtimePalettes = Object.assign({}, PALETTES, { custom: customPalRgb });
      this._runtimePalettes = runtimePalettes;

      // Fast GPU WebGL2 (#version 300 es) multi-pass ping-pong FBO pipeline
      if (this._glPipeline && this._glPipeline.ready) {
        const ok = this._glPipeline.renderPipeline(state, mediaEl, t, w, h, {
          palettes: runtimePalettes,
          onCpuPass: (glCanvas, fn) => {
            ctx.save();
            ctx.globalCompositeOperation = "source-over";
            ctx.globalAlpha = 1;
            ctx.drawImage(glCanvas, 0, 0, w, h);
            ctx.restore();
            fn(ctx);
          },
          getCpuCanvas: () => this.canvas,
          runPixelSort: (c2d, cw, ch, cfg) => this._applyPixelSort(c2d, cw, ch, cfg),
          runDitherCpu: (c2d, cw, ch, cfg) => this._applyDither(c2d, cw, ch, cfg),
        });
        if (ok) {
          this.backend = "webgl2";
          ctx.save();
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = 1;
          ctx.drawImage(this._glPipeline.canvas, 0, 0, w, h);
          ctx.restore();
          if (!state.ascii || !state.ascii.enabled) {
            this._lastAsciiGrid = null;
          }
          return;
        }
      }

      this.backend = "canvas2d";

      // Base fill
      ctx.save();
      ctx.globalCompositeOperation = "source-over";
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#07070B";
      ctx.fillRect(0, 0, w, h);
      ctx.restore();

      // ==== 1. SOURCE LAYER ====
      const hasMedia =
        mediaEl &&
        state.media &&
        state.media.enabled &&
        ((mediaEl.videoWidth && mediaEl.videoHeight) ||
          (mediaEl.naturalWidth && mediaEl.naturalHeight) ||
          (mediaEl.width && mediaEl.height));

      if (state.gradient && state.gradient.enabled && !hasMedia) {
        this._renderGradient(ctx, w, h, state.gradient, t);
      }

      if (hasMedia) {
        this._renderMedia(ctx, w, h, mediaEl, state.media);
        if (state.gradient && state.gradient.enabled) {
          this._workCtx.clearRect(0, 0, w, h);
          this._renderGradient(this._workCtx, w, h, state.gradient, t);
          ctx.save();
          ctx.globalCompositeOperation = state.gradient.blend === "normal" ? "screen" : state.gradient.blend;
          ctx.globalAlpha = clamp(state.gradient.opacity * 0.65, 0, 1);
          ctx.drawImage(this._work, 0, 0);
          ctx.restore();
        }
      }

      if (state.blobs && state.blobs.enabled) {
        this._renderBlobs(ctx, w, h, state.blobs, t);
      }

      if (state.pattern && state.pattern.enabled) {
        this._renderPattern(ctx, w, h, state.pattern, t);
      }

      // ==== 2-5. REORDERABLE POST-SOURCE EFFECTS PIPELINE (CANVAS 2D FALLBACK) ====
      const order = normalizePipelineOrder(state.pipelineOrder);
      let asciiRan = false;
      for (let i = 0; i < order.length; i++) {
        const id = order[i];
        if (!state[id] || !state[id].enabled) continue;
        switch (id) {
          case "adjust":      this._applyAdjust(ctx, w, h, state.adjust); break;
          case "gradientMap": this._applyGradientMap(ctx, w, h, state.gradientMap); break;
          case "optics":      this._applyOptics(ctx, w, h, state.optics); break;
          case "waves":       this._applyWaves(ctx, w, h, state.waves, t); break;
          case "glass":       this._applyGlass(ctx, w, h, state.glass, t); break;
          case "pixelate":    this._applyPixelate(ctx, w, h, state.pixelate); break;
          case "plaid":       this._applyPlaid(ctx, w, h, state.plaid); break;
          case "pixelSort":   this._applyPixelSort(ctx, w, h, state.pixelSort); break;
          case "edge":        this._applyEdge(ctx, w, h, state.edge); break;
          case "halftone":    this._applyHalftone(ctx, w, h, state.halftone); break;
          case "dither":      this._applyDither(ctx, w, h, state.dither); break;
          case "woodcut":     this._applyWoodcut(ctx, w, h, state.woodcut); break;
          case "jpegGlitch":  this._applyJpegGlitch(ctx, w, h, state.jpegGlitch, t); break;
          case "ascii":       this._applyAscii(ctx, w, h, state.ascii); asciiRan = true; break;
          case "light":       this._applyLight(ctx, w, h, state.light, t); break;
          case "flare":       this._applyFlare(ctx, w, h, state.flare, t); break;
          case "crt":         this._applyCrt(ctx, w, h, state.crt, t); break;
          case "vhs":         this._applyVhs(ctx, w, h, state.vhs, t); break;
          case "grain":       this._applyGrain(ctx, w, h, state.grain, t); break;
        }
      }
      if (!asciiRan) {
        this._lastAsciiGrid = null;
      }
    }

    // =========================================================================
    // STAGE 1: SOURCE LAYER
    // =========================================================================
    _renderMedia(ctx, w, h, mediaEl, cfg) {
      const mw = mediaEl.videoWidth || mediaEl.naturalWidth || mediaEl.width || w;
      const mh = mediaEl.videoHeight || mediaEl.naturalHeight || mediaEl.height || h;
      if (!mw || !mh) return;

      const scaleBase =
        cfg.fit === "contain" ? Math.min(w / mw, h / mh) : Math.max(w / mw, h / mh);
      const s = scaleBase * clamp(cfg.scale || 1, 0.2, 4);
      const dw = mw * s;
      const dh = mh * s;
      const dx = (w - dw) * 0.5 + (cfg.panX || 0) * w * 0.5;
      const dy = (h - dh) * 0.5 + (cfg.panY || 0) * h * 0.5;

      ctx.save();
      ctx.globalAlpha = clamp(cfg.opacity ?? 1, 0, 1);
      ctx.drawImage(mediaEl, dx, dy, dw, dh);
      ctx.restore();
    }

    _renderGradient(ctx, w, h, cfg, t) {
      const c1 = hexToRgb(cfg.color1);
      const c2 = hexToRgb(cfg.color2);
      const c3 = hexToRgb(cfg.color3);
      const c4 = hexToRgb(cfg.color4);
      const scale = clamp(cfg.scale || 1, 0.3, 3.0);
      const warp = clamp(cfg.warp ?? 0.5, 0, 2);
      const flow = t * (cfg.flow ?? 0.65);
      const contrast = clamp(cfg.contrast ?? 1.1, 0.4, 2.5);
      const ang = ((cfg.angle || 135) * Math.PI) / 180;
      const cosA = Math.cos(ang);
      const sinA = Math.sin(ang);

      // Render shader at compact resolution then smoothly upscale for buttery 60fps
      const sw = Math.min(w, 220);
      const sh = Math.min(h, Math.max(64, Math.round((sw * h) / w)));
      this._ensureSize(this._tmp, sw, sh);
      const img = this._tmpCtx.createImageData(sw, sh);
      const d = img.data;

      for (let y = 0; y < sh; y++) {
        const ny = (y / sh - 0.5) * 2 / scale;
        for (let x = 0; x < sw; x++) {
          const nx = (x / sw - 0.5) * 2 / scale;
          let u = 0.5;
          let v = 0.5;

          if (cfg.mode === "linear") {
            const p = (nx * cosA + ny * sinA) * 0.5 + 0.5;
            const wv = warp * 0.25 * Math.sin(ny * 3.1 + flow * 1.4) * Math.cos(nx * 2.4 - flow);
            u = clamp(p + wv, 0, 1);
            v = clamp(0.5 + 0.5 * Math.sin((nx * -sinA + ny * cosA) * 2.2 + flow), 0, 1);
          } else if (cfg.mode === "radial") {
            const dx = nx + Math.sin(flow * 0.7) * 0.18 * warp;
            const dy = ny + Math.cos(flow * 0.6) * 0.18 * warp;
            const r = Math.sqrt(dx * dx + dy * dy);
            u = clamp(1 - r * 0.78 + warp * 0.18 * Math.sin(r * 5 - flow * 1.6), 0, 1);
            v = clamp(0.5 + 0.5 * Math.atan2(dy, dx) / Math.PI, 0, 1);
          } else if (cfg.mode === "conic") {
            const a = Math.atan2(ny, nx) + ang + flow * 0.45 + warp * 0.6 * Math.sin(Math.hypot(nx, ny) * 3 - flow);
            u = ((a / (Math.PI * 2)) % 1 + 1) % 1;
            v = clamp(Math.hypot(nx, ny) * 0.65, 0, 1);
          } else {
            // Aurora / Mesh
            const wx = nx + warp * 0.48 * Math.sin(ny * 2.3 + flow * 0.9);
            const wy = ny + warp * 0.48 * Math.cos(nx * 2.1 - flow * 0.75);
            const s1 = Math.sin(wx * 2.1 + wy * 1.4 + flow * 0.8);
            const s2 = Math.cos(wx * 1.7 - wy * 2.5 - flow * 0.65);
            const s3 = Math.sin((wx + wy) * 1.9 + flow * 0.5);
            u = clamp(0.5 + 0.34 * s1 + 0.22 * s2, 0, 1);
            v = clamp(0.5 + 0.32 * s2 + 0.24 * s3, 0, 1);
          }

          // Bilinear 4-color interpolation
          const rTop = lerp(c1[0], c2[0], u);
          const gTop = lerp(c1[1], c2[1], u);
          const bTop = lerp(c1[2], c2[2], u);
          const rBot = lerp(c3[0], c4[0], u);
          const gBot = lerp(c3[1], c4[1], u);
          const bBot = lerp(c3[2], c4[2], u);

          let r = lerp(rTop, rBot, v);
          let g = lerp(gTop, gBot, v);
          let b = lerp(bTop, bBot, v);

          if (contrast !== 1) {
            r = (r - 128) * contrast + 128;
            g = (g - 128) * contrast + 128;
            b = (b - 128) * contrast + 128;
          }

          const idx = (y * sw + x) * 4;
          d[idx] = clamp255(r);
          d[idx + 1] = clamp255(g);
          d[idx + 2] = clamp255(b);
          d[idx + 3] = 255;
        }
      }

      this._tmpCtx.putImageData(img, 0, 0);
      ctx.save();
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = "high";
      ctx.globalAlpha = clamp(cfg.opacity ?? 1, 0, 1);
      ctx.drawImage(this._tmp, 0, 0, sw, sh, 0, 0, w, h);
      ctx.restore();
    }

    _renderBlobs(ctx, w, h, cfg, t) {
      const count = clamp(Math.round(cfg.count || 5), 2, 12);
      const size = clamp(cfg.size || 0.34, 0.1, 0.8);
      const softness = clamp(cfg.softness ?? 0.55, 0.05, 1.0);
      const speed = cfg.speed ?? 0.85;
      const colors = [cfg.color1 || "#FF4D9D", cfg.color2 || "#5CE1E6", cfg.color3 || "#A855F7"];
      const minDim = Math.min(w, h);

      ctx.save();
      ctx.globalCompositeOperation = cfg.blend || "screen";
      ctx.globalAlpha = clamp(cfg.opacity ?? 0.9, 0, 1);

      for (let i = 0; i < count; i++) {
        const seed = i * 1.917 + 0.7;
        const cx = w * (0.5 + 0.36 * Math.sin(t * speed * (0.55 + (i % 3) * 0.18) + seed));
        const cy = h * (0.5 + 0.36 * Math.cos(t * speed * (0.48 + (i % 4) * 0.15) + seed * 1.3));
        const r = minDim * size * (0.72 + 0.28 * Math.sin(t * speed * 0.9 + seed * 2));
        const col = colors[i % colors.length];
        const [cr, cg, cb] = hexToRgb(col);

        const grad = ctx.createRadialGradient(cx, cy, r * (1 - softness) * 0.35, cx, cy, r);
        grad.addColorStop(0, `rgba(${cr},${cg},${cb},0.95)`);
        grad.addColorStop(0.55, `rgba(${cr},${cg},${cb},0.48)`);
        grad.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    _renderPattern(ctx, w, h, cfg, t) {
      const step = clamp(cfg.scale || 28, 6, 120);
      const thick = clamp(cfg.thickness ?? 0.2, 0.04, 0.85);
      const rot = ((cfg.rotation || 0) * Math.PI) / 180;
      const diag = Math.hypot(w, h);

      ctx.save();
      ctx.globalCompositeOperation = cfg.blend || "screen";
      ctx.globalAlpha = clamp(cfg.opacity ?? 0.65, 0, 1);
      ctx.translate(w * 0.5, h * 0.5);
      ctx.rotate(rot);
      ctx.fillStyle = cfg.color || "#FFFFFF";
      ctx.strokeStyle = cfg.color || "#FFFFFF";

      const half = diag * 0.6;
      const lw = Math.max(1, step * thick);

      if (cfg.mode === "grid") {
        ctx.lineWidth = lw;
        ctx.beginPath();
        for (let x = -half; x <= half; x += step) {
          ctx.moveTo(x, -half);
          ctx.lineTo(x, half);
        }
        for (let y = -half; y <= half; y += step) {
          ctx.moveTo(-half, y);
          ctx.lineTo(half, y);
        }
        ctx.stroke();
      } else if (cfg.mode === "dots") {
        const rad = Math.max(1.2, step * thick * 0.5);
        for (let y = -half; y <= half; y += step) {
          for (let x = -half; x <= half; x += step) {
            ctx.beginPath();
            ctx.arc(x, y, rad, 0, Math.PI * 2);
            ctx.fill();
          }
        }
      } else if (cfg.mode === "stripes") {
        for (let x = -half; x <= half; x += step) {
          ctx.fillRect(x, -half, lw, half * 2);
        }
      } else if (cfg.mode === "cross") {
        const arm = step * 0.26;
        ctx.lineWidth = Math.max(1.2, lw * 0.55);
        ctx.beginPath();
        for (let y = -half; y <= half; y += step) {
          for (let x = -half; x <= half; x += step) {
            ctx.moveTo(x - arm, y);
            ctx.lineTo(x + arm, y);
            ctx.moveTo(x, y - arm);
            ctx.lineTo(x, y + arm);
          }
        }
        ctx.stroke();
      } else if (cfg.mode === "checker") {
        let row = 0;
        for (let y = -half; y <= half; y += step) {
          let col = 0;
          for (let x = -half; x <= half; x += step) {
            if ((row + col) % 2 === 0) ctx.fillRect(x, y, step, step);
            col++;
          }
          row++;
        }
      } else if (cfg.mode === "rings") {
        ctx.lineWidth = lw;
        const pulse = (t * 16) % step;
        for (let r = pulse; r <= half; r += step) {
          ctx.beginPath();
          ctx.arc(0, 0, Math.max(1, r), 0, Math.PI * 2);
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    // =========================================================================
    // STAGE 2: PRE-PROCESSING
    // =========================================================================
    _applyAdjust(ctx, w, h, cfg) {
      const img = ctx.getImageData(0, 0, w, h);
      const d = img.data;
      const bri = (cfg.brightness || 0) * 255;
      const con = clamp(cfg.contrast ?? 1, 0.1, 3);
      const sat = clamp(cfg.saturation ?? 1, 0, 3);
      const gammaInv = 1 / clamp(cfg.gamma ?? 1, 0.2, 3);
      const hueRad = ((cfg.hue || 0) * Math.PI) / 180;
      const cosH = Math.cos(hueRad);
      const sinH = Math.sin(hueRad);
      const duoA = hexToRgb(cfg.duotoneDark || "#0A0A0F");
      const duoB = hexToRgb(cfg.duotoneLight || "#FF72B6");
      const thr = clamp(cfg.thresholdLevel ?? 0.5, 0.05, 0.95) * 255;

      for (let i = 0; i < d.length; i += 4) {
        let r = d[i];
        let g = d[i + 1];
        let b = d[i + 2];

        // Brightness & contrast
        r = (r - 128) * con + 128 + bri;
        g = (g - 128) * con + 128 + bri;
        b = (b - 128) * con + 128 + bri;

        // Gamma
        if (gammaInv !== 1) {
          r = 255 * Math.pow(clamp(r / 255, 0, 1), gammaInv);
          g = 255 * Math.pow(clamp(g / 255, 0, 1), gammaInv);
          b = 255 * Math.pow(clamp(b / 255, 0, 1), gammaInv);
        }

        // Saturation
        if (sat !== 1) {
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          r = lum + (r - lum) * sat;
          g = lum + (g - lum) * sat;
          b = lum + (b - lum) * sat;
        }

        // Hue rotate (Rodrigues around (1,1,1))
        if (hueRad !== 0) {
          const k = (1 - cosH) / 3;
          const s3 = sinH / Math.sqrt(3);
          const nr = r * (cosH + k) + g * (k - s3) + b * (k + s3);
          const ng = r * (k + s3) + g * (cosH + k) + b * (k - s3);
          const nb = r * (k - s3) + g * (k + s3) + b * (cosH + k);
          r = nr; g = ng; b = nb;
        }

        if (cfg.invert) {
          r = 255 - r; g = 255 - g; b = 255 - b;
        }

        if (cfg.threshold) {
          const lum = 0.299 * r + 0.587 * g + 0.114 * b;
          const c = lum >= thr ? duoB : duoA;
          r = c[0]; g = c[1]; b = c[2];
        }

        d[i] = clamp255(r);
        d[i + 1] = clamp255(g);
        d[i + 2] = clamp255(b);
      }

      // Optional sharpness (3x3 unsharp kernel)
      const sharp = clamp(cfg.sharpness || 0, 0, 2);
      if (sharp > 0.01) {
        const src = new Uint8ClampedArray(d);
        for (let y = 1; y < h - 1; y++) {
          for (let x = 1; x < w - 1; x++) {
            const idx = (y * w + x) * 4;
            for (let c = 0; c < 3; c++) {
              const center = src[idx + c];
              const neighbors =
                src[idx - 4 + c] + src[idx + 4 + c] + src[idx - w * 4 + c] + src[idx + w * 4 + c];
              d[idx + c] = clamp255(center + sharp * (4 * center - neighbors) * 0.4);
            }
          }
        }
      }

      ctx.putImageData(img, 0, 0);
    }

    // =========================================================================
    // STAGE 3: GEOMETRY & OPTICS
    // =========================================================================
    _applyOptics(ctx, w, h, cfg) {
      const src = ctx.getImageData(0, 0, w, h);
      const sd = src.data;
      const dst = ctx.createImageData(w, h);
      const dd = dst.data;

      const chrom = cfg.chromatic || 0;
      const barrel = cfg.barrel || 0;
      const prism = cfg.prism || 0;
      const cx = w * 0.5;
      const cy = h * 0.5;

      for (let y = 0; y < h; y++) {
        const ny = (y - cy) / cy;
        for (let x = 0; x < w; x++) {
          const nx = (x - cx) / cx;
          const r2 = nx * nx + ny * ny;
          const dist = 1 + barrel * r2 * 0.65;
          const bx = cx + nx * cx * dist;
          const by = cy + ny * cy * dist;

          const shiftX = chrom + prism * nx * 16 * r2;
          const shiftY = prism * ny * 10 * r2;

          const rx = clamp(Math.round(bx + shiftX), 0, w - 1);
          const ry = clamp(Math.round(by + shiftY), 0, h - 1);
          const gx = clamp(Math.round(bx), 0, w - 1);
          const gy = clamp(Math.round(by), 0, h - 1);
          const blx = clamp(Math.round(bx - shiftX), 0, w - 1);
          const bly = clamp(Math.round(by - shiftY), 0, h - 1);

          const di = (y * w + x) * 4;
          dd[di] = sd[(ry * w + rx) * 4];
          dd[di + 1] = sd[(gy * w + gx) * 4 + 1];
          dd[di + 2] = sd[(bly * w + blx) * 4 + 2];
          dd[di + 3] = 255;
        }
      }
      ctx.putImageData(dst, 0, 0);
    }

    _applyWaves(ctx, w, h, cfg, t) {
      const src = ctx.getImageData(0, 0, w, h);
      const sd = src.data;
      const dst = ctx.createImageData(w, h);
      const dd = dst.data;

      const amp = cfg.amplitude || 16;
      const freq = cfg.frequency || 4.0;
      const phase = t * (cfg.speed || 1.0) * 2.4;
      const cx = w * 0.5;
      const cy = h * 0.5;
      const maxR = Math.hypot(cx, cy);

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let sx = x;
          let sy = y;

          if (cfg.mode === "sineH") {
            sx = x + Math.sin((y / h) * Math.PI * 2 * freq + phase) * amp;
          } else if (cfg.mode === "sineV") {
            sy = y + Math.sin((x / w) * Math.PI * 2 * freq + phase) * amp;
          } else if (cfg.mode === "swirl") {
            const dx = x - cx;
            const dy = y - cy;
            const r = Math.hypot(dx, dy);
            const factor = Math.max(0, 1 - r / maxR);
            const ang = factor * factor * (amp * 0.08) * Math.sin(phase * 0.5 + freq * 0.3);
            const ca = Math.cos(ang);
            const sa = Math.sin(ang);
            sx = cx + dx * ca - dy * sa;
            sy = cy + dx * sa + dy * ca;
          } else if (cfg.mode === "drift") {
            sx = x + Math.sin((y / h) * freq * 3 + phase) * amp * 0.7;
            sy = y + Math.cos((x / w) * freq * 3 - phase * 0.8) * amp * 0.7;
          } else {
            // Ripple
            const dx = x - cx;
            const dy = y - cy;
            const r = Math.hypot(dx, dy) + 0.001;
            const disp = Math.sin((r / maxR) * Math.PI * 2 * freq - phase) * amp;
            sx = x + (dx / r) * disp;
            sy = y + (dy / r) * disp;
          }

          const ix = clamp(Math.round(sx), 0, w - 1);
          const iy = clamp(Math.round(sy), 0, h - 1);
          const si = (iy * w + ix) * 4;
          const di = (y * w + x) * 4;
          dd[di] = sd[si];
          dd[di + 1] = sd[si + 1];
          dd[di + 2] = sd[si + 2];
          dd[di + 3] = 255;
        }
      }
      ctx.putImageData(dst, 0, 0);
    }

    _applyGlass(ctx, w, h, cfg, t) {
      if (cfg.mode === "frosted") {
        this._workCtx.clearRect(0, 0, w, h);
        this._workCtx.filter = `blur(${clamp(cfg.blur || 4, 1, 18)}px)`;
        this._workCtx.drawImage(this.canvas, 0, 0);
        this._workCtx.filter = "none";
        ctx.drawImage(this._work, 0, 0);
        return;
      }

      const src = ctx.getImageData(0, 0, w, h);
      const sd = src.data;
      const dst = ctx.createImageData(w, h);
      const dd = dst.data;

      const ribs = clamp(Math.round(cfg.ribs || 26), 4, 96);
      const refr = clamp(cfg.refraction ?? 0.7, 0, 2);
      const hi = clamp(cfg.highlight ?? 0.45, 0, 1);
      const sh = clamp(cfg.shadow ?? 0.35, 0, 1);
      const ribW = w / ribs;
      const ribH = h / Math.max(4, Math.round((ribs * h) / w));

      for (let y = 0; y < h; y++) {
        for (let x = 0; x < w; x++) {
          let sx = x;
          let sy = y;
          let shade = 0;

          if (cfg.mode === "fluted") {
            const u = (x % ribW) / ribW; // 0..1 across each vertical flute
            const lens = Math.sin((u - 0.5) * Math.PI);
            sx = x + lens * ribW * 0.55 * refr;
            const spec = Math.pow(Math.max(0, 1 - Math.abs(u - 0.22) * 5), 2);
            const dark = Math.pow(Math.max(0, 1 - Math.abs(u - 0.88) * 5), 2);
            shade = spec * hi * 90 - dark * sh * 70;
          } else if (cfg.mode === "mosaic") {
            const ux = (x % ribW) / ribW - 0.5;
            const uy = (y % ribH) / ribH - 0.5;
            sx = x + ux * ribW * 0.65 * refr;
            sy = y + uy * ribH * 0.65 * refr;
            const edge = Math.max(Math.abs(ux), Math.abs(uy));
            shade = edge > 0.44 ? -sh * 55 : (0.5 - edge) * hi * 35;
          } else {
            // Ripple glass
            const phase = t * 1.4;
            const dx = Math.sin((x / ribW) * Math.PI * 2 + phase) * ribW * 0.4 * refr;
            const dy = Math.cos((y / ribW) * Math.PI * 2 - phase) * ribW * 0.4 * refr;
            sx = x + dx;
            sy = y + dy;
            shade = (dx + dy) * hi * 1.4;
          }

          const ix = clamp(Math.round(sx), 0, w - 1);
          const iy = clamp(Math.round(sy), 0, h - 1);
          const si = (iy * w + ix) * 4;
          const di = (y * w + x) * 4;
          dd[di] = clamp255(sd[si] + shade);
          dd[di + 1] = clamp255(sd[si + 1] + shade);
          dd[di + 2] = clamp255(sd[si + 2] + shade);
          dd[di + 3] = 255;
        }
      }
      ctx.putImageData(dst, 0, 0);
    }

    _applyPixelate(ctx, w, h, cfg) {
      const size = clamp(Math.round(cfg.size || 12), 2, 64);
      const src = ctx.getImageData(0, 0, w, h).data;

      if (cfg.mode === "diamond") {
        ctx.fillStyle = "#07070B";
        ctx.fillRect(0, 0, w, h);
        const half = size * 0.5;
        for (let y = 0; y < h + size; y += size) {
          for (let x = 0; x < w + size; x += size) {
            const sx = clamp(Math.round(x), 0, w - 1);
            const sy = clamp(Math.round(y), 0, h - 1);
            const i = (sy * w + sx) * 4;
            ctx.fillStyle = `rgb(${src[i]},${src[i + 1]},${src[i + 2]})`;
            ctx.beginPath();
            ctx.moveTo(x, y - half);
            ctx.lineTo(x + half, y);
            ctx.lineTo(x, y + half);
            ctx.lineTo(x - half, y);
            ctx.closePath();
            ctx.fill();
          }
        }
        return;
      }

      const gap = cfg.mode === "mosaic" ? Math.max(1, Math.round(size * 0.14)) : 0;
      if (gap > 0) {
        ctx.fillStyle = "#07070B";
        ctx.fillRect(0, 0, w, h);
      }
      for (let y = 0; y < h; y += size) {
        const sy = Math.min(h - 1, y + (size >> 1));
        for (let x = 0; x < w; x += size) {
          const sx = Math.min(w - 1, x + (size >> 1));
          const i = (sy * w + sx) * 4;
          ctx.fillStyle = `rgb(${src[i]},${src[i + 1]},${src[i + 2]})`;
          ctx.fillRect(x + gap * 0.5, y + gap * 0.5, size - gap, size - gap);
        }
      }
    }

    _applyPlaid(ctx, w, h, cfg) {
      const img = ctx.getImageData(0, 0, w, h);
      const d = img.data;
      const scale = clamp(Math.round(cfg.scale || 24), 4, 96);
      const str = clamp(cfg.strength ?? 0.7, 0.1, 1);
      const mix = clamp(cfg.mix ?? 0.72, 0.1, 1);

      // Compute average row & column bands
      const rowAvg = new Float32Array(h * 3);
      const colAvg = new Float32Array(w * 3);

      for (let y = 0; y < h; y++) {
        let rr = 0, gg = 0, bb = 0, n = 0;
        for (let x = 0; x < w; x += 2) {
          const i = (y * w + x) * 4;
          rr += d[i]; gg += d[i + 1]; bb += d[i + 2]; n++;
        }
        rowAvg[y * 3] = rr / n;
        rowAvg[y * 3 + 1] = gg / n;
        rowAvg[y * 3 + 2] = bb / n;
      }

      for (let x = 0; x < w; x++) {
        let rr = 0, gg = 0, bb = 0, n = 0;
        for (let y = 0; y < h; y += 2) {
          const i = (y * w + x) * 4;
          rr += d[i]; gg += d[i + 1]; bb += d[i + 2]; n++;
        }
        colAvg[x * 3] = rr / n;
        colAvg[x * 3 + 1] = gg / n;
        colAvg[x * 3 + 2] = bb / n;
      }

      for (let y = 0; y < h; y++) {
        const wy = Math.floor(y / scale) % 2;
        for (let x = 0; x < w; x++) {
          const wx = Math.floor(x / scale) % 2;
          const i = (y * w + x) * 4;
          const weave = (wx + wy) % 2 === 0 ? 0.68 : 0.32;
          const pr = lerp(rowAvg[y * 3], colAvg[x * 3], weave);
          const pg = lerp(rowAvg[y * 3 + 1], colAvg[x * 3 + 1], weave);
          const pb = lerp(rowAvg[y * 3 + 2], colAvg[x * 3 + 2], weave);
          const k = mix * str;
          d[i] = clamp255(lerp(d[i], pr, k));
          d[i + 1] = clamp255(lerp(d[i + 1], pg, k));
          d[i + 2] = clamp255(lerp(d[i + 2], pb, k));
        }
      }
      ctx.putImageData(img, 0, 0);
    }

    _applyPixelSort(ctx, w, h, cfg) {
      const img = ctx.getImageData(0, 0, w, h);
      const d = img.data;
      const lo = clamp(cfg.thresholdLow ?? 0.2, 0, 0.95) * 255;
      const hi = clamp(cfg.thresholdHigh ?? 0.85, 0.05, 1.0) * 255;
      const rev = !!cfg.reverse;
      const str = clamp(cfg.strength ?? 0.95, 0.1, 1);

      const sortSpan = (indices) => {
        if (indices.length < 3) return;
        const pixels = indices.map((idx) => {
          const r = d[idx], g = d[idx + 1], b = d[idx + 2];
          return { r, g, b, lum: 0.299 * r + 0.587 * g + 0.114 * b };
        });
        pixels.sort((a, b) => (rev ? b.lum - a.lum : a.lum - b.lum));
        for (let k = 0; k < indices.length; k++) {
          const idx = indices[k];
          d[idx] = clamp255(lerp(d[idx], pixels[k].r, str));
          d[idx + 1] = clamp255(lerp(d[idx + 1], pixels[k].g, str));
          d[idx + 2] = clamp255(lerp(d[idx + 2], pixels[k].b, str));
        }
      };

      if (cfg.direction === "vertical") {
        for (let x = 0; x < w; x++) {
          let span = [];
          for (let y = 0; y < h; y++) {
            const idx = (y * w + x) * 4;
            const lum = 0.299 * d[idx] + 0.587 * d[idx + 1] + 0.114 * d[idx + 2];
            if (lum >= lo && lum <= hi) {
              span.push(idx);
            } else {
              if (span.length > 2) sortSpan(span);
              span = [];
            }
          }
          if (span.length > 2) sortSpan(span);
        }
      } else {
        for (let y = 0; y < h; y++) {
          let span = [];
          for (let x = 0; x < w; x++) {
            const idx = (y * w + x) * 4;
            const lum = 0.299 * d[idx] + 0.587 * d[idx + 1] + 0.114 * d[idx + 2];
            if (lum >= lo && lum <= hi) {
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

    // =========================================================================
    // STAGE 4: STYLIZATION & QUANTIZATION
    // =========================================================================
    _applyEdge(ctx, w, h, cfg) {
      const src = ctx.getImageData(0, 0, w, h);
      const sd = src.data;
      const gray = new Float32Array(w * h);
      for (let i = 0, p = 0; i < sd.length; i += 4, p++) {
        gray[p] = (0.299 * sd[i] + 0.587 * sd[i + 1] + 0.114 * sd[i + 2]) / 255;
      }

      const dst = ctx.createImageData(w, h);
      const dd = dst.data;
      const ink = hexToRgb(cfg.color || "#FFFFFF");
      const bg = hexToRgb(cfg.bgColor || "#060609");
      const str = clamp(cfg.strength ?? 1.8, 0.2, 5);
      const thr = clamp(cfg.threshold ?? 0.1, 0, 0.8);
      const mix = clamp(cfg.mix ?? 0.9, 0.1, 1);

      for (let y = 1; y < h - 1; y++) {
        for (let x = 1; x < w - 1; x++) {
          const p = y * w + x;
          let mag = 0;

          if (cfg.mode === "contour") {
            const levels = 6;
            const g0 = Math.floor(gray[p] * levels);
            const gx = Math.floor(gray[p + 1] * levels);
            const gy = Math.floor(gray[p + w] * levels);
            mag = g0 !== gx || g0 !== gy ? 1.0 : 0.0;
          } else if (cfg.mode === "crosshatch") {
            const l = gray[p];
            const d1 = (x + y) % 6 === 0;
            const d2 = (x - y + 6000) % 6 === 0;
            const h1 = y % 5 === 0;
            mag = (l < 0.72 && d1) || (l < 0.48 && d2) || (l < 0.25 && h1) ? 0.95 : 0.0;
          } else if (cfg.mode === "laplacian") {
            const step = 2;
            const pL = y * w + Math.max(0, x - step);
            const pR = y * w + Math.min(w - 1, x + step);
            const pU = Math.max(0, y - step) * w + x;
            const pD = Math.min(h - 1, y + step) * w + x;
            const lap = Math.abs(4 * gray[p] - gray[pL] - gray[pR] - gray[pU] - gray[pD]) * str * 7.5;
            mag = lap > thr * 0.4 ? clamp(lap, 0, 1) : 0;
          } else {
            // Multi-scale Sobel / Prewitt (captures both crisp edges and smooth shader contours)
            const k = cfg.mode === "prewitt" ? 1 : 2;
            const s = 2;
            const xm = Math.max(0, x - s), xp = Math.min(w - 1, x + s);
            const ym = Math.max(0, y - s), yp = Math.min(h - 1, y + s);
            const gx =
              -gray[ym * w + xm] + gray[ym * w + xp] -
              k * gray[y * w + xm] + k * gray[y * w + xp] -
              gray[yp * w + xm] + gray[yp * w + xp];
            const gy =
              -gray[ym * w + xm] - k * gray[ym * w + x] - gray[ym * w + xp] +
              gray[yp * w + xm] + k * gray[yp * w + x] + gray[yp * w + xp];
            const g = Math.hypot(gx, gy) * str * 4.2;
            mag = g > thr * 0.35 ? clamp(Math.pow(g, 0.85), 0, 1) : 0;
          }

          const di = p * 4;
          const er = lerp(bg[0], ink[0], mag);
          const eg = lerp(bg[1], ink[1], mag);
          const eb = lerp(bg[2], ink[2], mag);
          dd[di] = clamp255(lerp(sd[di], er, mix));
          dd[di + 1] = clamp255(lerp(sd[di + 1], eg, mix));
          dd[di + 2] = clamp255(lerp(sd[di + 2], eb, mix));
          dd[di + 3] = 255;
        }
      }
      ctx.putImageData(dst, 0, 0);
    }

    _applyHalftone(ctx, w, h, cfg) {
      const src = ctx.getImageData(0, 0, w, h).data;
      const cell = clamp(Math.round(cfg.cellSize || 8), 4, 28);
      const con = clamp(cfg.contrast ?? 1.2, 0.4, 2.5);

      ctx.save();
      ctx.fillStyle = cfg.bgColor || "#08080C";
      ctx.fillRect(0, 0, w, h);

      if (cfg.mode === "cmyk") {
        const channels = [
          { col: "rgba(0, 210, 255, 0.85)", ox: 0, oy: 0, fn: (r, g, b) => 1 - r / 255 },
          { col: "rgba(255, 45, 165, 0.85)", ox: cell * 0.25, oy: cell * 0.15, fn: (r, g, b) => 1 - g / 255 },
          { col: "rgba(255, 232, 0, 0.85)", ox: -cell * 0.18, oy: cell * 0.25, fn: (r, g, b) => 1 - b / 255 },
        ];
        ctx.globalCompositeOperation = "screen";
        for (const ch of channels) {
          ctx.fillStyle = ch.col;
          for (let y = 0; y < h; y += cell) {
            for (let x = 0; x < w; x += cell) {
              const sx = clamp(Math.round(x + cell * 0.5), 0, w - 1);
              const sy = clamp(Math.round(y + cell * 0.5), 0, h - 1);
              const i = (sy * w + sx) * 4;
              const val = clamp((1 - ch.fn(src[i], src[i + 1], src[i + 2])) * con, 0, 1);
              const rad = val * cell * 0.52;
              if (rad < 0.5) continue;
              ctx.beginPath();
              ctx.arc(x + cell * 0.5 + ch.ox, y + cell * 0.5 + ch.oy, rad, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        ctx.restore();
        return;
      }

      const ink = cfg.inkColor || "#FFFFFF";
      for (let y = 0; y < h; y += cell) {
        for (let x = 0; x < w; x += cell) {
          const sx = clamp(Math.round(x + cell * 0.5), 0, w - 1);
          const sy = clamp(Math.round(y + cell * 0.5), 0, h - 1);
          const i = (sy * w + sx) * 4;
          const r = src[i], g = src[i + 1], b = src[i + 2];
          const lum = clamp(((0.299 * r + 0.587 * g + 0.114 * b) / 255) * con, 0, 1);

          ctx.fillStyle = cfg.mode === "mono" ? ink : `rgb(${r},${g},${b})`;
          if (cfg.shape === "line") {
            const lh = Math.max(0.8, lum * cell * 0.9);
            ctx.fillRect(x, y + (cell - lh) * 0.5, cell, lh);
          } else {
            const rad = lum * cell * 0.52;
            if (rad > 0.45) {
              ctx.beginPath();
              ctx.arc(x + cell * 0.5, y + cell * 0.5, rad, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
      }
      ctx.restore();
    }

    _nearestColor(r, g, b, palette) {
      let best = palette[0];
      let bestDist = Infinity;
      for (let i = 0; i < palette.length; i++) {
        const p = palette[i];
        const dr = r - p[0], dg = g - p[1], db = b - p[2];
        const dist = dr * dr + dg * dg + db * db;
        if (dist < bestDist) {
          bestDist = dist;
          best = p;
        }
      }
      return best;
    }

    _applyDither(ctx, w, h, cfg) {
      const scale = clamp(Math.round(cfg.scale || 2), 1, 6);
      const sw = Math.max(16, Math.floor(w / scale));
      const sh = Math.max(16, Math.floor(h / scale));
      this._ensureSize(this._tmp, sw, sh);
      this._tmpCtx.drawImage(this.canvas, 0, 0, sw, sh);

      const img = this._tmpCtx.getImageData(0, 0, sw, sh);
      const d = img.data;
      const pal = (this._runtimePalettes && this._runtimePalettes[cfg.palette]) || PALETTES[cfg.palette] || PALETTES.monochrome;
      const str = clamp(cfg.strength ?? 1.0, 0.1, 1.5);

      if (cfg.algorithm === "bayer4") {
        for (let y = 0; y < sh; y++) {
          for (let x = 0; x < sw; x++) {
            const i = (y * sw + x) * 4;
            const b = ((BAYER_4X4[y & 3][x & 3] / 16) - 0.5) * 96 * str;
            const c = this._nearestColor(d[i] + b, d[i + 1] + b, d[i + 2] + b, pal);
            d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2];
          }
        }
      } else {
        const buf = new Float32Array(sw * sh * 3);
        for (let i = 0, p = 0; i < d.length; i += 4, p += 3) {
          buf[p] = d[i]; buf[p + 1] = d[i + 1]; buf[p + 2] = d[i + 2];
        }

        const kernels = {
          floyd: [[1, 0, 7 / 16], [-1, 1, 3 / 16], [0, 1, 5 / 16], [1, 1, 1 / 16]],
          atkinson: [[1, 0, 1 / 8], [2, 0, 1 / 8], [-1, 1, 1 / 8], [0, 1, 1 / 8], [1, 1, 1 / 8], [0, 2, 1 / 8]],
          stucki: [
            [1, 0, 8 / 42], [2, 0, 4 / 42],
            [-2, 1, 2 / 42], [-1, 1, 4 / 42], [0, 1, 8 / 42], [1, 1, 4 / 42], [2, 1, 2 / 42],
            [-2, 2, 1 / 42], [-1, 2, 2 / 42], [0, 2, 4 / 42], [1, 2, 2 / 42], [2, 2, 1 / 42],
          ],
          sierra: [
            [1, 0, 5 / 32], [2, 0, 3 / 32],
            [-2, 1, 2 / 32], [-1, 1, 4 / 32], [0, 1, 5 / 32], [1, 1, 4 / 32], [2, 1, 2 / 32],
            [-1, 2, 2 / 32], [0, 2, 3 / 32], [1, 2, 2 / 32],
          ],
        };
        const kernel = kernels[cfg.algorithm] || kernels.floyd;

        for (let y = 0; y < sh; y++) {
          for (let x = 0; x < sw; x++) {
            const p = (y * sw + x) * 3;
            const or = buf[p], og = buf[p + 1], ob = buf[p + 2];
            const c = this._nearestColor(or, og, ob, pal);
            const di = (y * sw + x) * 4;
            d[di] = c[0]; d[di + 1] = c[1]; d[di + 2] = c[2];
            const er = (or - c[0]) * str;
            const eg = (og - c[1]) * str;
            const eb = (ob - c[2]) * str;

            for (let k = 0; k < kernel.length; k++) {
              const nx = x + kernel[k][0];
              const ny = y + kernel[k][1];
              if (nx >= 0 && nx < sw && ny >= 0 && ny < sh) {
                const np = (ny * sw + nx) * 3;
                const wt = kernel[k][2];
                buf[np] += er * wt;
                buf[np + 1] += eg * wt;
                buf[np + 2] += eb * wt;
              }
            }
          }
        }
      }

      this._tmpCtx.putImageData(img, 0, 0);
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.drawImage(this._tmp, 0, 0, sw, sh, 0, 0, w, h);
      ctx.restore();
    }

    _applyAscii(ctx, w, h, cfg) {
      const cols = clamp(Math.round(cfg.cols || 92), 20, 180);
      const cellW = w / cols;
      const cellH = Math.max(4, cellW / clamp(cfg.cellRatio || 0.56, 0.35, 1.0));
      const rows = Math.max(8, Math.floor(h / cellH));

      const isBraille = cfg.style === "braille";
      const sampleW = isBraille ? cols * 2 : cols;
      const sampleH = isBraille ? rows * 4 : rows;

      this._ensureSize(this._tmp, sampleW, sampleH);
      this._tmpCtx.drawImage(this.canvas, 0, 0, sampleW, sampleH);
      const sd = this._tmpCtx.getImageData(0, 0, sampleW, sampleH).data;

      // Keep background snapshot if mix < 1
      if ((cfg.mix ?? 1) < 0.99) {
        this._workCtx.drawImage(this.canvas, 0, 0);
      }

      const bgColors = {
        hero: "#04080A",
        vermilion: "#0A0A0C",
        matrix: "#020804",
        braille: "#020804",
        gameboy: "#0F380F",
        cga: "#000000",
        pico8: "#000000",
        c64: "#0B0B1E",
        cyberpunk: "#0B0818",
        risograph: "#12182A",
        sepia: "#18100B",
        newspaper: "#F3EFE6",
        mono: "#07070B",
        color: "#07070B",
        custom: "#07070B",
      };

      const bg = cfg.pureBlack && cfg.style !== "newspaper" ? "#040407" : bgColors[cfg.style] || "#07070B";
      const targetCtx = (cfg.mix ?? 1) < 0.99 ? this._bloomCtx : ctx;
      if (targetCtx === this._bloomCtx) this._ensureSize(this._bloom, w, h);

      targetCtx.save();
      targetCtx.fillStyle = bg;
      targetCtx.fillRect(0, 0, w, h);

      const fontSize = Math.max(6, Math.round(cellH * 0.95));
      targetCtx.font = `500 ${fontSize}px "IBM Plex Mono", "JetBrains Mono", monospace`;
      targetCtx.textBaseline = "top";
      targetCtx.textAlign = "left";

      const chars = cfg.style === "custom"
        ? (cfg.customCharset || " .:-=+*#%@")
        : (cfg.charset || " .:-=+*#%@");
      const charLen = Math.max(2, chars.length);

      const con = clamp(cfg.contrast ?? 1.15, 0.4, 2.5);
      const bri = cfg.brightness || 0;
      const thr = clamp(cfg.threshold ?? 0.07, 0, 0.6);
      const vig = clamp(cfg.sideVignette ?? 0.15, 0, 0.7);
      const gridRows = [];

      const pickColor = (r, g, b, lum) => {
        const st = cfg.style;
        if (st === "hero") {
          const c = HERO_MINT_LUT[clamp(Math.round(lum * 127), 0, 127)];
          return `rgb(${c[0]},${c[1]},${c[2]})`;
        }
        if (st === "vermilion") {
          const r2 = clamp255(lerp(90, 255, lum));
          const g2 = clamp255(lerp(24, 108, lum * lum));
          const b2 = clamp255(lerp(12, 68, lum * lum));
          return `rgb(${r2},${g2},${b2})`;
        }
        if (st === "matrix" || st === "braille") {
          const g2 = clamp255(lerp(80, 255, lum));
          const r2 = clamp255(lerp(10, 165, Math.pow(lum, 2.2)));
          const b2 = clamp255(lerp(35, 195, Math.pow(lum, 2)));
          return `rgb(${r2},${g2},${b2})`;
        }
        if (st === "newspaper") {
          const v = clamp255(lerp(220, 18, lum));
          return `rgb(${v},${v},${v})`;
        }
        if (st === "mono") {
          const v = clamp255(lerp(60, 250, lum));
          return `rgb(${v},${v},${v})`;
        }
        if (PALETTES[st]) {
          const c = this._nearestColor(r, g, b, PALETTES[st]);
          return `rgb(${c[0]},${c[1]},${c[2]})`;
        }
        return `rgb(${clamp255(r)},${clamp255(g)},${clamp255(b)})`;
      };

      const dotBits = [
        [0, 0, 0x01], [0, 1, 0x02], [0, 2, 0x04],
        [1, 0, 0x08], [1, 1, 0x10], [1, 2, 0x20],
        [0, 3, 0x40], [1, 3, 0x80],
      ];

      for (let row = 0; row < rows; row++) {
        let lineText = "";
        const py = row * cellH;
        for (let col = 0; col < cols; col++) {
          const px = col * cellW;
          const nx = Math.abs((col / cols) * 2 - 1);
          const vigMul = 1 - vig * nx * nx;

          if (isBraille) {
            let mask = 0;
            let ar = 0, ag = 0, ab = 0, alum = 0;
            for (let k = 0; k < 8; k++) {
              const sx = col * 2 + dotBits[k][0];
              const sy = row * 4 + dotBits[k][1];
              const i = (sy * sampleW + sx) * 4;
              const r = sd[i], g = sd[i + 1], b = sd[i + 2];
              let lum = ((0.299 * r + 0.587 * g + 0.114 * b) / 255 - 0.5) * con + 0.5 + bri;
              lum = clamp(lum * vigMul, 0, 1);
              ar += r; ag += g; ab += b; alum += lum;
              if (lum > thr + 0.22) mask |= dotBits[k][2];
            }
            const ch = String.fromCharCode(0x2800 + mask);
            lineText += ch;
            if (mask !== 0) {
              targetCtx.fillStyle = pickColor(ar / 8, ag / 8, ab / 8, alum / 8);
              targetCtx.fillText(ch, px, py);
            }
          } else {
            const i = (row * cols + col) * 4;
            const r = sd[i], g = sd[i + 1], b = sd[i + 2];
            let lum = ((0.299 * r + 0.587 * g + 0.114 * b) / 255 - 0.5) * con + 0.5 + bri;
            if (cfg.spatialDither) {
              lum += ((BAYER_4X4[row & 3][col & 3] / 16) - 0.5) * 0.12;
            }
            lum = clamp(lum * vigMul, 0, 1);
            if (lum < thr) {
              lineText += " ";
              continue;
            }
            const ci = clamp(Math.floor(lum * (charLen - 1)), 0, charLen - 1);
            const ch = chars[ci];
            lineText += ch;
            if (ch !== " ") {
              targetCtx.fillStyle = pickColor(r, g, b, lum);
              targetCtx.fillText(ch, px, py);
            }
          }
        }
        gridRows.push(lineText);
      }

      targetCtx.restore();
      this._lastAsciiGrid = { rows: gridRows, cols, bg };

      // Dual-layer screen bloom
      const bloom = clamp(cfg.bloom ?? 0.45, 0, 1.2);
      if (bloom > 0.02) {
        this._ensureSize(this._work, w, h);
        this._workCtx.clearRect(0, 0, w, h);
        this._workCtx.filter = `blur(${Math.round(3 + bloom * 8)}px)`;
        this._workCtx.drawImage(targetCtx.canvas, 0, 0);
        this._workCtx.filter = "none";
        targetCtx.save();
        targetCtx.globalCompositeOperation = "screen";
        targetCtx.globalAlpha = clamp(bloom * 0.75, 0, 0.9);
        targetCtx.drawImage(this._work, 0, 0);
        targetCtx.restore();
      }

      if (targetCtx === this._bloomCtx) {
        ctx.save();
        ctx.drawImage(this._work, 0, 0);
        ctx.globalAlpha = clamp(cfg.mix ?? 1, 0, 1);
        ctx.drawImage(this._bloom, 0, 0);
        ctx.restore();
      }
    }

    // =========================================================================
    // STAGE 5: POST-FX & ANALOG
    // =========================================================================
    _applyLight(ctx, w, h, cfg, t) {
      const intensity = clamp(cfg.intensity ?? 0.6, 0, 1.5);
      const radius = clamp(cfg.radius ?? 0.55, 0.1, 1.2);
      const [cr, cg, cb] = hexToRgb(cfg.color || "#FF8DC7");

      if (cfg.mode === "glow") {
        this._workCtx.clearRect(0, 0, w, h);
        this._workCtx.filter = `blur(${Math.round(6 + radius * 22)}px) brightness(${1 + intensity * 0.6})`;
        this._workCtx.drawImage(this.canvas, 0, 0);
        this._workCtx.filter = "none";
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = clamp(intensity * 0.8, 0, 1);
        ctx.drawImage(this._work, 0, 0);
        ctx.restore();
        return;
      }

      if (cfg.mode === "rays") {
        const ang = ((cfg.angle || 35) * Math.PI) / 180;
        const ox = w * (0.5 + 0.35 * Math.cos(ang + Math.sin(t * 0.4) * 0.15));
        const oy = h * (0.25 + 0.25 * Math.sin(ang));
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        const rayCount = 12;
        for (let i = 0; i < rayCount; i++) {
          const a = (i / rayCount) * Math.PI * 2 + t * 0.18;
          const spread = 0.08 + (i % 3) * 0.04;
          const len = Math.hypot(w, h) * (0.6 + radius * 0.5);
          const grad = ctx.createRadialGradient(ox, oy, 4, ox, oy, len);
          grad.addColorStop(0, `rgba(${cr},${cg},${cb},${clamp(intensity * 0.42, 0, 0.7)})`);
          grad.addColorStop(0.5, `rgba(${cr},${cg},${cb},${clamp(intensity * 0.14, 0, 0.35)})`);
          grad.addColorStop(1, `rgba(${cr},${cg},${cb},0)`);
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.moveTo(ox, oy);
          ctx.arc(ox, oy, len, a - spread, a + spread);
          ctx.closePath();
          ctx.fill();
        }
        ctx.restore();
        return;
      }

      if (cfg.mode === "iridescence") {
        ctx.save();
        ctx.globalCompositeOperation = "screen";
        ctx.globalAlpha = clamp(intensity * 0.55, 0, 0.85);
        const shift = (t * 60) % w;
        const grad = ctx.createLinearGradient(-shift, 0, w * 1.4 - shift, h);
        grad.addColorStop(0, "#FF4D9D");
        grad.addColorStop(0.25, "#FACC15");
        grad.addColorStop(0.5, "#34D399");
        grad.addColorStop(0.75, "#38BDF8");
        grad.addColorStop(1, "#A855F7");
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, w, h);
        ctx.restore();
        return;
      }

      // Caustics
      ctx.save();
      ctx.globalCompositeOperation = "screen";
      ctx.strokeStyle = `rgba(${cr},${cg},${cb},${clamp(intensity * 0.45, 0, 0.75)})`;
      ctx.lineWidth = 2.2;
      const lines = 14;
      for (let i = 0; i < lines; i++) {
        ctx.beginPath();
        const baseY = (i / lines) * h;
        for (let x = 0; x <= w; x += 18) {
          const y =
            baseY +
            Math.sin(x * 0.016 + t * 1.3 + i * 0.7) * 24 * radius +
            Math.cos(x * 0.009 - t * 0.9 + i * 1.4) * 18 * radius;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
      ctx.restore();
    }

    _applyCrt(ctx, w, h, cfg, t) {
      const src = ctx.getImageData(0, 0, w, h);
      const sd = src.data;
      const dst = ctx.createImageData(w, h);
      const dd = dst.data;

      const scan = clamp(cfg.scanlines ?? 0.55, 0, 1);
      const phos = clamp(cfg.phosphor ?? 0.45, 0, 1);
      const curv = clamp(cfg.curvature ?? 0.22, 0, 0.8);
      const vig = clamp(cfg.vignette ?? 0.4, 0, 1);
      const glitch = clamp(cfg.glitch ?? 0.2, 0, 1);

      const glitchBandY = Math.floor(((Math.sin(t * 7.3) * 0.5 + 0.5) * h));
      const glitchH = Math.max(4, Math.floor(h * 0.06));

      for (let y = 0; y < h; y++) {
        const ny = (y / h) * 2 - 1;
        const scanMul = 1 - scan * (y % 3 === 0 ? 0.52 : 0.06);
        const inGlitch = glitch > 0.02 && Math.abs(y - glitchBandY) < glitchH;
        const gShift = inGlitch ? Math.round(Math.sin(y * 0.9 + t * 40) * glitch * 28) : 0;

        for (let x = 0; x < w; x++) {
          const nx = (x / w) * 2 - 1;
          const r2 = nx * nx + ny * ny;
          const ux = nx * (1 + curv * r2 * 0.35);
          const uy = ny * (1 + curv * r2 * 0.35);

          const di = (y * w + x) * 4;
          if (Math.abs(ux) > 1 || Math.abs(uy) > 1) {
            dd[di] = 5; dd[di + 1] = 5; dd[di + 2] = 8; dd[di + 3] = 255;
            continue;
          }

          const sx = clamp(Math.round(((ux + 1) * 0.5) * (w - 1)) + gShift, 0, w - 1);
          const sy = clamp(Math.round(((uy + 1) * 0.5) * (h - 1)), 0, h - 1);
          const si = (sy * w + sx) * 4;

          let r = sd[si], g = sd[si + 1], b = sd[si + 2];

          // RGB phosphor aperture mask
          if (phos > 0.02) {
            const m = x % 3;
            const boost = 1 + phos * 0.38;
            const dim = 1 - phos * 0.28;
            if (m === 0) { r *= boost; g *= dim; b *= dim; }
            else if (m === 1) { r *= dim; g *= boost; b *= dim; }
            else { r *= dim; g *= dim; b *= boost; }
          }

          const vigMul = clamp(1 - vig * r2 * 0.45, 0.15, 1);
          const mul = scanMul * vigMul;
          dd[di] = clamp255(r * mul);
          dd[di + 1] = clamp255(g * mul);
          dd[di + 2] = clamp255(b * mul);
          dd[di + 3] = 255;
        }
      }
      ctx.putImageData(dst, 0, 0);
    }

    _applyVhs(ctx, w, h, cfg, t) {
      const src = ctx.getImageData(0, 0, w, h);
      const sd = src.data;
      const dst = ctx.createImageData(w, h);
      const dd = dst.data;

      const jitter = clamp(cfg.jitter ?? 0.55, 0, 1.5);
      const bleed = Math.round(clamp(cfg.chromaBleed ?? 0.65, 0, 1.5) * 24);
      const noise = clamp(cfg.tapeNoise ?? 0.35, 0, 1);
      const head = clamp(cfg.headSwitch ?? 0.5, 0, 1);
      const headY = Math.floor(h * (1 - 0.09 * head));

      let seed = (Math.floor(t * 30) * 1664525 + 1013904223) >>> 0;
      const rand = () => {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        return (seed & 0xffff) / 0xffff;
      };

      for (let y = 0; y < h; y++) {
        let rowShift = Math.round(Math.sin(y * 0.07 + t * 18) * jitter * 7);
        if (rand() < 0.07 * jitter) rowShift += Math.round((rand() - 0.5) * 48 * jitter);
        if (head > 0.05 && y > headY) {
          rowShift += Math.round(Math.sin((y - headY) * 0.7 + t * 35) * 24 * head);
        }

        const isTrackingLine = noise > 0.1 && Math.abs(((y + Math.floor(t * 90)) % h) - Math.floor(h * 0.72)) < 3;

        for (let x = 0; x < w; x++) {
          const rx = clamp(x + rowShift + bleed, 0, w - 1);
          const gx = clamp(x + rowShift, 0, w - 1);
          const bx = clamp(x + rowShift - bleed, 0, w - 1);

          const di = (y * w + x) * 4;
          let r = sd[(y * w + rx) * 4];
          let g = sd[(y * w + gx) * 4 + 1];
          let b = sd[(y * w + bx) * 4 + 2];

          if (noise > 0.02) {
            const n = (rand() - 0.5) * noise * 85;
            r += n; g += n; b += n;
          }
          if (isTrackingLine && rand() < 0.65) {
            const wht = 180 + rand() * 75;
            r = lerp(r, wht, 0.7);
            g = lerp(g, wht, 0.7);
            b = lerp(b, wht, 0.7);
          }

          dd[di] = clamp255(r);
          dd[di + 1] = clamp255(g);
          dd[di + 2] = clamp255(b);
          dd[di + 3] = 255;
        }
      }
      ctx.putImageData(dst, 0, 0);
    }

    _applyGrain(ctx, w, h, cfg, t) {
      const amount = clamp(cfg.amount ?? 0.32, 0, 1);
      if (amount <= 0.005) return;
      const size = clamp(Math.round(cfg.size || 1), 1, 4);
      const gw = Math.max(32, Math.floor(w / size));
      const gh = Math.max(32, Math.floor(h / size));
      this._ensureSize(this._tmp, gw, gh);
      const img = this._tmpCtx.createImageData(gw, gh);
      const d = img.data;

      let seed = ((Math.floor(t * 24) + this._frameCounter) * 2654435761) >>> 0;
      const amp = amount * 135;
      for (let i = 0; i < d.length; i += 4) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const v = ((seed >>> 24) / 255 - 0.5) * 2;
        if (cfg.mode === "additive") {
          const g = clamp255(Math.max(0, v * amp));
          d[i] = g; d[i + 1] = g; d[i + 2] = g; d[i + 3] = 180;
        } else {
          const g = clamp255(128 + v * amp);
          d[i] = g; d[i + 1] = g; d[i + 2] = g; d[i + 3] = 255;
        }
      }
      this._tmpCtx.putImageData(img, 0, 0);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalCompositeOperation = cfg.mode === "additive" ? "lighter" : "overlay";
      ctx.globalAlpha = clamp(amount * 1.15, 0, 0.95);
      ctx.drawImage(this._tmp, 0, 0, gw, gh, 0, 0, w, h);
      ctx.restore();
    }

    // =========================================================================
    // EXPORT HELPERS (ASCII TXT, SVG, Standalone HTML)
    // =========================================================================
    getAsciiText(state) {
      if (!this._lastAsciiGrid) {
        // Generate ASCII snapshot on demand even if ASCII wasn't enabled
        const tmpState = deepMerge(state, { ascii: { enabled: true } });
        this._applyAscii(this.ctx, this.canvas.width, this.canvas.height, tmpState.ascii);
      }
      return this._lastAsciiGrid ? this._lastAsciiGrid.rows.join("\n") : "";
    }

    getAsciiSvg(state) {
      const text = this.getAsciiText(state);
      const lines = text.split("\n");
      const bg = (this._lastAsciiGrid && this._lastAsciiGrid.bg) || "#050507";
      const cols = (this._lastAsciiGrid && this._lastAsciiGrid.cols) || 92;
      const lineH = 14;
      const width = Math.round(cols * 8.4) + 32;
      const height = lines.length * lineH + 32;
      const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      const body = lines
        .map((l, idx) => `<text x="16" y="${24 + idx * lineH}">${esc(l)}</text>`)
        .join("");
      return `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}"><rect width="100%" height="100%" fill="${bg}"/><g fill="#E9E9E4" font-family="IBM Plex Mono, JetBrains Mono, monospace" font-size="12" xml:space="preserve">${body}</g></svg>`;
    }

    // =========================================================================
    // STUDIO AAA CANVAS 2D FALLBACKS + PALETTE EXTRACTION + BLACK VECTOR SVG
    // =========================================================================
    _applyGradientMap(ctx, w, h, cfg) {
      const img = ctx.getImageData(0, 0, w, h);
      const d = img.data;
      const c1 = hexToRgb(cfg.c1 || "#07031A");
      const c2 = hexToRgb(cfg.c2 || "#8F1D78");
      const c3 = hexToRgb(cfg.c3 || "#FF6B2B");
      const c4 = hexToRgb(cfg.c4 || "#FFF7B2");
      const inten = clamp(cfg.intensity ?? 1.0, 0, 1);
      const con = clamp(cfg.contrast ?? 1.1, 0.4, 2.5);
      const inv = !!cfg.invert;
      for (let i = 0; i < d.length; i += 4) {
        let y = ((0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255 - 0.5) * con + 0.5;
        y = clamp(y, 0, 1);
        if (inv) y = 1 - y;
        let a, b, k;
        if (y < 0.3333) { a = c1; b = c2; k = y / 0.3333; }
        else if (y < 0.6667) { a = c2; b = c3; k = (y - 0.3333) / 0.3334; }
        else { a = c3; b = c4; k = (y - 0.6667) / 0.3333; }
        const mr = lerp(a[0], b[0], k);
        const mg = lerp(a[1], b[1], k);
        const mb = lerp(a[2], b[2], k);
        d[i] = clamp255(lerp(d[i], mr, inten));
        d[i + 1] = clamp255(lerp(d[i + 1], mg, inten));
        d[i + 2] = clamp255(lerp(d[i + 2], mb, inten));
      }
      ctx.putImageData(img, 0, 0);
    }

    _applyWoodcut(ctx, w, h, cfg) {
      const img = ctx.getImageData(0, 0, w, h);
      const d = img.data;
      const density = clamp(cfg.density ?? 54, 16, 140);
      const waviness = clamp(cfg.waviness ?? 0.45, 0, 1.5);
      const rad = ((cfg.angle ?? 14) * Math.PI) / 180;
      const ca = Math.cos(rad), sa = Math.sin(rad);
      const rad2 = (((cfg.angle ?? 14) + 58) * Math.PI) / 180;
      const ca2 = Math.cos(rad2), sa2 = Math.sin(rad2);
      const xh = clamp(cfg.crosshatch ?? 0.55, 0, 1);
      const ink = hexToRgb(cfg.inkColor || "#14110E");
      const pap = hexToRgb(cfg.paperColor || "#EFE7D6");
      const aspect = w / Math.max(1, h);

      for (let y = 0; y < h; y++) {
        const vy = (y / h - 0.5);
        for (let x = 0; x < w; x++) {
          const i = (y * w + x) * 4;
          const lum = (0.299 * d[i] + 0.587 * d[i + 1] + 0.114 * d[i + 2]) / 255;
          const dark = clamp(1 - lum, 0, 1);
          const vx = (x / w - 0.5) * aspect;
          const rx = vx * ca - vy * sa;
          const ry = vx * sa + vy * ca;
          const wave = Math.sin(rx * 10 + Math.cos(ry * 7) * 1.4) * waviness * 0.9;
          const phase = ry * density + wave;
          const dist = Math.abs((phase - Math.floor(phase)) - 0.5) * 2;
          let isInk = dist < dark * 1.05 ? 1 : 0;
          if (!isInk && xh > 0.01 && dark > 0.45) {
            const ry2 = vx * sa2 + vy * ca2;
            const p2 = ry2 * density * 0.85;
            const dist2 = Math.abs((p2 - Math.floor(p2)) - 0.5) * 2;
            if (dist2 < (dark - 0.45) * 1.8 * xh) isInk = 1;
          }
          d[i] = isInk ? ink[0] : pap[0];
          d[i + 1] = isInk ? ink[1] : pap[1];
          d[i + 2] = isInk ? ink[2] : pap[2];
        }
      }
      ctx.putImageData(img, 0, 0);
    }

    _applyJpegGlitch(ctx, w, h, cfg, t) {
      const bs = Math.max(4, Math.round(cfg.blockSize ?? 8));
      const crush = clamp(cfg.crush ?? 0.65, 0, 1);
      const slices = Math.max(1, Math.round(cfg.slices ?? 10));
      const shift = clamp(cfg.shift ?? 0.35, 0, 1);
      const seed = cfg.animate !== false ? Math.floor(t * 7.5) : 1;

      this._workCtx.clearRect(0, 0, w, h);
      this._workCtx.drawImage(this.canvas, 0, 0);

      const bandH = Math.max(4, Math.floor(h / (slices * 2)));
      for (let y = 0; y < h; y += bandH) {
        const hVal = Math.abs(Math.sin((y * 12.9898 + seed * 78.233)) * 43758.5453) % 1;
        if (hVal > 0.72) {
          const dx = Math.round(((hVal - 0.86) * 2) * shift * w * 0.28);
          ctx.drawImage(this._work, 0, y, w, bandH, dx, y, w, bandH);
        }
      }

      const img = ctx.getImageData(0, 0, w, h);
      const d = img.data;
      const levels = Math.max(3, Math.round(lerp(40, 4, crush)));
      const step = 255 / levels;
      for (let by = 0; by < h; by += bs) {
        for (let bx = 0; bx < w; bx += bs) {
          const ci = (Math.min(h - 1, by + (bs >> 1)) * w + Math.min(w - 1, bx + (bs >> 1))) * 4;
          const br = Math.round(d[ci] / step) * step;
          const bg = Math.round(d[ci + 1] / step) * step;
          const bb = Math.round(d[ci + 2] / step) * step;
          for (let yy = by; yy < Math.min(h, by + bs); yy++) {
            for (let xx = bx; xx < Math.min(w, bx + bs); xx++) {
              const idx = (yy * w + xx) * 4;
              d[idx] = clamp255(lerp(d[idx], br, crush * 0.78));
              d[idx + 1] = clamp255(lerp(d[idx + 1], bg, crush * 0.78));
              d[idx + 2] = clamp255(lerp(d[idx + 2], bb, crush * 0.78));
            }
          }
        }
      }
      ctx.putImageData(img, 0, 0);
    }

    _applyFlare(ctx, w, h, cfg, t) {
      const cx = clamp(cfg.centerX ?? 0.5, 0, 1) * w;
      const cy = clamp(cfg.centerY ?? 0.42, 0, 1) * h;
      const col = hexToRgb(cfg.color || "#7CE8FF");
      const rgba = (a) => "rgba(" + col[0] + "," + col[1] + "," + col[2] + "," + clamp(a, 0, 1).toFixed(3) + ")";
      ctx.save();
      ctx.globalCompositeOperation = "screen";

      if ((cfg.epsilonGlow ?? 0.6) > 0.01) {
        const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(w, h) * 0.45);
        g.addColorStop(0, rgba((cfg.epsilonGlow ?? 0.6) * 0.85));
        g.addColorStop(0.35, rgba((cfg.epsilonGlow ?? 0.6) * 0.35));
        g.addColorStop(1, rgba(0));
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }
      if ((cfg.anamorphic ?? 0.75) > 0.01) {
        const a = cfg.anamorphic ?? 0.75;
        const sg = ctx.createLinearGradient(0, cy, w, cy);
        sg.addColorStop(0, rgba(0));
        sg.addColorStop(0.5, rgba(a * 0.85));
        sg.addColorStop(1, rgba(0));
        ctx.fillStyle = sg;
        ctx.fillRect(0, cy - Math.max(2, h * 0.012), w, Math.max(4, h * 0.024));
      }
      if ((cfg.particles ?? 0.55) > 0.01) {
        const count = Math.round((cfg.particles ?? 0.55) * 40);
        for (let i = 0; i < count; i++) {
          const px = (Math.sin(i * 91.7 + t * 0.2) * 0.5 + 0.5) * w;
          const py = ((((i * 37.3) % 100) / 100 - t * 0.05) % 1 + 1) % 1 * h;
          const r = 1.5 + (i % 4);
          ctx.fillStyle = rgba(0.45);
          ctx.beginPath();
          ctx.arc(px, py, r, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    /**
     * Extract dominant colors from loaded media (image/video/GIF canvas) or current studio canvas.
     * Uses fast K-means++ clustering and returns count sorted hex colors (darkest -> brightest).
     */
    extractPaletteFromMedia(mediaElOrCount, count = 5) {
      let source = null;
      let k = 5;
      if (typeof mediaElOrCount === "number") {
        k = clamp(Math.round(mediaElOrCount), 2, 8);
        source = this.canvas;
      } else {
        k = clamp(Math.round(count || 5), 2, 8);
        const hasDims =
          mediaElOrCount &&
          ((mediaElOrCount.videoWidth && mediaElOrCount.videoHeight) ||
            (mediaElOrCount.naturalWidth && mediaElOrCount.naturalHeight) ||
            (mediaElOrCount.width && mediaElOrCount.height));
        source = hasDims ? mediaElOrCount : this.canvas;
      }

      const sw = 64;
      const sh = 64;
      this._ensureSize(this._tmp, sw, sh);
      this._tmpCtx.clearRect(0, 0, sw, sh);
      try {
        this._tmpCtx.drawImage(source, 0, 0, sw, sh);
      } catch (_) {
        this._tmpCtx.drawImage(this.canvas, 0, 0, sw, sh);
      }

      const data = this._tmpCtx.getImageData(0, 0, sw, sh).data;
      const pixels = [];
      for (let i = 0; i < data.length; i += 4) {
        if (data[i + 3] < 24) continue;
        pixels.push([data[i], data[i + 1], data[i + 2]]);
      }
      if (!pixels.length) {
        return ["#090910", "#3B3B48", "#717182", "#B4B4C2", "#FFFFFF"].slice(0, k);
      }

      // Deterministic K-means++ initialization (farthest-point seeding)
      const centroids = [];
      let minIdx = 0;
      let minLum = Infinity;
      for (let i = 0; i < pixels.length; i++) {
        const p = pixels[i];
        const l = 0.299 * p[0] + 0.587 * p[1] + 0.114 * p[2];
        if (l < minLum) { minLum = l; minIdx = i; }
      }
      centroids.push(pixels[minIdx].slice());

      while (centroids.length < k) {
        let bestIdx = 0;
        let bestDist = -1;
        for (let i = 0; i < pixels.length; i++) {
          const p = pixels[i];
          let nearest = Infinity;
          for (let c = 0; c < centroids.length; c++) {
            const dr = p[0] - centroids[c][0];
            const dg = p[1] - centroids[c][1];
            const db = p[2] - centroids[c][2];
            const d2 = dr * dr + dg * dg + db * db;
            if (d2 < nearest) nearest = d2;
          }
          if (nearest > bestDist) {
            bestDist = nearest;
            bestIdx = i;
          }
        }
        centroids.push(pixels[bestIdx].slice());
      }

      // 12 K-means iterations
      const sumR = new Float64Array(k);
      const sumG = new Float64Array(k);
      const sumB = new Float64Array(k);
      const cnt = new Int32Array(k);

      for (let iter = 0; iter < 12; iter++) {
        sumR.fill(0); sumG.fill(0); sumB.fill(0); cnt.fill(0);
        for (let i = 0; i < pixels.length; i++) {
          const p = pixels[i];
          let bestC = 0;
          let bestD = Infinity;
          for (let c = 0; c < k; c++) {
            const dr = p[0] - centroids[c][0];
            const dg = p[1] - centroids[c][1];
            const db = p[2] - centroids[c][2];
            const d2 = dr * dr + dg * dg + db * db;
            if (d2 < bestD) { bestD = d2; bestC = c; }
          }
          sumR[bestC] += p[0];
          sumG[bestC] += p[1];
          sumB[bestC] += p[2];
          cnt[bestC]++;
        }
        for (let c = 0; c < k; c++) {
          if (cnt[c] > 0) {
            centroids[c][0] = sumR[c] / cnt[c];
            centroids[c][1] = sumG[c] / cnt[c];
            centroids[c][2] = sumB[c] / cnt[c];
          }
        }
      }

      // Sort darkest -> brightest by perceptual luminance
      centroids.sort((a, b) =>
        (0.299 * a[0] + 0.587 * a[1] + 0.114 * a[2]) -
        (0.299 * b[0] + 0.587 * b[1] + 0.114 * b[2])
      );

      return centroids.map((c) => rgbToHex(Math.round(c[0]), Math.round(c[1]), Math.round(c[2])));
    }

    /**
     * Export crisp monochrome black vector SVG ready for print / risograph / Illustrator.
     * Merges horizontal runs of dark pixels into a single clean vector <path>.
     */
    exportBlackVectorSVG(opts = {}) {
      const cw = this.canvas.width || 720;
      const ch = this.canvas.height || 540;
      const maxDim = clamp(Math.round(opts.maxWidth || 240), 64, 480);
      const scale = Math.min(1, maxDim / Math.max(cw, ch));
      const gw = Math.max(32, Math.round(cw * scale));
      const gh = Math.max(32, Math.round(ch * scale));

      this._ensureSize(this._tmp, gw, gh);
      this._tmpCtx.clearRect(0, 0, gw, gh);
      this._tmpCtx.drawImage(this.canvas, 0, 0, gw, gh);
      const data = this._tmpCtx.getImageData(0, 0, gw, gh).data;

      const lums = new Uint8Array(gw * gh);
      let sumLum = 0;
      let darkCount = 0;
      const fixedThr = opts.threshold !== undefined ? clamp(opts.threshold, 10, 245) : 128;
      for (let i = 0, p = 0; i < data.length; i += 4, p++) {
        const y = (0.299 * data[i] + 0.587 * data[i + 1] + 0.114 * data[i + 2]) | 0;
        lums[p] = y;
        sumLum += y;
        if (y < fixedThr) darkCount++;
      }

      const ratio = darkCount / Math.max(1, gw * gh);
      const thr = (ratio < 0.02 || ratio > 0.98)
        ? clamp(Math.round(sumLum / Math.max(1, gw * gh)), 16, 240)
        : fixedThr;

      const invert = !!opts.invert;
      const pathParts = [];
      for (let y = 0; y < gh; y++) {
        const rowOff = y * gw;
        let x = 0;
        while (x < gw) {
          const isDark = invert ? (lums[rowOff + x] >= thr) : (lums[rowOff + x] < thr);
          if (!isDark) {
            x++;
            continue;
          }
          const x0 = x;
          while (x < gw && (invert ? (lums[rowOff + x] >= thr) : (lums[rowOff + x] < thr))) {
            x++;
          }
          const runW = x - x0;
          pathParts.push("M" + x0 + " " + y + "h" + runW + "v1h-" + runW + "z");
        }
      }

      const dAttr = pathParts.join("");
      const bgRect = opts.transparent ? "" : '<rect width="' + gw + '" height="' + gh + '" fill="#FFFFFF"/>';
      return '<svg xmlns="http://www.w3.org/2000/svg" width="' + cw + '" height="' + ch + '" viewBox="0 0 ' + gw + ' ' + gh + '" shape-rendering="crispEdges">' + bgRect + '<path fill="#000000" d="' + dAttr + '"/></svg>';
    }

    getAsciiHtml(state) {
      const text = this.getAsciiText(state);
      const bg = (this._lastAsciiGrid && this._lastAsciiGrid.bg) || "#050507";
      const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
      return `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"/><title>256px Export</title><style>body{margin:0;min-height:100vh;display:grid;place-items:center;background:${bg};color:#e9e9e4;font-family:"IBM Plex Mono","JetBrains Mono",monospace}pre{margin:24px;font-size:11px;line-height:1.05;letter-spacing:0.02em}</style></head><body><pre>${esc(text)}</pre></body></html>`;
    }
  }

  Engine256px.MODULES = MODULES;
  Engine256px.PRESETS = PRESETS;
  Engine256px.PALETTES = PALETTES;
  Engine256px.DEFAULT_PIPELINE_ORDER = DEFAULT_PIPELINE_ORDER;
  Engine256px.SOURCE_MODULE_IDS = SOURCE_MODULE_IDS;
  Engine256px.GRADIENT_MAP_PRESETS = GRADIENT_MAP_PRESETS;
  Engine256px.normalizePipelineOrder = normalizePipelineOrder;
  Engine256px.createDefaultState = createDefaultState;
  Engine256px.deepMerge = deepMerge;

  global.Engine256px = Engine256px;
})(window);
