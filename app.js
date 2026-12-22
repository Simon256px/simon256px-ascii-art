/**
 * app.js — 256px Studio UI Controller
 * Wires Engine256px, WorksStore (IndexedDB), GIF/Video/Image playback,
 * Chromakey editorial module index, Cosmos inverted pill navbar & live palette,
 * Inspector with 2-way slider/numeric sync, Undo/Redo, and Export drawer.
 */
(() => {
  "use strict";

  const Engine = window.Engine256px;
  const Store = window.WorksStore;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));

  // ---- Declarative Control Schema for All 19 Modules ----
  const MODULE_CONTROLS = {
    gradient: [
      { key: "mode", label: "Mode", type: "seg", options: ["aurora", "linear", "radial", "conic", "warped"] },
      { key: "color1", label: "Color 1", type: "color" },
      { key: "color2", label: "Color 2", type: "color" },
      { key: "color3", label: "Color 3", type: "color" },
      { key: "color4", label: "Color 4", type: "color" },
      { key: "angle", label: "Angle", type: "range", min: 0, max: 360, step: 1 },
      { key: "warp", label: "Warp", type: "range", min: 0, max: 1.5, step: 0.01 },
      { key: "flow", label: "Flow", type: "range", min: 0, max: 2.0, step: 0.01 },
      { key: "scale", label: "Scale", type: "range", min: 0.4, max: 2.5, step: 0.01 },
      { key: "contrast", label: "Contrast", type: "range", min: 0.5, max: 2.2, step: 0.01 },
      { key: "blend", label: "Media Blend", type: "seg", options: ["normal", "screen", "overlay", "multiply"] },
      { key: "opacity", label: "Opacity", type: "range", min: 0, max: 1, step: 0.01 },
    ],
    pattern: [
      { key: "mode", label: "Mode", type: "seg", options: ["grid", "dots", "stripes", "cross", "checker", "rings"] },
      { key: "scale", label: "Scale", type: "range", min: 8, max: 96, step: 1 },
      { key: "thickness", label: "Thickness", type: "range", min: 0.04, max: 0.8, step: 0.01 },
      { key: "opacity", label: "Opacity", type: "range", min: 0.05, max: 1, step: 0.01 },
      { key: "rotation", label: "Rotation", type: "range", min: -90, max: 90, step: 1 },
      { key: "color", label: "Color", type: "color" },
      { key: "blend", label: "Blend", type: "seg", options: ["screen", "overlay", "normal", "difference"] },
    ],
    blobs: [
      { key: "count", label: "Count", type: "range", min: 2, max: 10, step: 1 },
      { key: "size", label: "Size", type: "range", min: 0.12, max: 0.7, step: 0.01 },
      { key: "softness", label: "Softness", type: "range", min: 0.1, max: 1.0, step: 0.01 },
      { key: "speed", label: "Speed", type: "range", min: 0, max: 2.5, step: 0.05 },
      { key: "opacity", label: "Opacity", type: "range", min: 0.1, max: 1.0, step: 0.01 },
      { key: "blend", label: "Blend", type: "seg", options: ["screen", "normal", "overlay", "lighten"] },
      { key: "color1", label: "Blob 1", type: "color" },
      { key: "color2", label: "Blob 2", type: "color" },
      { key: "color3", label: "Blob 3", type: "color" },
    ],
    media: [
      { key: "fit", label: "Fit Mode", type: "seg", options: ["cover", "contain"] },
      { key: "scale", label: "Scale", type: "range", min: 0.25, max: 3.0, step: 0.01 },
      { key: "panX", label: "Pan X", type: "range", min: -1, max: 1, step: 0.005 },
      { key: "panY", label: "Pan Y", type: "range", min: -1, max: 1, step: 0.005 },
      { key: "opacity", label: "Opacity", type: "range", min: 0, max: 1, step: 0.01 },
    ],
    adjust: [
      { key: "brightness", label: "Brightness", type: "range", min: -0.6, max: 0.6, step: 0.01 },
      { key: "contrast", label: "Contrast", type: "range", min: 0.2, max: 2.5, step: 0.01 },
      { key: "saturation", label: "Saturation", type: "range", min: 0, max: 2.5, step: 0.01 },
      { key: "hue", label: "Hue", type: "range", min: -180, max: 180, step: 1 },
      { key: "gamma", label: "Gamma", type: "range", min: 0.3, max: 2.5, step: 0.02 },
      { key: "sharpness", label: "Sharpness", type: "range", min: 0, max: 2, step: 0.05 },
      { key: "invert", label: "Invert", type: "toggle" },
      { key: "threshold", label: "Duotone Threshold", type: "toggle" },
      { key: "thresholdLevel", label: "Threshold Level", type: "range", min: 0.05, max: 0.95, step: 0.01 },
      { key: "duotoneDark", label: "Dark Ink", type: "color" },
      { key: "duotoneLight", label: "Light Ink", type: "color" },
    ],
    optics: [
      { key: "chromatic", label: "Chromatic RGB", type: "range", min: 0, max: 28, step: 0.5 },
      { key: "barrel", label: "Barrel / Fisheye", type: "range", min: -0.6, max: 0.8, step: 0.01 },
      { key: "prism", label: "Prism Dispersion", type: "range", min: 0, max: 1.5, step: 0.02 },
      { key: "softness", label: "Softness (blur)", type: "range", min: 0, max: 1, step: 0.01 },
    ],
    waves: [
      { key: "mode", label: "Mode", type: "seg", options: ["ripple", "sineH", "sineV", "swirl", "drift"] },
      { key: "amplitude", label: "Amplitude", type: "range", min: 1, max: 60, step: 0.5 },
      { key: "frequency", label: "Frequency", type: "range", min: 0.5, max: 14, step: 0.1 },
      { key: "speed", label: "Speed", type: "range", min: 0, max: 3, step: 0.05 },
    ],
    glass: [
      { key: "mode", label: "Mode", type: "seg", options: ["fluted", "reeded", "mosaic", "ripple", "frosted"] },
      { key: "ribs", label: "Ribs / Tiles", type: "range", min: 6, max: 64, step: 1 },
      { key: "refraction", label: "Refraction", type: "range", min: 0, max: 1.8, step: 0.02 },
      { key: "highlight", label: "Highlight", type: "range", min: 0, max: 1, step: 0.02 },
      { key: "shadow", label: "Shadow", type: "range", min: 0, max: 1, step: 0.02 },
      { key: "blur", label: "Frosted Blur", type: "range", min: 1, max: 16, step: 0.5 },
      { key: "bump", label: "Frosted Bump", type: "range", min: 0, max: 1.5, step: 0.02 },
    ],
    pixelate: [
      { key: "mode", label: "Mode", type: "seg", options: ["square", "mosaic", "diamond"] },
      { key: "size", label: "Cell Size", type: "range", min: 3, max: 48, step: 1 },
      { key: "rows", label: "Rows (0 = use size)", type: "range", min: 0, max: 256, step: 1 },
    ],
    plaid: [
      { key: "mode", label: "Mode", type: "seg", options: ["weave", "lines"] },
      { key: "columnSize", label: "Line Spacing", type: "range", min: 6, max: 120, step: 1 },
      { key: "columnStrength", label: "Line Strength", type: "range", min: 0, max: 1, step: 0.02 },
      { key: "scale", label: "Weave Scale", type: "range", min: 6, max: 72, step: 1 },
      { key: "strength", label: "Strength", type: "range", min: 0.1, max: 1, step: 0.02 },
      { key: "mix", label: "Mix", type: "range", min: 0.1, max: 1, step: 0.02 },
    ],
    pixelSort: [
      { key: "direction", label: "Direction", type: "seg", options: ["horizontal", "vertical"] },
      { key: "thresholdLow", label: "Low Threshold", type: "range", min: 0, max: 0.85, step: 0.01 },
      { key: "thresholdHigh", label: "High Threshold", type: "range", min: 0.15, max: 1, step: 0.01 },
      { key: "strength", label: "Strength", type: "range", min: 0.1, max: 1, step: 0.02 },
      { key: "reverse", label: "Reverse Order", type: "toggle" },
    ],
    edge: [
      { key: "mode", label: "Algorithm", type: "seg", options: ["sobel", "prewitt", "laplacian", "contour", "crosshatch"] },
      { key: "strength", label: "Strength", type: "range", min: 0.4, max: 4.5, step: 0.05 },
      { key: "threshold", label: "Threshold", type: "range", min: 0, max: 0.6, step: 0.01 },
      { key: "mix", label: "Mix", type: "range", min: 0.1, max: 1, step: 0.02 },
      { key: "color", label: "Ink Color", type: "color" },
      { key: "bgColor", label: "Background", type: "color" },
    ],
    halftone: [
      { key: "mode", label: "Color Mode", type: "seg", options: ["color", "mono", "cmyk"] },
      { key: "style", label: "Style", type: "seg", options: ["classic", "dots", "rings", "grid"] },
      { key: "dotScale", label: "Dot Scale", type: "range", min: 0.1, max: 1.5, step: 0.01 },
      { key: "paper", label: "Paper", type: "range", min: 0, max: 1, step: 0.01 },
      { key: "emboss", label: "Emboss (grid)", type: "range", min: 0, max: 1, step: 0.02 },
      { key: "shape", label: "Shape (classic)", type: "seg", options: ["dot", "line"] },
      { key: "cellSize", label: "Dot Size", type: "range", min: 4, max: 24, step: 1 },
      { key: "contrast", label: "Contrast", type: "range", min: 0.5, max: 2.2, step: 0.05 },
      { key: "bgColor", label: "Background", type: "color" },
      { key: "inkColor", label: "Mono Ink", type: "color" },
    ],
    dither: [
      { key: "algorithm", label: "Algorithm", type: "seg", options: ["floyd", "bayer4", "atkinson", "stucki", "sierra", "levels"] },
      { key: "levels", label: "Levels (levels mode)", type: "range", min: 2, max: 16, step: 1 },
      { key: "matrix", label: "Matrix (levels mode)", type: "seg", options: ["bayer4", "bayer8", "blue"] },
      { key: "quantize", label: "Quantize (levels mode)", type: "seg", options: ["luma", "rgb"] },
      { key: "palette", label: "Palette", type: "select", options: ["custom", ...Object.keys(Engine.PALETTES)] },
      { key: "scale", label: "Pixel Scale", type: "range", min: 1, max: 5, step: 1 },
      { key: "strength", label: "Strength", type: "range", min: 0.2, max: 1.5, step: 0.05 },
    ],
    ascii: [
      {
        key: "style",
        label: "Style / LUT",
        type: "select",
        options: [
          "hero", "vermilion", "matrix", "braille", "gameboy", "cga",
          "pico8", "c64", "cyberpunk", "risograph", "sepia", "newspaper",
          "mono", "color", "custom",
        ],
      },
      { key: "cols", label: "Columns", type: "range", min: 28, max: 160, step: 2 },
      { key: "cellRatio", label: "Cell Ratio", type: "range", min: 0.4, max: 0.9, step: 0.01 },
      { key: "bloom", label: "Dual Bloom", type: "range", min: 0, max: 1.1, step: 0.02 },
      { key: "contrast", label: "Contrast", type: "range", min: 0.5, max: 2.2, step: 0.02 },
      { key: "brightness", label: "Brightness", type: "range", min: -0.4, max: 0.4, step: 0.01 },
      { key: "threshold", label: "Threshold", type: "range", min: 0, max: 0.5, step: 0.01 },
      { key: "sideVignette", label: "Side Vignette", type: "range", min: 0, max: 0.6, step: 0.02 },
      { key: "spatialDither", label: "Spatial Dither", type: "toggle" },
      { key: "pureBlack", label: "Pure Black BG", type: "toggle" },
      { key: "customCharset", label: "Custom Charset", type: "text" },
      { key: "mix", label: "Mix", type: "range", min: 0.1, max: 1, step: 0.02 },
    ],
    light: [
      { key: "mode", label: "Mode", type: "seg", options: ["rays", "glow", "iridescence", "caustics"] },
      { key: "intensity", label: "Intensity", type: "range", min: 0.05, max: 1.4, step: 0.02 },
      { key: "radius", label: "Radius", type: "range", min: 0.15, max: 1.2, step: 0.02 },
      { key: "angle", label: "Ray Angle", type: "range", min: 0, max: 360, step: 1 },
      { key: "color", label: "Light Color", type: "color" },
    ],
    crt: [
      { key: "scanlines", label: "Scanlines", type: "range", min: 0, max: 1, step: 0.02 },
      { key: "phosphor", label: "RGB Phosphor", type: "range", min: 0, max: 1, step: 0.02 },
      { key: "curvature", label: "Curvature", type: "range", min: 0, max: 0.65, step: 0.02 },
      { key: "vignette", label: "Vignette", type: "range", min: 0, max: 1, step: 0.02 },
      { key: "glitch", label: "Glitch Slices", type: "range", min: 0, max: 1, step: 0.02 },
    ],
    vhs: [
      { key: "jitter", label: "Tracking Jitter", type: "range", min: 0, max: 1.4, step: 0.02 },
      { key: "chromaBleed", label: "Chroma Bleed", type: "range", min: 0, max: 1.4, step: 0.02 },
      { key: "tapeNoise", label: "Tape Noise", type: "range", min: 0, max: 1, step: 0.02 },
      { key: "headSwitch", label: "Head Switch", type: "range", min: 0, max: 1, step: 0.02 },
    ],
    gradientMap: [
      { key: "c1", label: "Shadow Stop", type: "color" },
      { key: "c2", label: "Mid-Dark Stop", type: "color" },
      { key: "c3", label: "Mid-Light Stop", type: "color" },
      { key: "c4", label: "Highlight Stop", type: "color" },
      { key: "intensity", label: "Intensity", type: "range", min: 0, max: 1, step: 0.01 },
      { key: "contrast", label: "Contrast", type: "range", min: 0.4, max: 2.2, step: 0.02 },
      { key: "invert", label: "Invert Ramp", type: "toggle" },
    ],
    woodcut: [
      { key: "density", label: "Line Density", type: "range", min: 18, max: 120, step: 1 },
      { key: "waviness", label: "Waviness", type: "range", min: 0, max: 1.4, step: 0.02 },
      { key: "angle", label: "Angle", type: "range", min: -90, max: 90, step: 1 },
      { key: "crosshatch", label: "Cross-Hatch", type: "range", min: 0, max: 1, step: 0.02 },
      { key: "inkColor", label: "Ink Color", type: "color" },
      { key: "paperColor", label: "Paper Color", type: "color" },
    ],
    jpegGlitch: [
      { key: "blockSize", label: "Block Size", type: "range", min: 4, max: 32, step: 2 },
      { key: "crush", label: "DCT Crush", type: "range", min: 0.05, max: 1, step: 0.02 },
      { key: "chromaCrush", label: "Chroma Bleed", type: "range", min: 0, max: 1, step: 0.02 },
      { key: "slices", label: "Glitch Slices", type: "range", min: 1, max: 32, step: 1 },
      { key: "shift", label: "Byte Shift", type: "range", min: 0, max: 1, step: 0.02 },
      { key: "animate", label: "Animate Seed", type: "toggle" },
    ],
    flare: [
      { key: "centerX", label: "Anchor X", type: "range", min: 0, max: 1, step: 0.01 },
      { key: "centerY", label: "Anchor Y", type: "range", min: 0, max: 1, step: 0.01 },
      { key: "anamorphic", label: "Anamorphic Streak", type: "range", min: 0, max: 1.4, step: 0.02 },
      { key: "ghosts", label: "Chromatic Ghosts", type: "range", min: 0, max: 1.2, step: 0.02 },
      { key: "starburst", label: "Starburst Rays", type: "range", min: 0, max: 1.2, step: 0.02 },
      { key: "epsilonGlow", label: "Epsilon Glow", type: "range", min: 0, max: 1.2, step: 0.02 },
      { key: "particles", label: "Particles", type: "range", min: 0, max: 1.2, step: 0.02 },
      { key: "color", label: "Tint Color", type: "color" },
    ],
    grain: [
      { key: "mode", label: "Mode", type: "seg", options: ["overlay", "additive"] },
      { key: "amount", label: "Amount", type: "range", min: 0.02, max: 1, step: 0.01 },
      { key: "size", label: "Grain Size", type: "range", min: 1, max: 4, step: 1 },
    ],
  };

  // ---- Application State ----
  const canvas = $("#studioCanvas");
  const engine = new Engine(canvas);

  let state = Engine.deepMerge(Engine.createDefaultState(), Engine.PRESETS[0].patch);
  let selectedModule = "gradient";
  let activePresetId = Engine.PRESETS[0].id;
  let currentView = "studio";

  // Undo / Redo history
  const history = [];
  let historyIdx = -1;

  // Media state
  let mediaEl = null;
  let mediaType = null; // "image" | "video" | "gif"
  let mediaName = "";
  let mediaBlob = null;
  let gifFrames = null;
  let gifIdx = 0;
  let gifAccMs = 0;
  let gifPlaying = true;
  let quietMediaToast = false;

  // Clock & FPS
  let clockSec = 0;
  let lastTs = 0;
  let fpsFrames = 0;
  let fpsLast = performance.now();

  // ---- Toast ----
  let toastTimer = null;
  function showToast(msg) {
    const el = $("#toast");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2200);
  }

  // ---- History ----
  function pushHistory() {
    const snap = JSON.stringify(state);
    if (history[historyIdx] === snap) return;
    history.splice(historyIdx + 1);
    history.push(snap);
    if (history.length > 40) history.shift();
    historyIdx = history.length - 1;
    updateHistoryButtons();
    persistSession();
  }

  function updateHistoryButtons() {
    $("#btnUndo").disabled = historyIdx <= 0;
    $("#btnRedo").disabled = historyIdx >= history.length - 1;
  }

  function undo() {
    if (historyIdx <= 0) return;
    historyIdx--;
    state = JSON.parse(history[historyIdx]);
    syncAllUI();
    renderNow();
    updateHistoryButtons();
  }

  function redo() {
    if (historyIdx >= history.length - 1) return;
    historyIdx++;
    state = JSON.parse(history[historyIdx]);
    syncAllUI();
    renderNow();
    updateHistoryButtons();
  }

  function persistSession() {
    if (Store && Store.savePersistedSession) {
      Store.savePersistedSession({ state });
    }
  }

  // ---- Canvas Aspect & Resolution ----
  function getTargetDimensions(highRes = false) {
    const base = highRes ? 1280 : 720;
    const ratios = {
      "1:1": [1, 1],
      "3:4": [3, 4],
      "4:3": [4, 3],
      "16:9": [16, 9],
      "9:16": [9, 16],
    };
    const r = ratios[state.aspect];
    if (!r) {
      const frame = $("#canvasFrame");
      if (!highRes && frame && frame.clientWidth > 120 && frame.clientHeight > 120) {
        const aspect = frame.clientWidth / frame.clientHeight;
        if (aspect >= 1) {
          return { width: base, height: Math.max(240, Math.round(base / aspect)) };
        }
        return { width: Math.max(240, Math.round(base * aspect)), height: base };
      }
      return { width: base, height: Math.round((base * 3) / 4) };
    }
    const [rw, rh] = r;
    if (rw >= rh) {
      return { width: base, height: Math.round((base * rh) / rw) };
    }
    return { width: Math.round((base * rw) / rh), height: base };
  }

  function getActiveMediaDrawable() {
    if (!mediaEl) return null;
    if (mediaType === "gif" && gifFrames && gifFrames.length) {
      return gifFrames[gifIdx % gifFrames.length].canvas;
    }
    return mediaEl;
  }

  function renderNow(customTime) {
    const dims = getTargetDimensions(false);
    const t = customTime !== undefined ? customTime : clockSec;
    engine.render(state, getActiveMediaDrawable(), t, dims);
    $("#stageResReadout").textContent = `${dims.width} × ${dims.height}`;
  }

  // ---- Pipeline Order & Palette Extraction Helpers ----
  const SOURCE_SET = new Set(Engine.SOURCE_MODULE_IDS || ["gradient", "pattern", "blobs", "media"]);
  let draggedModuleId = null;

  function getOrderedActiveModules() {
    const modMap = new Map(Engine.MODULES.map((m) => [m.id, m]));
    const activeSources = [];
    for (const id of Engine.SOURCE_MODULE_IDS || ["gradient", "pattern", "blobs", "media"]) {
      if (state[id] && state[id].enabled && (id !== "media" || !!mediaEl)) {
        const meta = modMap.get(id);
        if (meta) activeSources.push(meta);
      }
    }
    const order = Engine.normalizePipelineOrder(state.pipelineOrder);
    state.pipelineOrder = order;
    const activeEffects = [];
    for (const id of order) {
      if (state[id] && state[id].enabled) {
        const meta = modMap.get(id);
        if (meta) activeEffects.push(meta);
      }
    }
    return { activeSources, activeEffects, all: activeSources.concat(activeEffects) };
  }

  function reorderPipelineModule(fromId, toId) {
    if (!fromId || !toId || fromId === toId) return;
    if (SOURCE_SET.has(fromId) || SOURCE_SET.has(toId)) return;
    const order = Engine.normalizePipelineOrder(state.pipelineOrder);
    const fromIdx = order.indexOf(fromId);
    const toIdx = order.indexOf(toId);
    if (fromIdx === -1 || toIdx === -1) return;
    order.splice(fromIdx, 1);
    order.splice(toIdx, 0, fromId);
    state.pipelineOrder = order;
    activePresetId = null;
    pushHistory();
    syncAllUI();
    renderNow();
  }

  function movePipelineModule(modId, delta) {
    if (SOURCE_SET.has(modId)) return;
    const { activeEffects } = getOrderedActiveModules();
    const pos = activeEffects.findIndex((m) => m.id === modId);
    const targetPos = pos + delta;
    if (pos === -1 || targetPos < 0 || targetPos >= activeEffects.length) return;
    reorderPipelineModule(modId, activeEffects[targetPos].id);
  }

  function applyExtractedPalette(target = "all") {
    const drawable = getActiveMediaDrawable();
    const colors = engine.extractPaletteFromMedia(drawable, 5);
    state.extractedPalette = colors.slice();

    if (target === "all" || target === "gradient") {
      state.gradient.stops = null;
      state.gradient.color1 = colors[0];
      state.gradient.color2 = colors[2];
      state.gradient.color3 = colors[3];
      state.gradient.color4 = colors[4];
      if (target === "gradient" && !state.gradient.enabled) state.gradient.enabled = true;
    }
    if (target === "all" || target === "gradientMap") {
      state.gradientMap.c1 = colors[0];
      state.gradientMap.c2 = colors[1];
      state.gradientMap.c3 = colors[3];
      state.gradientMap.c4 = colors[4];
      state.gradientMap.preset = "custom";
      if (target === "gradientMap" && !state.gradientMap.enabled) state.gradientMap.enabled = true;
    }
    if (target === "dither" || (target === "all" && state.dither && state.dither.enabled)) {
      state.dither.palette = "custom";
      if (target === "dither" && !state.dither.enabled) state.dither.enabled = true;
    }

    activePresetId = null;
    pushHistory();
    syncAllUI();
    renderNow();
    showToast("Palette extracted: " + colors.join(" · "));
    return colors;
  }

  // ---- Render Top Metadata & 5-Square Swatches ----
  function updateMetaStrip() {
    const { activeSources, activeEffects, all: activeMods } = getOrderedActiveModules();
    $("#metaActiveModules").textContent =
      activeMods.length ? activeMods.map((m) => m.label.toUpperCase()).join(" · ") : "NONE";
    $("#activeCountLabel").textContent = `${activeMods.length} ON`;
    const pipeEl = $("#metaPipeline");
    if (pipeEl) pipeEl.textContent = engine.backend === "webgl2" ? "WEBGL2 GLSL" : "REAL-TIME CANVAS";

    const swatches = engine.getActivePaletteSwatches(state);
    const nodes = $$("#paletteSwatches .swatch");
    nodes.forEach((node, i) => {
      const hex = swatches[i] || "#22222A";
      node.style.backgroundColor = hex;
      node.title = hex;
    });

    // Update Active Stack chips (Source chips fixed + Post-FX chips draggable & reorderable)
    const stackWrap = $("#activeStackChips");
    stackWrap.innerHTML = "";
    if (activeMods.length === 0) {
      const span = document.createElement("span");
      span.className = "rail-eyebrow";
      span.textContent = "No active modules";
      stackWrap.appendChild(span);
    } else {
      activeSources.forEach((m) => {
        const chip = document.createElement("button");
        chip.type = "button";
        chip.className = "stack-chip" + (selectedModule === m.id ? " selected" : "");
        chip.textContent = m.label;
        chip.title = "Source stage (always runs first)";
        chip.addEventListener("click", () => {
          selectedModule = m.id;
          renderModuleIndex();
          renderInspector();
          updateMetaStrip();
        });
        stackWrap.appendChild(chip);
      });

      activeEffects.forEach((m, idx) => {
        const isSel = selectedModule === m.id;
        const chip = document.createElement("div");
        chip.role = "button";
        chip.tabIndex = 0;
        chip.draggable = true;
        chip.dataset.module = m.id;
        chip.className = "stack-chip reorderable" + (isSel ? " selected" : "");
        chip.title = "Drag to reorder effect in GPU pipeline";

        const grip = document.createElement("span");
        grip.className = "chip-grip";
        grip.textContent = "⋮⋮";
        const lbl = document.createElement("span");
        lbl.textContent = m.label;
        chip.append(grip, lbl);

        if (isSel && activeEffects.length > 1) {
          const btnLeft = document.createElement("button");
          btnLeft.type = "button";
          btnLeft.className = "chip-move-btn";
          btnLeft.textContent = "←";
          btnLeft.title = "Move earlier in pipeline";
          btnLeft.disabled = idx === 0;
          btnLeft.addEventListener("click", (ev) => {
            ev.stopPropagation();
            movePipelineModule(m.id, -1);
          });

          const btnRight = document.createElement("button");
          btnRight.type = "button";
          btnRight.className = "chip-move-btn";
          btnRight.textContent = "→";
          btnRight.title = "Move later in pipeline";
          btnRight.disabled = idx === activeEffects.length - 1;
          btnRight.addEventListener("click", (ev) => {
            ev.stopPropagation();
            movePipelineModule(m.id, 1);
          });

          chip.append(btnLeft, btnRight);
        }

        chip.addEventListener("click", () => {
          selectedModule = m.id;
          renderModuleIndex();
          renderInspector();
          updateMetaStrip();
        });

        chip.addEventListener("dragstart", (ev) => {
          draggedModuleId = m.id;
          chip.classList.add("dragging");
          if (ev.dataTransfer) {
            ev.dataTransfer.effectAllowed = "move";
            ev.dataTransfer.setData("text/plain", m.id);
          }
        });
        chip.addEventListener("dragover", (ev) => {
          if (!draggedModuleId || draggedModuleId === m.id) return;
          ev.preventDefault();
          chip.classList.add("drag-over");
        });
        chip.addEventListener("dragleave", () => {
          chip.classList.remove("drag-over");
        });
        chip.addEventListener("drop", (ev) => {
          ev.preventDefault();
          chip.classList.remove("drag-over");
          const fromId = draggedModuleId || (ev.dataTransfer && ev.dataTransfer.getData("text/plain"));
          draggedModuleId = null;
          if (fromId && fromId !== m.id) {
            reorderPipelineModule(fromId, m.id);
          }
        });
        chip.addEventListener("dragend", () => {
          draggedModuleId = null;
          chip.classList.remove("dragging");
          $$("#activeStackChips .drag-over").forEach((n) => n.classList.remove("drag-over"));
        });

        stackWrap.appendChild(chip);
      });
    }
  }

  // ---- Left Rail: Chromakey Editorial Module Index ----
  function renderModuleIndex() {
    const list = $("#moduleIndexList");
    list.innerHTML = "";
    Engine.MODULES.forEach((mod) => {
      const isEnabled = !!(state[mod.id] && state[mod.id].enabled);
      const isSelected = selectedModule === mod.id;
      const row = document.createElement("div");
      row.className = `module-row${isEnabled ? " enabled" : ""}${isSelected ? " selected" : ""}`;
      row.dataset.module = mod.id;

      const name = document.createElement("span");
      name.className = "module-row-name";
      name.textContent = mod.label;

      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "module-toggle" + (isEnabled ? " on" : "");
      toggle.setAttribute("aria-label", `Toggle ${mod.label}`);
      toggle.addEventListener("click", (ev) => {
        ev.stopPropagation();
        state[mod.id].enabled = !state[mod.id].enabled;
        selectedModule = mod.id;
        activePresetId = null;
        pushHistory();
        syncAllUI();
        renderNow();
      });

      row.addEventListener("click", () => {
        selectedModule = mod.id;
        renderModuleIndex();
        renderInspector();
        updateMetaStrip();
      });

      row.append(name, toggle);
      list.appendChild(row);
    });
  }

  function renderQuickLooks() {
    const wrap = $("#quickLooksList");
    wrap.innerHTML = "";
    Engine.PRESETS.forEach((preset) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "look-chip" + (activePresetId === preset.id ? " active" : "");
      btn.textContent = preset.name;
      btn.addEventListener("click", () => applyPreset(preset.id));
      wrap.appendChild(btn);
    });
    if (PRYZM_LOOKS.length) {
      const sub = document.createElement("div");
      sub.className = "rail-subhead";
      sub.textContent = `PRYZM · ${PRYZM_LOOKS.length}`;
      wrap.appendChild(sub);
      PRYZM_LOOKS.forEach((look) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "look-chip look-chip-pryzm" + (activePresetId === look.id ? " active" : "");
        btn.textContent = look.title;
        btn.dataset.pryzmId = look.id;
        btn.addEventListener("click", () => applyPryzmLook(look.id));
        wrap.appendChild(btn);
      });
    }
  }

  // ---- Right Rail: Inspector ----
  function renderInspector() {
    const body = $("#inspectorBody");
    body.innerHTML = "";

    const modMeta = Engine.MODULES.find((m) => m.id === selectedModule) || Engine.MODULES[0];
    const modState = state[modMeta.id];
    const controls = MODULE_CONTROLS[modMeta.id] || [];

    // Header
    const head = document.createElement("div");
    head.className = "insp-head";

    const titleWrap = document.createElement("div");
    const h3 = document.createElement("h3");
    h3.className = "insp-title";
    h3.textContent = modMeta.label;
    const desc = document.createElement("p");
    desc.className = "insp-desc";
    desc.textContent = modMeta.desc;
    titleWrap.append(h3, desc);

    const masterToggle = document.createElement("button");
    masterToggle.type = "button";
    masterToggle.className = "module-toggle" + (modState.enabled ? " on" : "");
    masterToggle.title = "Enable / Disable module";
    masterToggle.addEventListener("click", () => {
      modState.enabled = !modState.enabled;
      activePresetId = null;
      pushHistory();
      syncAllUI();
      renderNow();
    });

    head.append(titleWrap, masterToggle);
    body.appendChild(head);

    // Studio AAA Inspector Actions: Auto Palette Extraction & Gradient Map Presets
    if (modMeta.id === "media") {
      const row = document.createElement("div");
      row.className = "insp-action-row";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "insp-action-btn";
      btn.id = "btnExtractPaletteMedia";
      btn.textContent = "Extract Palette";
      btn.addEventListener("click", () => applyExtractedPalette("all"));
      const strip = document.createElement("div");
      strip.className = "extracted-mini-strip";
      (state.extractedPalette || []).slice(0, 5).forEach((hx) => {
        const sw = document.createElement("span");
        sw.style.backgroundColor = hx;
        sw.title = hx;
        strip.appendChild(sw);
      });
      row.append(btn, strip);
      body.appendChild(row);
    } else if (modMeta.id === "gradient" || modMeta.id === "gradientMap" || modMeta.id === "dither") {
      const row = document.createElement("div");
      row.className = "insp-action-row";
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "insp-action-btn";
      btn.textContent = "From Media";
      btn.title = "Extract 5 dominant colors from loaded media (or current frame)";
      btn.addEventListener("click", () => applyExtractedPalette(modMeta.id));
      row.appendChild(btn);
      body.appendChild(row);
    }

    if (modMeta.id === "gradientMap" && Engine.GRADIENT_MAP_PRESETS) {
      const lbl = document.createElement("span");
      lbl.className = "ctrl-label";
      lbl.textContent = "Color Ramp Presets";
      const grid = document.createElement("div");
      grid.className = "gmap-preset-grid";
      Object.entries(Engine.GRADIENT_MAP_PRESETS).forEach(([key, preset]) => {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "gmap-preset-btn" + (modState.preset === key ? " active" : "");
        const bar = document.createElement("span");
        bar.className = "gmap-bar";
        bar.style.background = `linear-gradient(90deg, ${preset.colors.join(", ")})`;
        const name = document.createElement("span");
        name.textContent = preset.label;
        btn.append(bar, name);
        btn.addEventListener("click", () => {
          modState.preset = key;
          modState.c1 = preset.colors[0];
          modState.c2 = preset.colors[1];
          modState.c3 = preset.colors[2];
          modState.c4 = preset.colors[3];
          if (!modState.enabled) modState.enabled = true;
          activePresetId = null;
          pushHistory();
          syncAllUI();
          renderNow();
        });
        grid.appendChild(btn);
      });
      body.append(lbl, grid);
    }

    // Controls
    controls.forEach((ctrl) => {
      const group = document.createElement("div");
      group.className = "ctrl-group";

      if (ctrl.type === "range") {
        const row = document.createElement("div");
        row.className = "ctrl-row";
        const lbl = document.createElement("span");
        lbl.className = "ctrl-label";
        lbl.textContent = ctrl.label;

        const num = document.createElement("input");
        num.type = "number";
        num.className = "num-box";
        num.min = ctrl.min;
        num.max = ctrl.max;
        num.step = ctrl.step;
        num.value = modState[ctrl.key];
        num.dataset.ctrlKey = ctrl.key;

        const slider = document.createElement("input");
        slider.type = "range";
        slider.min = ctrl.min;
        slider.max = ctrl.max;
        slider.step = ctrl.step;
        slider.value = modState[ctrl.key];
        slider.dataset.ctrlKey = ctrl.key;

        const commitVal = (rawVal, recordHistory) => {
          const v = Math.min(ctrl.max, Math.max(ctrl.min, parseFloat(rawVal)));
          if (Number.isNaN(v)) return;
          modState[ctrl.key] = v;
          slider.value = v;
          num.value = v;
          if (!modState.enabled) modState.enabled = true;
          activePresetId = null;
          renderNow();
          updateMetaStrip();
          if (recordHistory) {
            renderModuleIndex();
            pushHistory();
          }
        };

        slider.addEventListener("input", () => commitVal(slider.value, false));
        slider.addEventListener("change", () => commitVal(slider.value, true));
        num.addEventListener("input", () => commitVal(num.value, false));
        num.addEventListener("change", () => commitVal(num.value, true));

        row.append(lbl, num);
        group.append(row, slider);
      } else if (ctrl.type === "seg") {
        const lbl = document.createElement("span");
        lbl.className = "ctrl-label";
        lbl.textContent = ctrl.label;
        const grid = document.createElement("div");
        grid.className = "seg-grid";
        ctrl.options.forEach((opt) => {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "seg-btn" + (modState[ctrl.key] === opt ? " active" : "");
          btn.textContent = opt;
          btn.addEventListener("click", () => {
            modState[ctrl.key] = opt;
            if (!modState.enabled) modState.enabled = true;
            activePresetId = null;
            pushHistory();
            syncAllUI();
            renderNow();
          });
          grid.appendChild(btn);
        });
        group.append(lbl, grid);
      } else if (ctrl.type === "select") {
        const lbl = document.createElement("span");
        lbl.className = "ctrl-label";
        lbl.textContent = ctrl.label;
        const sel = document.createElement("select");
        sel.className = "ctrl-select";
        ctrl.options.forEach((opt) => {
          const o = document.createElement("option");
          o.value = opt;
          o.textContent = opt.toUpperCase();
          if (modState[ctrl.key] === opt) o.selected = true;
          sel.appendChild(o);
        });
        sel.addEventListener("change", () => {
          modState[ctrl.key] = sel.value;
          if (!modState.enabled) modState.enabled = true;
          activePresetId = null;
          pushHistory();
          syncAllUI();
          renderNow();
        });
        group.append(lbl, sel);
      } else if (ctrl.type === "toggle") {
        const row = document.createElement("div");
        row.className = "ctrl-row";
        const lbl = document.createElement("span");
        lbl.className = "ctrl-label";
        lbl.textContent = ctrl.label;
        const tog = document.createElement("button");
        tog.type = "button";
        tog.className = "module-toggle" + (modState[ctrl.key] ? " on" : "");
        tog.addEventListener("click", () => {
          modState[ctrl.key] = !modState[ctrl.key];
          if (!modState.enabled) modState.enabled = true;
          activePresetId = null;
          pushHistory();
          syncAllUI();
          renderNow();
        });
        row.append(lbl, tog);
        group.appendChild(row);
      } else if (ctrl.type === "color") {
        const row = document.createElement("div");
        row.className = "ctrl-row";
        const lbl = document.createElement("span");
        lbl.className = "ctrl-label";
        lbl.textContent = ctrl.label;
        const wrap = document.createElement("div");
        wrap.className = "color-row";
        const hex = document.createElement("span");
        hex.className = "color-hex";
        hex.textContent = modState[ctrl.key];
        const inp = document.createElement("input");
        inp.type = "color";
        inp.className = "color-swatch-input";
        inp.value = modState[ctrl.key];
        inp.addEventListener("input", () => {
          modState[ctrl.key] = inp.value.toUpperCase();
          if (modMeta.id === "gradient" && /^color\d$/.test(ctrl.key)) modState.stops = null; // editing a 4-colour slot leaves multi-stop mode
          hex.textContent = modState[ctrl.key];
          if (!modState.enabled) modState.enabled = true;
          renderNow();
          updateMetaStrip();
        });
        inp.addEventListener("change", () => {
          renderModuleIndex();
          pushHistory();
        });
        wrap.append(hex, inp);
        row.append(lbl, wrap);
        group.appendChild(row);
      } else if (ctrl.type === "text") {
        const lbl = document.createElement("span");
        lbl.className = "ctrl-label";
        lbl.textContent = ctrl.label;
        const inp = document.createElement("input");
        inp.type = "text";
        inp.className = "ctrl-text";
        inp.value = modState[ctrl.key] || "";
        inp.addEventListener("input", () => {
          modState[ctrl.key] = inp.value;
          renderNow();
        });
        inp.addEventListener("change", () => pushHistory());
        group.append(lbl, inp);
      }

      body.appendChild(group);
    });
  }

  function syncToolbarUI() {
    $("#btnAnimate").classList.toggle("active", !!state.animate);
    $("#btnAnimateLabel").textContent = state.animate ? "ANIMATE" : "PAUSED";
    $$(".speed-group .mini-pill").forEach((b) => {
      b.classList.toggle("active", parseFloat(b.dataset.speed) === state.speed);
    });
    $$("[data-aspect]").forEach((b) => {
      b.classList.toggle("active", b.dataset.aspect === state.aspect);
    });
  }

  function syncAllUI() {
    renderModuleIndex();
    renderQuickLooks();
    renderInspector();
    syncToolbarUI();
    updateMetaStrip();
  }

  // ---- Presets & Randomize ----
  function applyPreset(presetId) {
    const preset = Engine.PRESETS.find((p) => p.id === presetId);
    if (!preset) return;
    const keepAspect = state.aspect;
    const keepAnimate = state.animate;
    const keepSpeed = state.speed;
    state = Engine.deepMerge(Engine.createDefaultState(), preset.patch);
    state.aspect = keepAspect;
    state.animate = keepAnimate;
    state.speed = keepSpeed;
    activePresetId = preset.id;

    // Focus the signature effect of the preset
    const keys = Object.keys(preset.patch).filter((k) => k !== "gradient");
    selectedModule = keys[0] || "gradient";

    pushHistory();
    syncAllUI();
    renderNow();
    if (currentView !== "studio") openView("studio");
    showToast(`Loaded "${preset.name}"`);
  }

  function randomizeLook() {
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const fresh = Engine.createDefaultState();
    fresh.aspect = state.aspect;
    fresh.animate = state.animate;
    fresh.speed = state.speed;

    const paletteSeeds = [
      ["#090910", "#FF4D9D", "#7B4DFF", "#7EF5CE"],
      ["#07090F", "#00F5D4", "#3B82F6", "#F43F5E"],
      ["#0B0A08", "#F97316", "#FACC15", "#EF4444"],
      ["#05080A", "#10B981", "#06B6D4", "#A7F3D0"],
      ["#0A0710", "#EC4899", "#A855F7", "#FDE047"],
    ];
    const pal = pick(paletteSeeds);
    fresh.gradient.enabled = true;
    fresh.gradient.mode = pick(["aurora", "linear", "radial", "conic"]);
    fresh.gradient.color1 = pal[0];
    fresh.gradient.color2 = pal[1];
    fresh.gradient.color3 = pal[2];
    fresh.gradient.color4 = pal[3];
    fresh.gradient.warp = +(0.25 + Math.random() * 0.7).toFixed(2);

    if (Math.random() > 0.45) {
      fresh.blobs.enabled = true;
      fresh.blobs.color1 = pal[1];
      fresh.blobs.color2 = pal[3];
      fresh.blobs.color3 = pal[2];
    }

    const geoMod = pick(["glass", "waves", "optics", "pixelate", "plaid", "pixelSort"]);
    fresh[geoMod].enabled = true;

    if (Math.random() > 0.3) {
      const styleMod = pick(["ascii", "halftone", "dither", "edge"]);
      fresh[styleMod].enabled = true;
      selectedModule = styleMod;
    } else {
      selectedModule = geoMod;
    }

    const postMod = pick(["light", "crt", "vhs", "grain"]);
    fresh[postMod].enabled = true;

    state = fresh;
    activePresetId = null;
    pushHistory();
    syncAllUI();
    renderNow();
    showToast("Randomized 256px look");
  }

  // ---- View Switching ----
  let indexBuilt = false;
  let indexFilter = "all";
  function openView(viewName) {
    currentView = viewName;
    $$(".view").forEach((v) => v.classList.toggle("active", v.id === `view-${viewName}`));
    $$(".pill-tab").forEach((t) => t.classList.toggle("active", t.dataset.view === viewName));
    if (viewName === "index" && !indexBuilt) {
      buildIndexGallery();
      indexBuilt = true;
    }
    if (viewName === "my-work") {
      refreshWorksGrid();
    }
  }

  function setIndexFilter(filter) {
    indexFilter = filter;
    $$("[data-index-filter]").forEach((b) => b.classList.toggle("active", b.dataset.indexFilter === filter));
    const studioGrid = $("#indexCollageGrid");
    const pryzmSec = $("#indexPryzmSection");
    studioGrid.hidden = filter === "pryzm";
    if (pryzmSec) pryzmSec.hidden = filter === "studio" || !PRYZM_LOOKS.length;
  }

  function buildPryzmIndexSection() {
    const sec = $("#indexPryzmSection");
    const grid = $("#indexPryzmGrid");
    if (!sec || !grid) return;
    grid.innerHTML = "";
    PRYZM_LOOKS.forEach((look) => {
      const card = document.createElement("article");
      card.className = "preset-card preset-card-pryzm";
      card.dataset.presetId = look.id;
      card.dataset.pryzmId = look.id;

      const c = document.createElement("canvas");
      c.className = "preset-card-canvas";
      c.width = 400;
      c.height = 240;
      renderPryzmThumb(look, 400, 240, false).then((src) => {
        const g2 = c.getContext("2d");
        g2.drawImage(src, 0, 0, 400, 240);
      });

      const meta = document.createElement("div");
      meta.className = "preset-card-meta";
      const left = document.createElement("div");
      const name = document.createElement("div");
      name.className = "preset-card-name";
      name.textContent = look.title;
      const tag = document.createElement("div");
      tag.className = "preset-card-tag";
      tag.textContent = `${look.tag} · ${look.savedLabel}`;
      left.append(name, tag);
      const sw = document.createElement("div");
      sw.className = "preset-card-swatches";
      (look.swatches || []).slice(0, 5).forEach((hex) => {
        const dot = document.createElement("i");
        dot.style.backgroundColor = hex;
        sw.appendChild(dot);
      });
      meta.append(left, sw);
      card.append(c, meta);
      card.addEventListener("click", () => applyPryzmLook(look.id));
      grid.appendChild(card);
    });
  }

  function buildIndexGallery() {
    const grid = $("#indexCollageGrid");
    grid.innerHTML = "";
    Engine.PRESETS.forEach((preset) => {
      const card = document.createElement("article");
      card.className = "preset-card";
      card.dataset.presetId = preset.id;

      const c = document.createElement("canvas");
      c.className = "preset-card-canvas";
      c.width = 400;
      c.height = 240;

      // Render a crisp live thumbnail using Engine256px
      const thumbEngine = new Engine(c);
      const pState = Engine.deepMerge(Engine.createDefaultState(), preset.patch);
      thumbEngine.render(pState, null, 1.4, { width: 400, height: 240 });

      const meta = document.createElement("div");
      meta.className = "preset-card-meta";

      const left = document.createElement("div");
      const name = document.createElement("div");
      name.className = "preset-card-name";
      name.textContent = preset.name;
      const tag = document.createElement("div");
      tag.className = "preset-card-tag";
      tag.textContent = preset.tag;
      left.append(name, tag);

      const sw = document.createElement("div");
      sw.className = "preset-card-swatches";
      (preset.swatches || []).forEach((hex) => {
        const dot = document.createElement("i");
        dot.style.backgroundColor = hex;
        sw.appendChild(dot);
      });

      meta.append(left, sw);
      card.append(c, meta);
      card.addEventListener("click", () => applyPreset(preset.id));
      grid.appendChild(card);
    });
    buildPryzmIndexSection();
    const cAll = $("#indexCountAll");
    const cStudio = $("#indexCountStudio");
    const cPryzm = $("#indexCountPryzm");
    if (cAll) cAll.textContent = `(${Engine.PRESETS.length + PRYZM_LOOKS.length})`;
    if (cStudio) cStudio.textContent = `(${Engine.PRESETS.length})`;
    if (cPryzm) cPryzm.textContent = `(${PRYZM_LOOKS.length})`;
    setIndexFilter(indexFilter);
  }

  // ---- Media Loading (Image / Video / Animated GIF) ----
  async function loadMediaFile(file) {
    if (!file) return;
    mediaBlob = file;
    mediaName = file.name || "media";
    state.media.enabled = true;
    gifFrames = null;
    gifIdx = 0;
    gifAccMs = 0;

    if (file.type === "image/gif" || file.name.toLowerCase().endsWith(".gif")) {
      try {
        const buf = await file.arrayBuffer();
        const decoded = await window.decodeGif(buf);
        if (decoded && decoded.frames && decoded.frames.length) {
          gifFrames = decoded.frames;
          mediaEl = gifFrames[0].canvas;
          mediaType = "gif";
          gifPlaying = true;
          $("#mediaScrubBar").hidden = false;
          $("#btnClearMedia").hidden = false;
          renderNow();
          updateMetaStrip();
          showToast(`Loaded GIF (${gifFrames.length} frames)`);
          return;
        }
      } catch (err) {
        console.warn("GIF decode fallback to image:", err);
      }
    }

    const url = URL.createObjectURL(file);
    if (file.type.startsWith("video/")) {
      const vid = document.createElement("video");
      vid.src = url;
      vid.loop = true;
      vid.muted = true;
      vid.playsInline = true;
      await vid.play().catch(() => {});
      mediaEl = vid;
      mediaType = "video";
      $("#mediaScrubBar").hidden = false;
      $("#btnClearMedia").hidden = false;
      renderNow();
      updateMetaStrip();
      showToast(`Loaded video: ${mediaName}`);
    } else {
      await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          mediaEl = img;
          mediaType = "image";
          $("#mediaScrubBar").hidden = true;
          $("#btnClearMedia").hidden = false;
          renderNow();
          updateMetaStrip();
          if (!quietMediaToast) showToast(`Loaded image: ${mediaName}`);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = url;
      });
    }
  }

  // Load a bundled / remote image by URL as the studio media source (used by Pryzm looks).
  async function loadMediaFromUrl(url, name, quiet = true) {
    let blob = null;
    try {
      const res = await fetch(url, { cache: "no-cache" });
      if (!res.ok) throw new Error("HTTP " + res.status);
      blob = await res.blob();
    } catch (err) {
      console.warn("Image source indisponible :", url, err);
      showToast("Image source introuvable — lance start.bat (serveur local) pour la charger");
      return false;
    }
    const file = new File([blob], name || url.split("/").pop(), { type: blob.type || "image/png" });
    quietMediaToast = quiet;
    try {
      await loadMediaFile(file);
    } finally {
      quietMediaToast = false;
    }
    return true;
  }

  function clearMedia(silent = false) {
    if (mediaEl && mediaType === "video") {
      try { mediaEl.pause(); } catch (_) {}
    }
    mediaEl = null;
    mediaType = null;
    mediaName = "";
    mediaBlob = null;
    gifFrames = null;
    $("#mediaScrubBar").hidden = true;
    $("#btnClearMedia").hidden = true;
    renderNow();
    updateMetaStrip();
    if (!silent) showToast("Media removed");
  }

  // ---- IndexedDB My Work ----
  async function updateWorksCount() {
    if (!Store) return;
    try {
      const list = await Store.listWorks();
      $("#worksCountBadge").textContent = String(list.length);
    } catch (_) {}
  }

  async function saveCurrentWork(customTitle) {
    if (!Store) return;
    renderNow();
    const thumb = canvas.toDataURL("image/jpeg", 0.72);
    const title = customTitle || `256px Study ${new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`;
    try {
      await Store.saveWork({
        title,
        mediaType: mediaType || "procedural",
        mediaName,
        mediaBlob,
        thumbnailDataUrl: thumb,
        settings: JSON.parse(JSON.stringify(state)),
      });
      await updateWorksCount();
      if (currentView === "my-work") await refreshWorksGrid();
      showToast(`Saved "${title}"`);
    } catch (err) {
      console.error(err);
      showToast("Save failed");
    }
  }

  async function refreshWorksGrid() {
    const grid = $("#worksGrid");
    if (!Store) return;
    const query = ($("#worksSearchInput").value || "").trim().toLowerCase();
    const works = (await Store.listWorks()).filter((w) => !query || (w.title || "").toLowerCase().includes(query));
    grid.innerHTML = "";
    $("#worksCountBadge").textContent = String(works.length);

    if (!works.length) {
      grid.innerHTML = '<div class="empty-works">No saved works yet. Click <strong>SAVE</strong> in the Studio to archive your current look locally in IndexedDB.</div>';
      return;
    }

    works.forEach((w) => {
      const card = document.createElement("article");
      card.className = "work-card";

      const img = document.createElement("img");
      img.className = "work-thumb";
      img.src = w.thumbnailDataUrl || "";
      img.alt = w.title;
      img.addEventListener("click", () => openSavedWork(w));

      const body = document.createElement("div");
      body.className = "work-body";

      const title = document.createElement("div");
      title.className = "work-title";
      title.textContent = w.title;

      const date = document.createElement("div");
      date.className = "work-date";
      date.textContent = w.origin === "pryzm"
        ? `Pryzm · ${new Date(w.createdAt || w.updatedAt || Date.now()).toLocaleDateString("fr-FR", { day: "2-digit", month: "short", year: "numeric" })}`
        : new Date(w.updatedAt || Date.now()).toLocaleString();

      const actions = document.createElement("div");
      actions.className = "work-actions";

      const mkBtn = (label, fn, extra = "") => {
        const b = document.createElement("button");
        b.type = "button";
        b.className = "work-btn " + extra;
        b.textContent = label;
        b.addEventListener("click", fn);
        return b;
      };

      actions.append(
        mkBtn("OPEN", () => openSavedWork(w)),
        mkBtn("RENAME", async () => {
          const next = prompt("Rename work:", w.title);
          if (next && next.trim()) {
            await Store.renameWork(w.id, next.trim());
            refreshWorksGrid();
          }
        }),
        mkBtn("DUPLICATE", async () => {
          await Store.saveWork({ ...w, id: null, origin: null, title: w.title + " Copy" });
          refreshWorksGrid();
        }),
        mkBtn("JSON", () => {
          navigator.clipboard?.writeText(JSON.stringify(w.settings, null, 2));
          showToast("Copied work JSON");
        }),
        mkBtn("DELETE", async () => {
          await Store.deleteWork(w.id);
          refreshWorksGrid();
        }, "work-btn-danger")
      );

      body.append(title, date, actions);
      if (w.origin === "pryzm") {
        const badge = document.createElement("span");
        badge.className = "work-badge";
        badge.textContent = "PRYZM";
        card.appendChild(badge);
      }
      card.append(img, body);
      grid.appendChild(card);
    });
  }

  async function openSavedWork(work) {
    if (!work || !work.settings) return;
    state = Engine.deepMerge(Engine.createDefaultState(), JSON.parse(JSON.stringify(work.settings)));
    activePresetId = work.origin === "pryzm" ? work.id : null;
    if (work.mediaBlob) {
      await loadMediaFile(work.mediaBlob);
    } else if (work.mediaSamplePath) {
      await loadMediaFromUrl(work.mediaSamplePath, work.mediaName || work.mediaSamplePath.split("/").pop());
    } else if (mediaEl && !(state.media && state.media.enabled)) {
      clearMedia(true);
    }
    pushHistory();
    syncAllUI();
    renderNow();
    openView("studio");
    showToast(`Opened "${work.title}"`);
  }

// ---- Pryzm saved looks (pryzm.design > My work) ----
  const PRYZM = window.PRYZM_SAVES_256PX || null;
  const PRYZM_LOOKS = PRYZM && Array.isArray(PRYZM.looks) ? PRYZM.looks : [];
  const PRYZM_SEED_KEY = "simon256px_pryzm_seed_version";
  const pryzmImages = new Map();

  function findPryzmLook(id) {
    return PRYZM_LOOKS.find((l) => l.id === id) || null;
  }

  function pryzmStateFor(look) {
    return Engine.deepMerge(Engine.createDefaultState(), JSON.parse(JSON.stringify(look.state)));
  }

  function loadPryzmImage(url) {
    if (!pryzmImages.has(url)) {
      pryzmImages.set(url, new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = url;
      }));
    }
    return pryzmImages.get(url);
  }

  async function renderPryzmThumb(look, width = 480, height = 360, asDataUrl = true) {
    const c = document.createElement("canvas");
    c.width = width;
    c.height = height;
    const thumbEngine = new Engine(c);
    const media = look.sourceImage ? await loadPryzmImage(look.sourceImage) : null;
    thumbEngine.render(pryzmStateFor(look), media, 1.4, { width, height });
    return asDataUrl ? c.toDataURL("image/jpeg", 0.82) : c;
  }

  async function applyPryzmLook(lookId) {
    const look = findPryzmLook(lookId);
    if (!look) return;
    const keepAnimate = state.animate;
    const keepSpeed = state.speed;
    state = pryzmStateFor(look);
    state.animate = keepAnimate;
    state.speed = keepSpeed;
    activePresetId = look.id;
    if (look.sourceImage) {
      await loadMediaFromUrl(look.sourceImage, look.sourceImage.split("/").pop());
    } else if (mediaEl) {
      clearMedia(true);
    }
    state.media.enabled = !!(look.sourceImage && mediaEl);
    selectedModule = ["glass", "halftone", "dither", "pixelate", "plaid", "blobs", "waves", "optics", "gradient"].find((k) => state[k] && state[k].enabled) || "gradient";
    pushHistory();
    syncAllUI();
    renderNow();
    if (currentView !== "studio") openView("studio");
    showToast(`Pryzm — "${look.title}"`);
  }

  async function seedPryzmWorks({ force = false } = {}) {
    if (!Store || !PRYZM_LOOKS.length) return 0;
    let seeded = null;
    try { seeded = localStorage.getItem(PRYZM_SEED_KEY); } catch (_) {}
    if (!force && seeded === PRYZM.seedVersion) return 0;
    let count = 0;
    for (let i = 0; i < PRYZM_LOOKS.length; i++) {
      const look = PRYZM_LOOKS[i];
      try {
        if (!force && (await Store.getWork(look.id))) continue;
        const [y, m, d] = look.savedDate.split("-").map(Number);
        const ts = Date.UTC(y, m - 1, d, 12, 0, 0) - i * 60000;
        await Store.saveWork({
          id: look.id,
          title: look.title,
          origin: "pryzm",
          mediaType: look.sourceImage ? "image" : "procedural",
          mediaName: look.sourceImage ? look.sourceImage.split("/").pop() : "",
          mediaBlob: null,
          mediaSamplePath: look.sourceImage || null,
          thumbnailDataUrl: await renderPryzmThumb(look),
          settings: pryzmStateFor(look),
          createdAt: ts,
          updatedAt: ts,
        }, { keepTimestamps: true });
        count++;
      } catch (err) {
        console.warn("Pryzm seed failed for", look.id, err);
      }
    }
    try { localStorage.setItem(PRYZM_SEED_KEY, PRYZM.seedVersion); } catch (_) {}
    await updateWorksCount();
    if (currentView === "my-work") await refreshWorksGrid();
    return count;
  }

  // ---- Export Drawer ----
  function openExport() {
    $("#exportBackdrop").hidden = false;
    $("#exportDrawer").classList.add("open");
    $("#exportDrawer").setAttribute("aria-hidden", "false");
  }

  function closeExport() {
    $("#exportBackdrop").hidden = true;
    $("#exportDrawer").classList.remove("open");
    $("#exportDrawer").setAttribute("aria-hidden", "true");
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function exportPng() {
    const dims = getTargetDimensions(true);
    const off = document.createElement("canvas");
    off.width = dims.width;
    off.height = dims.height;
    const hiEngine = new Engine(off);
    hiEngine.render(state, getActiveMediaDrawable(), clockSec, dims);
    off.toBlob((blob) => {
      if (blob) downloadBlob(blob, `256px-${Date.now()}.png`);
      showToast(`Exported PNG (${dims.width}×${dims.height})`);
    }, "image/png");
  }

  async function exportWebm() {
    if (typeof MediaRecorder === "undefined") {
      showToast("MediaRecorder unavailable");
      return;
    }
    const dur = Math.min(30, Math.max(1, parseInt($("#videoDurationInput").value, 10) || 4));
    const fps = Math.min(60, Math.max(12, parseInt($("#videoFpsInput").value, 10) || 30));
    const statusEl = $("#videoExportStatus");
    statusEl.textContent = `Recording ${dur}s at ${fps}fps...`;

    const stream = canvas.captureStream(fps);
    const chunks = [];
    const rec = new MediaRecorder(stream, { mimeType: MediaRecorder.isTypeSupported("video/webm;codecs=vp9") ? "video/webm;codecs=vp9" : "video/webm" });
    rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
    rec.onstop = () => {
      const blob = new Blob(chunks, { type: "video/webm" });
      downloadBlob(blob, `256px-loop-${Date.now()}.webm`);
      statusEl.textContent = "WebM exported!";
      showToast("WebM video downloaded");
    };
    rec.start();
    setTimeout(() => rec.stop(), dur * 1000);
  }

  // ---- Animation Loop ----
  function tick(ts) {
    requestAnimationFrame(tick);
    if (!lastTs) lastTs = ts;
    const dtMs = Math.min(100, ts - lastTs);
    lastTs = ts;

    if (currentView !== "studio") return;

    if (state.animate) {
      clockSec += dtMs / 1000;
    }

    // Advance animated GIF
    if (mediaType === "gif" && gifFrames && gifFrames.length > 1 && gifPlaying) {
      gifAccMs += dtMs;
      const delay = gifFrames[gifIdx].delayMs || 100;
      if (gifAccMs >= delay) {
        gifAccMs = 0;
        gifIdx = (gifIdx + 1) % gifFrames.length;
      }
      $("#mediaScrubRange").value = Math.round((gifIdx / Math.max(1, gifFrames.length - 1)) * 1000);
      $("#mediaScrubTime").textContent = `${gifIdx + 1}/${gifFrames.length}`;
    } else if (mediaType === "video" && mediaEl && mediaEl.duration) {
      $("#mediaScrubRange").value = Math.round((mediaEl.currentTime / mediaEl.duration) * 1000);
      const s = Math.floor(mediaEl.currentTime);
      $("#mediaScrubTime").textContent = `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
    }

    if (state.animate || mediaType === "video" || mediaType === "gif") {
      renderNow();
    }

    fpsFrames++;
    if (ts - fpsLast >= 600) {
      const fps = Math.round((fpsFrames * 1000) / (ts - fpsLast));
      $("#stageFpsReadout").textContent = `${fps} FPS`;
      fpsFrames = 0;
      fpsLast = ts;
    }
  }

  // ---- Event Wiring ----
  function wireEvents() {
    // View navigation
    $$("[data-view]").forEach((btn) => {
      btn.addEventListener("click", () => openView(btn.dataset.view));
    });
    $("#brandHomeBtn").addEventListener("click", () => openView("studio"));
    $$("[data-index-filter]").forEach((b) => {
      b.addEventListener("click", () => setIndexFilter(b.dataset.indexFilter));
    });
    const btnReimport = $("#btnReimportPryzm");
    if (btnReimport) {
      btnReimport.addEventListener("click", async () => {
        if (!PRYZM_LOOKS.length) return;
        if (!confirm("Réimporter les " + PRYZM_LOOKS.length + " looks Pryzm dans Mes créations ? (les versions existantes seront restaurées)")) return;
        btnReimport.disabled = true;
        const n = await seedPryzmWorks({ force: true });
        btnReimport.disabled = false;
        showToast(`${n} looks Pryzm réimportés`);
      });
      if (!PRYZM_LOOKS.length) btnReimport.hidden = true;
    }

    // Animate & speed
    $("#btnAnimate").addEventListener("click", () => {
      state.animate = !state.animate;
      syncToolbarUI();
      if (!state.animate) renderNow();
    });

    $$(".speed-group .mini-pill").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.speed = parseFloat(btn.dataset.speed) || 1;
        syncToolbarUI();
      });
    });

    // Aspect ratio
    $$("[data-aspect]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.aspect = btn.dataset.aspect;
        syncToolbarUI();
        renderNow();
        pushHistory();
      });
    });

    // Randomize / Reset / History
    $("#btnRandomize").addEventListener("click", randomizeLook);
    $("#btnReset").addEventListener("click", () => {
      state = Engine.deepMerge(Engine.createDefaultState(), Engine.PRESETS[0].patch);
      activePresetId = Engine.PRESETS[0].id;
      selectedModule = "gradient";
      pushHistory();
      syncAllUI();
      renderNow();
      showToast("Reset to Luminescent");
    });
    $("#btnUndo").addEventListener("click", undo);
    $("#btnRedo").addEventListener("click", redo);

    // Media upload & Drag-and-Drop
    $("#mediaInput").addEventListener("change", (ev) => {
      const file = ev.target.files && ev.target.files[0];
      if (file) loadMediaFile(file);
      ev.target.value = "";
    });
    $("#btnClearMedia").addEventListener("click", clearMedia);

    const dropZone = $("#canvasDropZone");
    dropZone.addEventListener("dragover", (e) => {
      e.preventDefault();
      dropZone.classList.add("dragover");
    });
    dropZone.addEventListener("dragleave", () => dropZone.classList.remove("dragover"));
    dropZone.addEventListener("drop", (e) => {
      e.preventDefault();
      dropZone.classList.remove("dragover");
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (file) loadMediaFile(file);
    });

    // Media scrub
    $("#btnMediaPlay").addEventListener("click", () => {
      if (mediaType === "video" && mediaEl) {
        if (mediaEl.paused) { mediaEl.play(); $("#btnMediaPlay").textContent = "PAUSE"; }
        else { mediaEl.pause(); $("#btnMediaPlay").textContent = "PLAY"; }
      } else if (mediaType === "gif") {
        gifPlaying = !gifPlaying;
        $("#btnMediaPlay").textContent = gifPlaying ? "PAUSE" : "PLAY";
      }
    });
    $("#mediaScrubRange").addEventListener("input", (e) => {
      const ratio = parseFloat(e.target.value) / 1000;
      if (mediaType === "video" && mediaEl && mediaEl.duration) {
        mediaEl.currentTime = ratio * mediaEl.duration;
        renderNow();
      } else if (mediaType === "gif" && gifFrames && gifFrames.length) {
        gifIdx = Math.min(gifFrames.length - 1, Math.round(ratio * (gifFrames.length - 1)));
        renderNow();
      }
    });

    // Save & Works
    $("#btnSaveWork").addEventListener("click", () => saveCurrentWork());
    $("#btnSaveFromWorks").addEventListener("click", () => saveCurrentWork());
    $("#worksSearchInput").addEventListener("input", () => refreshWorksGrid());

    // Export drawer
    $("#btnOpenExport").addEventListener("click", openExport);
    $("#btnCloseExport").addEventListener("click", closeExport);
    $("#exportBackdrop").addEventListener("click", closeExport);

    $("#btnExportPng").addEventListener("click", exportPng);
    $("#btnExportVectorSvg").addEventListener("click", () => {
      const svg = engine.exportBlackVectorSVG();
      downloadBlob(new Blob([svg], { type: "image/svg+xml" }), `256px-vector-${Date.now()}.svg`);
      showToast("Black Vector SVG exported");
    });
    $("#btnExportSvg").addEventListener("click", () => {
      const svg = engine.getAsciiSvg(state);
      downloadBlob(new Blob([svg], { type: "image/svg+xml" }), `256px-${Date.now()}.svg`);
      showToast("SVG exported");
    });
    $("#btnExportHtml").addEventListener("click", () => {
      const html = engine.getAsciiHtml(state);
      downloadBlob(new Blob([html], { type: "text/html" }), `256px-${Date.now()}.html`);
      showToast("Standalone HTML exported");
    });
    $("#btnCopyAscii").addEventListener("click", async () => {
      const txt = engine.getAsciiText(state);
      await navigator.clipboard?.writeText(txt).catch(() => {});
      showToast("ASCII copied to clipboard");
    });
    $("#btnExportTxt").addEventListener("click", () => {
      const txt = engine.getAsciiText(state);
      downloadBlob(new Blob([txt], { type: "text/plain" }), `256px-${Date.now()}.txt`);
      showToast("TXT exported");
    });
    $("#btnExportWebm").addEventListener("click", exportWebm);
    $("#btnCopyJson").addEventListener("click", async () => {
      const json = JSON.stringify(state, null, 2);
      $("#jsonImportBox").value = json;
      await navigator.clipboard?.writeText(json).catch(() => {});
      showToast("Preset JSON copied");
    });
    $("#btnImportJson").addEventListener("click", () => {
      try {
        const parsed = JSON.parse($("#jsonImportBox").value);
        state = Engine.deepMerge(Engine.createDefaultState(), parsed);
        activePresetId = null;
        pushHistory();
        syncAllUI();
        renderNow();
        showToast("Preset JSON imported");
      } catch (_) {
        showToast("Invalid JSON");
      }
    });

    // Keyboard shortcuts
    window.addEventListener("keydown", (e) => {
      if (e.target && ["INPUT", "TEXTAREA", "SELECT"].includes(e.target.tagName)) return;
      if (e.code === "Space") {
        e.preventDefault();
        state.animate = !state.animate;
        syncToolbarUI();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        saveCurrentWork();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
      } else if (e.key.toLowerCase() === "r" && !e.metaKey && !e.ctrlKey) {
        randomizeLook();
      } else if (e.key.toLowerCase() === "e" && !e.metaKey && !e.ctrlKey) {
        if ($("#exportDrawer").classList.contains("open")) closeExport();
        else openExport();
      } else if (e.key === "Escape") {
        closeExport();
      }
    });

    window.addEventListener("resize", () => renderNow());
  }

  // ---- Bootstrap ----
  function init() {
    // Restore persisted session if valid
    const saved = Store && Store.loadPersistedSession ? Store.loadPersistedSession() : null;
    if (saved && saved.state && saved.state.gradient && saved.state.ascii) {
      state = Engine.deepMerge(Engine.createDefaultState(), saved.state);
      activePresetId = null;
    }

    wireEvents();
    pushHistory();
    syncAllUI();
    updateWorksCount();
    renderNow(1.2);
    requestAnimationFrame(tick);
    const pryzmSeedPromise = seedPryzmWorks().catch((err) => { console.warn("Pryzm seed error", err); return 0; });

    // Expose clean API for automation & power users
    window.__studio256px = {
      engine,
      getState: () => JSON.parse(JSON.stringify(state)),
      setState: (next) => {
        state = Engine.deepMerge(Engine.createDefaultState(), next);
        activePresetId = null;
        syncAllUI();
        renderNow(1.4);
      },
      applyPreset,
      applyPryzmLook,
      pryzmLooks: PRYZM_LOOKS,
      pryzmSeedPromise,
      seedPryzmWorks,
      renderStill: ({ width = 720, height = 540, t = 1.4, type = "image/png" } = {}) => {
        engine.render(state, getActiveMediaDrawable(), t, { width, height });
        const url = canvas.toDataURL(type);
        renderNow();
        return url;
      },
      renderNow,
      openView,
      openExport,
      closeExport,
      extractPaletteFromMedia: applyExtractedPalette,
      movePipelineModule,
      reorderPipelineModule,
      selectModule: (id) => {
        selectedModule = id;
        renderModuleIndex();
        renderInspector();
        updateMetaStrip();
      },
    };
  }

  init();

  window.studio256px = { engine, getState: () => state, setState: (s) => { state = s; }, renderNow, updateMetaStrip };
})();
