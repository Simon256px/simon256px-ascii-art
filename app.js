/**
 * ASCII & Pryzm Studio — Controller
 * Supports static images (.png, .jpg, .webp, .bmp, .avif, .svg), videos (.mp4, .webm, .mov),
 * animated GIFs (.gif), and Pryzm Gradient-only mode, powered by PryzmEngine (leo-code-art + Pryzm).
 */
(() => {
  const engine = window.PryzmEngine.createEngine();
  const GRAD_PRESETS = window.PryzmEngine.GRADIENT_PRESETS;

  const DEFAULTS = {
    // Stage
    aspect: "source",

    // ASCII (leo-code-art default)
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

    // Image / Media Layer (Pryzm)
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

    // Gradient Layer (Pryzm)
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

    // Pattern Layer (Pryzm)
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

    // Glass Distortion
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

    // Grainrad Preprocessing
    grColorMode: "color",
    grHue: 0,
    grGamma: 1.0,
    grSharpness: 0,

    // Grainrad CRT / Post-Processing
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

    // Grainrad VHS
    grVhsEnabled: false,
    grVhsDistortion: 0.45,
    grVhsBleed: 0.5,
    grVhsNoise: 0.28,
    grVhsTracking: 0.25,

    // Grainrad Pixel Sort
    grPixelSortEnabled: false,
    grPixelSortDir: "horizontal",
    grPixelSortThreshold: 0.35,
    grPixelSortStrength: 0.75,
    grPixelSortReverse: false,

    // Grainrad Edge Detection
    grEdgeEnabled: false,
    grEdgeMethod: "sobel",
    grEdgeColor: "source",
    grEdgeThreshold: 0.18,
    grEdgeMix: 0.85,

    // Grainrad Contour
    grContourEnabled: false,
    grContourFill: "bands",
    grContourLevels: 7,

    // Grainrad Crosshatch
    grCrosshatchEnabled: false,
    grCrosshatchSpacing: 8,
    grCrosshatchWeight: 1.1,

    // Grainrad Threshold / Duotone
    grThresholdEnabled: false,
    grThresholdPoint: 0.5,
    grThresholdFg: "#E9E9E4",
    grThresholdBg: "#0A0A0C",
  };

  let state = { ...DEFAULTS };
  const undoStack = [];
  const redoStack = [];
  const MAX_HISTORY = 40;

  // DOM references
  const $ = (id) => document.getElementById(id);
  const canvas = $("asciiCanvas");
  const ctx = canvas.getContext("2d");
  const dropZone = $("dropZone");
  const emptyState = $("emptyState");
  const statusBadge = $("statusBadge");
  const fileInput = $("fileInput");
  const btnPlayPause = $("btnPlayPause");
  const playIcon = $("playIcon");
  const seekBar = $("seekBar");
  const timeDisplay = $("timeDisplay");
  const gridDisplay = $("gridDisplay");
  const sourceInfo = $("sourceInfo");
  const btnAnimate = $("btnAnimate");
  const btnUndo = $("btnUndo");
  const btnRedo = $("btnRedo");
  const exportResSelect = $("exportResSelect");
  const btnExportPng = $("btnExportPng");
  const btnExportWebm = $("btnExportWebm");
  const btnExportSvg = $("btnExportSvg");
  const btnExportTxt = $("btnExportTxt");
  const btnExportHtml = $("btnExportHtml");

  // Media state ("video" | "gif" | "image" | "gradient")
  let mediaType = null;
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

  // Saved Works ("Mes créations") & auto-persistence state
  let activeWorkId = null;
  let activeWorkTitle = "";
  let activeWorkCreatedAt = null;
  let currentView = "studio";
  let galleryFilter = "all";
  let persistTimer = null;
  let suppressPersist = false;

  const studioView = $("studioView");
  const galleryView = $("galleryView");
  const navStudio = $("navStudio");
  const navGallery = $("navGallery");
  const navWorksCount = $("navWorksCount");
  const activeWorkBadge = $("activeWorkBadge");
  const btnSaveWork = $("btnSaveWork");
  const btnSaveAsNew = $("btnSaveAsNew");
  const worksGrid = $("worksGrid");
  const galleryEmpty = $("galleryEmpty");
  const workModal = $("workModal");
  const workModalKicker = $("workModalKicker");
  const workModalTitle = $("workModalTitle");
  const workModalInput = $("workModalInput");
  const btnModalCancel = $("btnModalCancel");
  const btnModalConfirm = $("btnModalConfirm");

  function updateActiveWorkUI() {
    if (!activeWorkBadge) return;
    if (activeWorkId && activeWorkTitle) {
      activeWorkBadge.textContent = activeWorkTitle;
      activeWorkBadge.classList.add("is-saved");
      if (btnSaveAsNew) btnSaveAsNew.hidden = false;
    } else {
      activeWorkBadge.textContent = mediaName ? "Brouillon · " + mediaName : "Brouillon";
      activeWorkBadge.classList.remove("is-saved");
      if (btnSaveAsNew) btnSaveAsNew.hidden = true;
    }
  }

  function flushPersistNow() {
    if (suppressPersist || !window.WorksStore) return;
    let lastSource = null;
    if (mediaType === "gradient") lastSource = { type: "gradient" };
    else if (currentSamplePath) lastSource = { type: mediaType, path: currentSamplePath, name: mediaName };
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
    persistTimer = setTimeout(flushPersistNow, 150);
  }
  window.addEventListener("beforeunload", flushPersistNow);

  let playing = false;
  let animateEffects = false;
  let animTimeSec = 0;
  let lastRenderTime = 0;
  let lastTickTime = 0;
  let lastAsciiLines = [];
  let isRecording = false;

  const IMAGE_EXTS = [".png", ".jpg", ".jpeg", ".webp", ".bmp", ".avif", ".svg", ".jfif"];

  function showStatus(msg, persist = false) {
    statusBadge.textContent = msg;
    statusBadge.hidden = false;
    if (!persist) {
      clearTimeout(showStatus._t);
      showStatus._t = setTimeout(() => {
        statusBadge.hidden = true;
      }, 2600);
    }
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "00:00";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return String(m).padStart(2, "0") + ":" + String(s).padStart(2, "0");
  }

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
  }

  function getTargetAspect() {
    if (state.aspect === "16:9") return 16 / 9;
    if (state.aspect === "1:1") return 1;
    if (state.aspect === "4:5") return 4 / 5;
    if (state.aspect === "9:16") return 9 / 16;
    if (state.aspect === "4:3") return 4 / 3;
    return mediaWidth && mediaHeight ? mediaWidth / mediaHeight : 16 / 9;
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
    const baseW = Math.min(1400, Math.max(960, state.cols * 8));
    const { w, h } = computeCanvasSize(baseW);
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;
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
    gridDisplay.textContent = state.asciiEnabled
      ? info.cols + "×" + info.rows
      : canvas.width + "×" + canvas.height + "px";
  }

  function updateTransportUI() {
    if (mediaType === "video" && videoEl && Number.isFinite(videoEl.duration) && videoEl.duration > 0) {
      seekBar.value = Math.round((videoEl.currentTime / videoEl.duration) * 1000);
      timeDisplay.textContent = formatTime(videoEl.currentTime) + " / " + formatTime(videoEl.duration);
    } else if (mediaType === "gif" && gifData) {
      const curSec = (gifElapsedMs % gifData.totalMs) / 1000;
      const totSec = gifData.totalMs / 1000;
      seekBar.value = Math.round((curSec / totSec) * 1000);
      timeDisplay.textContent = formatTime(curSec) + " / " + formatTime(totSec);
    } else if (mediaType === "image" || mediaType === "gradient") {
      timeDisplay.textContent = animateEffects
        ? "ANIM · " + animTimeSec.toFixed(1) + "s"
        : (mediaType === "image" ? "IMAGE" : "DÉGRADÉ");
    }
  }

  function loop(now) {
    requestAnimationFrame(loop);
    if (!mediaType) return;
    const shouldTick = playing || animateEffects;
    if (!shouldTick) return;

    const dtMs = lastTickTime ? Math.min(100, now - lastTickTime) : 16;
    lastTickTime = now;

    if (animateEffects || playing) {
      animTimeSec += (dtMs / 1000) * state.speed;
    }
    if (playing && mediaType === "gif" && gifData) {
      gifElapsedMs = (gifElapsedMs + dtMs * state.speed) % gifData.totalMs;
    }

    const frameInterval = 1000 / state.fps;
    if (now - lastRenderTime >= frameInterval - 2) {
      lastRenderTime = now;
      renderFrame();
      updateTransportUI();
    }
  }

  function setPlaying(shouldPlay) {
    playing = shouldPlay;
    playIcon.textContent = (playing || animateEffects) ? "❚❚" : "▶";
    if (mediaType === "video" && videoEl) {
      videoEl.playbackRate = state.speed;
      if (playing) videoEl.play().catch(() => {});
      else videoEl.pause();
    }
    if (playing) {
      lastTickTime = performance.now();
      lastRenderTime = 0;
    }
  }

  function setAnimateEffects(on) {
    animateEffects = on;
    btnAnimate.classList.toggle("active", animateEffects);
    btnAnimate.textContent = animateEffects ? "❚❚ Animation" : "✦ Animer";
    playIcon.textContent = (playing || animateEffects) ? "❚❚" : "▶";
    if (animateEffects) {
      lastTickTime = performance.now();
      lastRenderTime = 0;
    }
    updateTransportUI();
  }

  function enableControls(isTimelineMedia) {
    emptyState.hidden = true;
    btnPlayPause.disabled = false;
    seekBar.disabled = !isTimelineMedia;
    btnExportPng.disabled = false;
    btnExportWebm.disabled = false;
    btnExportSvg.disabled = false;
    btnExportTxt.disabled = false;
    btnExportHtml.disabled = false;
  }

  function cleanupMedia() {
    setPlaying(false);
    if (videoEl) {
      videoEl.pause();
      videoEl.src = "";
      videoEl = null;
    }
    if (imageEl) {
      imageEl = null;
    }
    if (mediaObjectUrl) {
      URL.revokeObjectURL(mediaObjectUrl);
      mediaObjectUrl = null;
    }
    gifData = null;
    gifElapsedMs = 0;
    mediaType = null;
    currentMediaBlob = null;
    currentSamplePath = null;
  }

  async function loadImageFromUrl(url, name, isObjectUrl = false, blobOverride = null, keepState = false) {
    cleanupMedia();
    showStatus("Chargement de l'image...", true);
    if (isObjectUrl) mediaObjectUrl = url;

    const img = new Image();
    img.crossOrigin = "anonymous";
    await new Promise((resolve, reject) => {
      img.onload = () => resolve();
      img.onerror = () => reject(new Error("Impossible de lire cette image"));
      img.src = url;
    });

    imageEl = img;
    mediaType = "image";
    mediaName = name;
    mediaWidth = img.naturalWidth || 1280;
    mediaHeight = img.naturalHeight || 720;
    if (blobOverride) {
      currentMediaBlob = blobOverride;
    } else if (!isObjectUrl) {
      currentSamplePath = url;
      fetch(url).then((r) => r.ok ? r.blob() : null).then((b) => { if (b && mediaName === name) currentMediaBlob = b; }).catch(() => {});
    }
    if (!keepState) state.mediaEnabled = true;
    syncAllInputsFromState();

    updateCanvasDimensions();
    enableControls(false);
    sourceInfo.textContent = name + " · Image " + mediaWidth + "×" + mediaHeight;
    showStatus("Image prête · " + name);
    updateActiveWorkUI();
    renderFrame();
    updateTransportUI();
    schedulePersist();
  }

  async function loadVideoFromUrl(url, name, isObjectUrl = false, blobOverride = null, keepState = false) {
    cleanupMedia();
    showStatus("Chargement de la vidéo...", true);
    if (isObjectUrl) mediaObjectUrl = url;

    const v = document.createElement("video");
    v.crossOrigin = "anonymous";
    v.muted = true;
    v.loop = true;
    v.playsInline = true;
    v.preload = "auto";
    v.src = url;

    await new Promise((resolve, reject) => {
      v.onloadeddata = () => resolve();
      v.onerror = () => reject(new Error("Impossible de lire cette vidéo"));
    });

    videoEl = v;
    mediaType = "video";
    mediaName = name;
    mediaWidth = v.videoWidth;
    mediaHeight = v.videoHeight;
    if (blobOverride) {
      currentMediaBlob = blobOverride;
    } else if (!isObjectUrl) {
      currentSamplePath = url;
      fetch(url).then((r) => r.ok ? r.blob() : null).then((b) => { if (b && mediaName === name) currentMediaBlob = b; }).catch(() => {});
    }
    if (!keepState) state.mediaEnabled = true;
    syncAllInputsFromState();

    updateCanvasDimensions();
    enableControls(true);
    sourceInfo.textContent = name + " · Vidéo " + mediaWidth + "×" + mediaHeight + " · " + v.duration.toFixed(1) + "s";
    showStatus("Vidéo prête · " + name);
    updateActiveWorkUI();
    renderFrame();
    setPlaying(true);
    schedulePersist();
  }

  async function loadGifFromBuffer(buffer, name, blobOverride = null, keepState = false) {
    cleanupMedia();
    showStatus("Décodage du GIF...", true);

    const decoded = await window.decodeGif(buffer);
    if (!decoded.frames || decoded.frames.length === 0) {
      throw new Error("Aucune image trouvée dans ce GIF");
    }

    const totalMs = decoded.frames.reduce((acc, f) => acc + f.delayMs, 0);
    gifData = { ...decoded, totalMs };
    gifElapsedMs = 0;
    mediaType = "gif";
    mediaName = name;
    mediaWidth = decoded.width;
    mediaHeight = decoded.height;
    currentMediaBlob = blobOverride || new Blob([buffer], { type: "image/gif" });
    if (!keepState) state.mediaEnabled = true;
    syncAllInputsFromState();

    updateCanvasDimensions();
    enableControls(true);
    sourceInfo.textContent = name + " · GIF " + mediaWidth + "×" + mediaHeight + " · " + decoded.frames.length + " frames";
    showStatus("GIF chargé (" + decoded.frames.length + " frames)");
    updateActiveWorkUI();
    renderFrame();
    setPlaying(true);
    schedulePersist();
  }

  function startGradientMode(keepState = false) {
    cleanupMedia();
    mediaType = "gradient";
    mediaName = "pryzm-gradient";
    mediaWidth = 1280;
    mediaHeight = 720;
    if (!keepState) {
      state.gradEnabled = true;
      state.mediaEnabled = false;
      state.gradOpacity = 1.0;
    }
    syncAllInputsFromState();
    updateCanvasDimensions();
    enableControls(false);
    sourceInfo.textContent = "Mode Dégradé · " + canvas.width + "×" + canvas.height;
    showStatus("Mode Dégradé actif");
    updateActiveWorkUI();
    setAnimateEffects(true);
    renderFrame();
    schedulePersist();
  }

  async function handleFile(file) {
    if (!file) return;
    try {
      activeWorkId = null;
      activeWorkTitle = "";
      activeWorkCreatedAt = null;
      const lower = file.name.toLowerCase();
      if (file.type === "image/gif" || lower.endsWith(".gif")) {
        const buf = await file.arrayBuffer();
        await loadGifFromBuffer(buf, file.name, file);
      } else if (file.type.startsWith("image/") || IMAGE_EXTS.some((ext) => lower.endsWith(ext))) {
        const url = URL.createObjectURL(file);
        await loadImageFromUrl(url, file.name, true, file);
      } else {
        const url = URL.createObjectURL(file);
        await loadVideoFromUrl(url, file.name, true, file);
      }
    } catch (err) {
      showStatus("Erreur : " + err.message, true);
      console.error(err);
    }
  }

  // Export helpers
  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
  }

  function baseName() {
    return (mediaName || "ascii-pryzm").replace(/\.[^.]+$/, "");
  }

  function getExportWidth() {
    const tier = exportResSelect.value;
    if (tier === "preview") return 720;
    if (tier === "fhd") return 1920;
    if (tier === "2k") return 2560;
    return 1280;
  }

  function exportPng() {
    if (!mediaType) return;
    const targetW = getExportWidth();
    const { w, h } = computeCanvasSize(targetW);
    const outCanvas = document.createElement("canvas");
    outCanvas.width = w;
    outCanvas.height = h;
    const outCtx = outCanvas.getContext("2d");
    const src = getCurrentSourceDrawable();
    engine.render(outCtx, w, h, src, mediaWidth, mediaHeight, { ...state, _exporting: true }, animTimeSec);
    outCanvas.toBlob((blob) => {
      if (blob) {
        downloadBlob(blob, baseName() + "-" + w + "x" + h + ".png");
        showStatus("PNG exporté (" + w + "×" + h + ")");
      }
    }, "image/png");
  }

  function exportSvg() {
    if (!mediaType) return;
    const svg = engine.buildAsciiSvg(canvas.width, canvas.height, state);
    downloadBlob(new Blob([svg], { type: "image/svg+xml;charset=utf-8" }), baseName() + "-ascii.svg");
    showStatus("SVG ASCII exporté");
  }

  function exportTxt() {
    if (!lastAsciiLines.length) {
      showStatus("Active le rendu ASCII pour exporter en .txt");
      return;
    }
    const blob = new Blob([lastAsciiLines.join("\n")], { type: "text/plain;charset=utf-8" });
    downloadBlob(blob, baseName() + "-ascii.txt");
    showStatus("Texte ASCII exporté");
  }

  async function exportWebm() {
    if (isRecording || !mediaType) return;
    if (typeof MediaRecorder === "undefined") {
      showStatus("MediaRecorder non supporté par ce navigateur", true);
      return;
    }
    isRecording = true;
    btnExportWebm.disabled = true;

    const prevPlaying = playing;
    const prevAnim = animateEffects;
    let durationMs = 4000;

    if (mediaType === "video" && videoEl && Number.isFinite(videoEl.duration)) {
      videoEl.currentTime = 0;
      durationMs = Math.min(15000, Math.max(1500, (videoEl.duration / state.speed) * 1000));
      setPlaying(true);
    } else if (mediaType === "gif" && gifData) {
      gifElapsedMs = 0;
      durationMs = Math.min(15000, Math.max(1500, gifData.totalMs / state.speed));
      setPlaying(true);
    } else {
      setAnimateEffects(true);
      durationMs = 4000;
    }

    showStatus("Enregistrement WebM (" + (durationMs / 1000).toFixed(1) + "s)...", true);

    const stream = canvas.captureStream(state.fps);
    const mime = MediaRecorder.isTypeSupported("video/webm;codecs=vp9")
      ? "video/webm;codecs=vp9"
      : "video/webm";
    const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 6000000 });
    const chunks = [];
    recorder.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };

    const done = new Promise((resolve) => { recorder.onstop = () => resolve(); });
    recorder.start(100);
    await new Promise((r) => setTimeout(r, durationMs));
    recorder.stop();
    await done;

    downloadBlob(new Blob(chunks, { type: "video/webm" }), baseName() + "-studio.webm");
    showStatus("Vidéo WebM exportée !");
    isRecording = false;
    btnExportWebm.disabled = false;
    setPlaying(prevPlaying);
    setAnimateEffects(prevAnim);
  }

  async function exportHtml() {
    if (!mediaType) return;
    showStatus("Génération du fichier HTML...", true);
    const frames = [];
    const totalFrames = (mediaType === "image" || mediaType === "gradient") ? (animateEffects ? 24 : 1) : Math.min(60, Math.max(12, state.fps * 3));

    if (mediaType === "video" && videoEl && Number.isFinite(videoEl.duration)) {
      const wasPlaying = playing;
      setPlaying(false);
      for (let i = 0; i < totalFrames; i++) {
        videoEl.currentTime = (i / totalFrames) * videoEl.duration;
        await new Promise((r) => { videoEl.onseeked = () => r(); setTimeout(r, 120); });
        renderFrame();
        frames.push(lastAsciiLines.join("\n"));
      }
      if (wasPlaying) setPlaying(true);
    } else if (mediaType === "gif" && gifData) {
      const step = Math.max(1, Math.floor(gifData.frames.length / totalFrames));
      for (let i = 0; i < gifData.frames.length; i += step) {
        gifElapsedMs = i * (gifData.totalMs / gifData.frames.length);
        renderFrame();
        frames.push(lastAsciiLines.join("\n"));
      }
    } else {
      for (let i = 0; i < totalFrames; i++) {
        animTimeSec = i / Math.max(1, state.fps);
        renderFrame();
        frames.push(lastAsciiLines.join("\n"));
      }
    }

    const bg = state.pureBlack ? "#000000" : "#08090a";
    const doc = [
      "<!doctype html><html lang='fr'><head><meta charset='utf-8'><title>" + baseName() + " · ASCII</title>",
      "<style>body{margin:0;background:" + bg + ";color:#5ff4db;display:grid;place-items:center;min-height:100vh;overflow:hidden;font-family:'IBM Plex Mono',ui-monospace,monospace}",
      "pre{font-size:min(1.15vw,13px);line-height:1.05;margin:0;text-shadow:0 0 12px rgba(95,244,219,.45)}</style></head>",
      "<body><pre id='p'></pre><script>const F=" + JSON.stringify(frames) + ";let i=0;const p=document.getElementById('p');",
      "function tick(){p.textContent=F[i];i=(i+1)%F.length;}tick();if(F.length>1)setInterval(tick," + Math.round(1000 / state.fps) + ");<\/script></body></html>",
    ].join("");
    downloadBlob(new Blob([doc], { type: "text/html;charset=utf-8" }), baseName() + "-ascii.html");
    showStatus("Animation HTML exportée");
  }

  // Control bindings table
  const BINDINGS = [
    // ASCII
    { id: "chkAsciiEnabled", key: "asciiEnabled", type: "bool" },
    { id: "paletteSelect", key: "palette", type: "str" },
    { id: "asciiStyleSelect", key: "asciiStyle", type: "str" },
    { id: "rampSelect", key: "ramp", type: "str" },
    { id: "colsRange", key: "cols", type: "int", valId: "colsVal", resize: true },
    { id: "cellRatioRange", key: "cellRatio", type: "float", valId: "cellRatioVal", fmt: (v) => v.toFixed(2) },
    { id: "bloomRange", key: "bloom", type: "int", valId: "bloomVal", fmt: (v) => v + "%" },
    { id: "contrastRange", key: "contrast", type: "float", valId: "contrastVal", fmt: (v) => v.toFixed(2) },
    { id: "brightnessRange", key: "brightness", type: "float", valId: "brightnessVal", fmt: (v) => v.toFixed(2) },
    { id: "thresholdRange", key: "threshold", type: "float", valId: "thresholdVal", fmt: (v) => v.toFixed(3) },
    { id: "fpsSelect", key: "fps", type: "int", valId: "fpsVal", fmt: (v) => v + " fps" },
    { id: "speedRange", key: "speed", type: "float", valId: "speedVal", fmt: (v) => v.toFixed(2) + "×" },
    { id: "asciiBgSelect", key: "asciiBg", type: "str" },
    { id: "chkVignette", key: "vignette", type: "bool" },
    { id: "chkDither", key: "dither", type: "bool" },
    { id: "chkInvert", key: "invert", type: "bool" },
    { id: "chkPureBlack", key: "pureBlack", type: "bool" },

    // Image Layer
    { id: "chkMediaEnabled", key: "mediaEnabled", type: "bool" },
    { id: "imgFilterSelect", key: "imgFilter", type: "str" },
    { id: "imgScaleRange", key: "imgScale", type: "float", valId: "imgScaleVal", fmt: (v) => v.toFixed(2) + "×" },
    { id: "imgPosXRange", key: "imgPosX", type: "float", valId: "imgPosXVal", fmt: (v) => Math.round(v * 100) + "%" },
    { id: "imgPosYRange", key: "imgPosY", type: "float", valId: "imgPosYVal", fmt: (v) => Math.round(v * 100) + "%" },
    { id: "imgBlurRange", key: "imgBlur", type: "float", valId: "imgBlurVal", fmt: (v) => v.toFixed(1) + " px" },
    { id: "imgBrightnessRange", key: "imgBrightness", type: "float", valId: "imgBrightnessVal", fmt: (v) => v.toFixed(2) },
    { id: "imgContrastRange", key: "imgContrast", type: "float", valId: "imgContrastVal", fmt: (v) => v.toFixed(2) },
    { id: "imgSaturationRange", key: "imgSaturation", type: "float", valId: "imgSaturationVal", fmt: (v) => v.toFixed(2) },
    { id: "imgExposureRange", key: "imgExposure", type: "float", valId: "imgExposureVal", fmt: (v) => v.toFixed(2) },

    // Gradient Layer
    { id: "chkGradEnabled", key: "gradEnabled", type: "bool" },
    { id: "gradColor1", key: "gradColor1", type: "str" },
    { id: "gradColor2", key: "gradColor2", type: "str" },
    { id: "gradColor3", key: "gradColor3", type: "str" },
    { id: "gradColor4", key: "gradColor4", type: "str" },
    { id: "gradShapeSelect", key: "gradShape", type: "str" },
    { id: "gradBlendSelect", key: "gradBlend", type: "str" },
    { id: "gradOpacityRange", key: "gradOpacity", type: "float", valId: "gradOpacityVal", fmt: (v) => Math.round(v * 100) + "%" },
    { id: "gradWarpRange", key: "gradWarp", type: "float", valId: "gradWarpVal", fmt: (v) => v.toFixed(2) },
    { id: "gradFlowRange", key: "gradFlow", type: "float", valId: "gradFlowVal", fmt: (v) => v.toFixed(2) },
    { id: "gradScaleRange", key: "gradScale", type: "float", valId: "gradScaleVal", fmt: (v) => v.toFixed(2) },
    { id: "gradAngleRange", key: "gradAngle", type: "int", valId: "gradAngleVal", fmt: (v) => v + "°" },

    // Pattern Layer
    { id: "chkPatternEnabled", key: "patternEnabled", type: "bool" },
    { id: "patternLayoutSelect", key: "patternLayout", type: "str" },
    { id: "patternColsRange", key: "patternCols", type: "int", valId: "patternColsVal" },
    { id: "patternRowsRange", key: "patternRows", type: "int", valId: "patternRowsVal" },
    { id: "patternGapRange", key: "patternGap", type: "int", valId: "patternGapVal", fmt: (v) => v + "px" },
    { id: "patternRadiusRange", key: "patternRadius", type: "int", valId: "patternRadiusVal", fmt: (v) => v + "px" },
    { id: "patternGapColor", key: "patternGapColor", type: "str" },

    // Optics
    { id: "chkOpticsEnabled", key: "opticsEnabled", type: "bool" },
    { id: "opticsSoftnessRange", key: "opticsSoftness", type: "float", valId: "opticsSoftnessVal", fmt: (v) => v.toFixed(2) },
    { id: "opticsAberrationRange", key: "opticsAberration", type: "float", valId: "opticsAberrationVal", fmt: (v) => v.toFixed(2) },

    // Glass
    { id: "chkGlassEnabled", key: "glassEnabled", type: "bool" },
    { id: "glassModeSelect", key: "glassMode", type: "str" },
    { id: "glassAmountRange", key: "glassAmount", type: "float", valId: "glassAmountVal", fmt: (v) => v.toFixed(2) },
    { id: "glassStripsRange", key: "glassStrips", type: "int", valId: "glassStripsVal" },
    { id: "glassShadowsRange", key: "glassShadows", type: "float", valId: "glassShadowsVal", fmt: (v) => v.toFixed(2) },
    { id: "glassHighlightsRange", key: "glassHighlights", type: "float", valId: "glassHighlightsVal", fmt: (v) => v.toFixed(2) },

    // Light
    { id: "chkLightEnabled", key: "lightEnabled", type: "bool" },
    { id: "lightModeSelect", key: "lightMode", type: "str" },
    { id: "lightIntensityRange", key: "lightIntensity", type: "float", valId: "lightIntensityVal", fmt: (v) => v.toFixed(2) },
    { id: "lightRadiusRange", key: "lightRadius", type: "float", valId: "lightRadiusVal", fmt: (v) => v.toFixed(2) },
    { id: "lightSourceXRange", key: "lightSourceX", type: "float", valId: "lightSourceXVal", fmt: (v) => v.toFixed(2) },
    { id: "lightSourceYRange", key: "lightSourceY", type: "float", valId: "lightSourceYVal", fmt: (v) => v.toFixed(2) },

    // Waves
    { id: "chkWavesEnabled", key: "wavesEnabled", type: "bool" },
    { id: "wavesDisplaceRange", key: "wavesDisplace", type: "float", valId: "wavesDisplaceVal", fmt: (v) => v.toFixed(2) },
    { id: "wavesFreqRange", key: "wavesFrequency", type: "float", valId: "wavesFreqVal", fmt: (v) => v.toFixed(2) },
    { id: "wavesSharpRange", key: "wavesSharpness", type: "float", valId: "wavesSharpVal", fmt: (v) => v.toFixed(2) },
    { id: "wavesPhaseRange", key: "wavesPhase", type: "float", valId: "wavesPhaseVal", fmt: (v) => v.toFixed(2) },
    { id: "wavesFalloffRange", key: "wavesFalloff", type: "float", valId: "wavesFalloffVal", fmt: (v) => v.toFixed(2) },

    // Pixelate
    { id: "chkPixelateEnabled", key: "pixelateEnabled", type: "bool" },
    { id: "pixelateSizeRange", key: "pixelateSize", type: "int", valId: "pixelateSizeVal" },

    // Dither
    { id: "chkDitherEnabled", key: "ditherEnabled", type: "bool" },
    { id: "ditherAlgoSelect", key: "ditherAlgo", type: "str" },
    { id: "ditherMatrixSelect", key: "ditherMatrix", type: "int" },
    { id: "ditherLevelsRange", key: "ditherLevels", type: "int", valId: "ditherLevelsVal" },
    { id: "ditherPatRange", key: "ditherPatternSize", type: "int", valId: "ditherPatVal" },
    { id: "ditherStrengthRange", key: "ditherStrength", type: "float", valId: "ditherStrengthVal", fmt: (v) => v.toFixed(2) },
    { id: "ditherQuantizeSelect", key: "ditherQuantize", type: "str" },

    // Halftone
    { id: "chkHalftoneEnabled", key: "halftoneEnabled", type: "bool" },
    { id: "halftoneStyleSelect", key: "halftoneStyle", type: "str" },
    { id: "halftoneColorSelect", key: "halftoneColor", type: "str" },
    { id: "halftoneCellRange", key: "halftoneCellSize", type: "int", valId: "halftoneCellVal" },
    { id: "halftoneDotRange", key: "halftoneDotScale", type: "float", valId: "halftoneDotVal", fmt: (v) => v.toFixed(2) },
    { id: "chkHalftoneStagger", key: "halftoneStagger", type: "bool" },
    { id: "halftonePaperColor", key: "halftonePaperColor", type: "str" },

    // Plaid
    { id: "chkPlaidEnabled", key: "plaidEnabled", type: "bool" },
    { id: "plaidColRange", key: "plaidColSize", type: "int", valId: "plaidColVal" },
    { id: "plaidRowRange", key: "plaidRowSize", type: "int", valId: "plaidRowVal" },
    { id: "plaidBandRange", key: "plaidBandWidth", type: "float", valId: "plaidBandVal", fmt: (v) => v.toFixed(2) },
    { id: "plaidAngleRange", key: "plaidAngle", type: "int", valId: "plaidAngleVal", fmt: (v) => v + "°" },
    { id: "plaidBlendSelect", key: "plaidBlend", type: "str" },
    { id: "plaidColorSelect", key: "plaidColor", type: "str" },

    // Grain
    { id: "chkGrainEnabled", key: "grainEnabled", type: "bool" },
    { id: "grainAmountRange", key: "grainAmount", type: "float", valId: "grainAmountVal", fmt: (v) => v.toFixed(2) },
    { id: "grainSizeRange", key: "grainSize", type: "float", valId: "grainSizeVal", fmt: (v) => v.toFixed(2) },

    // Grainrad: Custom Ramp & Dither Palette
    { id: "customRampInput", key: "customRamp", type: "str" },
    { id: "ditherPaletteSelect", key: "ditherPalette", type: "str" },

    // Grainrad: Preprocessing
    { id: "grColorModeSelect", key: "grColorMode", type: "str" },
    { id: "grHueRange", key: "grHue", type: "int", valId: "grHueVal", fmt: (v) => v + "°" },
    { id: "grGammaRange", key: "grGamma", type: "float", valId: "grGammaVal", fmt: (v) => v.toFixed(2) },
    { id: "grSharpnessRange", key: "grSharpness", type: "float", valId: "grSharpnessVal", fmt: (v) => v.toFixed(2) },

    // Grainrad: CRT / Scanlines / Phosphor / Glitch / Vignette
    { id: "chkGrScanlines", key: "grScanlinesEnabled", type: "bool" },
    { id: "grScanlinesOpacityRange", key: "grScanlinesOpacity", type: "float", valId: "grScanlinesOpacityVal", fmt: (v) => v.toFixed(2) },
    { id: "grScanlinesSpacingRange", key: "grScanlinesSpacing", type: "int", valId: "grScanlinesSpacingVal", fmt: (v) => v + "px" },
    { id: "chkGrCrtCurve", key: "grCrtCurveEnabled", type: "bool" },
    { id: "grCrtCurveRange", key: "grCrtCurveAmount", type: "float", valId: "grCrtCurveVal", fmt: (v) => v.toFixed(2) },
    { id: "chkGrPhosphor", key: "grPhosphorEnabled", type: "bool" },
    { id: "grPhosphorColorSelect", key: "grPhosphorColor", type: "str" },
    { id: "grPhosphorStrengthRange", key: "grPhosphorStrength", type: "float", valId: "grPhosphorStrengthVal", fmt: (v) => v.toFixed(2) },
    { id: "chkGrGlitch", key: "grGlitchEnabled", type: "bool" },
    { id: "grGlitchRange", key: "grGlitchAmount", type: "float", valId: "grGlitchVal", fmt: (v) => v.toFixed(2) },
    { id: "chkGrVignette", key: "grVignetteEnabled", type: "bool" },
    { id: "grVignetteRange", key: "grVignetteIntensity", type: "float", valId: "grVignetteVal", fmt: (v) => v.toFixed(2) },

    // Grainrad: VHS
    { id: "chkGrVhs", key: "grVhsEnabled", type: "bool" },
    { id: "grVhsDistortionRange", key: "grVhsDistortion", type: "float", valId: "grVhsDistortionVal", fmt: (v) => v.toFixed(2) },
    { id: "grVhsBleedRange", key: "grVhsBleed", type: "float", valId: "grVhsBleedVal", fmt: (v) => v.toFixed(2) },
    { id: "grVhsNoiseRange", key: "grVhsNoise", type: "float", valId: "grVhsNoiseVal", fmt: (v) => v.toFixed(2) },
    { id: "grVhsTrackingRange", key: "grVhsTracking", type: "float", valId: "grVhsTrackingVal", fmt: (v) => v.toFixed(2) },

    // Grainrad: Pixel Sort
    { id: "chkGrPixelSort", key: "grPixelSortEnabled", type: "bool" },
    { id: "grPixelSortDirSelect", key: "grPixelSortDir", type: "str" },
    { id: "grPixelSortThreshRange", key: "grPixelSortThreshold", type: "float", valId: "grPixelSortThreshVal", fmt: (v) => v.toFixed(2) },
    { id: "grPixelSortStrengthRange", key: "grPixelSortStrength", type: "float", valId: "grPixelSortStrengthVal", fmt: (v) => v.toFixed(2) },
    { id: "chkGrPixelSortReverse", key: "grPixelSortReverse", type: "bool" },

    // Grainrad: Edge Detection
    { id: "chkGrEdge", key: "grEdgeEnabled", type: "bool" },
    { id: "grEdgeMethodSelect", key: "grEdgeMethod", type: "str" },
    { id: "grEdgeColorSelect", key: "grEdgeColor", type: "str" },
    { id: "grEdgeThreshRange", key: "grEdgeThreshold", type: "float", valId: "grEdgeThreshVal", fmt: (v) => v.toFixed(2) },
    { id: "grEdgeMixRange", key: "grEdgeMix", type: "float", valId: "grEdgeMixVal", fmt: (v) => v.toFixed(2) },

    // Grainrad: Contour
    { id: "chkGrContour", key: "grContourEnabled", type: "bool" },
    { id: "grContourFillSelect", key: "grContourFill", type: "str" },
    { id: "grContourLevelsRange", key: "grContourLevels", type: "int", valId: "grContourLevelsVal" },

    // Grainrad: Crosshatch
    { id: "chkGrCrosshatch", key: "grCrosshatchEnabled", type: "bool" },
    { id: "grCrosshatchSpacingRange", key: "grCrosshatchSpacing", type: "int", valId: "grCrosshatchSpacingVal", fmt: (v) => v + "px" },
    { id: "grCrosshatchWeightRange", key: "grCrosshatchWeight", type: "float", valId: "grCrosshatchWeightVal", fmt: (v) => v.toFixed(1) },

    // Grainrad: Threshold
    { id: "chkGrThreshold", key: "grThresholdEnabled", type: "bool" },
    { id: "grThresholdPointRange", key: "grThresholdPoint", type: "float", valId: "grThresholdPointVal", fmt: (v) => v.toFixed(2) },
    { id: "grThresholdFg", key: "grThresholdFg", type: "str" },
    { id: "grThresholdBg", key: "grThresholdBg", type: "str" },
  ];

  function syncAllInputsFromState() {
    for (const b of BINDINGS) {
      const el = $(b.id);
      if (!el) continue;
      const v = state[b.key];
      if (b.type === "bool") el.checked = !!v;
      else el.value = String(v);
      if (b.valId) {
        const valEl = $(b.valId);
        if (valEl) valEl.textContent = b.fmt ? b.fmt(v) : String(v);
      }
    }
    const customWrap = $("customRampWrap");
    if (customWrap) customWrap.hidden = state.ramp !== "custom";
    document.querySelectorAll("#ratioPills .pill").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.ratio === state.aspect);
    });
    updateRecipeChips();
  }

  for (const b of BINDINGS) {
    const el = $(b.id);
    if (!el) continue;
    const evt = b.type === "bool" || el.tagName === "SELECT" ? "change" : "input";
    el.addEventListener(evt, () => {
      if (evt === "change") pushHistory();
      let v;
      if (b.type === "bool") v = el.checked;
      else if (b.type === "int") v = parseInt(el.value, 10);
      else if (b.type === "float") v = parseFloat(el.value);
      else v = el.value;
      state[b.key] = v;
      if (b.valId) {
        const valEl = $(b.valId);
        if (valEl) valEl.textContent = b.fmt ? b.fmt(v) : String(v);
      }
      if (b.key === "speed" && videoEl) videoEl.playbackRate = v;
      if (b.key === "ramp") {
        const customWrap = $("customRampWrap");
        if (customWrap) customWrap.hidden = v !== "custom";
      }
      if (b.resize) updateCanvasDimensions();
      updateRecipeChips();
      renderFrame();
      schedulePersist();
    });
    if (evt === "input") {
      el.addEventListener("change", () => pushHistory());
    }
  }

  // Gradient preset selector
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

  $("btnShufflePattern").addEventListener("click", () => {
    pushHistory();
    state.patternSeed = Math.floor(Math.random() * 1000) + 1;
    state.patternEnabled = true;
    syncAllInputsFromState();
    renderFrame();
    schedulePersist();
  });

  // Panel tabs
  document.querySelectorAll(".tab-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = btn.dataset.tab;
      document.querySelectorAll(".tab-btn").forEach((b) => {
        b.classList.toggle("active", b === btn);
        b.setAttribute("aria-selected", b === btn ? "true" : "false");
      });
      document.querySelectorAll(".tab-pane").forEach((p) => {
        p.classList.toggle("active", p.dataset.pane === target);
      });
    });
  });

  // Aspect ratio pills
  document.querySelectorAll("#ratioPills .pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      pushHistory();
      state.aspect = btn.dataset.ratio;
      syncAllInputsFromState();
      updateCanvasDimensions();
      renderFrame();
      schedulePersist();
    });
  });

  // Pryzm Quick Recipes (Effects Rail)
  function updateRecipeChips() {
    const activeMap = {
      "sc-vermilion": state.asciiEnabled && state.palette === "vermilion-sc",
      "leo-mint": state.asciiEnabled && state.palette === "leo-mint" && state.asciiStyle === "characters",
      "leo-rgb": state.asciiEnabled && state.palette === "original-rgb",
      "vt320-crt": state.grScanlinesEnabled && state.grCrtCurveEnabled,
      "gameboy-dmg": state.ditherEnabled && state.ditherPalette === "gameboy",
      "vhs-tape": state.grVhsEnabled,
      "pixel-sort": state.grPixelSortEnabled,
      "sobel-edges": state.grEdgeEnabled,
      "risograph": state.ditherEnabled && state.ditherPalette === "risograph",
      "fluted-glass": state.glassEnabled && state.glassMode === "fluted",
      "frosted-optics": state.glassEnabled && state.glassMode === "frosted" && state.opticsEnabled,
      "bayer-dither": state.ditherEnabled && state.ditherAlgo === "bayer",
      "halftone-print": state.halftoneEnabled,
      "neon-plaid": state.plaidEnabled,
      "caustics-glow": state.lightEnabled && state.lightMode === "caustics",
      "ripple-waves": state.wavesEnabled,
      "ascii-blocks": state.asciiEnabled && state.asciiStyle === "blocks",
      "bento-mask": state.patternEnabled,
      "film-grain": state.grainEnabled,
    };
    document.querySelectorAll("#effectsRail .chip").forEach((chip) => {
      chip.classList.toggle("active", !!activeMap[chip.dataset.recipe]);
    });
  }

  document.querySelectorAll("#effectsRail .chip").forEach((chip) => {
    chip.addEventListener("click", () => {
      pushHistory();
      const r = chip.dataset.recipe;
      if (r === "sc-vermilion") {
        state.asciiEnabled = true;
        state.palette = "vermilion-sc";
        state.asciiStyle = "characters";
        state.ramp = "leo-hero";
        state.bloom = 95;
        state.grainEnabled = true;
        state.grainAmount = 0.08;
      } else if (r === "vt320-crt") {
        const on = !(state.grScanlinesEnabled && state.grCrtCurveEnabled);
        state.grScanlinesEnabled = on;
        state.grScanlinesOpacity = 0.34;
        state.grScanlinesSpacing = 4;
        state.grCrtCurveEnabled = on;
        state.grCrtCurveAmount = 0.22;
        state.grPhosphorEnabled = on;
        state.grPhosphorColor = "amber";
        state.grPhosphorStrength = 0.72;
        state.grVignetteEnabled = on;
      } else if (r === "gameboy-dmg") {
        const on = !(state.ditherEnabled && state.ditherPalette === "gameboy");
        state.ditherEnabled = on;
        state.ditherAlgo = "atkinson";
        state.ditherPalette = on ? "gameboy" : "none";
        state.ditherPatternSize = 2;
        state.ditherStrength = 1.0;
        if (on) state.asciiEnabled = false;
      } else if (r === "vhs-tape") {
        state.grVhsEnabled = !state.grVhsEnabled;
        state.grScanlinesEnabled = state.grVhsEnabled;
        state.grScanlinesOpacity = 0.22;
        if (state.grVhsEnabled) state.asciiEnabled = false;
      } else if (r === "pixel-sort") {
        state.grPixelSortEnabled = !state.grPixelSortEnabled;
        state.grPixelSortThreshold = 0.32;
        state.grPixelSortStrength = 0.85;
      } else if (r === "sobel-edges") {
        state.grEdgeEnabled = !state.grEdgeEnabled;
        state.grEdgeMethod = "sobel";
        state.grEdgeColor = "accent";
        state.grEdgeMix = 0.9;
      } else if (r === "risograph") {
        const on = !(state.ditherEnabled && state.ditherPalette === "risograph");
        state.ditherEnabled = on;
        state.ditherAlgo = "floyd-steinberg";
        state.ditherPalette = on ? "risograph" : "none";
        state.ditherPatternSize = 2;
        state.ditherStrength = 0.95;
        state.grainEnabled = on;
        state.grainAmount = 0.14;
        if (on) state.asciiEnabled = false;
      } else if (r === "leo-mint") {
        state.asciiEnabled = true;
        state.palette = "leo-mint";
        state.asciiStyle = "characters";
        state.ramp = "leo-hero";
        state.bloom = 100;
      } else if (r === "leo-rgb") {
        state.asciiEnabled = true;
        state.palette = "original-rgb";
        state.asciiStyle = "characters";
        state.bloom = 105;
      } else if (r === "fluted-glass") {
        state.glassEnabled = !(state.glassEnabled && state.glassMode === "fluted");
        state.glassMode = "fluted";
        state.glassAmount = 0.6;
        state.glassStrips = 26;
      } else if (r === "frosted-optics") {
        const on = !(state.glassEnabled && state.glassMode === "frosted" && state.opticsEnabled);
        state.glassEnabled = on;
        state.glassMode = "frosted";
        state.glassAmount = 0.55;
        state.opticsEnabled = on;
        state.opticsAberration = 0.42;
      } else if (r === "bayer-dither") {
        state.ditherEnabled = !state.ditherEnabled;
        state.ditherAlgo = "bayer";
        state.ditherMatrix = 4;
        state.ditherLevels = 4;
      } else if (r === "halftone-print") {
        state.halftoneEnabled = !state.halftoneEnabled;
        if (state.halftoneEnabled) state.asciiEnabled = false;
      } else if (r === "neon-plaid") {
        state.plaidEnabled = !state.plaidEnabled;
        if (state.plaidEnabled) {
          state.plaidBlend = "screen";
          state.asciiEnabled = false;
        }
      } else if (r === "caustics-glow") {
        state.lightEnabled = !(state.lightEnabled && state.lightMode === "caustics");
        state.lightMode = "caustics";
        state.lightIntensity = 0.65;
      } else if (r === "ripple-waves") {
        state.wavesEnabled = !state.wavesEnabled;
        state.wavesDisplace = 0.5;
      } else if (r === "ascii-blocks") {
        state.asciiEnabled = true;
        state.asciiStyle = state.asciiStyle === "blocks" ? "characters" : "blocks";
      } else if (r === "bento-mask") {
        state.patternEnabled = !state.patternEnabled;
        state.patternLayout = "bento";
      } else if (r === "film-grain") {
        state.grainEnabled = !state.grainEnabled;
        state.grainAmount = 0.14;
      }
      syncAllInputsFromState();
      renderFrame();
      schedulePersist();
    });
  });

  // Pryzm Randomize
  $("btnRandomize").addEventListener("click", () => {
    pushHistory();
    const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
    state.palette = pick(["leo-mint", "vermilion-sc", "original-rgb", "leo-warm", "cyber-pink", "pryzm-aurora", "mono-white", "gameboy", "pico8", "cyberpunk", "risograph"]);
    state.asciiStyle = pick(["characters", "characters", "blocks", "dots", "lines", "cross"]);
    state.asciiEnabled = Math.random() > 0.25;
    state.glassEnabled = Math.random() > 0.55;
    state.glassMode = pick(["fluted", "mosaic", "ripple", "frosted"]);
    state.glassAmount = +(0.35 + Math.random() * 0.45).toFixed(2);
    state.lightEnabled = Math.random() > 0.5;
    state.lightMode = pick(["glow", "rays", "iridescence", "caustics"]);
    state.lightIntensity = +(0.35 + Math.random() * 0.45).toFixed(2);
    state.opticsEnabled = Math.random() > 0.6;
    state.opticsAberration = +(0.2 + Math.random() * 0.45).toFixed(2);
    state.wavesEnabled = Math.random() > 0.7;
    state.ditherEnabled = Math.random() > 0.72;
    state.halftoneEnabled = !state.asciiEnabled && Math.random() > 0.6;
    state.grainEnabled = Math.random() > 0.45;
    syncAllInputsFromState();
    renderFrame();
    schedulePersist();
    showStatus("Look aléatoire généré");
  });

  // Header & Empty State buttons
  $("btnLoadSample").addEventListener("click", () => loadVideoFromUrl("./samples/test.mp4", "test.mp4", false).catch(() => showStatus("Lance start.bat ou glisse un fichier", true)));
  $("btnLoadSampleEmpty").addEventListener("click", () => loadVideoFromUrl("./samples/test.mp4", "test.mp4", false).catch(() => showStatus("Lance start.bat ou glisse un fichier", true)));
  $("btnLoadSampleImg").addEventListener("click", () => loadImageFromUrl("./samples/test.png", "test.png", false).catch(() => showStatus("Lance start.bat ou glisse une image", true)));
  $("btnLoadSampleImgEmpty").addEventListener("click", () => loadImageFromUrl("./samples/test.png", "test.png", false).catch(() => showStatus("Lance start.bat ou glisse une image", true)));
  $("btnGradientMode").addEventListener("click", startGradientMode);
  $("btnGradientModeEmpty").addEventListener("click", startGradientMode);

  fileInput.addEventListener("change", (e) => {
    if (e.target.files && e.target.files[0]) handleFile(e.target.files[0]);
    e.target.value = "";
  });

  // Drag & Drop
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

  // Transport & Toolbar
  btnPlayPause.addEventListener("click", () => {
    if (mediaType === "image" || mediaType === "gradient") {
      setAnimateEffects(!animateEffects);
    } else {
      setPlaying(!playing);
    }
  });
  btnAnimate.addEventListener("click", () => setAnimateEffects(!animateEffects));
  btnUndo.addEventListener("click", undo);
  btnRedo.addEventListener("click", redo);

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
    showStatus("Paramètres réinitialisés");
  });

  // Exports
  btnExportPng.addEventListener("click", exportPng);
  btnExportWebm.addEventListener("click", exportWebm);
  btnExportSvg.addEventListener("click", exportSvg);
  btnExportTxt.addEventListener("click", exportTxt);
  btnExportHtml.addEventListener("click", exportHtml);

  // ============================================================
  // MES CRÉATIONS — IndexedDB Gallery, Save / Rename / Reopen
  // ============================================================
  let modalConfirmHandler = null;

  function openWorkModal(kicker, title, initialValue, confirmLabel, onConfirm) {
    workModalKicker.textContent = kicker;
    workModalTitle.textContent = title;
    workModalInput.value = initialValue || "";
    btnModalConfirm.textContent = confirmLabel || "Enregistrer";
    modalConfirmHandler = onConfirm;
    workModal.hidden = false;
    setTimeout(() => {
      workModalInput.focus();
      workModalInput.select();
    }, 20);
  }

  function closeWorkModal() {
    workModal.hidden = true;
    modalConfirmHandler = null;
  }

  btnModalCancel.addEventListener("click", closeWorkModal);
  workModal.addEventListener("click", (e) => {
    if (e.target === workModal) closeWorkModal();
  });
  btnModalConfirm.addEventListener("click", () => {
    const val = workModalInput.value.trim();
    const fn = modalConfirmHandler;
    closeWorkModal();
    if (fn && val) fn(val);
  });
  workModalInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      btnModalConfirm.click();
    } else if (e.key === "Escape") {
      closeWorkModal();
    }
  });

  function buildThumbnailDataUrl() {
    const maxW = 640;
    const scale = canvas.width > maxW ? maxW / canvas.width : 1;
    const tw = Math.max(160, Math.round(canvas.width * scale));
    const th = Math.max(100, Math.round(canvas.height * scale));
    const tmp = document.createElement("canvas");
    tmp.width = tw;
    tmp.height = th;
    tmp.getContext("2d").drawImage(canvas, 0, 0, tw, th);
    return tmp.toDataURL("image/jpeg", 0.86);
  }

  function suggestWorkTitle() {
    if (activeWorkTitle) return activeWorkTitle;
    if (mediaName && mediaName !== "pryzm-gradient") {
      return mediaName.replace(/\.[^.]+$/, "");
    }
    const now = new Date();
    const hm = String(now.getHours()).padStart(2, "0") + "h" + String(now.getMinutes()).padStart(2, "0");
    return "Création " + hm;
  }

  async function persistWorkToDb(title, asNew) {
    if (!mediaType) {
      showStatus("Chargez une image, vidéo ou dégradé avant de sauvegarder");
      return null;
    }
    renderFrame();
    let blobToSave = currentMediaBlob;
    if (!blobToSave && currentSamplePath) {
      try {
        const r = await fetch(currentSamplePath);
        if (r.ok) blobToSave = await r.blob();
      } catch (_) {}
    }
    const record = await window.WorksStore.saveWork({
      id: asNew ? undefined : activeWorkId || undefined,
      title,
      mediaType,
      mediaName,
      mediaBlob: blobToSave || null,
      mediaSamplePath: currentSamplePath || null,
      thumbnailDataUrl: buildThumbnailDataUrl(),
      settings: state,
      createdAt: asNew ? undefined : activeWorkCreatedAt || undefined,
    });
    activeWorkId = record.id;
    activeWorkTitle = record.title;
    activeWorkCreatedAt = record.createdAt;
    updateActiveWorkUI();
    flushPersistNow();
    await updateWorksCountBadge();
    showStatus("Création sauvegardée · " + record.title);
    return record;
  }

  btnSaveWork.addEventListener("click", () => {
    if (!mediaType) {
      showStatus("Chargez d'abord un média ou un dégradé");
      return;
    }
    if (activeWorkId && activeWorkTitle) {
      persistWorkToDb(activeWorkTitle, false).catch((err) => {
        showStatus("Erreur sauvegarde : " + err.message, true);
      });
    } else {
      openWorkModal("( SAUVEGARDER )", "Sauvegarder la création", suggestWorkTitle(), "Sauvegarder", (title) => {
        persistWorkToDb(title, false).catch((err) => {
          showStatus("Erreur sauvegarde : " + err.message, true);
        });
      });
    }
  });

  btnSaveAsNew.addEventListener("click", () => {
    if (!mediaType) return;
    openWorkModal("( NOUVELLE COPIE )", "Enregistrer comme nouvelle création", suggestWorkTitle() + " (copie)", "Enregistrer", (title) => {
      persistWorkToDb(title, true).catch((err) => {
        showStatus("Erreur sauvegarde : " + err.message, true);
      });
    });
  });

  function formatShortDate(ts) {
    try {
      return new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" }).format(new Date(ts));
    } catch (_) {
      return "";
    }
  }

  function mediaTypeLabel(t) {
    if (t === "video") return "Vidéo";
    if (t === "gif") return "GIF";
    if (t === "gradient") return "Dégradé";
    return "Image";
  }

  async function updateWorksCountBadge() {
    if (!window.WorksStore || !navWorksCount) return;
    try {
      const works = await window.WorksStore.listWorks();
      navWorksCount.textContent = "( " + String(works.length).padStart(2, "0") + " )";
    } catch (_) {}
  }

  async function openSavedWork(work) {
    if (!work) return;
    suppressPersist = true;
    try {
      state = { ...DEFAULTS, ...(work.settings || {}) };
      activeWorkId = work.id;
      activeWorkTitle = work.title;
      activeWorkCreatedAt = work.createdAt;
      syncAllInputsFromState();

      if (work.mediaType === "gradient") {
        startGradientMode(true);
      } else if (work.mediaBlob) {
        if (work.mediaType === "gif") {
          const buf = await work.mediaBlob.arrayBuffer();
          await loadGifFromBuffer(buf, work.mediaName || work.title + ".gif", work.mediaBlob, true);
        } else if (work.mediaType === "video") {
          const url = URL.createObjectURL(work.mediaBlob);
          await loadVideoFromUrl(url, work.mediaName || work.title + ".mp4", true, work.mediaBlob, true);
        } else {
          const url = URL.createObjectURL(work.mediaBlob);
          await loadImageFromUrl(url, work.mediaName || work.title + ".png", true, work.mediaBlob, true);
        }
      } else if (work.mediaSamplePath) {
        if (work.mediaType === "video") {
          await loadVideoFromUrl(work.mediaSamplePath, work.mediaName || "test.mp4", false, null, true);
        } else {
          await loadImageFromUrl(work.mediaSamplePath, work.mediaName || "test.png", false, null, true);
        }
      }

      // Re-apply exact saved settings after media load
      state = { ...DEFAULTS, ...(work.settings || {}) };
      syncAllInputsFromState();
      updateCanvasDimensions();
      updateActiveWorkUI();
      setView("studio");
      renderFrame();
      showStatus("Création ouverte · " + work.title);
    } catch (err) {
      showStatus("Erreur ouverture : " + err.message, true);
      console.error(err);
    } finally {
      suppressPersist = false;
      flushPersistNow();
    }
  }

  async function refreshGallery() {
    if (!window.WorksStore) return;
    const allWorks = await window.WorksStore.listWorks();
    if (navWorksCount) {
      navWorksCount.textContent = "( " + String(allWorks.length).padStart(2, "0") + " )";
    }
    const filtered = allWorks.filter((w) => {
      if (galleryFilter === "all") return true;
      if (galleryFilter === "image") return w.mediaType === "image";
      if (galleryFilter === "motion") return w.mediaType === "video" || w.mediaType === "gif";
      if (galleryFilter === "gradient") return w.mediaType === "gradient";
      return true;
    });

    worksGrid.innerHTML = "";
    if (filtered.length === 0) {
      galleryEmpty.hidden = false;
      return;
    }
    galleryEmpty.hidden = true;

    for (const work of filtered) {
      const card = document.createElement("article");
      card.className = "work-card";
      card.dataset.workId = work.id;

      const img = document.createElement("img");
      img.className = "work-card-img";
      img.alt = work.title;
      img.src = work.thumbnailDataUrl || "";
      card.appendChild(img);

      const scrim = document.createElement("div");
      scrim.className = "work-card-scrim";
      card.appendChild(scrim);

      const top = document.createElement("div");
      top.className = "work-card-top";

      const leftActions = document.createElement("div");
      leftActions.className = "work-card-actions";

      const btnDel = document.createElement("button");
      btnDel.className = "card-icon-btn danger";
      btnDel.type = "button";
      btnDel.title = "Supprimer";
      btnDel.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>';
      btnDel.addEventListener("click", async (e) => {
        e.stopPropagation();
        await window.WorksStore.deleteWork(work.id);
        if (activeWorkId === work.id) {
          activeWorkId = null;
          activeWorkTitle = "";
          activeWorkCreatedAt = null;
          updateActiveWorkUI();
          flushPersistNow();
        }
        await refreshGallery();
      });

      const btnRename = document.createElement("button");
      btnRename.className = "card-icon-btn";
      btnRename.type = "button";
      btnRename.title = "Renommer";
      btnRename.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z"/></svg>';
      btnRename.addEventListener("click", (e) => {
        e.stopPropagation();
        openWorkModal("( RENOMMER )", "Renommer la création", work.title, "Renommer", async (newTitle) => {
          await window.WorksStore.renameWork(work.id, newTitle);
          if (activeWorkId === work.id) {
            activeWorkTitle = newTitle;
            updateActiveWorkUI();
            flushPersistNow();
          }
          await refreshGallery();
        });
      });

      const btnShare = document.createElement("button");
      btnShare.className = "card-icon-btn";
      btnShare.type = "button";
      btnShare.title = "Exporter les réglages JSON";
      btnShare.innerHTML = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><line x1="8.59" y1="13.51" x2="15.42" y2="17.49"/><line x1="15.41" y1="6.51" x2="8.59" y2="10.49"/></svg>';
      btnShare.addEventListener("click", (e) => {
        e.stopPropagation();
        const payload = {
          app: "Simon256px ASCII Art",
          title: work.title,
          mediaType: work.mediaType,
          updatedAt: work.updatedAt,
          settings: work.settings,
        };
        const slug = (work.title || "creation").toLowerCase().replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "");
        downloadBlob(new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" }), (slug || "creation") + "-settings.json");
      });

      leftActions.appendChild(btnDel);
      leftActions.appendChild(btnRename);
      leftActions.appendChild(btnShare);

      const btnOpen = document.createElement("button");
      btnOpen.className = "card-icon-btn";
      btnOpen.type = "button";
      btnOpen.title = "Ouvrir dans le Studio";
      btnOpen.textContent = "↗";
      btnOpen.addEventListener("click", (e) => {
        e.stopPropagation();
        openSavedWork(work);
      });

      top.appendChild(leftActions);
      top.appendChild(btnOpen);
      card.appendChild(top);

      const footer = document.createElement("div");
      footer.className = "work-card-footer";
      const titleEl = document.createElement("div");
      titleEl.className = "work-card-title";
      titleEl.textContent = work.title;
      const metaEl = document.createElement("div");
      metaEl.className = "work-card-meta";
      metaEl.textContent = mediaTypeLabel(work.mediaType) + " · " + formatShortDate(work.updatedAt);
      footer.appendChild(titleEl);
      footer.appendChild(metaEl);
      card.appendChild(footer);

      card.addEventListener("click", () => openSavedWork(work));
      worksGrid.appendChild(card);
    }
  }

  function setView(view) {
    currentView = view;
    const isGallery = view === "gallery";
    studioView.hidden = isGallery;
    galleryView.hidden = !isGallery;
    navStudio.classList.toggle("active", !isGallery);
    navGallery.classList.toggle("active", isGallery);
    if (isGallery) {
      refreshGallery().catch(console.error);
    }
  }

  navStudio.addEventListener("click", () => setView("studio"));
  navGallery.addEventListener("click", () => setView("gallery"));
  $("brandHome").addEventListener("click", () => setView("studio"));
  $("btnEmptyGoStudio").addEventListener("click", () => setView("studio"));
  $("btnNewWork").addEventListener("click", () => {
    activeWorkId = null;
    activeWorkTitle = "";
    activeWorkCreatedAt = null;
    updateActiveWorkUI();
    setView("studio");
    showStatus("Nouveau brouillon prêt");
  });

  document.querySelectorAll("#galleryFilters .gallery-filter-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      galleryFilter = btn.dataset.filter || "all";
      document.querySelectorAll("#galleryFilters .gallery-filter-btn").forEach((b) => {
        b.classList.toggle("active", b === btn);
      });
      refreshGallery().catch(console.error);
    });
  });

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      btnSaveWork.click();
      return;
    }
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "SELECT")) return;
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
      e.preventDefault();
      if (e.shiftKey) redo();
      else undo();
      return;
    }
    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
      e.preventDefault();
      redo();
      return;
    }
    if (e.code === "Space" && mediaType && currentView === "studio") {
      e.preventDefault();
      if (mediaType === "image" || mediaType === "gradient") setAnimateEffects(!animateEffects);
      else setPlaying(!playing);
    }
  });

  // ============================================================
  // INIT — Restore persisted settings across reloads!
  // ============================================================
  async function initStudio() {
    suppressPersist = true;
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
      await loadVideoFromUrl("./samples/test.mp4", "test.mp4", false, null, true).catch(() => {});
    } else if (sample === "image") {
      await loadImageFromUrl("./samples/test.png", "test.png", false, null, true).catch(() => {});
    } else if (sample === "gradient") {
      startGradientMode(true);
    } else if (persisted && persisted.activeWorkId && window.WorksStore) {
      const saved = await window.WorksStore.getWork(persisted.activeWorkId).catch(() => null);
      if (saved) {
        const latestState = { ...state };
        await openSavedWork({ ...saved, settings: latestState });
      }
    } else if (persisted && persisted.lastSource) {
      const ls = persisted.lastSource;
      if (ls.type === "gradient") {
        startGradientMode(true);
      } else if (ls.type === "video" && ls.path) {
        await loadVideoFromUrl(ls.path, ls.name || "test.mp4", false, null, true).catch(() => {});
      } else if (ls.type === "image" && ls.path) {
        await loadImageFromUrl(ls.path, ls.name || "test.png", false, null, true).catch(() => {});
      }
    }

    if (viewParam === "gallery") {
      setView("gallery");
    }
    suppressPersist = false;
    updateActiveWorkUI();
  }

  initStudio();
})();
