/**
 * webgl2-pipeline.js — 256px WebGL2 (#version 300 es) Multi-Pass Ping-Pong FBO GPU Pipeline
 * Zero-dependency procedural GLSL shader engine for 256px.
 */
(function (global) {
  "use strict";

  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  function hexToVec3(hex) {
    const h = String(hex || "#ffffff").replace("#", "").trim();
    const full = h.length === 3 ? h.split("").map((c) => c + c).join("") : h.padEnd(6, "0");
    const n = parseInt(full.slice(0, 6), 16) || 0;
    return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
  }

  const VS_FULLSCREEN = `#version 300 es
precision highp float;
out vec2 vUv;
void main() {
  vec2 pos = vec2((gl_VertexID == 1) ? 3.0 : -1.0, (gl_VertexID == 2) ? 3.0 : -1.0);
  vUv = pos * 0.5 + 0.5;
  gl_Position = vec4(pos, 0.0, 1.0);
}
`;

  const GLSL_COMMON = `#version 300 es
precision highp float;
in vec2 vUv;
out vec4 fragColor;

float hash12(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * 0.1031);
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.x + p3.y) * p3.z);
}

vec2 hash22(vec2 p) {
  vec3 p3 = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973));
  p3 += dot(p3, p3.yzx + 33.33);
  return fract((p3.xx + p3.yz) * p3.zy);
}

float luma(vec3 c) {
  return dot(c, vec3(0.299, 0.587, 0.114));
}

vec3 blendColor(vec3 base, vec3 top, float alpha, int mode) {
  vec3 res = top;
  if (mode == 1) { // screen
    res = 1.0 - (1.0 - base) * (1.0 - top);
  } else if (mode == 2) { // overlay
    res = mix(2.0 * base * top, 1.0 - 2.0 * (1.0 - base) * (1.0 - top), step(0.5, base));
  } else if (mode == 3) { // multiply
    res = base * top;
  } else if (mode == 4) { // difference
    res = abs(base - top);
  } else if (mode == 5) { // lighten
    res = max(base, top);
  }
  return mix(base, res, clamp(alpha, 0.0, 1.0));
}
`;

  // =========================================================================
  // 1. SOURCE SHADER (Gradient: Aurora FBM / Linear / Radial / Conic + Media)
  // =========================================================================
  const FS_SOURCE = GLSL_COMMON + `
uniform sampler2D uMedia;
uniform int uHasMedia;
uniform int uMediaFit; // 0=cover, 1=contain, 2=stretch
uniform vec2 uMediaSize;
uniform vec2 uRes;
uniform float uMediaScale;
uniform vec2 uMediaPan;
uniform float uMediaOpacity;

uniform int uHasGrad;
uniform int uGradMode; // 0=aurora, 1=linear, 2=radial, 3=conic
uniform vec3 uC1, uC2, uC3, uC4;
uniform float uAngle, uWarp, uFlow, uScale, uContrast, uGradOpacity;
uniform int uGradBlend; // 0=normal, 1=screen, 2=overlay, 3=multiply
uniform float uTime;

// 2D Simplex Noise
vec3 mod289(vec3 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec2 mod289(vec2 x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
vec3 permute(vec3 x) { return mod289(((x * 34.0) + 1.0) * x); }

float snoise(vec2 v) {
  const vec4 C = vec4(0.211324865405187, 0.366025403784439, -0.577350269189626, 0.024390243902439);
  vec2 i  = floor(v + dot(v, C.yy));
  vec2 x0 = v - i + dot(i, C.xx);
  vec2 i1 = (x0.x > x0.y) ? vec2(1.0, 0.0) : vec2(0.0, 1.0);
  vec4 x12 = x0.xyxy + C.xxzz;
  x12.xy -= i1;
  i = mod289(i);
  vec3 p = permute(permute(i.y + vec3(0.0, i1.y, 1.0)) + i.x + vec3(0.0, i1.x, 1.0));
  vec3 m = max(0.5 - vec3(dot(x0, x0), dot(x12.xy, x12.xy), dot(x12.zw, x12.zw)), 0.0);
  m = m * m;
  m = m * m;
  vec3 x = 2.0 * fract(p * C.www) - 1.0;
  vec3 h = abs(x) - 0.5;
  vec3 ox = floor(x + 0.5);
  vec3 a0 = x - ox;
  m *= 1.79284291400159 - 0.85373472095314 * (a0 * a0 + h * h);
  vec3 g;
  g.x  = a0.x  * x0.x  + h.x  * x0.y;
  g.yz = a0.yz * x12.xz + h.yz * x12.yw;
  return 130.0 * dot(m, g);
}

float fbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  for (int i = 0; i < 4; i++) {
    v += a * snoise(p);
    p = rot * p * 2.02 + vec2(1.7, 9.2);
    a *= 0.5;
  }
  return v;
}

vec3 evalGradient(vec2 uv) {
  float aspect = uRes.x / max(1.0, uRes.y);
  vec2 p = (uv - 0.5) * 2.0 / max(0.25, uScale);
  p.x *= aspect * 0.78;
  float flow = uTime * uFlow;
  float cA = cos(uAngle);
  float sA = sin(uAngle);
  float u = 0.5;
  float v = 0.5;

  if (uGradMode == 1) { // linear
    float proj = (p.x * cA - p.y * sA) * 0.45 + 0.5;
    float wv = uWarp * 0.22 * snoise(p * 1.3 + vec2(flow * 0.35, -flow * 0.28));
    u = clamp(proj + wv, 0.0, 1.0);
    v = clamp(0.5 + 0.5 * sin((p.x * sA + p.y * cA) * 1.6 + flow * 0.8), 0.0, 1.0);
  } else if (uGradMode == 2) { // radial
    vec2 dp = p + vec2(sin(flow * 0.55), cos(flow * 0.48)) * 0.16 * uWarp;
    float r = length(dp);
    float n = snoise(dp * 1.4 - flow * 0.3) * 0.18 * uWarp;
    u = clamp(1.0 - r * 0.72 + n, 0.0, 1.0);
    v = clamp(0.5 + 0.5 * atan(dp.y, dp.x) / 3.14159265, 0.0, 1.0);
  } else if (uGradMode == 3) { // conic
    float r = length(p);
    float a = atan(p.y, p.x) + uAngle + flow * 0.38 + uWarp * 0.65 * snoise(p * 1.1 + flow * 0.25);
    u = fract(a / 6.2831853);
    v = clamp(r * 0.62, 0.0, 1.0);
  } else { // aurora: domain-warped FBM
    vec2 q = vec2(
      fbm(p * 0.95 + vec2(flow * 0.18, -flow * 0.14)),
      fbm(p * 0.95 + vec2(5.2 - flow * 0.15, 1.3 + flow * 0.19))
    );
    vec2 r = vec2(
      fbm(p * 1.1 + uWarp * 1.45 * q + vec2(1.7 + flow * 0.12, 9.2 - flow * 0.1)),
      fbm(p * 1.1 + uWarp * 1.45 * q + vec2(8.3 - flow * 0.14, 2.8 + flow * 0.16))
    );
    float f = fbm(p * 0.85 + uWarp * 1.2 * r);
    u = clamp(0.5 + 0.62 * f + 0.22 * q.x, 0.0, 1.0);
    v = clamp(0.5 + 0.55 * r.y + 0.25 * q.y, 0.0, 1.0);
  }

  vec3 top = mix(uC1, uC2, smoothstep(0.0, 1.0, u));
  vec3 bot = mix(uC3, uC4, smoothstep(0.0, 1.0, u));
  vec3 col = mix(top, bot, smoothstep(0.0, 1.0, v));
  col = (col - 0.5) * uContrast + 0.5;
  return clamp(col, 0.0, 1.0);
}

void main() {
  vec3 base = vec3(0.027, 0.027, 0.043); // #07070B

  if (uHasMedia == 1) {
    vec2 mUv = vUv;
    if (uMediaFit != 2) {
      float scaleBase = (uMediaFit == 1)
        ? min(uRes.x / max(1.0, uMediaSize.x), uRes.y / max(1.0, uMediaSize.y))
        : max(uRes.x / max(1.0, uMediaSize.x), uRes.y / max(1.0, uMediaSize.y));
      float s = scaleBase * max(0.2, uMediaScale);
      vec2 drawn = uMediaSize * s;
      vec2 pix = vUv * uRes;
      vec2 offset = (uRes - drawn) * 0.5 + vec2(uMediaPan.x, -uMediaPan.y) * uRes * 0.5;
      mUv = (pix - offset) / max(vec2(1.0), drawn);
    }
    if (mUv.x >= 0.0 && mUv.x <= 1.0 && mUv.y >= 0.0 && mUv.y <= 1.0) {
      vec4 mc = texture(uMedia, mUv);
      base = mix(base, mc.rgb, mc.a * uMediaOpacity);
    }
    if (uHasGrad == 1) {
      vec3 gCol = evalGradient(vUv);
      int bMode = (uGradBlend == 0) ? 1 : uGradBlend;
      base = blendColor(base, gCol, uGradOpacity * 0.65, bMode);
    }
  } else if (uHasGrad == 1) {
    vec3 gCol = evalGradient(vUv);
    base = mix(base, gCol, uGradOpacity);
  }

  fragColor = vec4(clamp(base, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 2. BLOBS SHADER (Smooth-Minimum SDF Metaballs + Volumetric Glow)
  // =========================================================================
  const FS_BLOBS = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform int uCount;
uniform float uSize, uSoftness, uSpeed, uOpacity, uTime;
uniform int uBlend;
uniform vec3 uC1, uC2, uC3;

float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(0.001, k), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

void main() {
  vec3 base = texture(uTex, vUv).rgb;
  float aspect = uRes.x / max(1.0, uRes.y);
  vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);

  float d = 10.0;
  vec3 colAcc = vec3(0.0);
  float wAcc = 0.0;
  float k = 0.12 + uSoftness * 0.35;
  float t = uTime * uSpeed;

  for (int i = 0; i < 10; i++) {
    if (i >= uCount) break;
    float fi = float(i);
    vec2 center = vec2(
      0.34 * aspect * sin(t * (0.55 + fi * 0.13) + fi * 1.9),
      0.32 * cos(t * (0.48 + fi * 0.11) + fi * 2.4)
    );
    float rad = uSize * (0.36 + 0.14 * sin(t * 0.7 + fi * 1.3));
    float di = length(p - center) - rad;
    d = smin(d, di, k);

    vec3 ci = (i % 3 == 0) ? uC1 : ((i % 3 == 1) ? uC2 : uC3);
    float wi = exp(-max(0.0, di + rad * 0.5) * (4.5 - uSoftness * 2.2));
    colAcc += ci * wi;
    wAcc += wi;
  }

  vec3 blobCol = colAcc / max(0.0001, wAcc);
  float edgeSoft = 0.06 + uSoftness * 0.34;
  float body = 1.0 - smoothstep(-edgeSoft * 0.5, edgeSoft, d);
  float halo = exp(-max(0.0, d) * (5.0 - uSoftness * 3.0)) * 0.55;
  float mask = clamp(body + halo, 0.0, 1.0);

  vec3 outCol = blendColor(base, blobCol * (0.75 + 0.5 * body), mask * uOpacity, uBlend);
  fragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 3. PATTERN SHADER (Anti-Aliased SDF Geometric Patterns)
  // =========================================================================
  const FS_PATTERN = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform int uMode; // 0=grid, 1=dots, 2=stripes, 3=cross, 4=checker, 5=rings
uniform float uScale, uThickness, uOpacity, uRotation, uTime;
uniform vec3 uColor;
uniform int uBlend;

void main() {
  vec3 base = texture(uTex, vUv).rgb;
  vec2 p = (vUv - 0.5) * uRes;
  float c = cos(uRotation), s = sin(uRotation);
  p = mat2(c, -s, s, c) * p;

  float sc = max(4.0, uScale);
  float mask = 0.0;

  if (uMode == 0) { // grid
    vec2 g = abs(fract(p / sc + 0.5) - 0.5) * sc;
    float d = min(g.x, g.y);
    float w = max(0.6, sc * uThickness * 0.35);
    float aa = max(0.8, fwidth(d));
    mask = 1.0 - smoothstep(w - aa, w + aa, d);
  } else if (uMode == 1) { // dots
    vec2 g = (fract(p / sc + 0.5) - 0.5) * sc;
    float d = length(g);
    float r = sc * clamp(uThickness * 0.55, 0.04, 0.48);
    float aa = max(0.8, fwidth(d));
    mask = 1.0 - smoothstep(r - aa, r + aa, d);
  } else if (uMode == 2) { // stripes
    float d = abs(fract(p.x / sc + 0.5) - 0.5) * sc;
    float w = sc * clamp(uThickness * 0.5, 0.03, 0.48);
    float aa = max(0.8, fwidth(d));
    mask = 1.0 - smoothstep(w - aa, w + aa, d);
  } else if (uMode == 3) { // cross
    vec2 g = abs((fract(p / sc + 0.5) - 0.5) * sc);
    float arm = sc * 0.36;
    float w = max(0.8, sc * uThickness * 0.22);
    float d1 = max(g.x - w, g.y - arm);
    float d2 = max(g.y - w, g.x - arm);
    float d = min(d1, d2);
    float aa = max(0.8, fwidth(d));
    mask = 1.0 - smoothstep(-aa, aa, d);
  } else if (uMode == 4) { // checker
    vec2 cell = floor(p / sc);
    mask = mod(cell.x + cell.y, 2.0);
  } else { // rings
    float r = length(p) - uTime * 18.0;
    float d = abs(fract(r / sc + 0.5) - 0.5) * sc;
    float w = max(0.8, sc * uThickness * 0.35);
    float aa = max(0.8, fwidth(d));
    mask = 1.0 - smoothstep(w - aa, w + aa, d);
  }

  vec3 outCol = blendColor(base, uColor, mask * uOpacity, uBlend);
  fragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 4. ADJUST SHADER (Grade, Hue, Gamma, Unsharp Mask, Invert, Duotone)
  // =========================================================================
  const FS_ADJUST = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uBrightness, uContrast, uSaturation, uHue, uGamma, uSharpness;
uniform int uInvert, uThreshold;
uniform float uThresholdLevel;
uniform vec3 uDuoDark, uDuoLight;

vec3 hueShift(vec3 col, float angle) {
  const vec3 k = vec3(0.57735026919);
  float cosA = cos(angle);
  return col * cosA + cross(k, col) * sin(angle) + k * dot(k, col) * (1.0 - cosA);
}

void main() {
  vec2 px = 1.0 / uRes;
  vec3 c = texture(uTex, vUv).rgb;

  if (uSharpness > 0.001) {
    vec3 blur = (
      texture(uTex, vUv + vec2(px.x, 0.0)).rgb +
      texture(uTex, vUv - vec2(px.x, 0.0)).rgb +
      texture(uTex, vUv + vec2(0.0, px.y)).rgb +
      texture(uTex, vUv - vec2(0.0, px.y)).rgb
    ) * 0.25;
    c = c + (c - blur) * (uSharpness * 1.6);
  }

  c = (c - 0.5) * uContrast + 0.5 + uBrightness;
  c = clamp(c, 0.0, 1.0);

  if (abs(uGamma - 1.0) > 0.005) {
    c = pow(max(c, vec3(0.0)), vec3(1.0 / max(0.1, uGamma)));
  }

  float g = luma(c);
  c = mix(vec3(g), c, uSaturation);

  if (abs(uHue) > 0.001) {
    c = hueShift(c, uHue);
  }

  c = clamp(c, 0.0, 1.0);

  if (uInvert == 1) {
    c = 1.0 - c;
  }

  if (uThreshold == 1) {
    float lv = luma(c);
    float m = smoothstep(uThresholdLevel - 0.02, uThresholdLevel + 0.02, lv);
    c = mix(uDuoDark, uDuoLight, m);
  }

  fragColor = vec4(clamp(c, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 5. OPTICS SHADER (Barrel/Fisheye, Radial Chromatic, Spectral Prism)
  // =========================================================================
  const FS_OPTICS = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uChromatic, uBarrel, uPrism;

vec2 barrelDistort(vec2 uv, float k) {
  vec2 p = uv * 2.0 - 1.0;
  float r2 = dot(p, p);
  p *= (1.0 + k * r2);
  return p * 0.5 + 0.5;
}

void main() {
  vec2 uv = barrelDistort(vUv, uBarrel * 0.55);
  vec2 dir = (uv - 0.5);
  float dist = length(dir);
  vec2 rad = (dist > 0.0001) ? (dir / dist) : vec2(0.0);

  vec2 caOff = rad * (uChromatic / max(1.0, uRes.x)) * (0.4 + dist * 1.4);
  float r = texture(uTex, clamp(uv + caOff, 0.0, 1.0)).r;
  float g = texture(uTex, clamp(uv, 0.0, 1.0)).g;
  float b = texture(uTex, clamp(uv - caOff, 0.0, 1.0)).b;
  vec3 col = vec3(r, g, b);

  if (uPrism > 0.005) {
    vec2 pDir = vec2(rad.y, -rad.x) * (0.018 * uPrism * (0.35 + dist));
    vec3 spec = vec3(0.0);
    const vec3 w0 = vec3(1.0, 0.05, 0.0);
    const vec3 w1 = vec3(0.85, 0.55, 0.0);
    const vec3 w2 = vec3(0.15, 0.95, 0.25);
    const vec3 w3 = vec3(0.0, 0.65, 0.95);
    const vec3 w4 = vec3(0.45, 0.1, 1.0);
    spec += texture(uTex, clamp(uv - pDir * 2.0, 0.0, 1.0)).rgb * w0;
    spec += texture(uTex, clamp(uv - pDir * 1.0, 0.0, 1.0)).rgb * w1;
    spec += texture(uTex, clamp(uv,             0.0, 1.0)).rgb * w2;
    spec += texture(uTex, clamp(uv + pDir * 1.0, 0.0, 1.0)).rgb * w3;
    spec += texture(uTex, clamp(uv + pDir * 2.0, 0.0, 1.0)).rgb * w4;
    spec /= (w0 + w1 + w2 + w3 + w4);
    col = mix(col, spec, clamp(uPrism * 0.72, 0.0, 0.95));
  }

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 6. WAVES SHADER (Sub-Pixel Bilinear UV Displacement)
  // =========================================================================
  const FS_WAVES = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform int uMode; // 0=ripple, 1=sineH, 2=sineV, 3=swirl, 4=drift
uniform float uAmp, uFreq, uSpeed, uTime;

void main() {
  vec2 uv = vUv;
  float t = uTime * uSpeed * 2.2;
  vec2 amp = vec2(uAmp) / uRes;

  if (uMode == 0) { // ripple
    vec2 p = (uv - 0.5) * vec2(uRes.x / max(1.0, uRes.y), 1.0);
    float d = length(p);
    vec2 dir = (d > 0.0001) ? p / d : vec2(0.0);
    float w = sin(d * uFreq * 10.0 - t * 2.0) * exp(-d * 1.1);
    uv += dir * w * amp * 1.4;
  } else if (uMode == 1) { // sineH
    uv.x += sin(uv.y * uFreq * 6.28318 + t) * amp.x;
  } else if (uMode == 2) { // sineV
    uv.y += sin(uv.x * uFreq * 6.28318 + t) * amp.y;
  } else if (uMode == 3) { // swirl
    vec2 p = uv - 0.5;
    float r = length(p);
    float ang = (uAmp * 0.05) * exp(-r * (1.2 + uFreq * 0.25)) * sin(t * 0.45 + 1.2);
    float c = cos(ang), s = sin(ang);
    uv = mat2(c, -s, s, c) * p + 0.5;
  } else { // drift
    uv.x += sin(uv.y * uFreq * 4.5 + t * 0.9) * cos(uv.x * uFreq * 2.5 - t * 0.6) * amp.x;
    uv.y += cos(uv.x * uFreq * 4.5 - t * 0.8) * sin(uv.y * uFreq * 2.5 + t * 0.7) * amp.y;
  }

  fragColor = vec4(texture(uTex, clamp(uv, 0.001, 0.999)).rgb, 1.0);
}
`;

  // =========================================================================
  // 7. GLASS SHADER (Pryzm-Grade Fluted, Mosaic, Ripple, Frosted)
  // =========================================================================
  const FS_GLASS = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform int uMode; // 0=fluted, 1=mosaic, 2=ripple, 3=frosted
uniform float uRibs, uRefraction, uHighlight, uShadow, uBlur, uTime;

void main() {
  vec3 col = vec3(0.0);

  if (uMode == 0) { // Fluted cylindrical glass ribs
    float cell = vUv.x * uRibs;
    float f = fract(cell) * 2.0 - 1.0; // -1..1 across rib
    float curve = sin(f * 1.5707963);
    float z = sqrt(max(0.02, 1.0 - f * f));
    float refractAmt = (uRefraction * 0.042) * curve / max(0.35, z);
    float ca = refractAmt * 0.14;

    vec2 uvR = clamp(vec2(vUv.x - refractAmt - ca, vUv.y + curve * uRefraction * 0.004), 0.001, 0.999);
    vec2 uvG = clamp(vec2(vUv.x - refractAmt,      vUv.y), 0.001, 0.999);
    vec2 uvB = clamp(vec2(vUv.x - refractAmt + ca, vUv.y - curve * uRefraction * 0.004), 0.001, 0.999);

    col = vec3(texture(uTex, uvR).r, texture(uTex, uvG).g, texture(uTex, uvB).b);

    // Specular Fresnel highlight + ribbed groove shadow
    float spec = pow(clamp(1.0 - abs(f + 0.32) * 1.45, 0.0, 1.0), 4.0) * uHighlight;
    float rim  = pow(abs(f), 5.0) * uHighlight * 0.35;
    float shd  = pow(clamp(abs(f - 0.55), 0.0, 1.0), 2.5) * uShadow * 0.65;
    float groove = smoothstep(0.84, 1.0, abs(f)) * uShadow * 0.55;
    col = col * (1.0 - shd - groove) + vec3(spec + rim);
  } else if (uMode == 1) { // Mosaic refractive glass tiles
    float aspect = uRes.x / max(1.0, uRes.y);
    vec2 tiles = vec2(uRibs, max(4.0, floor(uRibs / aspect)));
    vec2 f = fract(vUv * tiles) * 2.0 - 1.0;
    vec2 off = sin(f * 1.5707963) * (uRefraction * 0.032);
    vec2 ca = off * 0.16;
    col = vec3(
      texture(uTex, clamp(vUv - off - ca, 0.001, 0.999)).r,
      texture(uTex, clamp(vUv - off,      0.001, 0.999)).g,
      texture(uTex, clamp(vUv - off + ca, 0.001, 0.999)).b
    );
    float edge = max(abs(f.x), abs(f.y));
    float spec = pow(clamp(1.0 - length(f + vec2(0.3, -0.3)) * 0.9, 0.0, 1.0), 3.0) * uHighlight * 0.85;
    float bevel = smoothstep(0.82, 1.0, edge) * uShadow * 0.65;
    col = col * (1.0 - bevel) + vec3(spec);
  } else if (uMode == 2) { // Ripple concentric glass lenses
    float aspect = uRes.x / max(1.0, uRes.y);
    vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
    float d = length(p);
    vec2 dir = (d > 0.0001) ? p / d : vec2(0.0);
    float phase = d * uRibs * 1.2 - uTime * 1.2;
    float wave = sin(phase);
    float slope = cos(phase);
    vec2 off = dir * wave * (uRefraction * 0.032);
    vec2 ca = off * 0.15;
    col = vec3(
      texture(uTex, clamp(vUv - off - ca, 0.001, 0.999)).r,
      texture(uTex, clamp(vUv - off,      0.001, 0.999)).g,
      texture(uTex, clamp(vUv - off + ca, 0.001, 0.999)).b
    );
    float spec = pow(max(0.0, slope), 5.0) * uHighlight * 0.75;
    float shd = max(0.0, -slope) * uShadow * 0.45;
    col = col * (1.0 - shd) + vec3(spec);
  } else { // Frosted multi-tap Vogel-disk blur
    vec3 acc = vec3(0.0);
    float radius = max(1.0, uBlur) * 1.5;
    float ang0 = hash12(gl_FragCoord.xy) * 6.2831853;
    const float GOLDEN = 2.39996323;
    for (int i = 0; i < 24; i++) {
      float fi = float(i) + 0.5;
      float r = sqrt(fi / 24.0) * radius;
      float a = fi * GOLDEN + ang0;
      vec2 off = vec2(cos(a), sin(a)) * r / uRes;
      acc += texture(uTex, clamp(vUv + off, 0.001, 0.999)).rgb;
    }
    col = acc / 24.0;
    float frostSpec = (hash12(gl_FragCoord.xy * 0.75) - 0.5) * uHighlight * 0.09;
    col += vec3(frostSpec);
  }

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 8. PIXELATE SHADER (Square, Mosaic, Diamond)
  // =========================================================================
  const FS_PIXELATE = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform int uMode; // 0=square, 1=mosaic, 2=diamond
uniform float uSize;

void main() {
  float sz = max(2.0, uSize);
  vec2 pix = vUv * uRes;
  vec2 sampleUv = vUv;
  float shade = 1.0;

  if (uMode == 0) { // square
    vec2 cell = (floor(pix / sz) + 0.5) * sz;
    sampleUv = cell / uRes;
  } else if (uMode == 1) { // mosaic with subtle bevel/grout
    vec2 cellIdx = floor(pix / sz);
    vec2 local = fract(pix / sz);
    sampleUv = ((cellIdx + 0.5) * sz) / uRes;
    float border = step(0.08, local.x) * step(0.08, local.y) * step(local.x, 0.92) * step(local.y, 0.92);
    shade = mix(0.68, 1.04 - 0.08 * (local.x + local.y), border);
  } else { // diamond (45-deg rotated grid)
    float c = 0.70710678;
    vec2 rot = mat2(c, -c, c, c) * pix;
    vec2 cell = (floor(rot / sz) + 0.5) * sz;
    vec2 back = mat2(c, c, -c, c) * cell;
    sampleUv = back / uRes;
  }

  vec3 col = texture(uTex, clamp(sampleUv, 0.001, 0.999)).rgb * shade;
  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 9. PLAID SHADER (Woven Directional Tartan Streaks)
  // =========================================================================
  const FS_PLAID = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uScale, uStrength, uMix;

void main() {
  vec3 orig = texture(uTex, vUv).rgb;
  float sc = max(4.0, uScale);
  vec2 cell = floor(vUv * uRes / sc);
  vec2 local = fract(vUv * uRes / sc);

  // Sample 5-tap horizontal and vertical streaks
  vec3 hAcc = vec3(0.0);
  vec3 vAcc = vec3(0.0);
  for (int i = -2; i <= 2; i++) {
    float fi = float(i) * (sc * 1.4);
    hAcc += texture(uTex, clamp(vec2(vUv.x + fi / uRes.x, (cell.y + 0.5) * sc / uRes.y), 0.001, 0.999)).rgb;
    vAcc += texture(uTex, clamp(vec2((cell.x + 0.5) * sc / uRes.x, vUv.y + fi / uRes.y), 0.001, 0.999)).rgb;
  }
  hAcc *= 0.2;
  vAcc *= 0.2;

  float parity = mod(cell.x + cell.y, 2.0);
  float stripeH = smoothstep(0.15, 0.35, local.y) * (1.0 - smoothstep(0.65, 0.85, local.y));
  float stripeV = smoothstep(0.15, 0.35, local.x) * (1.0 - smoothstep(0.65, 0.85, local.x));
  vec3 weave = mix(
    mix(hAcc, vAcc, 0.5 + (parity - 0.5) * 0.45),
    mix(vAcc, hAcc, stripeH * 0.5 + stripeV * 0.5),
    uStrength
  );

  // Subtle fabric thread texture
  float thread = 0.94 + 0.06 * sin((vUv.x * uRes.x + vUv.y * uRes.y) * 1.5);
  vec3 outCol = mix(orig, weave * thread, uMix);
  fragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 10. EDGE SHADER (Sobel, Prewitt, Laplacian, Contour, Crosshatch)
  // =========================================================================
  const FS_EDGE = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform int uMode; // 0=sobel, 1=prewitt, 2=laplacian, 3=contour, 4=crosshatch
uniform float uStrength, uThreshold, uMix;
uniform vec3 uColor, uBgColor;

float lumAt(vec2 uv) {
  return luma(texture(uTex, clamp(uv, 0.001, 0.999)).rgb);
}

void main() {
  vec3 orig = texture(uTex, vUv).rgb;
  vec2 px = 1.0 / uRes;

  // Multi-scale gradient (1px + 2px) so smooth gradients produce crisp edges
  float e = 0.0;

  if (uMode == 0 || uMode == 1) { // Sobel / Prewitt
    float k = (uMode == 0) ? 2.0 : 1.0;
    float mag = 0.0;
    for (int s = 1; s <= 2; s++) {
      vec2 d = px * float(s);
      float tl = lumAt(vUv + vec2(-d.x,  d.y));
      float tc = lumAt(vUv + vec2( 0.0,  d.y));
      float tr = lumAt(vUv + vec2( d.x,  d.y));
      float ml = lumAt(vUv + vec2(-d.x,  0.0));
      float mr = lumAt(vUv + vec2( d.x,  0.0));
      float bl = lumAt(vUv + vec2(-d.x, -d.y));
      float bc = lumAt(vUv + vec2( 0.0, -d.y));
      float br = lumAt(vUv + vec2( d.x, -d.y));
      float gx = -tl - k * ml - bl + tr + k * mr + br;
      float gy = -tl - k * tc - tr + bl + k * bc + br;
      float norm = (uMode == 0) ? 4.0 : 3.0;
      mag = max(mag, length(vec2(gx, gy)) / norm);
    }
    e = smoothstep(uThreshold, uThreshold + 0.18, mag * uStrength);
  } else if (uMode == 2) { // Laplacian
    float c = lumAt(vUv);
    float sum =
      lumAt(vUv + vec2(-px.x, 0.0)) + lumAt(vUv + vec2(px.x, 0.0)) +
      lumAt(vUv + vec2(0.0, -px.y)) + lumAt(vUv + vec2(0.0, px.y)) +
      lumAt(vUv + vec2(-2.0 * px.x, 0.0)) + lumAt(vUv + vec2(2.0 * px.x, 0.0)) +
      lumAt(vUv + vec2(0.0, -2.0 * px.y)) + lumAt(vUv + vec2(0.0, 2.0 * px.y));
    float lap = abs(sum * 0.125 - c) * 6.0 * uStrength;
    e = smoothstep(uThreshold, uThreshold + 0.22, lap);
  } else if (uMode == 3) { // Contour isolines
    float lv = lumAt(vUv);
    float bands = 6.0 + uStrength * 3.5;
    float v = lv * bands;
    float dist = abs(fract(v + 0.5) - 0.5);
    float fw = max(0.015, fwidth(v));
    float lineW = clamp(0.08 + uThreshold * 0.15, 0.04, 0.25);
    e = 1.0 - smoothstep(lineW - fw, lineW + fw, dist);
  } else { // Crosshatch directional ink
    float lv = lumAt(vUv);
    vec2 p = gl_FragCoord.xy;
    float spacing = max(4.0, 10.0 - uStrength * 1.3);
    float h1 = abs(fract((p.x + p.y) / spacing) - 0.5);
    float h2 = abs(fract((p.x - p.y) / spacing) - 0.5);
    float h3 = abs(fract(p.y / (spacing * 0.85)) - 0.5);
    float ink = 0.0;
    if (lv < 0.78 - uThreshold * 0.3) ink = max(ink, 1.0 - smoothstep(0.06, 0.14, h1));
    if (lv < 0.52 - uThreshold * 0.2) ink = max(ink, 1.0 - smoothstep(0.06, 0.14, h2));
    if (lv < 0.28)                    ink = max(ink, 1.0 - smoothstep(0.06, 0.14, h3));
    e = ink;
  }

  vec3 styled = mix(uBgColor, uColor, clamp(e, 0.0, 1.0));
  vec3 outCol = mix(orig, styled, uMix);
  fragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 11. HALFTONE SHADER (Rotated SDF Dot/Line, Color / Mono / CMYK)
  // =========================================================================
  const FS_HALFTONE = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform int uMode;  // 0=color, 1=mono, 2=cmyk
uniform int uShape; // 0=dot, 1=line
uniform float uCellSize, uAngle, uContrast;
uniform vec3 uBgColor, uInkColor;

float screenMask(vec2 pix, float angleDeg, float cellSize, float val) {
  float a = radians(angleDeg);
  float c = cos(a), s = sin(a);
  vec2 rp = mat2(c, -s, s, c) * pix;
  vec2 local = fract(rp / cellSize) - 0.5;
  float r = clamp(val, 0.0, 1.0) * 0.56;
  float d = (uShape == 1) ? abs(local.y) : length(local);
  float aa = max(0.015, 1.1 / cellSize);
  return 1.0 - smoothstep(r - aa, r + aa, d);
}

vec3 sampleCell(vec2 pix, float angleDeg, float cellSize) {
  float a = radians(angleDeg);
  float c = cos(a), s = sin(a);
  mat2 R = mat2(c, -s, s, c);
  mat2 Rinv = mat2(c, s, -s, c);
  vec2 rp = R * pix;
  vec2 cellCenter = (floor(rp / cellSize) + 0.5) * cellSize;
  vec2 origPix = Rinv * cellCenter;
  vec3 col = texture(uTex, clamp(origPix / uRes, 0.001, 0.999)).rgb;
  return clamp((col - 0.5) * uContrast + 0.5, 0.0, 1.0);
}

void main() {
  vec2 pix = vUv * uRes;
  float sz = max(3.0, uCellSize);
  vec3 outCol = uBgColor;

  if (uMode == 0) { // color
    vec3 col = sampleCell(pix, uAngle, sz);
    float lum = luma(col);
    float m = screenMask(pix, uAngle, sz, sqrt(clamp(lum, 0.0, 1.0)));
    outCol = mix(uBgColor, col, m);
  } else if (uMode == 1) { // mono
    vec3 col = sampleCell(pix, uAngle, sz);
    float lum = luma(col);
    float m = screenMask(pix, uAngle, sz, sqrt(clamp(lum, 0.0, 1.0)));
    outCol = mix(uBgColor, uInkColor, m);
  } else { // CMYK print screening (15, 75, 0, 45 deg)
    vec3 cC = sampleCell(pix, 15.0, sz);
    vec3 cM = sampleCell(pix, 75.0, sz);
    vec3 cY = sampleCell(pix, 0.0,  sz);
    vec3 cK = sampleCell(pix, 45.0, sz);

    float kC = 1.0 - max(cC.r, max(cC.g, cC.b));
    float kM = 1.0 - max(cM.r, max(cM.g, cM.b));
    float kY = 1.0 - max(cY.r, max(cY.g, cY.b));
    float kK = 1.0 - max(cK.r, max(cK.g, cK.b));

    float C = (1.0 - cC.r - kC) / max(0.001, 1.0 - kC);
    float M = (1.0 - cM.g - kM) / max(0.001, 1.0 - kM);
    float Y = (1.0 - cY.b - kY) / max(0.001, 1.0 - kY);

    float mC = screenMask(pix, 15.0, sz, sqrt(clamp(C, 0.0, 1.0)));
    float mM = screenMask(pix, 75.0, sz, sqrt(clamp(M, 0.0, 1.0)));
    float mY = screenMask(pix, 0.0,  sz, sqrt(clamp(Y, 0.0, 1.0)));
    float mK = screenMask(pix, 45.0, sz, sqrt(clamp(kK, 0.0, 1.0)));

    // Subtractive CMYK inks on warm paper / bg
    vec3 paper = vec3(0.96, 0.95, 0.92);
    vec3 ink = paper;
    ink *= mix(vec3(1.0), vec3(0.08, 0.72, 0.92), mC);
    ink *= mix(vec3(1.0), vec3(0.93, 0.16, 0.56), mM);
    ink *= mix(vec3(1.0), vec3(0.98, 0.88, 0.12), mY);
    ink *= mix(vec3(1.0), vec3(0.08, 0.08, 0.10), mK);
    outCol = ink;
  }

  fragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 12. DITHER SHADER (Crisp GPU 8x8 Bayer Ordered Dithering + Palette Quant)
  // =========================================================================
  const FS_DITHER = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uScale, uStrength;
uniform int uPalLen;
uniform vec3 uPalette[16];

float bayer8(ivec2 p) {
  int x = p.x & 7;
  int y = p.y & 7;
  int v = 0;
  int mask = 4;
  int xc = x ^ y;
  // Standard recursive 8x8 Bayer index (0..63)
  v |= ((xc & 4) >> 2) << 1;
  v |= ((y  & 4) >> 2) << 0;
  v |= ((xc & 2) >> 1) << 3;
  v |= ((y  & 2) >> 1) << 2;
  v |= ((xc & 1) >> 0) << 5;
  v |= ((y  & 1) >> 0) << 4;
  return (float(v) + 0.5) / 64.0 - 0.5;
}

vec3 nearestPal(vec3 c) {
  vec3 best = uPalette[0];
  float bestD = 1e9;
  for (int i = 0; i < 16; i++) {
    if (i >= uPalLen) break;
    vec3 diff = c - uPalette[i];
    float d = dot(diff, diff);
    if (d < bestD) {
      bestD = d;
      best = uPalette[i];
    }
  }
  return best;
}

void main() {
  float sc = max(1.0, floor(uScale));
  vec2 cell = floor(gl_FragCoord.xy / sc);
  vec2 sampleUv = ((cell + 0.5) * sc) / uRes;
  vec3 c = texture(uTex, clamp(sampleUv, 0.001, 0.999)).rgb;
  float b = bayer8(ivec2(cell)) * 0.36 * uStrength;
  vec3 q = nearestPal(clamp(c + vec3(b), 0.0, 1.0));
  fragColor = vec4(q, 1.0);
}
`;

  // =========================================================================
  // 13. ASCII SHADER (GPU Glyph Atlas + Procedural 2x4 SDF Braille + 15 LUTs)
  // =========================================================================
  const FS_ASCII = GLSL_COMMON + `
uniform sampler2D uTex;
uniform sampler2D uAtlas;
uniform vec2 uRes;
uniform float uCols, uRows, uCharCount;
uniform int uStyle; // 0=hero,1=vermilion,2=matrix,3=braille,4=newspaper,5=mono,6=color,7=palette
uniform float uContrast, uBrightness, uThreshold, uSideVig;
uniform int uSpatialDither;
uniform vec3 uBgColor;
uniform int uPalLen;
uniform vec3 uPalette[16];

vec3 heroMintLut(float t) {
  t = clamp(t, 0.0, 1.0);
  if (t < 0.35) {
    return mix(vec3(0.024, 0.094, 0.133), vec3(0.071, 0.502, 0.455), t / 0.35);
  } else if (t < 0.72) {
    return mix(vec3(0.071, 0.502, 0.455), vec3(0.439, 0.949, 0.800), (t - 0.35) / 0.37);
  }
  return mix(vec3(0.439, 0.949, 0.800), vec3(0.910, 1.000, 0.973), (t - 0.72) / 0.28);
}

vec3 nearestPal(vec3 c) {
  vec3 best = uPalette[0];
  float bestD = 1e9;
  for (int i = 0; i < 16; i++) {
    if (i >= uPalLen) break;
    vec3 diff = c - uPalette[i];
    float d = dot(diff, diff);
    if (d < bestD) { bestD = d; best = uPalette[i]; }
  }
  return best;
}

vec3 styleColor(vec3 rgb, float lum) {
  if (uStyle == 0) return heroMintLut(lum);
  if (uStyle == 1) { // vermilion
    return vec3(mix(0.35, 1.0, lum), mix(0.09, 0.42, lum * lum), mix(0.05, 0.27, lum * lum));
  }
  if (uStyle == 2 || uStyle == 3) { // matrix / braille
    return vec3(mix(0.04, 0.65, pow(lum, 2.2)), mix(0.31, 1.0, lum), mix(0.14, 0.76, pow(lum, 2.0)));
  }
  if (uStyle == 4) { // newspaper
    float v = mix(0.86, 0.07, lum);
    return vec3(v);
  }
  if (uStyle == 5) { // mono
    float v = mix(0.24, 0.98, lum);
    return vec3(v);
  }
  if (uStyle == 7 && uPalLen > 0) {
    return nearestPal(rgb);
  }
  return rgb;
}

float bayer4(ivec2 p) {
  const float m[16] = float[16](
     0.0,  8.0,  2.0, 10.0,
    12.0,  4.0, 14.0,  6.0,
     3.0, 11.0,  1.0,  9.0,
    15.0,  7.0, 13.0,  5.0
  );
  return (m[(p.y & 3) * 4 + (p.x & 3)] / 16.0) - 0.5;
}

void main() {
  // Top-down grid coordinates for clean alignment
  vec2 gridUv = vec2(vUv.x, 1.0 - vUv.y);
  vec2 cellPos = gridUv * vec2(uCols, uRows);
  vec2 cellIdx = floor(cellPos);
  vec2 localUv = fract(cellPos);

  float nx = abs((cellIdx.x / max(1.0, uCols)) * 2.0 - 1.0);
  float vigMul = 1.0 - uSideVig * nx * nx;

  if (uStyle == 3) { // Procedural 2x4 SDF Braille
    vec2 subPos = localUv * vec2(2.0, 4.0);
    vec2 subIdx = floor(subPos);
    vec2 subLocal = fract(subPos) - 0.5;

    vec2 sampleGrid = (cellIdx * vec2(2.0, 4.0) + subIdx + 0.5) / vec2(uCols * 2.0, uRows * 4.0);
    vec2 sampleUv = vec2(sampleGrid.x, 1.0 - sampleGrid.y);
    vec3 c = texture(uTex, clamp(sampleUv, 0.001, 0.999)).rgb;
    float lum = clamp(((luma(c) - 0.5) * uContrast + 0.5 + uBrightness) * vigMul, 0.0, 1.0);

    float dotOn = step(uThreshold + 0.22, lum);
    float dist = length(subLocal * vec2(1.0, 1.0));
    float dotMask = (1.0 - smoothstep(0.24, 0.36, dist)) * dotOn;
    vec3 fg = styleColor(c, lum);
    vec3 outCol = mix(uBgColor, fg, dotMask);
    fragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
    return;
  }

  vec2 cellCenter = (cellIdx + 0.5) / vec2(uCols, uRows);
  vec2 sampleUv = vec2(cellCenter.x, 1.0 - cellCenter.y);
  vec3 c = texture(uTex, clamp(sampleUv, 0.001, 0.999)).rgb;
  float lum = (luma(c) - 0.5) * uContrast + 0.5 + uBrightness;
  if (uSpatialDither == 1) {
    lum += bayer4(ivec2(cellIdx)) * 0.12;
  }
  lum = clamp(lum * vigMul, 0.0, 1.0);

  if (lum < uThreshold) {
    fragColor = vec4(uBgColor, 1.0);
    return;
  }

  float normLum = clamp((lum - uThreshold) / max(0.001, 1.0 - uThreshold), 0.0, 1.0);
  float glyphIdx = floor(normLum * (uCharCount - 0.001));
  vec2 atlasUv = vec2((glyphIdx + localUv.x) / uCharCount, 1.0 - localUv.y);
  float glyphAlpha = texture(uAtlas, atlasUv).r;

  vec3 fg = styleColor(c, lum);
  vec3 outCol = mix(uBgColor, fg, glyphAlpha);
  fragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 13b. SEPARABLE GAUSSIAN BLUR + BLOOM COMPOSITE (for ASCII Bloom)
  // =========================================================================
  const FS_BLUR = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uDir; // (1/w, 0) or (0, 1/h)
uniform float uRadius;

void main() {
  const float w[5] = float[5](0.227027, 0.1945946, 0.1216216, 0.054054, 0.016216);
  vec3 acc = texture(uTex, vUv).rgb * w[0];
  for (int i = 1; i < 5; i++) {
    vec2 off = uDir * (float(i) * uRadius);
    acc += texture(uTex, clamp(vUv + off, 0.001, 0.999)).rgb * w[i];
    acc += texture(uTex, clamp(vUv - off, 0.001, 0.999)).rgb * w[i];
  }
  fragColor = vec4(acc, 1.0);
}
`;

  const FS_BLOOM_COMP = GLSL_COMMON + `
uniform sampler2D uBase;
uniform sampler2D uBloom;
uniform sampler2D uOrig;
uniform float uBloomStrength;
uniform float uMix;

void main() {
  vec3 base = texture(uBase, vUv).rgb;
  vec3 blm = texture(uBloom, vUv).rgb * uBloomStrength;
  vec3 screened = 1.0 - (1.0 - base) * (1.0 - clamp(blm, 0.0, 1.0));
  if (uMix < 0.995) {
    vec3 orig = texture(uOrig, vUv).rgb;
    screened = mix(orig, screened, uMix);
  }
  fragColor = vec4(clamp(screened, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 14. LIGHT SHADER (24-tap God Rays, Soft Glow, Iridescence, Voronoi Caustics)
  // =========================================================================
  const FS_LIGHT = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform int uMode; // 0=rays, 1=glow, 2=iridescence, 3=caustics
uniform float uIntensity, uRadius, uAngle, uTime;
uniform vec3 uColor;

float voronoiCaustic(vec2 x, float t) {
  vec2 n = floor(x);
  vec2 f = fract(x);
  float md1 = 8.0;
  float md2 = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 o = hash22(n + g);
      o = 0.5 + 0.45 * sin(t * 1.1 + 6.28318 * o);
      vec2 r = g + o - f;
      float d = dot(r, r);
      if (d < md1) { md2 = md1; md1 = d; }
      else if (d < md2) { md2 = d; }
    }
  }
  return clamp(1.0 - smoothstep(0.0, 0.24, sqrt(md2) - sqrt(md1)), 0.0, 1.0);
}

void main() {
  vec3 base = texture(uTex, vUv).rgb;
  vec3 outCol = base;

  if (uMode == 0) { // 24-tap volumetric radial God Rays
    vec2 lightPos = vec2(0.5 + cos(uAngle) * 0.42, 0.5 + sin(uAngle) * 0.42);
    vec2 delta = (vUv - lightPos) * (uRadius * 0.85) / 24.0;
    vec2 uv = vUv;
    vec3 acc = vec3(0.0);
    float decay = 1.0;
    for (int i = 0; i < 24; i++) {
      uv -= delta;
      vec3 s = texture(uTex, clamp(uv, 0.001, 0.999)).rgb;
      float hi = smoothstep(0.32, 0.92, luma(s));
      acc += s * hi * decay;
      decay *= 0.945;
    }
    vec3 rays = (acc / 11.0) * mix(vec3(1.0), uColor, 0.55) * uIntensity;
    outCol = 1.0 - (1.0 - base) * (1.0 - clamp(rays, 0.0, 1.0));
  } else if (uMode == 1) { // Soft threshold Glow
    vec3 acc = vec3(0.0);
    float rad = 10.0 + uRadius * 36.0;
    const float GOLDEN = 2.39996323;
    for (int i = 0; i < 20; i++) {
      float fi = float(i) + 0.5;
      float r = sqrt(fi / 20.0) * rad;
      float a = fi * GOLDEN;
      vec3 s = texture(uTex, clamp(vUv + vec2(cos(a), sin(a)) * r / uRes, 0.001, 0.999)).rgb;
      float hi = smoothstep(0.35, 0.95, luma(s));
      acc += s * hi;
    }
    vec3 glow = (acc / 14.0) * mix(vec3(1.0), uColor, 0.5) * (uIntensity * 1.4);
    outCol = 1.0 - (1.0 - base) * (1.0 - clamp(glow, 0.0, 1.0));
  } else if (uMode == 2) { // Thin-film Fresnel Iridescence
    vec2 px = 2.0 / uRes;
    float gx = luma(texture(uTex, clamp(vUv + vec2(px.x, 0.0), 0.0, 1.0)).rgb) - luma(texture(uTex, clamp(vUv - vec2(px.x, 0.0), 0.0, 1.0)).rgb);
    float gy = luma(texture(uTex, clamp(vUv + vec2(0.0, px.y), 0.0, 1.0)).rgb) - luma(texture(uTex, clamp(vUv - vec2(0.0, px.y), 0.0, 1.0)).rgb);
    float lum = luma(base);
    float phase = lum * 5.2 + length(vec2(gx, gy)) * 8.0 + (vUv.x - vUv.y) * (2.5 * uRadius) + uTime * 0.65;
    vec3 thinFilm = 0.5 + 0.5 * cos(phase + vec3(0.0, 2.094, 4.188));
    outCol = mix(base, 1.0 - (1.0 - base) * (1.0 - thinFilm * 0.85), clamp(uIntensity * 0.72, 0.0, 1.0));
  } else { // Animated dual-layer Voronoi Caustics
    float aspect = uRes.x / max(1.0, uRes.y);
    vec2 p = vUv * vec2(aspect, 1.0) * (3.5 + (1.2 - uRadius) * 4.5);
    float c1 = voronoiCaustic(p + vec2(uTime * 0.12, -uTime * 0.09), uTime);
    float c2 = voronoiCaustic(p * 1.45 - vec2(uTime * 0.1, uTime * 0.13), uTime * 1.2 + 2.1);
    float c = pow(clamp(c1 * 0.65 + c2 * 0.55, 0.0, 1.0), 1.6);
    vec3 caust = mix(vec3(0.85, 0.96, 1.0), uColor, 0.65) * c * uIntensity;
    outCol = 1.0 - (1.0 - base) * (1.0 - clamp(caust, 0.0, 1.0));
  }

  fragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 15. CRT SHADER (Barrel Curve, RGB Phosphor Grille, Scanlines, Glitch)
  // =========================================================================
  const FS_CRT = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uScanlines, uPhosphor, uCurvature, uVignette, uGlitch, uTime;

void main() {
  vec2 p = vUv * 2.0 - 1.0;
  float r2 = dot(p, p);
  vec2 uv = p * (1.0 + uCurvature * 0.45 * r2) * 0.5 + 0.5;

  if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) {
    fragColor = vec4(0.015, 0.015, 0.022, 1.0);
    return;
  }

  // Horizontal glitch slices
  if (uGlitch > 0.01) {
    float band = floor(uv.y * 28.0);
    float rnd = hash12(vec2(band, floor(uTime * 12.0)));
    if (rnd > 1.0 - uGlitch * 0.24) {
      uv.x = fract(uv.x + (rnd - 0.5) * uGlitch * 0.14);
    }
  }

  // Subtle RGB convergence offset
  float phOff = (uPhosphor * 1.4) / max(1.0, uRes.x);
  vec3 col = vec3(
    texture(uTex, clamp(uv + vec2(phOff, 0.0), 0.0, 1.0)).r,
    texture(uTex, uv).g,
    texture(uTex, clamp(uv - vec2(phOff, 0.0), 0.0, 1.0)).b
  );

  // Aperture grille RGB phosphor subpixels
  if (uPhosphor > 0.01) {
    float sub = mod(gl_FragCoord.x, 3.0);
    vec3 grille = vec3(
      sub < 1.0 ? 1.15 : 0.72,
      (sub >= 1.0 && sub < 2.0) ? 1.15 : 0.72,
      sub >= 2.0 ? 1.15 : 0.72
    );
    col *= mix(vec3(1.0), grille, uPhosphor * 0.85);
  }

  // Crisp CRT scanlines
  if (uScanlines > 0.01) {
    float scan = 0.5 + 0.5 * sin(uv.y * uRes.y * 3.14159265);
    col *= 1.0 - uScanlines * 0.52 * (1.0 - scan);
  }

  // Vignette + soft bezel
  if (uVignette > 0.01) {
    float vig = smoothstep(1.38, 0.35, length(p));
    col *= mix(1.0, vig, uVignette * 0.85);
  }

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 16. VHS SHADER (Tracking Jitter, YIQ Chroma Bleed, Tape Noise, Head Switch)
  // =========================================================================
  const FS_VHS = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uJitter, uChromaBleed, uTapeNoise, uHeadSwitch, uTime;

vec3 rgb2yiq(vec3 c) {
  return vec3(
    dot(c, vec3(0.299, 0.587, 0.114)),
    dot(c, vec3(0.596, -0.274, -0.322)),
    dot(c, vec3(0.211, -0.523, 0.312))
  );
}

vec3 yiq2rgb(vec3 y) {
  return vec3(
    dot(y, vec3(1.0, 0.956, 0.621)),
    dot(y, vec3(1.0, -0.272, -0.647)),
    dot(y, vec3(1.0, -1.106, 1.703))
  );
}

void main() {
  vec2 uv = vUv;
  float t = floor(uTime * 24.0);

  // Tracking jitter
  float lineNoise = hash12(vec2(floor(gl_FragCoord.y * 0.5), t)) - 0.5;
  float waveJit = sin(uv.y * 38.0 + uTime * 14.0) * 0.0025 * uJitter;
  uv.x += (lineNoise * 0.012 * uJitter) + waveJit;

  // Bottom head-switch tear bar
  float hsBand = smoothstep(0.08 * uHeadSwitch, 0.0, uv.y);
  if (hsBand > 0.01) {
    float tear = (hash12(vec2(floor(gl_FragCoord.y), t)) - 0.5) * 0.09 * uHeadSwitch * hsBand;
    uv.x += tear;
  }

  // YIQ chroma bleed (horizontal smear on I/Q channels)
  vec3 center = texture(uTex, clamp(uv, 0.001, 0.999)).rgb;
  vec3 yiqC = rgb2yiq(center);
  float bleedOff = (uChromaBleed * 10.0) / max(1.0, uRes.x);
  vec3 yiqL = rgb2yiq(texture(uTex, clamp(uv - vec2(bleedOff, 0.0), 0.001, 0.999)).rgb);
  vec3 yiqR = rgb2yiq(texture(uTex, clamp(uv + vec2(bleedOff * 0.65, 0.0), 0.001, 0.999)).rgb);
  vec3 col = yiq2rgb(vec3(yiqC.x, mix(yiqC.y, (yiqL.y + yiqR.y) * 0.5, 0.8), mix(yiqC.z, yiqL.z, 0.85)));

  // Tape static noise & dropouts
  if (uTapeNoise > 0.01) {
    float n = (hash12(gl_FragCoord.xy + vec2(t * 17.0, t * 31.0)) - 0.5) * uTapeNoise * 0.32;
    col += vec3(n);
    float drop = hash12(vec2(floor(gl_FragCoord.y * 0.5), floor(gl_FragCoord.x * 0.04) + t));
    if (drop > 0.996 - uTapeNoise * 0.008) {
      col = mix(col, vec3(0.92), 0.75);
    }
  }

  if (hsBand > 0.35) {
    float snow = hash12(gl_FragCoord.xy + t * 9.0);
    col = mix(col, vec3(snow), hsBand * 0.45 * uHeadSwitch);
  }

  fragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 17. GRAIN SHADER (Animated Film Grain: Overlay / Additive)
  // =========================================================================
  const FS_GRAIN = GLSL_COMMON + `
uniform sampler2D uTex;
uniform float uAmount, uSize, uTime;
uniform int uMode; // 0=overlay, 1=additive

void main() {
  vec3 base = texture(uTex, vUv).rgb;
  vec2 cell = floor(gl_FragCoord.xy / max(1.0, uSize));
  float seed = fract(uTime * 23.7);
  float n = hash12(cell + vec2(seed * 431.0, seed * 277.0)) - 0.5;

  vec3 outCol = base;
  if (uMode == 1) { // additive
    outCol = base + vec3(max(0.0, n * 2.0) * uAmount * 0.55);
  } else { // overlay
    vec3 g = vec3(clamp(0.5 + n * uAmount * 1.15, 0.0, 1.0));
    vec3 ov = mix(2.0 * base * g, 1.0 - 2.0 * (1.0 - base) * (1.0 - g), step(0.5, base));
    outCol = mix(base, ov, clamp(uAmount * 1.1, 0.0, 0.95));
  }

  fragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 18. PASSTHROUGH BLIT (FBO -> Default Backbuffer)
  // =========================================================================
  const FS_BLIT = GLSL_COMMON + `
uniform sampler2D uTex;
void main() {
  fragColor = texture(uTex, vUv);
}
`;

  const SHADER_SOURCES = {
    source: FS_SOURCE,
    blobs: FS_BLOBS,
    pattern: FS_PATTERN,
    adjust: FS_ADJUST,
    optics: FS_OPTICS,
    waves: FS_WAVES,
    glass: FS_GLASS,
    pixelate: FS_PIXELATE,
    plaid: FS_PLAID,
    edge: FS_EDGE,
    halftone: FS_HALFTONE,
    dither: FS_DITHER,
    ascii: FS_ASCII,
    blur: FS_BLUR,
    bloomComp: FS_BLOOM_COMP,
    light: FS_LIGHT,
    crt: FS_CRT,
    vhs: FS_VHS,
    grain: FS_GRAIN,
    blit: FS_BLIT,
  };

  class WebGL2Pipeline256px {
    constructor() {
      this.canvas = document.createElement("canvas");
      this.canvas.width = 720;
      this.canvas.height = 540;
      this.ready = false;
      this.shaderErrors = [];
      this.programs = {};
      this._uniformCache = {};
      this._atlasCache = new Map();
      this._w = 0;
      this._h = 0;

      const gl = this.canvas.getContext("webgl2", {
        preserveDrawingBuffer: true,
        premultipliedAlpha: false,
        antialias: false,
        depth: false,
        stencil: false,
      });

      if (!gl) {
        this.shaderErrors.push("WebGL2 context unavailable");
        return;
      }

      this.gl = gl;
      this._vao = gl.createVertexArray();
      gl.bindVertexArray(this._vao);

      // Compile shared vertex shader
      const vs = this._compileShader(gl.VERTEX_SHADER, VS_FULLSCREEN, "fullscreen.vert");
      if (!vs) return;

      // Compile & link all fragment shaders up front so any error is caught immediately
      let allOk = true;
      for (const name of Object.keys(SHADER_SOURCES)) {
        const fs = this._compileShader(gl.FRAGMENT_SHADER, SHADER_SOURCES[name], name + ".frag");
        if (!fs) {
          allOk = false;
          continue;
        }
        const prog = gl.createProgram();
        gl.attachShader(prog, vs);
        gl.attachShader(prog, fs);
        gl.linkProgram(prog);
        gl.deleteShader(fs);
        if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
          this.shaderErrors.push(`Link error [${name}]: ${gl.getProgramInfoLog(prog)}`);
          gl.deleteProgram(prog);
          allOk = false;
          continue;
        }
        this.programs[name] = prog;
        this._uniformCache[name] = {};
      }
      gl.deleteShader(vs);

      // Create reusable textures for media & CPU handoff
      this._mediaTex = this._createTexture(1, 1);
      this._cpuTex = this._createTexture(1, 1);

      this._fboA = null;
      this._fboB = null;
      this._fboAux = null;
      this._fboBloomA = null;
      this._fboBloomB = null;

      this.ready = allOk && this.shaderErrors.length === 0;
    }

    _compileShader(type, src, label) {
      const gl = this.gl;
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
        this.shaderErrors.push(`Compile error [${label}]: ${gl.getShaderInfoLog(sh)}`);
        gl.deleteShader(sh);
        return null;
      }
      return sh;
    }

    _createTexture(w, h) {
      const gl = this.gl;
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      return tex;
    }

    _createFBO(w, h) {
      const gl = this.gl;
      const tex = this._createTexture(w, h);
      const fbo = gl.createFramebuffer();
      gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, null);
      return { fbo, tex, w, h };
    }

    _destroyFBO(entry) {
      if (!entry) return;
      const gl = this.gl;
      gl.deleteFramebuffer(entry.fbo);
      gl.deleteTexture(entry.tex);
    }

    ensureSize(w, h) {
      if (this._w === w && this._h === h && this._fboA) return;
      this._w = w;
      this._h = h;
      this.canvas.width = w;
      this.canvas.height = h;
      this._destroyFBO(this._fboA);
      this._destroyFBO(this._fboB);
      this._destroyFBO(this._fboAux);
      this._destroyFBO(this._fboBloomA);
      this._destroyFBO(this._fboBloomB);

      this._fboA = this._createFBO(w, h);
      this._fboB = this._createFBO(w, h);
      this._fboAux = this._createFBO(w, h);
      const bw = Math.max(32, w >> 1);
      const bh = Math.max(32, h >> 1);
      this._fboBloomA = this._createFBO(bw, bh);
      this._fboBloomB = this._createFBO(bw, bh);
    }

    _loc(progName, uniformName) {
      const cache = this._uniformCache[progName];
      if (cache[uniformName] === undefined) {
        cache[uniformName] = this.gl.getUniformLocation(this.programs[progName], uniformName);
      }
      return cache[uniformName];
    }

    _use(progName) {
      this.gl.useProgram(this.programs[progName]);
      return progName;
    }

    _u1i(p, n, v) { const l = this._loc(p, n); if (l !== null) this.gl.uniform1i(l, v | 0); }
    _u1f(p, n, v) { const l = this._loc(p, n); if (l !== null) this.gl.uniform1f(l, +v || 0); }
    _u2f(p, n, x, y) { const l = this._loc(p, n); if (l !== null) this.gl.uniform2f(l, +x || 0, +y || 0); }
    _u3f(p, n, v) { const l = this._loc(p, n); if (l !== null) this.gl.uniform3f(l, v[0], v[1], v[2]); }
    _u3fv(p, n, arr) { const l = this._loc(p, n); if (l !== null) this.gl.uniform3fv(l, arr); }

    _bindTex(unit, tex) {
      const gl = this.gl;
      gl.activeTexture(gl.TEXTURE0 + unit);
      gl.bindTexture(gl.TEXTURE_2D, tex);
    }

    _drawTo(targetFBO) {
      const gl = this.gl;
      if (targetFBO) {
        gl.bindFramebuffer(gl.FRAMEBUFFER, targetFBO.fbo);
        gl.viewport(0, 0, targetFBO.w, targetFBO.h);
      } else {
        gl.bindFramebuffer(gl.FRAMEBUFFER, null);
        gl.viewport(0, 0, this._w, this._h);
      }
      gl.bindVertexArray(this._vao);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }

    _uploadImage(tex, drawable) {
      const gl = this.gl;
      gl.bindTexture(gl.TEXTURE_2D, tex);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, drawable);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
    }

    _getGlyphAtlas(charset) {
      const key = String(charset || " .:-=+*#%@");
      if (this._atlasCache.has(key)) return this._atlasCache.get(key);

      const chars = Array.from(key);
      const count = Math.max(2, chars.length);
      const cellW = 32;
      const cellH = 48;
      const c = document.createElement("canvas");
      c.width = count * cellW;
      c.height = cellH;
      const ctx = c.getContext("2d");
      ctx.fillStyle = "#000000";
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = '600 36px "IBM Plex Mono", "JetBrains Mono", monospace';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      for (let i = 0; i < count; i++) {
        ctx.fillText(chars[i], i * cellW + cellW * 0.5, cellH * 0.53);
      }

      const tex = this._createTexture(c.width, c.height);
      this._uploadImage(tex, c);
      const entry = { tex, count };
      this._atlasCache.set(key, entry);
      return entry;
    }

    _packPalette(palArr) {
      const flat = new Float32Array(16 * 3);
      const len = Math.min(16, (palArr && palArr.length) || 0);
      for (let i = 0; i < len; i++) {
        flat[i * 3 + 0] = palArr[i][0] / 255;
        flat[i * 3 + 1] = palArr[i][1] / 255;
        flat[i * 3 + 2] = palArr[i][2] / 255;
      }
      return { flat, len };
    }

    /**
     * Execute the full 5-stage 256px pipeline on GPU with seamless CPU handoff
     * for pixelSort and error-diffusion dither (Floyd-Steinberg / Atkinson / Stucki / Sierra).
     */
    renderPipeline(state, mediaEl, t, w, h, helpers) {
      if (!this.ready) return false;
      this.ensureSize(w, h);

      let readFbo = this._fboA;
      let writeFbo = this._fboB;
      const swap = () => { const tmp = readFbo; readFbo = writeFbo; writeFbo = tmp; };

      const blitToCanvas = () => {
        const p = this._use("blit");
        this._bindTex(0, readFbo.tex);
        this._u1i(p, "uTex", 0);
        this._drawTo(null);
      };

      const cpuRoundtrip = (fn) => {
        blitToCanvas();
        helpers.onCpuPass(this.canvas, fn);
        this._uploadImage(this._cpuTex, helpers.getCpuCanvas());
        const p = this._use("blit");
        this._bindTex(0, this._cpuTex);
        this._u1i(p, "uTex", 0);
        this._drawTo(writeFbo);
        swap();
      };

      // ==== 1. SOURCE LAYER ====
      const hasMedia = !!(
        mediaEl &&
        state.media &&
        state.media.enabled &&
        ((mediaEl.videoWidth && mediaEl.videoHeight) ||
          (mediaEl.naturalWidth && mediaEl.naturalHeight) ||
          (mediaEl.width && mediaEl.height))
      );

      let mw = w, mh = h;
      if (hasMedia) {
        mw = mediaEl.videoWidth || mediaEl.naturalWidth || mediaEl.width || w;
        mh = mediaEl.videoHeight || mediaEl.naturalHeight || mediaEl.height || h;
        this._uploadImage(this._mediaTex, mediaEl);
      }

      {
        const g = state.gradient || {};
        const m = state.media || {};
        const p = this._use("source");
        this._bindTex(0, this._mediaTex);
        this._u1i(p, "uMedia", 0);
        this._u1i(p, "uHasMedia", hasMedia ? 1 : 0);
        this._u1i(p, "uMediaFit", m.fit === "contain" ? 1 : m.fit === "stretch" ? 2 : 0);
        this._u2f(p, "uMediaSize", mw, mh);
        this._u2f(p, "uRes", w, h);
        this._u1f(p, "uMediaScale", m.scale ?? 1.0);
        this._u2f(p, "uMediaPan", m.panX ?? 0, m.panY ?? 0);
        this._u1f(p, "uMediaOpacity", m.opacity ?? 1.0);

        const gradOn = !!(g.enabled);
        const modeMap = { aurora: 0, linear: 1, radial: 2, conic: 3 };
        const blendMap = { normal: 0, screen: 1, overlay: 2, multiply: 3 };
        this._u1i(p, "uHasGrad", gradOn ? 1 : 0);
        this._u1i(p, "uGradMode", modeMap[g.mode] ?? 0);
        this._u3f(p, "uC1", hexToVec3(g.color1 || "#090910"));
        this._u3f(p, "uC2", hexToVec3(g.color2 || "#FF4D9D"));
        this._u3f(p, "uC3", hexToVec3(g.color3 || "#7B4DFF"));
        this._u3f(p, "uC4", hexToVec3(g.color4 || "#7EF5CE"));
        this._u1f(p, "uAngle", ((g.angle ?? 135) * Math.PI) / 180);
        this._u1f(p, "uWarp", g.warp ?? 0.55);
        this._u1f(p, "uFlow", g.flow ?? 0.7);
        this._u1f(p, "uScale", g.scale ?? 1.0);
        this._u1f(p, "uContrast", g.contrast ?? 1.15);
        this._u1f(p, "uGradOpacity", g.opacity ?? 1.0);
        this._u1i(p, "uGradBlend", blendMap[g.blend] ?? 0);
        this._u1f(p, "uTime", t);
        this._drawTo(writeFbo);
        swap();
      }

      if (state.blobs && state.blobs.enabled) {
        const b = state.blobs;
        const blendMap = { normal: 0, screen: 1, overlay: 2, lighten: 5 };
        const p = this._use("blobs");
        this._bindTex(0, readFbo.tex);
        this._u1i(p, "uTex", 0);
        this._u2f(p, "uRes", w, h);
        this._u1i(p, "uCount", clamp(Math.round(b.count || 5), 1, 10));
        this._u1f(p, "uSize", b.size ?? 0.34);
        this._u1f(p, "uSoftness", b.softness ?? 0.55);
        this._u1f(p, "uSpeed", b.speed ?? 0.85);
        this._u1f(p, "uOpacity", b.opacity ?? 0.92);
        this._u1f(p, "uTime", t);
        this._u1i(p, "uBlend", blendMap[b.blend] ?? 1);
        this._u3f(p, "uC1", hexToVec3(b.color1 || "#FF4D9D"));
        this._u3f(p, "uC2", hexToVec3(b.color2 || "#5CE1E6"));
        this._u3f(p, "uC3", hexToVec3(b.color3 || "#A855F7"));
        this._drawTo(writeFbo);
        swap();
      }

      if (state.pattern && state.pattern.enabled) {
        const pt = state.pattern;
        const modeMap = { grid: 0, dots: 1, stripes: 2, cross: 3, checker: 4, rings: 5 };
        const blendMap = { normal: 0, screen: 1, overlay: 2, difference: 4 };
        const p = this._use("pattern");
        this._bindTex(0, readFbo.tex);
        this._u1i(p, "uTex", 0);
        this._u2f(p, "uRes", w, h);
        this._u1i(p, "uMode", modeMap[pt.mode] ?? 0);
        this._u1f(p, "uScale", pt.scale ?? 28);
        this._u1f(p, "uThickness", pt.thickness ?? 0.18);
        this._u1f(p, "uOpacity", pt.opacity ?? 0.65);
        this._u1f(p, "uRotation", ((pt.rotation ?? 0) * Math.PI) / 180);
        this._u1f(p, "uTime", t);
        this._u3f(p, "uColor", hexToVec3(pt.color || "#FFFFFF"));
        this._u1i(p, "uBlend", blendMap[pt.blend] ?? 1);
        this._drawTo(writeFbo);
        swap();
      }

      // ==== 2. PRE-PROCESSING ====
      if (state.adjust && state.adjust.enabled) {
        const a = state.adjust;
        const p = this._use("adjust");
        this._bindTex(0, readFbo.tex);
        this._u1i(p, "uTex", 0);
        this._u2f(p, "uRes", w, h);
        this._u1f(p, "uBrightness", a.brightness ?? 0);
        this._u1f(p, "uContrast", a.contrast ?? 1.0);
        this._u1f(p, "uSaturation", a.saturation ?? 1.0);
        this._u1f(p, "uHue", ((a.hue ?? 0) * Math.PI) / 180);
        this._u1f(p, "uGamma", a.gamma ?? 1.0);
        this._u1f(p, "uSharpness", a.sharpness ?? 0);
        this._u1i(p, "uInvert", a.invert ? 1 : 0);
        this._u1i(p, "uThreshold", a.threshold ? 1 : 0);
        this._u1f(p, "uThresholdLevel", a.thresholdLevel ?? 0.5);
        this._u3f(p, "uDuoDark", hexToVec3(a.duotoneDark || "#0A0A0F"));
        this._u3f(p, "uDuoLight", hexToVec3(a.duotoneLight || "#FF72B6"));
        this._drawTo(writeFbo);
        swap();
      }

      // ==== 3. GEOMETRY & OPTICS ====
      if (state.optics && state.optics.enabled) {
        const o = state.optics;
        const p = this._use("optics");
        this._bindTex(0, readFbo.tex);
        this._u1i(p, "uTex", 0);
        this._u2f(p, "uRes", w, h);
        this._u1f(p, "uChromatic", o.chromatic ?? 10);
        this._u1f(p, "uBarrel", o.barrel ?? 0.15);
        this._u1f(p, "uPrism", o.prism ?? 0.35);
        this._drawTo(writeFbo);
        swap();
      }

      if (state.waves && state.waves.enabled) {
        const wv = state.waves;
        const modeMap = { ripple: 0, sineH: 1, sineV: 2, swirl: 3, drift: 4 };
        const p = this._use("waves");
        this._bindTex(0, readFbo.tex);
        this._u1i(p, "uTex", 0);
        this._u2f(p, "uRes", w, h);
        this._u1i(p, "uMode", modeMap[wv.mode] ?? 0);
        this._u1f(p, "uAmp", wv.amplitude ?? 18);
        this._u1f(p, "uFreq", wv.frequency ?? 4.5);
        this._u1f(p, "uSpeed", wv.speed ?? 1.0);
        this._u1f(p, "uTime", t);
        this._drawTo(writeFbo);
        swap();
      }

      if (state.glass && state.glass.enabled) {
        const glCfg = state.glass;
        const modeMap = { fluted: 0, mosaic: 1, ripple: 2, frosted: 3 };
        const p = this._use("glass");
        this._bindTex(0, readFbo.tex);
        this._u1i(p, "uTex", 0);
        this._u2f(p, "uRes", w, h);
        this._u1i(p, "uMode", modeMap[glCfg.mode] ?? 0);
        this._u1f(p, "uRibs", glCfg.ribs ?? 26);
        this._u1f(p, "uRefraction", glCfg.refraction ?? 0.7);
        this._u1f(p, "uHighlight", glCfg.highlight ?? 0.45);
        this._u1f(p, "uShadow", glCfg.shadow ?? 0.35);
        this._u1f(p, "uBlur", glCfg.blur ?? 3);
        this._u1f(p, "uTime", t);
        this._drawTo(writeFbo);
        swap();
      }

      if (state.pixelate && state.pixelate.enabled) {
        const px = state.pixelate;
        const modeMap = { square: 0, mosaic: 1, diamond: 2 };
        const p = this._use("pixelate");
        this._bindTex(0, readFbo.tex);
        this._u1i(p, "uTex", 0);
        this._u2f(p, "uRes", w, h);
        this._u1i(p, "uMode", modeMap[px.mode] ?? 0);
        this._u1f(p, "uSize", px.size ?? 12);
        this._drawTo(writeFbo);
        swap();
      }

      if (state.plaid && state.plaid.enabled) {
        const pl = state.plaid;
        const p = this._use("plaid");
        this._bindTex(0, readFbo.tex);
        this._u1i(p, "uTex", 0);
        this._u2f(p, "uRes", w, h);
        this._u1f(p, "uScale", pl.scale ?? 24);
        this._u1f(p, "uStrength", pl.strength ?? 0.7);
        this._u1f(p, "uMix", pl.mix ?? 0.72);
        this._drawTo(writeFbo);
        swap();
      }

      if (state.pixelSort && state.pixelSort.enabled && helpers && helpers.runPixelSort) {
        cpuRoundtrip((ctx2d) => helpers.runPixelSort(ctx2d, w, h, state.pixelSort));
      }

      // ==== 4. STYLIZATION & QUANTIZATION ====
      if (state.edge && state.edge.enabled) {
        const ed = state.edge;
        const modeMap = { sobel: 0, prewitt: 1, laplacian: 2, contour: 3, crosshatch: 4 };
        const p = this._use("edge");
        this._bindTex(0, readFbo.tex);
        this._u1i(p, "uTex", 0);
        this._u2f(p, "uRes", w, h);
        this._u1i(p, "uMode", modeMap[ed.mode] ?? 0);
        this._u1f(p, "uStrength", ed.strength ?? 1.8);
        this._u1f(p, "uThreshold", ed.threshold ?? 0.1);
        this._u1f(p, "uMix", ed.mix ?? 0.9);
        this._u3f(p, "uColor", hexToVec3(ed.color || "#F5F5F0"));
        this._u3f(p, "uBgColor", hexToVec3(ed.bgColor || "#060609"));
        this._drawTo(writeFbo);
        swap();
      }

      if (state.halftone && state.halftone.enabled) {
        const ht = state.halftone;
        const modeMap = { color: 0, mono: 1, cmyk: 2 };
        const p = this._use("halftone");
        this._bindTex(0, readFbo.tex);
        this._u1i(p, "uTex", 0);
        this._u2f(p, "uRes", w, h);
        this._u1i(p, "uMode", modeMap[ht.mode] ?? 0);
        this._u1i(p, "uShape", ht.shape === "line" ? 1 : 0);
        this._u1f(p, "uCellSize", ht.cellSize ?? 8);
        this._u1f(p, "uAngle", ht.angle ?? 30);
        this._u1f(p, "uContrast", ht.contrast ?? 1.25);
        this._u3f(p, "uBgColor", hexToVec3(ht.bgColor || "#08080C"));
        this._u3f(p, "uInkColor", hexToVec3(ht.inkColor || "#FFFFFF"));
        this._drawTo(writeFbo);
        swap();
      }

      if (state.dither && state.dither.enabled) {
        const dt = state.dither;
        if (dt.algorithm === "bayer4" || dt.algorithm === "bayer8") {
          const pal = (helpers && helpers.palettes && helpers.palettes[dt.palette]) || [[8, 8, 12], [244, 244, 240]];
          const packed = this._packPalette(pal);
          const p = this._use("dither");
          this._bindTex(0, readFbo.tex);
          this._u1i(p, "uTex", 0);
          this._u2f(p, "uRes", w, h);
          this._u1f(p, "uScale", dt.scale ?? 2);
          this._u1f(p, "uStrength", dt.strength ?? 1.0);
          this._u1i(p, "uPalLen", packed.len);
          this._u3fv(p, "uPalette[0]", packed.flat);
          this._drawTo(writeFbo);
          swap();
        } else if (helpers && helpers.runDitherCpu) {
          cpuRoundtrip((ctx2d) => helpers.runDitherCpu(ctx2d, w, h, dt));
        }
      }

      if (state.ascii && state.ascii.enabled) {
        const ac = state.ascii;
        const mixAmt = clamp(ac.mix ?? 1.0, 0, 1);

        // Save pre-ASCII frame if mix < 1
        if (mixAmt < 0.995) {
          const bp = this._use("blit");
          this._bindTex(0, readFbo.tex);
          this._u1i(bp, "uTex", 0);
          this._drawTo(this._fboAux);
        }

        const cols = clamp(Math.round(ac.cols || 92), 20, 180);
        const cellW = w / cols;
        const cellH = Math.max(4, cellW / clamp(ac.cellRatio || 0.56, 0.35, 1.0));
        const rows = Math.max(8, Math.floor(h / cellH));

        const charset = ac.style === "custom" ? (ac.customCharset || " .:-=+*#%@") : (ac.charset || " .:-=+*#%@");
        const atlas = this._getGlyphAtlas(charset);

        const bgColors = {
          hero: "#04080A", vermilion: "#0A0A0C", matrix: "#020804", braille: "#020804",
          gameboy: "#0F380F", cga: "#000000", pico8: "#000000", c64: "#0B0B1E",
          cyberpunk: "#0B0818", risograph: "#12182A", sepia: "#18100B", newspaper: "#F3EFE6",
          mono: "#07070B", color: "#07070B", custom: "#07070B",
        };
        const bgHex = ac.pureBlack && ac.style !== "newspaper" ? "#040407" : (bgColors[ac.style] || "#07070B");

        const styleMap = {
          hero: 0, vermilion: 1, matrix: 2, braille: 3, newspaper: 4, mono: 5, color: 6, custom: 6,
        };
        const pal = helpers && helpers.palettes && helpers.palettes[ac.style];
        const styleCode = pal ? 7 : (styleMap[ac.style] ?? 0);
        const packed = pal ? this._packPalette(pal) : { flat: new Float32Array(48), len: 0 };

        const p = this._use("ascii");
        this._bindTex(0, readFbo.tex);
        this._bindTex(1, atlas.tex);
        this._u1i(p, "uTex", 0);
        this._u1i(p, "uAtlas", 1);
        this._u2f(p, "uRes", w, h);
        this._u1f(p, "uCols", cols);
        this._u1f(p, "uRows", rows);
        this._u1f(p, "uCharCount", atlas.count);
        this._u1i(p, "uStyle", styleCode);
        this._u1f(p, "uContrast", ac.contrast ?? 1.18);
        this._u1f(p, "uBrightness", ac.brightness ?? 0.0);
        this._u1f(p, "uThreshold", ac.threshold ?? 0.07);
        this._u1f(p, "uSideVig", ac.sideVignette ?? 0.15);
        this._u1i(p, "uSpatialDither", ac.spatialDither ? 1 : 0);
        this._u3f(p, "uBgColor", hexToVec3(bgHex));
        this._u1i(p, "uPalLen", packed.len);
        this._u3fv(p, "uPalette[0]", packed.flat);
        this._drawTo(writeFbo);
        swap();

        // 2-pass separable GPU Gaussian screen bloom + optional mix
        const bloomAmt = clamp(ac.bloom ?? 0, 0, 1.5);
        if (bloomAmt > 0.01 || mixAmt < 0.995) {
          if (bloomAmt > 0.01) {
            const bw = this._fboBloomA.w;
            const bh = this._fboBloomA.h;
            const b1 = this._use("blur");
            this._bindTex(0, readFbo.tex);
            this._u1i(b1, "uTex", 0);
            this._u2f(b1, "uDir", 1.0 / bw, 0.0);
            this._u1f(b1, "uRadius", 1.6 + bloomAmt * 2.2);
            this._drawTo(this._fboBloomA);

            const b2 = this._use("blur");
            this._bindTex(0, this._fboBloomA.tex);
            this._u1i(b2, "uTex", 0);
            this._u2f(b2, "uDir", 0.0, 1.0 / bh);
            this._u1f(b2, "uRadius", 1.6 + bloomAmt * 2.2);
            this._drawTo(this._fboBloomB);
          }

          const cp = this._use("bloomComp");
          this._bindTex(0, readFbo.tex);
          this._bindTex(1, bloomAmt > 0.01 ? this._fboBloomB.tex : readFbo.tex);
          this._bindTex(2, this._fboAux.tex);
          this._u1i(cp, "uBase", 0);
          this._u1i(cp, "uBloom", 1);
          this._u1i(cp, "uOrig", 2);
          this._u1f(cp, "uBloomStrength", bloomAmt);
          this._u1f(cp, "uMix", mixAmt);
          this._drawTo(writeFbo);
          swap();
        }
      }

      // ==== 5. POST-FX & ANALOG ====
      if (state.light && state.light.enabled) {
        const lt = state.light;
        const modeMap = { rays: 0, glow: 1, iridescence: 2, caustics: 3 };
        const p = this._use("light");
        this._bindTex(0, readFbo.tex);
        this._u1i(p, "uTex", 0);
        this._u2f(p, "uRes", w, h);
        this._u1i(p, "uMode", modeMap[lt.mode] ?? 0);
        this._u1f(p, "uIntensity", lt.intensity ?? 0.65);
        this._u1f(p, "uRadius", lt.radius ?? 0.55);
        this._u1f(p, "uAngle", ((lt.angle ?? 35) * Math.PI) / 180);
        this._u1f(p, "uTime", t);
        this._u3f(p, "uColor", hexToVec3(lt.color || "#FF8DC7"));
        this._drawTo(writeFbo);
        swap();
      }

      if (state.crt && state.crt.enabled) {
        const cr = state.crt;
        const p = this._use("crt");
        this._bindTex(0, readFbo.tex);
        this._u1i(p, "uTex", 0);
        this._u2f(p, "uRes", w, h);
        this._u1f(p, "uScanlines", cr.scanlines ?? 0.55);
        this._u1f(p, "uPhosphor", cr.phosphor ?? 0.48);
        this._u1f(p, "uCurvature", cr.curvature ?? 0.22);
        this._u1f(p, "uVignette", cr.vignette ?? 0.42);
        this._u1f(p, "uGlitch", cr.glitch ?? 0.25);
        this._u1f(p, "uTime", t);
        this._drawTo(writeFbo);
        swap();
      }

      if (state.vhs && state.vhs.enabled) {
        const vh = state.vhs;
        const p = this._use("vhs");
        this._bindTex(0, readFbo.tex);
        this._u1i(p, "uTex", 0);
        this._u2f(p, "uRes", w, h);
        this._u1f(p, "uJitter", vh.jitter ?? 0.55);
        this._u1f(p, "uChromaBleed", vh.chromaBleed ?? 0.68);
        this._u1f(p, "uTapeNoise", vh.tapeNoise ?? 0.35);
        this._u1f(p, "uHeadSwitch", vh.headSwitch ?? 0.55);
        this._u1f(p, "uTime", t);
        this._drawTo(writeFbo);
        swap();
      }

      if (state.grain && state.grain.enabled) {
        const gr = state.grain;
        const p = this._use("grain");
        this._bindTex(0, readFbo.tex);
        this._u1i(p, "uTex", 0);
        this._u1f(p, "uAmount", gr.amount ?? 0.34);
        this._u1f(p, "uSize", gr.size ?? 1);
        this._u1f(p, "uTime", t);
        this._u1i(p, "uMode", gr.mode === "additive" ? 1 : 0);
        this._drawTo(writeFbo);
        swap();
      }

      // Final blit to WebGL2 canvas backbuffer
      blitToCanvas();
      return true;
    }
  }

  let _sharedInstance = null;
  WebGL2Pipeline256px.getShared = function () {
    if (!_sharedInstance) {
      _sharedInstance = new WebGL2Pipeline256px();
    }
    return _sharedInstance;
  };

  global.WebGL2Pipeline256px = WebGL2Pipeline256px;
})(window);
