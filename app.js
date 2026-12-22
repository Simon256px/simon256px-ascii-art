/**
 * Simon256px ASCII Art — Pryzm Studio UI/UX Controller
 * Preserves 100% of PryzmEngine (leo-code-art + Pryzm + Grainrad),
 * IndexedDB "My work" (WorksStore), localStorage auto-persistence,
 * smooth sliders + boxed numeric inputs, and full export pipeline.
 */
(() => {
  const engine = window.PryzmEngine.createEngine();
  const GRAD_PRESETS = window.PryzmEngine.GRADIENT_PRESETS;

  const DEFAULTS = {
    aspect: "source",

    // ASCII
    asciiEnabled: true,
    palette: "leo-mint",
    asciiStyle: "characters",
    ramp: "leo-hero",
    cols: 138,
    cellRatio: 1.61,
    fps: 24,
    bloom: 100,
    contrast: 1.15,
    brightness: 0,
    threshold: 0.055,
    speed: 1.0,
    asciiBg: "solid",
    vignette: false,
    dither: true,
    invert: false,
    pureBlack: false,

    // Image / Media
    mediaEnabled: true,
    imgFilter: "none",
    imgScale: 1.0,
    imgPosX: 0,
    imgPosY: 0,
    imgBlur: 0,
    imgBrightness: 0,
    imgContrast: 1.0,
    imgSaturation: 1.0,
    imgExposure: 0,

    // Gradient
    gradEnabled: false,
    gradPreset: "leo-cyan",
    gradColor1: "#061116",
    gradColor2: "#0d3b46",
    gradColor3: "#23a89a",
    gradColor4: "#b8fff1",
    gradShape: "warped",
    gradBlend: "overlay",
    gradOpacity: 0.55,
    gradWarp: 0.55,
    gradFlow: 0.45,
    gradScale: 1.0,
    gradAngle: 45,
    gradCenterX: 0.5,
    gradCenterY: 0.5,

    // Pattern
    patternEnabled: false,
    patternLayout: "bento",
    patternCols: 4,
    patternRows: 3,
    patternGap: 14,
    patternRadius: 18,
    patternGapColor: "#08090a",
    patternSeed: 1,

    // Optics
    opticsEnabled: false,
    opticsSoftness: 0,
    opticsAberration: 0.35,

    // Glass
    glassEnabled: false,
    glassMode: "fluted",
    glassAmount: 0.55,
    glassStrips: 24,
    glassShadows: 0.4,
    glassHighlights: 0.4,

    // Light
    lightEnabled: false,
    lightMode: "glow",
    lightIntensity: 0.6,
    lightRadius: 0.55,
    lightSourceX: 0.5,
    lightSourceY: 0.35,

    // Waves
    wavesEnabled: false,
    wavesDisplace: 0.45,
    wavesFrequency: 0.4,
    wavesSharpness: 0.25,
    wavesPhase: 0,
    wavesFalloff: 0.35,
    wavesOriginX: 0.5,
    wavesOriginY: 0.5,

    // Pixelate
    pixelateEnabled: false,
    pixelateSize: 64,

    // Dither
    ditherEnabled: false,
    ditherAlgo: "bayer",
    ditherMatrix: 4,
    ditherLevels: 4,
    ditherPatternSize: 2,
    ditherStrength: 0.85,
    ditherQuantize: "rgb",

    // Halftone
    halftoneEnabled: false,
    halftoneStyle: "dots",
    halftoneColor: "source",
    halftoneCellSize: 16,
    halftoneDotScale: 0.85,
    halftoneStagger: true,
    halftonePaper: 0.85,
    halftonePaperColor: "#0a0c0e",

    // Plaid
    plaidEnabled: false,
    plaidColSize: 44,
    plaidRowSize: 44,
    plaidBandWidth: 0.45,
    plaidAngle: 0,
    plaidBlend: "screen",
    plaidColor: "source",

    // Grain
    grainEnabled: false,
    grainAmount: 0.12,
    grainSize: 1.2,

    // Grainrad additions
    customRamp: " .:-=+*#%@",
    ditherPalette: "none",
    grColorMode: "color",
    grHue: 0,
    grGamma: 1.0,
    grSharpness: 0,

    // CRT / Post
    grScanlinesEnabled: false,
    grScanlinesOpacity: 0.28,
    grScanlinesSpacing: 4,
    grCrtCurveEnabled: false,
    grCrtCurveAmount: 0.18,
    grPhosphorEnabled: false,
    grPhosphorColor: "green",
    grPhosphorStrength: 0.65,
    grGlitchEnabled: false,
    grGlitchAmount: 0.35,
    grVignetteEnabled: false,
    grVignetteIntensity: 0.5,

    // VHS
    grVhsEnabled: false,
    grVhsDistortion: 0.45,
    grVhsBleed: 0.5,
    grVhsNoise: 0.28,
    grVhsTracking: 0.25,

    // Pixel Sort
    grPixelSortEnabled: false,
    grPixelSortDir: "horizontal",
    grPixelSortThreshold: 0.35,
    grPixelSortStrength: 0.75,
    grPixelSortReverse: false,

    // Edge Detection
    grEdgeEnabled: false,
    grEdgeMethod: "sobel",
    grEdgeColor: "source",
    grEdgeThreshold: 0.18,
    grEdgeMix: 0.85,

    // Contour
    grContourEnabled: false,
    grContourFill: "bands",
    grContourLevels: 7,

    // Crosshatch
    grCrosshatchEnabled: false,
    grCrosshatchSpacing: 8,
    grCrosshatchWeight: 1.1,

    // Threshold / Duotone
    grThresholdEnabled: false,
    grThresholdPoint: 0.5,
    grThresholdFg: "#E9E9E4",
    grThresholdBg: "#0A0A0C",
  };

  let state = { ...DEFAULTS };
  const undoStack = [];
  const redoStack = [];
  const MAX_HISTORY = 40;

  const $ = (id) => document.getElementById(id);
  const canvas = $("asciiCanvas");
  const ctx = canvas.getContext("2d");
  const dropZone = $("dropZone");
  const emptyState = $("emptyState");
  const statusBadge = $("statusBadge");
  const fileInput = $("fileInput");
  const importJsonInput = $("importJsonInput");
  const mediaBar = $("mediaBar");
  const btnPlayPause = $("btnPlayPause");
  const playIcon = $("playIcon");
  const seekBar = $("seekBar");
  const timeDisplay = $("timeDisplay");
  const gridDisplay = $("gridDisplay");
  const sourceInfo = $("sourceInfo");
  const btnAnimate = $("btnAnimate");
  const btnSpeedCycle = $("btnSpeedCycle");
  const btnUndo = $("btnUndo");
  const btnRedo = $("btnRedo");
  const exportDrawer = $("exportDrawer");
  const exportResSelect = $("exportResSelect");
  const exportDurationSelect = $("exportDurationSelect");

  // Media state
  let mediaType = null; // "video" | "gif" | "image" | "gradient"
  let videoEl = null;
  let imageEl = null;
  let mediaObjectUrl = null;
  let gifData = null;
  let gifElapsedMs = 0;
  let mediaName = "";
  let mediaWidth = 1280;
  let mediaHeight = 720;
  let currentMediaBlob = null;
  let currentSamplePath = null;

  // Saved Works & persistence
  let activeWorkId = null;
  let activeWorkTitle = "";
  let activeWorkCreatedAt = null;
  let currentView = "studio"; // "studio" | "inspiration" | "my-work"
  let galleryFilter = "all";
  let persistTimer = null;
  let suppressPersist = false;
  let statusTimer = null;

  // Playback / animation
  let playing = false;
  let animateEffects = false;
  let animTimeSec = 0;
  let lastLoopMs = performance.now();
  let lastRenderMs = 0;
  let lastAsciiLines = [];
  let isRecording = false;
  const SPEEDS = [0.5, 1.0, 1.5, 2.0];

  // ============================================================
  // Toast & Persistence
  // ============================================================
  function showStatus(msg, persist = false) {
    if (!statusBadge) return;
    statusBadge.textContent = msg;
    statusBadge.classList.add("visible");
    clearTimeout(statusTimer);
    if (!persist) {
      statusTimer = setTimeout(() => statusBadge.classList.remove("visible"), 2200);
    }
  }

  function flushPersistNow() {
    if (suppressPersist || !window.WorksStore) return;
    const lastSource =
      mediaType === "gradient"
        ? { type: "gradient", name: "Gradient" }
        : currentSamplePath
          ? { type: mediaType, path: currentSamplePath, name: mediaName }
          : null;
    window.WorksStore.savePersistedSession({
      state,
      activeWorkId,
      activeWorkTitle,
      lastSource,
    });
  }

  function schedulePersist() {
    if (suppressPersist) return;
    clearTimeout(persistTimer);
    persistTimer = setTimeout(flushPersistNow, 250);
  }

  // ============================================================
  // Undo / Redo History
  // ============================================================
  function pushHistory() {
    undoStack.push(JSON.stringify(state));
    if (undoStack.length > MAX_HISTORY) undoStack.shift();
    redoStack.length = 0;
    updateHistoryButtons();
  }

  function updateHistoryButtons() {
    btnUndo.disabled = undoStack.length === 0;
    btnRedo.disabled = redoStack.length === 0;
  }

  function undo() {
    if (!undoStack.length) return;
    redoStack.push(JSON.stringify(state));
    state = { ...DEFAULTS, ...JSON.parse(undoStack.pop()) };
    syncAllInputsFromState();
    updateCanvasDimensions();
    renderFrame();
    updateHistoryButtons();
    schedulePersist();
    showStatus("Undo");
  }

  function redo() {
    if (!redoStack.length) return;
    undoStack.push(JSON.stringify(state));
    state = { ...DEFAULTS, ...JSON.parse(redoStack.pop()) };
    syncAllInputsFromState();
    updateCanvasDimensions();
    renderFrame();
    updateHistoryButtons();
    schedulePersist();
    showStatus("Redo");
  }

  // ============================================================
  // Aspect Ratio & Canvas Dimensions
  // ============================================================
  const ASPECT_MAP = {
    "1:1": 1,
    "6:5": 6 / 5,
    "5:4": 5 / 4,
    "4:3": 4 / 3,
    "3:2": 3 / 2,
    "16:9": 16 / 9,
    "2:1": 2 / 1,
    "5:6": 5 / 6,
    "4:5": 4 / 5,
    "3:4": 3 / 4,
    "2:3": 2 / 3,
    "9:16": 9 / 16,
    "1:2": 1 / 2,
  };

  function getTargetAspect() {
    if (state.aspect && ASPECT_MAP[state.aspect]) return ASPECT_MAP[state.aspect];
    return mediaWidth && mediaHeight ? mediaWidth / mediaHeight : 16 / 10;
  }

  function computeCanvasSize(baseWidth) {
    const aspect = getTargetAspect();
    let w, h;
    if (aspect >= 1) {
      w = baseWidth;
      h = Math.round(baseWidth / aspect);
    } else {
      h = baseWidth;
      w = Math.round(baseWidth * aspect);
    }
    return { w: Math.max(120, w), h: Math.max(120, h) };
  }

  function updateCanvasDimensions() {
    const baseW = Math.min(1400, Math.max(960, Math.round((state.cols || 138) * 8)));
    const { w, h } = computeCanvasSize(baseW);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
    dropZone.classList.toggle("aspect-fill", state.aspect === "source");
  }

  function setAspect(aspectKey) {
    pushHistory();
    state.aspect = aspectKey;
    syncAspectButtons();
    updateCanvasDimensions();
    renderFrame();
    schedulePersist();
  }

  function syncAspectButtons() {
    document.querySelectorAll("[data-aspect]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.aspect === state.aspect);
    });
    document.querySelectorAll("[data-export-aspect]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.exportAspect === state.aspect);
    });
  }

  // ============================================================
  // Rendering Loop & Transport
  // ============================================================
  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "00:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

  function getCurrentSourceDrawable() {
    if (mediaType === "video" && videoEl && videoEl.readyState >= 2) return videoEl;
    if (mediaType === "image" && imageEl && imageEl.complete && imageEl.naturalWidth > 0) return imageEl;
    if (mediaType === "gif" && gifData && gifData.frames.length > 0) {
      let acc = 0;
      const t = gifElapsedMs % gifData.totalMs;
      for (let i = 0; i < gifData.frames.length; i++) {
        acc += gifData.frames[i].delayMs;
        if (t < acc) return gifData.frames[i].canvas;
      }
      return gifData.frames[0].canvas;
    }
    return null;
  }

  function renderFrame() {
    if (!mediaType) return;
    const src = getCurrentSourceDrawable();
    const info = engine.render(ctx, canvas.width, canvas.height, src, mediaWidth, mediaHeight, state, animTimeSec);
    lastAsciiLines = info.lines || [];
    if (gridDisplay) {
      gridDisplay.textContent = state.asciiEnabled
        ? info.cols + "×" + info.rows
        : canvas.width + "×" + canvas.height;
    }
  }

  function updateTransportUI() {
    if (mediaType === "video" && videoEl && Number.isFinite(videoEl.duration) && videoEl.duration > 0) {
      seekBar.value = String(Math.round((videoEl.currentTime / videoEl.duration) * 1000));
      timeDisplay.textContent = formatTime(videoEl.currentTime) + " / " + formatTime(videoEl.duration);
    } else if (mediaType === "gif" && gifData) {
      const t = gifElapsedMs % gifData.totalMs;
      seekBar.value = String(Math.round((t / gifData.totalMs) * 1000));
      timeDisplay.textContent = formatTime(t / 1000) + " / " + formatTime(gifData.totalMs / 1000);
    } else if (mediaType === "image") {
      seekBar.value = "0";
      timeDisplay.textContent = mediaWidth + "×" + mediaHeight;
    } else {
      seekBar.value = "0";
      timeDisplay.textContent = "Procedural";
    }
  }

  function setPlayIcon(isPlaying) {
    if (!playIcon) return;
    playIcon.innerHTML = isPlaying
      ? '<rect x="4" y="3.5" width="3" height="9" rx="0.6" fill="currentColor" stroke="none"/><rect x="9" y="3.5" width="3" height="9" rx="0.6" fill="currentColor" stroke="none"/>'
      : '<path d="M5 3.5l7.5 4.5L5 12.5V3.5z"/>';
  }

  function setPlaying(shouldPlay) {
    playing = shouldPlay;
    setPlayIcon(playing);
    if (mediaType === "video" && videoEl) {
      if (playing) {
        videoEl.playbackRate = state.speed;
        videoEl.play().catch(() => {});
      } else {
        videoEl.pause();
      }
    }
  }

  function setAnimateEffects(on) {
    animateEffects = on;
    btnAnimate.classList.toggle("active", on);
    if (mediaType === "image" || mediaType === "gradient") {
      setPlayIcon(on);
    }
  }

  function updateMediaBarVisibility() {
    if (!mediaType || mediaType === "gradient") {
      mediaBar.classList.add("hidden");
      return;
    }
    mediaBar.classList.remove("hidden");
    const isTimeline = mediaType === "video" || mediaType === "gif";
    seekBar.style.display = isTimeline ? "" : "none";
    btnPlayPause.style.display = isTimeline ? "" : "none";
    sourceInfo.textContent = mediaName || "";
  }

  function loop(now) {
    requestAnimationFrame(loop);
    const dtMs = Math.min(100, now - lastLoopMs);
    lastLoopMs = now;
    if (!mediaType || isRecording) return;

    const needsTick = (playing && (mediaType === "video" || mediaType === "gif")) || animateEffects;
    if (!needsTick) return;

    const interval = 1000 / Math.max(1, state.fps || 24);
    if (now - lastRenderMs < interval) return;
    lastRenderMs = now;

    if (mediaType === "gif" && playing && gifData) {
      gifElapsedMs += dtMs * state.speed;
    }
    if (animateEffects || playing) {
      animTimeSec += (dtMs / 1000) * state.speed;
    }
    renderFrame();
    updateTransportUI();
  }

  // ============================================================
  // Media Loading
  // ============================================================
  function cleanupMedia() {
    if (videoEl) {
      videoEl.pause();
      videoEl.src = "";
      videoEl = null;
    }
    if (imageEl) {
      imageEl.src = "";
      imageEl = null;
    }
    if (mediaObjectUrl) {
      URL.revokeObjectURL(mediaObjectUrl);
      mediaObjectUrl = null;
    }
    gifData = null;
    gifElapsedMs = 0;
    currentMediaBlob = null;
    currentSamplePath = null;
    setPlaying(false);
  }

  async function loadImageFromUrl(url, name, isObjectUrl = false, blobOverride = null, keepState = false) {
    cleanupMedia();
    if (isObjectUrl) mediaObjectUrl = url;
    else if (typeof url === "string" && url.startsWith("./samples/")) currentSamplePath = url;
    if (blobOverride) currentMediaBlob = blobOverride;
    mediaName = name || "image.png";

    const img = new Image();
    img.crossOrigin = "anonymous";
    await new Promise((resolve, reject) => {
      img.onload = resolve;
      img.onerror = () => reject(new Error("Could not load image"));
      img.src = url;
    });

    imageEl = img;
    mediaType = "image";
    mediaWidth = img.naturalWidth || 1280;
    mediaHeight = img.naturalHeight || 720;
    emptyState.classList.add("hidden");

    if (!keepState) {
      state.mediaEnabled = true;
      syncAllInputsFromState();
    }
    updateCanvasDimensions();
    updateMediaBarVisibility();
    updateTransportUI();
    renderFrame();
    schedulePersist();
  }

  async function loadVideoFromUrl(url, name, isObjectUrl = false, blobOverride = null, keepState = false) {
    cleanupMedia();
    if (isObjectUrl) mediaObjectUrl = url;
    else if (typeof url === "string" && url.startsWith("./samples/")) currentSamplePath = url;
    if (blobOverride) currentMediaBlob = blobOverride;
    mediaName = name || "video.mp4";

    const v = document.createElement("video");
    v.crossOrigin = "anonymous";
    v.loop = true;
    v.muted = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = url;

    await new Promise((resolve, reject) => {
      v.onloadeddata = resolve;
      v.onerror = () => reject(new Error("Could not load video"));
    });

    videoEl = v;
    mediaType = "video";
    mediaWidth = v.videoWidth || 1280;
    mediaHeight = v.videoHeight || 720;
    emptyState.classList.add("hidden");

    if (!keepState) {
      state.mediaEnabled = true;
      syncAllInputsFromState();
    }
    updateCanvasDimensions();
    updateMediaBarVisibility();
    setPlaying(true);
    renderFrame();
    updateTransportUI();
    schedulePersist();
  }

  async function loadGifFromBuffer(buffer, name, blobOverride = null, keepState = false) {
    cleanupMedia();
    currentMediaBlob = blobOverride || new Blob([buffer], { type: "image/gif" });
    mediaName = name || "animation.gif";
    gifData = await window.decodeGif(buffer);
    mediaType = "gif";
    mediaWidth = gifData.width || 640;
    mediaHeight = gifData.height || 640;
    emptyState.classList.add("hidden");

    if (!keepState) {
      state.mediaEnabled = true;
      syncAllInputsFromState();
    }
    updateCanvasDimensions();
    updateMediaBarVisibility();
    setPlaying(true);
    renderFrame();
    updateTransportUI();
    schedulePersist();
  }

  function startGradientMode(keepState = false) {
    cleanupMedia();
    mediaType = "gradient";
    mediaName = "Gradient";
    mediaWidth = 1280;
    mediaHeight = 800;
    emptyState.classList.add("hidden");
    if (!keepState) {
      state.gradEnabled = true;
      state.gradOpacity = 1.0;
      state.mediaEnabled = false;
      syncAllInputsFromState();
    }
    updateCanvasDimensions();
    updateMediaBarVisibility();
    updateTransportUI();
    renderFrame();
    schedulePersist();
  }

  async function handleFile(file) {
    if (!file) return;
    const ext = (file.name.split(".").pop() || "").toLowerCase();
    try {
      if (ext === "gif" || file.type === "image/gif") {
        const buf = await file.arrayBuffer();
        await loadGifFromBuffer(buf, file.name, file);
      } else if (file.type.startsWith("video/") || ["mp4", "webm", "mov", "m4v", "ogv"].includes(ext)) {
        const url = URL.createObjectURL(file);
        await loadVideoFromUrl(url, file.name, true, file);
      } else if (file.type.startsWith("image/") || ["png", "jpg", "jpeg", "webp", "bmp", "avif", "svg"].includes(ext)) {
        const url = URL.createObjectURL(file);
        await loadImageFromUrl(url, file.name, true, file);
      } else {
        showStatus("Unsupported file type");
        return;
      }
      setView("studio");
      showStatus("Loaded " + file.name);
    } catch (err) {
      showStatus("Error: " + (err.message || err));
    }
  }

  // ============================================================
  // Effects Panel Swatch Definitions (4-Column Visual Grids)
  // ============================================================
  const EFFECTS_SECTIONS = [
    {
      title: "Gradients",
      prop: "gradient",
      items: [
        {
          id: "grad-noir",
          label: "Noir Mono",
          bg: "linear-gradient(135deg, #050506 0%, #2a2a30 50%, #f4f4f6 100%)",
          isActive: () => state.gradEnabled && state.gradColor1 === "#050506" && state.gradColor4 === "#f4f4f6",
          apply: () => applyGradSwatch("#050506", "#2a2a30", "#8e8e98", "#f4f4f6", "linear", 135),
        },
        {
          id: "grad-vermilion",
          label: "SC Vermilion",
          bg: "radial-gradient(circle at 50% 50%, #e8532f 0%, #8e2814 48%, #0a0a0c 90%)",
          isActive: () => state.gradEnabled && state.gradColor3 === "#d84122",
          apply: () => applyGradSwatch("#0a0a0c", "#3a140c", "#d84122", "#f08a6c", "radial", 45),
        },
        {
          id: "grad-aurora",
          label: "Aurora Neon",
          bg: "linear-gradient(135deg, #0c0724 0%, #6c3ce9 40%, #00d4ff 75%, #ff6bd6 100%)",
          isActive: () => state.gradEnabled && state.gradPreset === "iridescent",
          apply: () => applyGradPresetSwatch("iridescent", "warped"),
        },
        {
          id: "grad-sunset",
          label: "Coral Sunset",
          bg: "linear-gradient(135deg, #1a0a1e 0%, #8f1d4c 42%, #e85d04 75%, #ffdd88 100%)",
          isActive: () => state.gradEnabled && state.gradPreset === "sunset",
          apply: () => applyGradPresetSwatch("sunset", "warped"),
        },
        {
          id: "grad-leo",
          label: "Leo Cyan",
          bg: "linear-gradient(135deg, #061116 0%, #0d3b46 40%, #23a89a 78%, #b8fff1 100%)",
          isActive: () => state.gradEnabled && state.gradPreset === "leo-cyan",
          apply: () => applyGradPresetSwatch("leo-cyan", "warped"),
        },
        {
          id: "grad-forest",
          label: "Emerald Forest",
          bg: "linear-gradient(135deg, #071410 0%, #133c2e 45%, #2d8a64 80%, #b4f8c8 100%)",
          isActive: () => state.gradEnabled && state.gradPreset === "forest",
          apply: () => applyGradPresetSwatch("forest", "mesh"),
        },
        {
          id: "grad-graphite",
          label: "Graphite",
          bg: "linear-gradient(135deg, #0b0c0e 0%, #20232a 45%, #4b5263 80%, #c8d0dc 100%)",
          isActive: () => state.gradEnabled && state.gradPreset === "graphite",
          apply: () => applyGradPresetSwatch("graphite", "linear"),
        },
        {
          id: "grad-off",
          label: "Gradient Off",
          bg: "#111114",
          glyph: "OFF",
          glyphColor: "#666670",
          isActive: () => !state.gradEnabled,
          apply: () => { state.gradEnabled = false; },
        },
      ],
    },
    {
      title: "ASCII",
      prop: "ascii",
      items: [
        {
          id: "ascii-mint",
          label: "Hero Cyan (Leo Mint)",
          bg: "radial-gradient(circle at 30% 30%, #1a5b58, #070b0d)",
          glyph: "@#\n=:",
          glyphColor: "#7fffe4",
          isActive: () => state.asciiEnabled && state.palette === "leo-mint" && state.ramp === "leo-hero",
          apply: () => applyAsciiSwatch("leo-mint", "leo-hero", "characters"),
        },
        {
          id: "ascii-vermilion",
          label: "SC Vermilion",
          bg: "radial-gradient(circle at 30% 30%, #681c0f, #0a0a0c)",
          glyph: "@#\n+.",
          glyphColor: "#e8532f",
          isActive: () => state.asciiEnabled && state.palette === "vermilion-sc",
          apply: () => applyAsciiSwatch("vermilion-sc", "leo-hero", "characters"),
        },
        {
          id: "ascii-matrix",
          label: "Matrix Katakana",
          bg: "#041208",
          glyph: "ｦｧ\n01",
          glyphColor: "#33ff66",
          isActive: () => state.asciiEnabled && state.ramp === "matrix",
          apply: () => applyAsciiSwatch("gameboy", "matrix", "characters"),
        },
        {
          id: "ascii-braille",
          label: "Braille Dots",
          bg: "#0d0d10",
          glyph: "⣿⣷\n⣤⣀",
          glyphColor: "#e4e4e7",
          isActive: () => state.asciiEnabled && state.ramp === "braille",
          apply: () => applyAsciiSwatch("mono-white", "braille", "characters"),
        },
        {
          id: "ascii-rgb",
          label: "Original RGB",
          bg: "linear-gradient(135deg, #ff3366, #33ccff, #ffcc33)",
          glyph: "RG\nB@",
          glyphColor: "#ffffff",
          isActive: () => state.asciiEnabled && state.palette === "original-rgb",
          apply: () => applyAsciiSwatch("original-rgb", "leo-hero", "characters"),
        },
        {
          id: "ascii-mono",
          label: "Classic Mono",
          bg: "#0c0c0e",
          glyph: "#*\n:.",
          glyphColor: "#f4f4f6",
          isActive: () => state.asciiEnabled && state.palette === "mono-white" && state.ramp !== "braille",
          apply: () => applyAsciiSwatch("mono-white", "standard", "characters"),
        },
        {
          id: "ascii-gameboy",
          label: "GameBoy DMG",
          bg: "#0f380f",
          glyph: "▓▒\n░ ",
          glyphColor: "#9bbc0f",
          isActive: () => state.asciiEnabled && state.palette === "gameboy" && state.ramp !== "matrix",
          apply: () => applyAsciiSwatch("gameboy", "blocks", "characters"),
        },
        {
          id: "ascii-cga",
          label: "CGA 16",
          bg: "linear-gradient(135deg, #0000aa, #aa00aa, #00aaaa)",
          glyph: "CG\nA#",
          glyphColor: "#55ffff",
          isActive: () => state.asciiEnabled && state.palette === "cga",
          apply: () => applyAsciiSwatch("cga", "standard", "characters"),
        },
        {
          id: "ascii-pico8",
          label: "PICO-8",
          bg: "linear-gradient(135deg, #1d2b53, #ff004d, #ffec27)",
          glyph: "P8\n*+",
          glyphColor: "#fff1e8",
          isActive: () => state.asciiEnabled && state.palette === "pico8",
          apply: () => applyAsciiSwatch("pico8", "standard", "characters"),
        },
        {
          id: "ascii-c64",
          label: "Commodore 64",
          bg: "#352879",
          glyph: "64\n▒▓",
          glyphColor: "#70a4b2",
          isActive: () => state.asciiEnabled && state.palette === "c64",
          apply: () => applyAsciiSwatch("c64", "blocks", "characters"),
        },
        {
          id: "ascii-cyberpunk",
          label: "Cyberpunk Neon",
          bg: "linear-gradient(135deg, #0d0221, #ff2a6d, #05d9e8)",
          glyph: "X8\n0@",
          glyphColor: "#d1f7ff",
          isActive: () => state.asciiEnabled && state.palette === "cyberpunk",
          apply: () => applyAsciiSwatch("cyberpunk", "leo-hero", "characters"),
        },
        {
          id: "ascii-riso",
          label: "Risograph",
          bg: "linear-gradient(135deg, #0d1b2a, #ff48b0, #ffe800)",
          glyph: "RI\nSO",
          glyphColor: "#f7f3e9",
          isActive: () => state.asciiEnabled && state.palette === "risograph",
          apply: () => applyAsciiSwatch("risograph", "standard", "characters"),
        },
        {
          id: "ascii-sepia",
          label: "Sepia Vintage",
          bg: "linear-gradient(135deg, #261608, #8b6914, #efdcc3)",
          glyph: "SE\nPI",
          glyphColor: "#fff8dc",
          isActive: () => state.asciiEnabled && state.palette === "sepia",
          apply: () => applyAsciiSwatch("sepia", "standard", "characters"),
        },
        {
          id: "ascii-news",
          label: "Newspaper",
          bg: "#e8e4da",
          glyph: "NP\n#:",
          glyphColor: "#141414",
          isActive: () => state.asciiEnabled && state.palette === "newspaper",
          apply: () => applyAsciiSwatch("newspaper", "standard", "characters"),
        },
        {
          id: "ascii-blocks",
          label: "ASCII Blocks",
          bg: "#121216",
          glyph: "██\n▓▓",
          glyphColor: "#d4d4d8",
          isActive: () => state.asciiEnabled && state.asciiStyle === "blocks",
          apply: () => applyAsciiSwatch(state.palette, state.ramp, "blocks"),
        },
        {
          id: "ascii-off",
          label: "ASCII Off (Raw Visual)",
          bg: "#111114",
          glyph: "OFF",
          glyphColor: "#666670",
          isActive: () => !state.asciiEnabled,
          apply: () => { state.asciiEnabled = false; },
        },
      ],
    },
    {
      title: "Patterns",
      prop: "pattern",
      items: [
        {
          id: "pat-bento",
          label: "Bento Grid",
          bg: "repeating-linear-gradient(90deg,#25252d 0 14px,#0b0b0d 14px 17px),repeating-linear-gradient(0deg,#25252d 0 14px,#0b0b0d 14px 17px)",
          glyph: "▦",
          glyphColor: "#e4e4e7",
          isActive: () => state.patternEnabled && state.patternLayout === "bento",
          apply: () => toggleMode("patternEnabled", "patternLayout", "bento"),
        },
        {
          id: "pat-rounded",
          label: "Rounded Grid",
          bg: "#16161c",
          glyph: "⊞",
          glyphColor: "#c4b5fd",
          isActive: () => state.patternEnabled && state.patternLayout === "rounded",
          apply: () => toggleMode("patternEnabled", "patternLayout", "rounded"),
        },
        {
          id: "pat-mosaic",
          label: "Mosaic",
          bg: "#16161c",
          glyph: "❖",
          glyphColor: "#67e8f9",
          isActive: () => state.patternEnabled && state.patternLayout === "mosaic",
          apply: () => toggleMode("patternEnabled", "patternLayout", "mosaic"),
        },
        {
          id: "pat-circle",
          label: "Circle Grid",
          bg: "#16161c",
          glyph: "◎",
          glyphColor: "#fda4af",
          isActive: () => state.patternEnabled && state.patternLayout === "circle",
          apply: () => toggleMode("patternEnabled", "patternLayout", "circle"),
        },
      ],
    },
    {
      title: "Light",
      prop: "light",
      items: [
        {
          id: "light-glow",
          label: "Soft Glow",
          bg: "radial-gradient(circle at 35% 35%, rgba(255,255,255,0.85), rgba(99,102,241,0.35) 55%, #0b0b0d 90%)",
          isActive: () => state.lightEnabled && state.lightMode === "glow",
          apply: () => toggleMode("lightEnabled", "lightMode", "glow"),
        },
        {
          id: "light-rays",
          label: "Light Rays",
          bg: "conic-gradient(from 210deg at 30% 30%, #0b0b0d, #38bdf8, #0b0b0d, #a855f7, #0b0b0d)",
          isActive: () => state.lightEnabled && state.lightMode === "rays",
          apply: () => toggleMode("lightEnabled", "lightMode", "rays"),
        },
        {
          id: "light-irid",
          label: "Iridescence",
          bg: "linear-gradient(135deg, #06b6d4, #a855f7, #ec4899, #fde047)",
          isActive: () => state.lightEnabled && state.lightMode === "iridescence",
          apply: () => toggleMode("lightEnabled", "lightMode", "iridescence"),
        },
        {
          id: "light-caustics",
          label: "Caustics",
          bg: "radial-gradient(circle at 60% 40%, #67e8f9, #1e3a8a 55%, #09090b 90%)",
          isActive: () => state.lightEnabled && state.lightMode === "caustics",
          apply: () => toggleMode("lightEnabled", "lightMode", "caustics"),
        },
      ],
    },
    {
      title: "Glass",
      prop: "glass",
      items: [
        {
          id: "glass-fluted",
          label: "Fluted Glass",
          bg: "repeating-linear-gradient(90deg, #e4e4e7 0px, #52525b 3px, #18181b 5px)",
          isActive: () => state.glassEnabled && state.glassMode === "fluted",
          apply: () => toggleMode("glassEnabled", "glassMode", "fluted"),
        },
        {
          id: "glass-mosaic",
          label: "Mosaic Glass",
          bg: "repeating-conic-gradient(#3f3f46 0% 25%, #18181b 0% 50%) 50% / 10px 10px",
          isActive: () => state.glassEnabled && state.glassMode === "mosaic",
          apply: () => toggleMode("glassEnabled", "glassMode", "mosaic"),
        },
        {
          id: "glass-ripple",
          label: "Ripple Glass",
          bg: "repeating-radial-gradient(circle at 50% 50%, #71717a 0px, #18181b 4px, #3f3f46 7px)",
          isActive: () => state.glassEnabled && state.glassMode === "ripple",
          apply: () => toggleMode("glassEnabled", "glassMode", "ripple"),
        },
        {
          id: "glass-frosted",
          label: "Frosted Glass",
          bg: "linear-gradient(135deg, rgba(255,255,255,0.45), rgba(255,255,255,0.08))",
          isActive: () => state.glassEnabled && state.glassMode === "frosted",
          apply: () => toggleMode("glassEnabled", "glassMode", "frosted"),
        },
      ],
    },
    {
      title: "Optics",
      prop: "optics",
      items: [
        {
          id: "opt-aberr",
          label: "Chromatic Aberration",
          bg: "linear-gradient(90deg, #ef4444 0%, #22c55e 50%, #3b82f6 100%)",
          isActive: () => state.opticsEnabled && state.opticsAberration > 0.1,
          apply: () => {
            const on = !(state.opticsEnabled && state.opticsAberration > 0.1);
            state.opticsEnabled = on;
            if (on) { state.opticsAberration = 0.45; state.opticsSoftness = 0.12; }
          },
        },
        {
          id: "opt-soft",
          label: "Soft Optics",
          bg: "radial-gradient(circle, #a78bfa, #312e81 70%, #09090b)",
          isActive: () => state.opticsEnabled && state.opticsSoftness > 0.3,
          apply: () => {
            const on = !(state.opticsEnabled && state.opticsSoftness > 0.3);
            state.opticsEnabled = on;
            if (on) { state.opticsSoftness = 0.55; state.opticsAberration = 0.15; }
          },
        },
      ],
    },
    {
      title: "Waves",
      prop: "waves",
      items: [
        {
          id: "wave-ripple",
          label: "Ripple Waves",
          bg: "repeating-radial-gradient(circle at 50% 50%, #06b6d4 0 2px, #0b0b0d 2px 6px)",
          isActive: () => state.wavesEnabled && state.wavesDisplace <= 0.6,
          apply: () => {
            const on = !state.wavesEnabled;
            state.wavesEnabled = on;
            if (on) { state.wavesDisplace = 0.45; state.wavesFrequency = 0.42; }
          },
        },
        {
          id: "wave-deep",
          label: "Deep Warp Waves",
          bg: "repeating-radial-gradient(circle at 30% 70%, #a855f7 0 3px, #0b0b0d 3px 8px)",
          isActive: () => state.wavesEnabled && state.wavesDisplace > 0.6,
          apply: () => {
            const on = !(state.wavesEnabled && state.wavesDisplace > 0.6);
            state.wavesEnabled = on;
            if (on) { state.wavesDisplace = 0.8; state.wavesFrequency = 0.65; }
          },
        },
      ],
    },
    {
      title: "Pixelate",
      prop: "pixelate",
      items: [
        {
          id: "pix-coarse",
          label: "Coarse Pixelate",
          bg: "repeating-conic-gradient(#52525b 0% 25%, #27272a 0% 50%) 0 0 / 12px 12px",
          isActive: () => state.pixelateEnabled && state.pixelateSize <= 56,
          apply: () => {
            const on = !(state.pixelateEnabled && state.pixelateSize <= 56);
            state.pixelateEnabled = on;
            if (on) state.pixelateSize = 42;
          },
        },
        {
          id: "pix-fine",
          label: "Fine Pixelate",
          bg: "repeating-conic-gradient(#71717a 0% 25%, #18181b 0% 50%) 0 0 / 6px 6px",
          isActive: () => state.pixelateEnabled && state.pixelateSize > 56,
          apply: () => {
            const on = !(state.pixelateEnabled && state.pixelateSize > 56);
            state.pixelateEnabled = on;
            if (on) state.pixelateSize = 96;
          },
        },
      ],
    },
    {
      title: "Dither",
      prop: "dither",
      items: [
        {
          id: "dith-bayer",
          label: "Bayer Ordered",
          bg: "repeating-conic-gradient(#d4d4d8 0% 25%, #18181b 0% 50%) 0 0 / 4px 4px",
          isActive: () => state.ditherEnabled && state.ditherAlgo === "bayer",
          apply: () => toggleMode("ditherEnabled", "ditherAlgo", "bayer"),
        },
        {
          id: "dith-fs",
          label: "Floyd-Steinberg",
          bg: "radial-gradient(circle, #e4e4e7 1px, #121216 1px) 0 0 / 4px 4px",
          isActive: () => state.ditherEnabled && state.ditherAlgo === "floyd-steinberg",
          apply: () => toggleMode("ditherEnabled", "ditherAlgo", "floyd-steinberg"),
        },
        {
          id: "dith-atk",
          label: "Atkinson (Mac)",
          bg: "radial-gradient(circle, #9bbc0f 1px, #0f380f 1px) 0 0 / 4px 4px",
          isActive: () => state.ditherEnabled && state.ditherAlgo === "atkinson",
          apply: () => toggleMode("ditherEnabled", "ditherAlgo", "atkinson"),
        },
        {
          id: "dith-blue",
          label: "Blue Noise",
          bg: "radial-gradient(circle, #38bdf8 1px, #0c1220 1px) 0 0 / 5px 5px",
          isActive: () => state.ditherEnabled && state.ditherAlgo === "blue",
          apply: () => toggleMode("ditherEnabled", "ditherAlgo", "blue"),
        },
      ],
    },
    {
      title: "Halftone",
      prop: "halftone",
      items: [
        {
          id: "ht-dots",
          label: "Halftone Dots",
          bg: "radial-gradient(circle, #f4f4f6 2.5px, #121216 2.6px) 0 0 / 8px 8px",
          isActive: () => state.halftoneEnabled && state.halftoneStyle === "dots",
          apply: () => toggleMode("halftoneEnabled", "halftoneStyle", "dots"),
        },
        {
          id: "ht-rings",
          label: "Halftone Rings",
          bg: "radial-gradient(circle, transparent 1.5px, #d4d4d8 2px, transparent 3px) 0 0 / 9px 9px",
          isActive: () => state.halftoneEnabled && state.halftoneStyle === "rings",
          apply: () => toggleMode("halftoneEnabled", "halftoneStyle", "rings"),
        },
        {
          id: "ht-squares",
          label: "Halftone Squares",
          bg: "repeating-conic-gradient(#a1a1aa 0% 25%, #121216 0% 50%) 0 0 / 8px 8px",
          isActive: () => state.halftoneEnabled && state.halftoneStyle === "squares",
          apply: () => toggleMode("halftoneEnabled", "halftoneStyle", "squares"),
        },
        {
          id: "ht-rhombus",
          label: "Halftone Rhombus",
          bg: "linear-gradient(45deg, #52525b 25%, transparent 25%), linear-gradient(-45deg, #52525b 25%, transparent 25%)",
          isActive: () => state.halftoneEnabled && state.halftoneStyle === "rhombus",
          apply: () => toggleMode("halftoneEnabled", "halftoneStyle", "rhombus"),
        },
      ],
    },
    {
      title: "Plaid",
      prop: "plaid",
      items: [
        {
          id: "plaid-screen",
          label: "Plaid Screen",
          bg: "repeating-linear-gradient(90deg, rgba(216,65,34,0.5) 0 4px, transparent 4px 10px), repeating-linear-gradient(0deg, rgba(56,189,248,0.5) 0 4px, #0b0b0d 4px 10px)",
          isActive: () => state.plaidEnabled && state.plaidBlend === "screen",
          apply: () => toggleMode("plaidEnabled", "plaidBlend", "screen"),
        },
        {
          id: "plaid-overlay",
          label: "Plaid Overlay",
          bg: "repeating-linear-gradient(90deg, rgba(255,255,255,0.35) 0 3px, transparent 3px 9px), repeating-linear-gradient(0deg, rgba(168,85,247,0.5) 0 3px, #0b0b0d 3px 9px)",
          isActive: () => state.plaidEnabled && state.plaidBlend === "overlay",
          apply: () => toggleMode("plaidEnabled", "plaidBlend", "overlay"),
        },
      ],
    },
    {
      title: "Retro / CRT",
      prop: "retro",
      items: [
        {
          id: "retro-crt",
          label: "VT320 CRT",
          bg: "repeating-linear-gradient(0deg, #ffb020 0 1px, #120c04 1px 4px)",
          glyph: "CRT",
          glyphColor: "#ffb020",
          isActive: () => state.grScanlinesEnabled && state.grCrtCurveEnabled,
          apply: () => {
            const on = !(state.grScanlinesEnabled && state.grCrtCurveEnabled);
            state.grScanlinesEnabled = on;
            state.grCrtCurveEnabled = on;
            state.grPhosphorEnabled = on;
            state.grPhosphorColor = "amber";
            state.grVignetteEnabled = on;
          },
        },
        {
          id: "retro-vhs",
          label: "VHS Tape",
          bg: "linear-gradient(180deg, #1b0f26, #312e81, #be185d)",
          glyph: "VHS",
          glyphColor: "#f4f4f6",
          isActive: () => state.grVhsEnabled,
          apply: () => {
            state.grVhsEnabled = !state.grVhsEnabled;
            if (state.grVhsEnabled) state.grScanlinesEnabled = true;
          },
        },
        {
          id: "retro-sort",
          label: "Pixel Sort",
          bg: "linear-gradient(90deg, #09090b 0%, #38bdf8 30%, #f472b6 65%, #fafafa 100%)",
          glyph: "SRT",
          glyphColor: "#09090b",
          isActive: () => state.grPixelSortEnabled,
          apply: () => { state.grPixelSortEnabled = !state.grPixelSortEnabled; },
        },
        {
          id: "retro-edge",
          label: "Sobel Edge Ink",
          bg: "#0a0a0c",
          glyph: "EDG",
          glyphColor: "#d84122",
          propOverride: "edge",
          isActive: () => state.grEdgeEnabled,
          apply: () => {
            state.grEdgeEnabled = !state.grEdgeEnabled;
            if (state.grEdgeEnabled) state.grEdgeColor = "accent";
          },
        },
      ],
    },
    {
      title: "Grain",
      prop: "grain",
      items: [
        {
          id: "grain-subtle",
          label: "Subtle Film Grain",
          bg: "radial-gradient(#71717a 0.7px, #121216 0.7px) 0 0 / 3px 3px",
          isActive: () => state.grainEnabled && state.grainAmount <= 0.18,
          apply: () => {
            const on = !(state.grainEnabled && state.grainAmount <= 0.18);
            state.grainEnabled = on;
            if (on) { state.grainAmount = 0.12; state.grainSize = 1.2; }
          },
        },
        {
          id: "grain-heavy",
          label: "Heavy 35mm Grain",
          bg: "radial-gradient(#d4d4d8 1px, #121216 1px) 0 0 / 4px 4px",
          isActive: () => state.grainEnabled && state.grainAmount > 0.18,
          apply: () => {
            const on = !(state.grainEnabled && state.grainAmount > 0.18);
            state.grainEnabled = on;
            if (on) { state.grainAmount = 0.3; state.grainSize = 1.8; }
          },
        },
      ],
    },
  ];

  function applyGradSwatch(c1, c2, c3, c4, shape, angle) {
    state.gradEnabled = true;
    state.gradColor1 = c1;
    state.gradColor2 = c2;
    state.gradColor3 = c3;
    state.gradColor4 = c4;
    state.gradShape = shape;
    state.gradAngle = angle;
    if (mediaType === "gradient") state.gradOpacity = 1.0;
  }

  function applyGradPresetSwatch(presetKey, shape) {
    const colors = GRAD_PRESETS[presetKey];
    if (!colors) return;
    state.gradPreset = presetKey;
    applyGradSwatch(colors[0], colors[1], colors[2], colors[3], shape, state.gradAngle);
  }

  function applyAsciiSwatch(palette, ramp, style) {
    state.asciiEnabled = true;
    state.palette = palette;
    state.ramp = ramp;
    state.asciiStyle = style;
  }

  function toggleMode(enabledKey, modeKey, modeVal) {
    const on = !(state[enabledKey] && state[modeKey] === modeVal);
    state[enabledKey] = on;
    if (on) state[modeKey] = modeVal;
  }

  function openPropAccordion(propKey, scrollIntoView = true) {
    const sec = document.querySelector('.prop-accordion[data-prop="' + propKey + '"]');
    if (!sec) return;
    sec.classList.add("open");
    if (scrollIntoView) {
      sec.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }

  function buildEffectsPanel() {
    const container = $("effectsSwatches");
    container.innerHTML = "";
    for (const section of EFFECTS_SECTIONS) {
      const group = document.createElement("div");
      group.className = "fx-group";
      group.dataset.fxGroup = section.prop;
      group.innerHTML =
        '<div class="fx-group-head"><span class="fx-group-title">' +
        section.title +
        '</span></div><div class="fx-grid"></div>';
      const grid = group.querySelector(".fx-grid");

      for (const item of section.items) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "swatch-btn";
        btn.dataset.swatchId = item.id;
        btn.title = item.label;
        btn.style.background = item.bg;
        if (item.glyph) {
          const span = document.createElement("span");
          span.className = "swatch-glyph";
          span.textContent = item.glyph;
          span.style.color = item.glyphColor || "#fff";
          btn.appendChild(span);
        }
        btn.addEventListener("click", () => {
          pushHistory();
          item.apply();
          syncAllInputsFromState();
          renderFrame();
          schedulePersist();
          openPropAccordion(item.propOverride || section.prop, true);
          if (currentView !== "studio") setView("studio");
        });
        grid.appendChild(btn);
      }
      container.appendChild(group);
    }
  }

  function updateEffectSwatchStates() {
    for (const section of EFFECTS_SECTIONS) {
      for (const item of section.items) {
        const btn = document.querySelector('.swatch-btn[data-swatch-id="' + item.id + '"]');
        if (btn) btn.classList.toggle("active", !!item.isActive());
      }
    }
  }

  function updatePropActiveDots() {
    const map = {
      media: state.mediaEnabled && mediaType !== "gradient",
      ascii: state.asciiEnabled,
      gradient: state.gradEnabled,
      pattern: state.patternEnabled,
      optics: state.opticsEnabled,
      light: state.lightEnabled,
      waves: state.wavesEnabled,
      glass: state.glassEnabled,
      pixelate: state.pixelateEnabled,
      dither: state.ditherEnabled,
      halftone: state.halftoneEnabled,
      plaid: state.plaidEnabled,
      retro: state.grScanlinesEnabled || state.grCrtCurveEnabled || state.grPhosphorEnabled || state.grGlitchEnabled || state.grVignetteEnabled || state.grVhsEnabled || state.grPixelSortEnabled,
      edge: state.grEdgeEnabled || state.grContourEnabled || state.grCrosshatchEnabled || state.grThresholdEnabled,
      grain: state.grainEnabled,
    };
    document.querySelectorAll(".prop-accordion").forEach((sec) => {
      sec.classList.toggle("is-enabled", !!map[sec.dataset.prop]);
    });
  }

  // ============================================================
  // Control Bindings (Two-Way Slider <-> Boxed Numeric Input)
  // ============================================================
  const SLIDER_BINDINGS = [
    ["colsRange", "cols", true],
    ["cellRatioRange", "cellRatio", false],
    ["bloomRange", "bloom", true],
    ["contrastRange", "contrast", false],
    ["brightnessRange", "brightness", false],
    ["thresholdRange", "threshold", false],
    ["imgScaleRange", "imgScale", false],
    ["imgPosXRange", "imgPosX", false],
    ["imgPosYRange", "imgPosY", false],
    ["imgBlurRange", "imgBlur", false],
    ["imgBrightnessRange", "imgBrightness", false],
    ["imgContrastRange", "imgContrast", false],
    ["imgSaturationRange", "imgSaturation", false],
    ["imgExposureRange", "imgExposure", false],
    ["gradOpacityRange", "gradOpacity", false],
    ["gradWarpRange", "gradWarp", false],
    ["gradFlowRange", "gradFlow", false],
    ["gradScaleRange", "gradScale", false],
    ["gradAngleRange", "gradAngle", true],
    ["patternColsRange", "patternCols", true],
    ["patternRowsRange", "patternRows", true],
    ["patternGapRange", "patternGap", true],
    ["patternRadiusRange", "patternRadius", true],
    ["opticsSoftnessRange", "opticsSoftness", false],
    ["opticsAberrationRange", "opticsAberration", false],
    ["glassAmountRange", "glassAmount", false],
    ["glassStripsRange", "glassStrips", true],
    ["glassShadowsRange", "glassShadows", false],
    ["glassHighlightsRange", "glassHighlights", false],
    ["lightIntensityRange", "lightIntensity", false],
    ["lightRadiusRange", "lightRadius", false],
    ["lightSourceXRange", "lightSourceX", false],
    ["lightSourceYRange", "lightSourceY", false],
    ["wavesDisplaceRange", "wavesDisplace", false],
    ["wavesFreqRange", "wavesFrequency", false],
    ["wavesSharpRange", "wavesSharpness", false],
    ["wavesPhaseRange", "wavesPhase", false],
    ["wavesFalloffRange", "wavesFalloff", false],
    ["pixelateSizeRange", "pixelateSize", true],
    ["ditherLevelsRange", "ditherLevels", true],
    ["ditherPatRange", "ditherPatternSize", true],
    ["ditherStrengthRange", "ditherStrength", false],
    ["halftoneCellRange", "halftoneCellSize", true],
    ["halftoneDotRange", "halftoneDotScale", false],
    ["plaidColRange", "plaidColSize", true],
    ["plaidRowRange", "plaidRowSize", true],
    ["plaidBandRange", "plaidBandWidth", false],
    ["plaidAngleRange", "plaidAngle", true],
    ["grainAmountRange", "grainAmount", false],
    ["grainSizeRange", "grainSize", false],
    ["grHueRange", "grHue", true],
    ["grGammaRange", "grGamma", false],
    ["grSharpnessRange", "grSharpness", false],
    ["grScanlinesOpacityRange", "grScanlinesOpacity", false],
    ["grScanlinesSpacingRange", "grScanlinesSpacing", true],
    ["grCrtCurveRange", "grCrtCurveAmount", false],
    ["grPhosphorStrengthRange", "grPhosphorStrength", false],
    ["grGlitchRange", "grGlitchAmount", false],
    ["grVignetteRange", "grVignetteIntensity", false],
    ["grVhsDistortionRange", "grVhsDistortion", false],
    ["grVhsBleedRange", "grVhsBleed", false],
    ["grVhsNoiseRange", "grVhsNoise", false],
    ["grVhsTrackingRange", "grVhsTracking", false],
    ["grPixelSortThreshRange", "grPixelSortThreshold", false],
    ["grPixelSortStrengthRange", "grPixelSortStrength", false],
    ["grEdgeThreshRange", "grEdgeThreshold", false],
    ["grEdgeMixRange", "grEdgeMix", false],
    ["grContourLevelsRange", "grContourLevels", true],
    ["grCrosshatchSpacingRange", "grCrosshatchSpacing", true],
    ["grCrosshatchWeightRange", "grCrosshatchWeight", false],
    ["grThresholdPointRange", "grThresholdPoint", false],
  ];

  const TOGGLE_BINDINGS = [
    ["mediaEnabledToggle", "mediaEnabled"],
    ["asciiEnabledToggle", "asciiEnabled"],
    ["ditherCheck", "dither"],
    ["vignetteCheck", "vignette"],
    ["invertCheck", "invert"],
    ["pureBlackCheck", "pureBlack"],
    ["gradEnabledToggle", "gradEnabled"],
    ["patternEnabledToggle", "patternEnabled"],
    ["opticsEnabledToggle", "opticsEnabled"],
    ["lightEnabledToggle", "lightEnabled"],
    ["wavesEnabledToggle", "wavesEnabled"],
    ["glassEnabledToggle", "glassEnabled"],
    ["pixelateEnabledToggle", "pixelateEnabled"],
    ["ditherEnabledToggle", "ditherEnabled"],
    ["halftoneEnabledToggle", "halftoneEnabled"],
    ["halftoneStaggerCheck", "halftoneStagger"],
    ["plaidEnabledToggle", "plaidEnabled"],
    ["grainEnabledToggle", "grainEnabled"],
    ["grScanlinesToggle", "grScanlinesEnabled"],
    ["grCrtCurveToggle", "grCrtCurveEnabled"],
    ["grPhosphorToggle", "grPhosphorEnabled"],
    ["grGlitchToggle", "grGlitchEnabled"],
    ["grVignetteToggle", "grVignetteEnabled"],
    ["grVhsToggle", "grVhsEnabled"],
    ["grPixelSortToggle", "grPixelSortEnabled"],
    ["grPixelSortReverseCheck", "grPixelSortReverse"],
    ["grEdgeToggle", "grEdgeEnabled"],
    ["grContourToggle", "grContourEnabled"],
    ["grCrosshatchToggle", "grCrosshatchEnabled"],
    ["grThresholdToggle", "grThresholdEnabled"],
  ];

  const SELECT_BINDINGS = [
    ["paletteSelect", "palette", false],
    ["asciiStyleSelect", "asciiStyle", false],
    ["rampSelect", "ramp", false],
    ["fpsSelect", "fps", true],
    ["asciiBgSelect", "asciiBg", false],
    ["imgFilterSelect", "imgFilter", false],
    ["gradShapeSelect", "gradShape", false],
    ["gradBlendSelect", "gradBlend", false],
    ["patternLayoutSelect", "patternLayout", false],
    ["glassModeSelect", "glassMode", false],
    ["lightModeSelect", "lightMode", false],
    ["ditherAlgoSelect", "ditherAlgo", false],
    ["ditherPaletteSelect", "ditherPalette", false],
    ["ditherMatrixSelect", "ditherMatrix", true],
    ["ditherQuantizeSelect", "ditherQuantize", false],
    ["halftoneStyleSelect", "halftoneStyle", false],
    ["halftoneColorSelect", "halftoneColor", false],
    ["plaidBlendSelect", "plaidBlend", false],
    ["plaidColorSelect", "plaidColor", false],
    ["grColorModeSelect", "grColorMode", false],
    ["grPhosphorColorSelect", "grPhosphorColor", false],
    ["grPixelSortDirSelect", "grPixelSortDir", false],
    ["grEdgeMethodSelect", "grEdgeMethod", false],
    ["grEdgeColorSelect", "grEdgeColor", false],
    ["grContourFillSelect", "grContourFill", false],
  ];

  const COLOR_BINDINGS = [
    ["gradColor1", "gradColor1"],
    ["gradColor2", "gradColor2"],
    ["gradColor3", "gradColor3"],
    ["gradColor4", "gradColor4"],
    ["patternGapColor", "patternGapColor"],
    ["halftonePaperColor", "halftonePaperColor"],
    ["grThresholdFg", "grThresholdFg"],
    ["grThresholdBg", "grThresholdBg"],
  ];

  function formatNumDisplay(val, isInt) {
    if (isInt) return String(Math.round(val));
    const abs = Math.abs(val);
    if (abs === 0) return "0";
    return Number(val.toFixed(3)).toString();
  }

  function updateGradientPreviewBar() {
    const bar = $("gradBarPreview");
    if (bar) {
      bar.style.background =
        "linear-gradient(90deg, " +
        state.gradColor1 + ", " +
        state.gradColor2 + ", " +
        state.gradColor3 + ", " +
        state.gradColor4 + ")";
    }
    for (let i = 1; i <= 4; i++) {
      const hexEl = $("gradHex" + i);
      if (hexEl) hexEl.textContent = (state["gradColor" + i] || "#000000").toUpperCase();
    }
  }

  function syncAllInputsFromState() {
    for (const [id, key, isInt] of SLIDER_BINDINGS) {
      const range = $(id);
      const num = $(id + "Num");
      const val = state[key];
      if (range && val !== undefined) range.value = String(val);
      if (num && val !== undefined) num.value = formatNumDisplay(val, isInt);
    }
    for (const [id, key] of TOGGLE_BINDINGS) {
      const el = $(id);
      if (el) el.checked = !!state[key];
    }
    for (const [id, key] of SELECT_BINDINGS) {
      const el = $(id);
      if (el && state[key] !== undefined) el.value = String(state[key]);
    }
    for (const [id, key] of COLOR_BINDINGS) {
      const el = $(id);
      if (el && state[key]) el.value = state[key];
    }
    const gp = $("gradPresetSelect");
    if (gp) gp.value = state.gradPreset || "leo-cyan";
    const cr = $("customRampInput");
    if (cr) cr.value = state.customRamp || " .:-=+*#%@";
    const crRow = $("customRampRow");
    if (crRow) crRow.style.display = state.ramp === "custom" ? "" : "none";
    if (btnSpeedCycle) btnSpeedCycle.textContent = state.speed.toFixed(1) + "×";

    updateGradientPreviewBar();
    syncAspectButtons();
    updateEffectSwatchStates();
    updatePropActiveDots();
  }

  function bindAllControls() {
    for (const [id, key, isInt] of SLIDER_BINDINGS) {
      const range = $(id);
      const num = $(id + "Num");
      if (!range) continue;

      range.addEventListener("pointerdown", () => pushHistory());
      range.addEventListener("input", () => {
        const val = isInt ? parseInt(range.value, 10) : parseFloat(range.value);
        if (!Number.isFinite(val)) return;
        state[key] = val;
        if (num) num.value = formatNumDisplay(val, isInt);
        if (key === "cols") updateCanvasDimensions();
        renderFrame();
        updateEffectSwatchStates();
        schedulePersist();
      });

      if (num) {
        num.addEventListener("change", () => {
          const parsed = isInt ? parseInt(num.value, 10) : parseFloat(num.value);
          if (!Number.isFinite(parsed)) {
            num.value = formatNumDisplay(state[key], isInt);
            return;
          }
          const min = parseFloat(range.min);
          const max = parseFloat(range.max);
          const clamped = Math.max(min, Math.min(max, parsed));
          pushHistory();
          state[key] = isInt ? Math.round(clamped) : clamped;
          range.value = String(state[key]);
          num.value = formatNumDisplay(state[key], isInt);
          if (key === "cols") updateCanvasDimensions();
          renderFrame();
          updateEffectSwatchStates();
          schedulePersist();
        });
      }
    }

    for (const [id, key] of TOGGLE_BINDINGS) {
      const el = $(id);
      if (!el) continue;
      el.addEventListener("change", () => {
        pushHistory();
        state[key] = el.checked;
        renderFrame();
        updateEffectSwatchStates();
        updatePropActiveDots();
        schedulePersist();
      });
    }

    for (const [id, key, isInt] of SELECT_BINDINGS) {
      const el = $(id);
      if (!el) continue;
      el.addEventListener("change", () => {
        pushHistory();
        state[key] = isInt ? parseInt(el.value, 10) : el.value;
        if (key === "ramp") {
          const crRow = $("customRampRow");
          if (crRow) crRow.style.display = state.ramp === "custom" ? "" : "none";
        }
        renderFrame();
        updateEffectSwatchStates();
        schedulePersist();
      });
    }

    for (const [id, key] of COLOR_BINDINGS) {
      const el = $(id);
      if (!el) continue;
      el.addEventListener("input", () => {
        state[key] = el.value;
        updateGradientPreviewBar();
        renderFrame();
        schedulePersist();
      });
    }

    $("gradPresetSelect").addEventListener("change", (e) => {
      const colors = GRAD_PRESETS[e.target.value];
      if (!colors) return;
      pushHistory();
      state.gradPreset = e.target.value;
      state.gradColor1 = colors[0];
      state.gradColor2 = colors[1];
      state.gradColor3 = colors[2];
      state.gradColor4 = colors[3];
      state.gradEnabled = true;
      syncAllInputsFromState();
      renderFrame();
      schedulePersist();
    });

    $("customRampInput").addEventListener("input", (e) => {
      state.customRamp = e.target.value || " .:-=+*#%@";
      renderFrame();
      schedulePersist();
    });

    // Accordion toggles
    document.querySelectorAll("[data-acc-toggle]").forEach((btn) => {
      btn.addEventListener("click", () => {
        btn.closest(".prop-accordion").classList.toggle("open");
      });
    });
  }

  // ============================================================
  // Inspiration Gallery (Curated Recipes)
  // ============================================================
  const INSPIRATION_RECIPES = [
    {
      title: "Leo Hero Cyan",
      desc: "Signature cyan/mint ASCII with bloom",
      bg: "radial-gradient(circle at 30% 30%, #1d6f67, #061116 70%)",
      glyph: ".:;i=+xvAX80#@",
      glyphColor: "#89ffe8",
      patch: { asciiEnabled: true, palette: "leo-mint", ramp: "leo-hero", asciiStyle: "characters", bloom: 110, grainEnabled: false, glassEnabled: false },
    },
    {
      title: "SC Vermilion Editorial",
      desc: "Simon256px vermilion #D84122 + subtle grain",
      bg: "radial-gradient(circle at 40% 35%, #8e2814, #0a0a0c 75%)",
      glyph: "01 // #D84122",
      glyphColor: "#e8532f",
      patch: { asciiEnabled: true, palette: "vermilion-sc", ramp: "leo-hero", asciiStyle: "characters", bloom: 95, grainEnabled: true, grainAmount: 0.1 },
    },
    {
      title: "Fluted Glass Aurora",
      desc: "Pryzm fluted glass over warped neon gradient",
      bg: "repeating-linear-gradient(90deg, rgba(168,85,247,0.85) 0 6px, rgba(56,189,248,0.85) 6px 12px, #09090b 12px 15px)",
      glyph: "FLUTED",
      glyphColor: "#ffffff",
      patch: { asciiEnabled: false, gradEnabled: true, gradPreset: "iridescent", gradColor1: "#14132b", gradColor2: "#6c3ce9", gradColor3: "#00d4ff", gradColor4: "#ff6bd6", gradOpacity: 0.85, glassEnabled: true, glassMode: "fluted", glassAmount: 0.6, glassStrips: 24, grainEnabled: true, grainAmount: 0.1 },
    },
    {
      title: "VT320 Amber CRT",
      desc: "Scanlines, curved phosphor monitor & vignette",
      bg: "repeating-linear-gradient(0deg, rgba(255,176,32,0.45) 0 1px, #120b03 1px 4px)",
      glyph: "VT320 >_",
      glyphColor: "#ffb020",
      patch: { asciiEnabled: true, palette: "leo-warm", ramp: "standard", grScanlinesEnabled: true, grScanlinesOpacity: 0.34, grCrtCurveEnabled: true, grCrtCurveAmount: 0.22, grPhosphorEnabled: true, grPhosphorColor: "amber", grVignetteEnabled: true },
    },
    {
      title: "GameBoy DMG-01",
      desc: "4-shade Atkinson dither matrix",
      bg: "linear-gradient(135deg, #0f380f, #306230, #8bac0f, #9bbc0f)",
      glyph: "▓▒░ DMG",
      glyphColor: "#9bbc0f",
      patch: { asciiEnabled: false, ditherEnabled: true, ditherAlgo: "atkinson", ditherPalette: "gameboy", ditherPatternSize: 2, ditherStrength: 1.0 },
    },
    {
      title: "Matrix Katakana",
      desc: "Dense Japanese terminal rain glyphs",
      bg: "linear-gradient(180deg, #031508, #0a3316)",
      glyph: "ｦｧｨｩｪ 01",
      glyphColor: "#33ff66",
      patch: { asciiEnabled: true, palette: "gameboy", ramp: "matrix", asciiStyle: "characters", bloom: 120, grScanlinesEnabled: true, grScanlinesOpacity: 0.22 },
    },
    {
      title: "VHS Tracking Tape",
      desc: "Analog chroma bleed, noise & scanlines",
      bg: "linear-gradient(135deg, #1b0f26, #312e81, #be185d)",
      glyph: "PLAY ▸ VHS",
      glyphColor: "#f4f4f6",
      patch: { asciiEnabled: false, grVhsEnabled: true, grVhsDistortion: 0.5, grVhsBleed: 0.6, grScanlinesEnabled: true, grScanlinesOpacity: 0.24 },
    },
    {
      title: "Risograph Print",
      desc: "Floyd-Steinberg print ink + film grain",
      bg: "linear-gradient(135deg, #0d1b2a, #ff48b0, #0078bf, #ffe800)",
      glyph: "RISO",
      glyphColor: "#f7f3e9",
      patch: { asciiEnabled: false, ditherEnabled: true, ditherAlgo: "floyd-steinberg", ditherPalette: "risograph", ditherPatternSize: 2, ditherStrength: 0.95, grainEnabled: true, grainAmount: 0.14 },
    },
    {
      title: "Braille Micro-Art",
      desc: "High-density monochrome Braille characters",
      bg: "#0c0c0e",
      glyph: "⣿⣷⣤⣀",
      glyphColor: "#f4f4f6",
      patch: { asciiEnabled: true, palette: "mono-white", ramp: "braille", cols: 160, bloom: 40 },
    },
    {
      title: "Pixel Sort Glitch",
      desc: "Horizontal luminance streak sorting",
      bg: "linear-gradient(90deg, #09090b, #38bdf8, #f472b6, #ffffff)",
      glyph: "SORT //",
      glyphColor: "#09090b",
      patch: { asciiEnabled: false, grPixelSortEnabled: true, grPixelSortDir: "horizontal", grPixelSortThreshold: 0.32, grPixelSortStrength: 0.85 },
    },
    {
      title: "Sobel Vermilion Ink",
      desc: "Crisp edge detection in vermilion ink",
      bg: "#0a0a0c",
      glyph: "SOBEL",
      glyphColor: "#d84122",
      patch: { asciiEnabled: false, grEdgeEnabled: true, grEdgeMethod: "sobel", grEdgeColor: "accent", grEdgeMix: 0.92 },
    },
    {
      title: "Caustics & Frosted Optics",
      desc: "Refracted water caustics + aberration",
      bg: "radial-gradient(circle at 60% 40%, #67e8f9, #1e3a8a 60%, #09090b)",
      glyph: "OPTICS",
      glyphColor: "#e0f2fe",
      patch: { asciiEnabled: false, lightEnabled: true, lightMode: "caustics", lightIntensity: 0.7, glassEnabled: true, glassMode: "frosted", glassAmount: 0.45, opticsEnabled: true, opticsAberration: 0.4 },
    },
    {
      title: "Halftone Newspaper",
      desc: "Classic dotted halftone print screen",
      bg: "radial-gradient(circle, #e8e4da 2.5px, #141414 2.6px) 0 0 / 8px 8px",
      glyph: "HALFTONE",
      glyphColor: "#e8e4da",
      patch: { asciiEnabled: false, halftoneEnabled: true, halftoneStyle: "dots", halftoneCellSize: 14, halftoneDotScale: 0.9 },
    },
    {
      title: "Neon Plaid",
      desc: "Woven luminous screen bands",
      bg: "repeating-linear-gradient(90deg, rgba(216,65,34,0.5) 0 4px, transparent 4px 10px), repeating-linear-gradient(0deg, rgba(56,189,248,0.5) 0 4px, #0b0b0d 4px 10px)",
      glyph: "PLAID",
      glyphColor: "#ffffff",
      patch: { asciiEnabled: false, plaidEnabled: true, plaidBlend: "screen", plaidBandWidth: 0.48 },
    },
  ];

  function buildInspirationGallery() {
    const grid = $("inspirationGrid");
    grid.innerHTML = "";
    for (const rec of INSPIRATION_RECIPES) {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "recipe-card";
      card.innerHTML =
        '<div class="recipe-thumb" style="background:' + rec.bg + ';">' +
        '<span class="swatch-glyph" style="font-size:13px;color:' + rec.glyphColor + ';">' + rec.glyph + '</span>' +
        '</div>' +
        '<div class="recipe-card-body">' +
        '<div class="recipe-card-title">' + rec.title + '</div>' +
        '<div class="recipe-card-desc">' + rec.desc + '</div>' +
        '</div>';
      card.addEventListener("click", () => {
        pushHistory();
        state = { ...DEFAULTS, aspect: state.aspect, ...rec.patch };
        syncAllInputsFromState();
        updateCanvasDimensions();
        setView("studio");
        renderFrame();
        schedulePersist();
        showStatus("Applied " + rec.title);
      });
      grid.appendChild(card);
    }
  }

  // ============================================================
  // Randomize Look
  // ============================================================
  function randomizeLook() {
    pushHistory();
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    const gradKeys = Object.keys(GRAD_PRESETS);
    const palKeys = ["leo-mint", "vermilion-sc", "original-rgb", "mono-white", "cyberpunk", "risograph", "pryzm-aurora", "gameboy"];
    const rampKeys = ["leo-hero", "standard", "braille", "matrix", "blocks"];

    state = { ...DEFAULTS, aspect: state.aspect };
    const useAscii = Math.random() > 0.35;
    state.asciiEnabled = useAscii;
    if (useAscii) {
      state.palette = pick(palKeys);
      state.ramp = pick(rampKeys);
      state.cols = Math.round(90 + Math.random() * 90);
      state.bloom = Math.round(50 + Math.random() * 110);
    }
    if (Math.random() > 0.4 || mediaType === "gradient") {
      const gp = pick(gradKeys);
      const colors = GRAD_PRESETS[gp];
      state.gradEnabled = true;
      state.gradPreset = gp;
      state.gradColor1 = colors[0];
      state.gradColor2 = colors[1];
      state.gradColor3 = colors[2];
      state.gradColor4 = colors[3];
      state.gradShape = pick(["warped", "linear", "radial", "mesh"]);
      state.gradOpacity = mediaType === "gradient" ? 1.0 : Number((0.35 + Math.random() * 0.45).toFixed(2));
    }
    if (Math.random() > 0.55) {
      state.glassEnabled = true;
      state.glassMode = pick(["fluted", "frosted", "ripple", "mosaic"]);
      state.glassAmount = Number((0.35 + Math.random() * 0.45).toFixed(2));
    }
    if (Math.random() > 0.65) {
      state.lightEnabled = true;
      state.lightMode = pick(["glow", "caustics", "iridescence", "rays"]);
    }
    if (Math.random() > 0.6) {
      state.grainEnabled = true;
      state.grainAmount = Number((0.08 + Math.random() * 0.14).toFixed(2));
    }

    syncAllInputsFromState();
    updateCanvasDimensions();
    renderFrame();
    schedulePersist();
    showStatus("Randomized look");
  }

  // ============================================================
  // Export Pipeline (PNG, SVG, TXT, HTML, WebM, Copy ASCII, JSON)
  // ============================================================
  function downloadBlob(blob, filename) {
    const a = document.createElement("a");
    const url = URL.createObjectURL(blob);
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  function baseName() {
    return (activeWorkTitle || mediaName || "simon256px-ascii").replace(/.[^.]+$/, "").replace(/[^a-zA-Z0-9_-]+/g, "-");
  }

  function getExportWidth() {
    const v = exportResSelect ? exportResSelect.value : "hd";
    if (v === "preview") return 720;
    if (v === "fhd") return 1920;
    if (v === "2k") return 2560;
    return 1280;
  }

  function exportPng() {
    if (!mediaType) return;
    const { w, h } = computeCanvasSize(getExportWidth());
    const off = document.createElement("canvas");
    off.width = w;
    off.height = h;
    const octx = off.getContext("2d");
    engine.render(octx, w, h, getCurrentSourceDrawable(), mediaWidth, mediaHeight, state, animTimeSec);
    off.toBlob((blob) => {
      if (blob) {
        downloadBlob(blob, baseName() + "-" + w + "x" + h + ".png");
        showStatus("Exported PNG (" + w + "×" + h + ")");
      }
    }, "image/png");
  }

  function exportSvg() {
    if (!mediaType) return;
    const { w, h } = computeCanvasSize(getExportWidth());
    const svg = engine.buildAsciiSvg(w, h, getCurrentSourceDrawable(), mediaWidth, mediaHeight, state, animTimeSec);
    downloadBlob(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), baseName() + ".svg");
    showStatus("Exported SVG");
  }

  function exportTxt() {
    if (!lastAsciiLines.length) {
      showStatus("Enable ASCII to export TXT");
      return;
    }
    downloadBlob(new Blob([lastAsciiLines.join("\n")], { type: "text/plain;charset=utf-8" }), baseName() + ".txt");
    showStatus("Exported TXT");
  }

  async function copyAsciiText() {
    if (!lastAsciiLines.length) {
      showStatus("Enable ASCII to copy text");
      return;
    }
    try {
      await navigator.clipboard.writeText(lastAsciiLines.join("\n"));
      showStatus("Copied ASCII text");
    } catch (_) {
      showStatus("Clipboard unavailable");
    }
  }

  function exportHtml() {
    if (!mediaType) return;
    const dataUrl = canvas.toDataURL("image/png");
    const asciiText = lastAsciiLines.length
      ? lastAsciiLines.join("\n").replace(/&/g, "&amp;").replace(/</g, "&lt;")
      : "";
    const doc =
      '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>' + baseName() +
      '</title><style>body{margin:0;background:#000;color:#e9e9e4;display:grid;place-items:center;min-height:100vh;font-family:monospace}img{max-width:96vw;max-height:90vh;border-radius:10px}pre{font-size:9px;line-height:1;display:none}</style></head><body><img src="' +
      dataUrl + '" alt="Simon256px ASCII Art"><pre>' + asciiText + "</pre></body></html>";
    downloadBlob(new Blob([doc], { type: "text/html;charset=utf-8" }), baseName() + ".html");
    showStatus("Exported HTML");
  }

  async function exportWebm() {
    if (!mediaType || isRecording) return;
    if (typeof MediaRecorder === "undefined") {
      showStatus("MediaRecorder unavailable");
      return;
    }
    isRecording = true;
    const fps = state.fps || 24;
    const durSec = parseInt(exportDurationSelect ? exportDurationSelect.value : "6", 10) || 6;
    const { w, h } = computeCanvasSize(Math.min(1280, getExportWidth()));
    const recCanvas = document.createElement("canvas");
    recCanvas.width = w;
    recCanvas.height = h;
    const rctx = recCanvas.getContext("2d");

    const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9"
      : "video/webm";
    const stream = recCanvas.captureStream(fps);
    const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6_000_000 });
    const chunks = [];
    recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };

    const done = new Promise((resolve) => { recorder.onstop = resolve; });
    recorder.start();
    showStatus("Recording " + durSec + "s WebM…", true);

    const totalFrames = Math.max(1, Math.round(durSec * fps));
    const startT = animTimeSec;
    for (let i = 0; i < totalFrames; i++) {
      const t = startT + (i / fps) * state.speed;
      engine.render(rctx, w, h, getCurrentSourceDrawable(), mediaWidth, mediaHeight, state, t);
      await new Promise((r) => setTimeout(r, Math.max(8, Math.round(1000 / fps))));
    }
    recorder.stop();
    await done;
    isRecording = false;
    downloadBlob(new Blob(chunks, { type: "video/webm" }), baseName() + ".webm");
    showStatus("Exported WebM (" + durSec + "s)");
  }

  async function copyPresetJson() {
    const payload = JSON.stringify({ app: "Simon256px ASCII Art", version: 4, settings: state }, null, 2);
    try {
      await navigator.clipboard.writeText(payload);
      showStatus("Preset JSON copied");
    } catch (_) {
      downloadBlob(new Blob([payload], { type: "application/json" }), baseName() + "-preset.json");
      showStatus("Downloaded Preset JSON");
    }
  }

  async function importPresetJsonFile(file) {
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const settings = parsed && parsed.settings ? parsed.settings : parsed;
      if (!settings || typeof settings !== "object") throw new Error("Invalid JSON");
      pushHistory();
      state = { ...DEFAULTS, ...settings };
      syncAllInputsFromState();
      updateCanvasDimensions();
      setView("studio");
      renderFrame();
      schedulePersist();
      showStatus("Imported preset JSON");
    } catch (_) {
      showStatus("Invalid preset JSON");
    }
  }

  // ============================================================
  // My Work (IndexedDB via WorksStore)
  // ============================================================
  let modalMode = "save"; // "save" | "rename"
  let modalTargetWorkId = null;

  function openWorkModal(title, initialValue, mode, targetId = null) {
    modalMode = mode;
    modalTargetWorkId = targetId;
    $("workModalTitle").textContent = title;
    const inp = $("workTitleInput");
    inp.value = initialValue || "";
    $("btnModalSaveCopy").style.display = mode === "save" && activeWorkId ? "" : "none";
    $("workModal").classList.remove("hidden");
    setTimeout(() => { inp.focus(); inp.select(); }, 30);
  }

  function closeWorkModal() {
    $("workModal").classList.add("hidden");
  }

  function buildThumbnailDataUrl() {
    const tw = 420;
    const ratio = canvas.width && canvas.height ? canvas.height / canvas.width : 0.625;
    const th = Math.max(120, Math.round(tw * ratio));
    const thumb = document.createElement("canvas");
    thumb.width = tw;
    thumb.height = th;
    thumb.getContext("2d").drawImage(canvas, 0, 0, tw, th);
    return thumb.toDataURL("image/jpeg", 0.82);
  }

  async function persistWorkToDb(title, asNew = false) {
    if (!window.WorksStore) {
      showStatus("Storage unavailable");
      return;
    }
    const saved = await window.WorksStore.saveWork({
      id: asNew ? null : activeWorkId,
      title: title || activeWorkTitle || mediaName || "Untitled look",
      mediaType: mediaType || "gradient",
      mediaName: mediaName || "Gradient",
      mediaBlob: currentMediaBlob || null,
      mediaSamplePath: currentSamplePath || null,
      thumbnailDataUrl: buildThumbnailDataUrl(),
      settings: state,
      createdAt: asNew ? null : activeWorkCreatedAt,
    });
    activeWorkId = saved.id;
    activeWorkTitle = saved.title;
    activeWorkCreatedAt = saved.createdAt;
    flushPersistNow();
    await updateWorksCountBadge();
    if (currentView === "my-work") await refreshGallery();
    showStatus("Saved '" + saved.title + "'");
  }

  async function updateWorksCountBadge() {
    if (!window.WorksStore) return;
    const all = await window.WorksStore.listWorks().catch(() => []);
    const badge = $("worksCountBadge");
    if (badge) badge.textContent = String(all.length);
  }

  async function openSavedWork(work) {
    if (!work) return;
    suppressPersist = true;
    activeWorkId = work.id;
    activeWorkTitle = work.title || "Untitled";
    activeWorkCreatedAt = work.createdAt || null;
    state = { ...DEFAULTS, ...(work.settings || {}) };

    try {
      if (work.mediaType === "gradient") {
        startGradientMode(true);
      } else if (work.mediaBlob) {
        if (work.mediaType === "gif") {
          const buf = await work.mediaBlob.arrayBuffer();
          await loadGifFromBuffer(buf, work.mediaName, work.mediaBlob, true);
        } else if (work.mediaType === "video") {
          const url = URL.createObjectURL(work.mediaBlob);
          await loadVideoFromUrl(url, work.mediaName, true, work.mediaBlob, true);
        } else {
          const url = URL.createObjectURL(work.mediaBlob);
          await loadImageFromUrl(url, work.mediaName, true, work.mediaBlob, true);
        }
      } else if (work.mediaSamplePath) {
        if (work.mediaType === "video") {
          await loadVideoFromUrl(work.mediaSamplePath, work.mediaName, false, null, true);
        } else {
          await loadImageFromUrl(work.mediaSamplePath, work.mediaName, false, null, true);
        }
      } else {
        startGradientMode(true);
      }
    } catch (_) {
      startGradientMode(true);
    }

    syncAllInputsFromState();
    updateCanvasDimensions();
    setView("studio");
    renderFrame();
    suppressPersist = false;
    flushPersistNow();
    showStatus("Opened '" + activeWorkTitle + "'");
  }

  function formatShortDate(ts) {
    if (!ts) return "";
    try {
      return new Intl.DateTimeFormat("fr-FR", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" }).format(new Date(ts));
    } catch (_) {
      return "";
    }
  }

  async function refreshGallery() {
    if (!window.WorksStore) return;
    const all = await window.WorksStore.listWorks().catch(() => []);
    const filtered = galleryFilter === "all" ? all : all.filter((w) => w.mediaType === galleryFilter);
    const grid = $("worksGrid");
    const empty = $("worksEmpty");
    $("myWorkSubtitle").textContent = all.length + " saved creation" + (all.length === 1 ? "" : "s") + " in browser IndexedDB";
    grid.innerHTML = "";

    if (!filtered.length) {
      empty.classList.remove("hidden");
      return;
    }
    empty.classList.add("hidden");

    for (const work of filtered) {
      const card = document.createElement("div");
      card.className = "work-card";
      card.innerHTML =
        '<div class="work-thumb">' +
        (work.thumbnailDataUrl ? '<img src="' + work.thumbnailDataUrl + '" alt="" />' : "") +
        '<span class="work-type-pill">' + (work.mediaType || "look") + '</span>' +
        '</div>' +
        '<div class="work-card-body">' +
        '<div class="work-card-title" title="' + (work.title || "Untitled").replace(/"/g, "&quot;") + '">' + (work.title || "Untitled") + '</div>' +
        '<div class="work-card-meta">' + formatShortDate(work.updatedAt || work.createdAt) + '</div>' +
        '<div class="work-card-actions">' +
        '<button type="button" class="work-action-btn primary" data-act="open">Open</button>' +
        '<button type="button" class="work-action-btn" data-act="rename">Rename</button>' +
        '<button type="button" class="work-action-btn" data-act="dup" title="Duplicate">Copy</button>' +
        '<button type="button" class="work-action-btn" data-act="json" title="Export settings JSON">JSON</button>' +
        '<button type="button" class="work-action-btn danger" data-act="del" title="Delete">×</button>' +
        '</div></div>';

      card.querySelector('[data-act="open"]').addEventListener("click", () => openSavedWork(work));
      card.querySelector(".work-thumb").addEventListener("click", () => openSavedWork(work));
      card.querySelector('[data-act="rename"]').addEventListener("click", () => {
        openWorkModal("Rename creation", work.title, "rename", work.id);
      });
      card.querySelector('[data-act="dup"]').addEventListener("click", async () => {
        await window.WorksStore.saveWork({ ...work, id: null, title: (work.title || "Untitled") + " (copy)", createdAt: null });
        await updateWorksCountBadge();
        await refreshGallery();
        showStatus("Duplicated work");
      });
      card.querySelector('[data-act="json"]').addEventListener("click", () => {
        const blob = new Blob([JSON.stringify({ app: "Simon256px ASCII Art", title: work.title, settings: work.settings }, null, 2)], { type: "application/json" });
        downloadBlob(blob, (work.title || "preset").replace(/[^a-zA-Z0-9_-]+/g, "-") + ".json");
      });
      card.querySelector('[data-act="del"]').addEventListener("click", async () => {
        await window.WorksStore.deleteWork(work.id);
        if (activeWorkId === work.id) { activeWorkId = null; activeWorkTitle = ""; }
        await updateWorksCountBadge();
        await refreshGallery();
        showStatus("Deleted creation");
      });

      grid.appendChild(card);
    }
  }

  // ============================================================
  // Navigation & View Switching
  // ============================================================
  function setView(view, navOverride = null) {
    currentView = view;
    $("studioCanvasView").classList.toggle("hidden", view !== "studio");
    $("inspirationView").classList.toggle("hidden", view !== "inspiration");
    $("myWorkView").classList.toggle("hidden", view !== "my-work");

    const activeNav = navOverride || view;
    document.querySelectorAll(".nav-item[data-nav]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.nav === activeNav);
    });

    if (view === "my-work") {
      refreshGallery();
    }
  }

  function setExportDrawerOpen(open) {
    exportDrawer.classList.toggle("open", open);
    $("btnToggleExport").classList.toggle("active", open);
  }

  // ============================================================
  // Event Listeners
  // ============================================================
  function wireUI() {
    // Left Nav
    document.querySelectorAll(".nav-item[data-nav]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nav = btn.dataset.nav;
        if (nav === "studio") {
          setView("studio", "studio");
        } else if (nav === "ascii-lab") {
          setView("studio", "ascii-lab");
          if (!state.asciiEnabled) {
            pushHistory();
            state.asciiEnabled = true;
            syncAllInputsFromState();
            renderFrame();
            schedulePersist();
          }
          openPropAccordion("ascii", true);
          openPropAccordion("retro", false);
          const asciiFx = document.querySelector('.fx-group[data-fx-group="ascii"]');
          if (asciiFx) asciiFx.scrollIntoView({ behavior: "smooth", block: "start" });
        } else if (nav === "inspiration") {
          setView("inspiration", "inspiration");
        } else if (nav === "my-work") {
          setView("my-work", "my-work");
        }
      });
    });

    $("btnCollapseNav").addEventListener("click", () => {
      $("navRail").classList.toggle("collapsed");
    });

    $("btnInspoBack").addEventListener("click", () => setView("studio", "studio"));

    // Toolbar
    $("btnRandomize").addEventListener("click", randomizeLook);
    $("btnReset").addEventListener("click", () => {
      pushHistory();
      state = { ...DEFAULTS };
      if (mediaType === "gradient") {
        state.gradEnabled = true;
        state.mediaEnabled = false;
        state.gradOpacity = 1.0;
      }
      syncAllInputsFromState();
      updateCanvasDimensions();
      renderFrame();
      flushPersistNow();
      showStatus("Settings reset");
    });

    btnAnimate.addEventListener("click", () => setAnimateEffects(!animateEffects));

    btnSpeedCycle.addEventListener("click", () => {
      const idx = SPEEDS.findIndex((s) => Math.abs(s - state.speed) < 0.05);
      state.speed = SPEEDS[(idx + 1) % SPEEDS.length];
      btnSpeedCycle.textContent = state.speed.toFixed(1) + "×";
      if (videoEl) videoEl.playbackRate = state.speed;
      schedulePersist();
    });

    $("btnAddMedia").addEventListener("click", () => fileInput.click());
    $("btnEmptyUpload").addEventListener("click", () => fileInput.click());
    $("btnEmptyGradient").addEventListener("click", () => startGradientMode(false));
    $("btnClearMedia").addEventListener("click", () => {
      startGradientMode(false);
      showStatus("Switched to Gradient mode");
    });

    fileInput.addEventListener("change", () => {
      if (fileInput.files && fileInput.files[0]) handleFile(fileInput.files[0]);
      fileInput.value = "";
    });

    // Quick sample buttons in Props > Image / Media
    $("btnSampleImage").addEventListener("click", () => {
      loadImageFromUrl("./samples/test.png", "test.png", false, null, true)
        .then(() => showStatus("Loaded test image"))
        .catch(() => showStatus("Sample image missing"));
    });
    $("btnSampleVideo").addEventListener("click", () => {
      loadVideoFromUrl("./samples/test.mp4", "test.mp4", false, null, true)
        .then(() => showStatus("Loaded test video"))
        .catch(() => showStatus("Sample video missing"));
    });
    $("btnGradientMode").addEventListener("click", () => {
      startGradientMode(false);
      showStatus("Gradient mode");
    });

    // Drag & Drop anywhere on stage
    ["dragenter", "dragover"].forEach((ev) => {
      dropZone.addEventListener(ev, (e) => {
        e.preventDefault();
        dropZone.classList.add("drag-over");
      });
    });
    ["dragleave", "drop"].forEach((ev) => {
      dropZone.addEventListener(ev, (e) => {
        e.preventDefault();
        dropZone.classList.remove("drag-over");
      });
    });
    dropZone.addEventListener("drop", (e) => {
      const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (f) handleFile(f);
    });

    // Aspect ratio buttons (toolbar + export drawer)
    document.querySelectorAll("[data-aspect]").forEach((btn) => {
      btn.addEventListener("click", () => setAspect(btn.dataset.aspect));
    });
    document.querySelectorAll("[data-export-aspect]").forEach((btn) => {
      btn.addEventListener("click", () => setAspect(btn.dataset.exportAspect));
    });
    $("btnMoreRatios").addEventListener("click", () => setExportDrawerOpen(true));

    // Share / Save / Export
    $("btnShare").addEventListener("click", copyPresetJson);
    $("btnSaveWork").addEventListener("click", () => {
      openWorkModal("Save to My work", activeWorkTitle || mediaName || "Untitled look", "save");
    });
    $("btnToggleExport").addEventListener("click", () => {
      setExportDrawerOpen(!exportDrawer.classList.contains("open"));
    });
    $("btnCloseExport").addEventListener("click", () => setExportDrawerOpen(false));

    // Export actions
    $("btnExportPng").addEventListener("click", exportPng);
    $("btnExportSvg").addEventListener("click", exportSvg);
    $("btnCopyAscii").addEventListener("click", copyAsciiText);
    $("btnExportTxt").addEventListener("click", exportTxt);
    $("btnExportHtml").addEventListener("click", exportHtml);
    $("btnExportWebm").addEventListener("click", exportWebm);
    $("btnCopyJson").addEventListener("click", copyPresetJson);
    $("btnImportJson").addEventListener("click", () => importJsonInput.click());
    $("btnImportJsonGallery").addEventListener("click", () => importJsonInput.click());
    importJsonInput.addEventListener("change", () => {
      if (importJsonInput.files && importJsonInput.files[0]) importPresetJsonFile(importJsonInput.files[0]);
      importJsonInput.value = "";
    });

    // Media bar transport
    btnPlayPause.addEventListener("click", () => {
      if (mediaType === "image" || mediaType === "gradient") setAnimateEffects(!animateEffects);
      else setPlaying(!playing);
    });
    seekBar.addEventListener("input", () => {
      const ratio = parseInt(seekBar.value, 10) / 1000;
      if (mediaType === "video" && videoEl && Number.isFinite(videoEl.duration)) {
        videoEl.currentTime = ratio * videoEl.duration;
        renderFrame();
        updateTransportUI();
      } else if (mediaType === "gif" && gifData) {
        gifElapsedMs = ratio * gifData.totalMs;
        renderFrame();
        updateTransportUI();
      }
    });

    // Undo / Redo
    btnUndo.addEventListener("click", undo);
    btnRedo.addEventListener("click", redo);

    // My Work gallery filters & buttons
    document.querySelectorAll("#galleryFilters .filter-pill").forEach((pill) => {
      pill.addEventListener("click", () => {
        galleryFilter = pill.dataset.filter;
        document.querySelectorAll("#galleryFilters .filter-pill").forEach((p) => p.classList.toggle("active", p === pill));
        refreshGallery();
      });
    });
    $("btnNewWork").addEventListener("click", () => {
      activeWorkId = null;
      activeWorkTitle = "";
      activeWorkCreatedAt = null;
      setView("studio", "studio");
    });
    $("btnEmptySaveNow").addEventListener("click", () => {
      openWorkModal("Save to My work", mediaName || "Untitled look", "save");
    });

    // Modal
    $("btnModalCancel").addEventListener("click", closeWorkModal);
    $("workModal").addEventListener("click", (e) => { if (e.target === $("workModal")) closeWorkModal(); });
    $("btnModalConfirm").addEventListener("click", async () => {
      const title = $("workTitleInput").value.trim() || "Untitled look";
      closeWorkModal();
      if (modalMode === "rename" && modalTargetWorkId && window.WorksStore) {
        await window.WorksStore.renameWork(modalTargetWorkId, title);
        if (activeWorkId === modalTargetWorkId) activeWorkTitle = title;
        await refreshGallery();
        showStatus("Renamed to '" + title + "'");
      } else {
        await persistWorkToDb(title, false);
      }
    });
    $("btnModalSaveCopy").addEventListener("click", async () => {
      const title = $("workTitleInput").value.trim() || "Untitled look";
      closeWorkModal();
      await persistWorkToDb(title, true);
    });
    $("workTitleInput").addEventListener("keydown", (e) => {
      if (e.key === "Enter") $("btnModalConfirm").click();
      if (e.key === "Escape") closeWorkModal();
    });

    // Keyboard shortcuts
    window.addEventListener("keydown", (e) => {
      const tag = (e.target && e.target.tagName) || "";
      const typing = tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
        e.preventDefault();
        openWorkModal("Save to My work", activeWorkTitle || mediaName || "Untitled look", "save");
      } else if (!typing && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z" && !e.shiftKey) {
        e.preventDefault();
        undo();
      } else if (!typing && (e.ctrlKey || e.metaKey) && (e.key.toLowerCase() === "y" || (e.shiftKey && e.key.toLowerCase() === "z"))) {
        e.preventDefault();
        redo();
      } else if (e.key === "Escape") {
        closeWorkModal();
        setExportDrawerOpen(false);
      }
    });
  }

  // ============================================================
  // Init
  // ============================================================
  async function initStudio() {
    suppressPersist = true;
    buildEffectsPanel();
    buildInspirationGallery();
    bindAllControls();
    wireUI();

    const persisted = window.WorksStore ? window.WorksStore.loadPersistedSession() : null;
    if (persisted && persisted.state) {
      state = { ...DEFAULTS, ...persisted.state };
    }
    syncAllInputsFromState();
    requestAnimationFrame(loop);
    await updateWorksCountBadge();

    const params = new URLSearchParams(window.location.search);
    const sample = params.get("sample");
    const viewParam = params.get("view");

    if (sample === "1" || sample === "video") {
      await loadVideoFromUrl("./samples/test.mp4", "test.mp4", false, null, true).catch(() => startGradientMode(true));
    } else if (sample === "image") {
      await loadImageFromUrl("./samples/test.png", "test.png", false, null, true).catch(() => startGradientMode(true));
    } else if (sample === "gradient") {
      startGradientMode(true);
    } else if (persisted && persisted.activeWorkId && window.WorksStore) {
      const saved = await window.WorksStore.getWork(persisted.activeWorkId).catch(() => null);
      if (saved) {
        await openSavedWork({ ...saved, settings: { ...state } });
      } else {
        await loadImageFromUrl("./samples/test.png", "test.png", false, null, true).catch(() => startGradientMode(true));
      }
    } else if (persisted && persisted.lastSource) {
      const ls = persisted.lastSource;
      if (ls.type === "gradient") startGradientMode(true);
      else if (ls.type === "video" && ls.path) await loadVideoFromUrl(ls.path, ls.name || "test.mp4", false, null, true).catch(() => startGradientMode(true));
      else if (ls.type === "image" && ls.path) await loadImageFromUrl(ls.path, ls.name || "test.png", false, null, true).catch(() => startGradientMode(true));
      else await loadImageFromUrl("./samples/test.png", "test.png", false, null, true).catch(() => startGradientMode(true));
    } else {
      // Fresh start: load sample image so stage is immediately alive
      await loadImageFromUrl("./samples/test.png", "test.png", false, null, true).catch(() => startGradientMode(true));
    }

    if (viewParam === "gallery" || viewParam === "my-work") {
      setView("my-work", "my-work");
    } else if (viewParam === "inspiration") {
      setView("inspiration", "inspiration");
    }

    suppressPersist = false;
  }

  initStudio();
})();
