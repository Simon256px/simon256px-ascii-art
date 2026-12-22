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

// Multi-stop gradient (up to 6 stops) + centre + detail (Pryzm-style looks)
uniform int uUseStops;
uniform int uStopCount;
uniform vec3 uStops[6];
uniform vec2 uCenter;
uniform float uDetail;
uniform float uReach;
uniform float uStretch;
uniform float uBias;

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

float fbmD(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  mat2 rot = mat2(0.8, 0.6, -0.6, 0.8);
  int oct = int(clamp(uDetail, 0.0, 6.0)) + 1;
  for (int i = 0; i < 7; i++) {
    if (i >= oct) break;
    v += a * snoise(p);
    p = rot * p * 2.02 + vec2(1.7, 9.2);
    a *= 0.58;
  }
  return v;
}

vec3 rampStops(float t) {
  t = clamp(t, 0.0, 1.0);
  float x = t * float(uStopCount - 1);
  int i = int(min(floor(x), float(uStopCount - 2)));
  float f = x - float(i);
  f = mix(f, f * f * (3.0 - 2.0 * f), 0.55);
  return mix(uStops[i], uStops[i + 1], f);
}

vec3 evalStops(vec2 uv) {
  float aspect = uRes.x / max(1.0, uRes.y);
  vec2 p = (uv - uCenter) * vec2(aspect, 1.0);
  float flow = uTime * uFlow;
  float fr = 1.5 * max(0.3, uScale);
  vec2 np = p * vec2(1.0, 1.0 / max(0.2, uStretch));
  vec2 w = vec2(
    fbmD(np * fr + vec2(0.0, flow * 0.15)),
    fbmD(np * fr + vec2(5.2, 1.3 - flow * 0.12))
  );
  float t = 0.5;
  if (uGradMode == 1) { // linear (CSS-style angle)
    vec2 dir = vec2(sin(uAngle), cos(uAngle));
    t = dot(p + uWarp * 0.30 * w, dir) + 0.5;
  } else if (uGradMode == 2) { // radial
    vec2 q = p + uWarp * 0.30 * w;
    t = length(q) * uReach;
  } else { // warped field
    t = 0.5 + 0.95 * fbmD(np * fr + uWarp * 0.9 * w);
  }
  t = (t - 0.5) * uContrast + 0.5 + uBias;
  return clamp(rampStops(t), 0.0, 1.0);
}

vec3 evalGradient(vec2 uv) {
  if (uUseStops == 1) return evalStops(uv);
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
      if (uUseStops == 1) {
        base = blendColor(base, gCol, uGradOpacity, uGradBlend);
      } else {
        int bMode = (uGradBlend == 0) ? 1 : uGradBlend;
        base = blendColor(base, gCol, uGradOpacity * 0.65, bMode);
      }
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
uniform float uRibs, uRefraction, uHighlight, uShadow, uBlur, uTime, uBump;

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash12(i), hash12(i + vec2(1.0, 0.0)), f.x),
             mix(hash12(i + vec2(0.0, 1.0)), hash12(i + vec2(1.0, 1.0)), f.x), f.y);
}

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
  } else if (uMode == 4) { // Reeded glass: continuous sine-lens per strip (Pryzm-style)
    float f = fract(vUv.x * uRibs) * 2.0 - 1.0; // -1..1 across the strip
    float stripW = 1.0 / uRibs;
    float disp = (0.85 * sin(f * 3.14159265) + 0.55 * (0.5 + 0.5 * cos(f * 3.14159265))) * stripW * uRefraction;
    float ca = disp * 0.06;
    col = vec3(
      texture(uTex, clamp(vec2(vUv.x + disp - ca, vUv.y), 0.001, 0.999)).r,
      texture(uTex, clamp(vec2(vUv.x + disp,      vUv.y), 0.001, 0.999)).g,
      texture(uTex, clamp(vec2(vUv.x + disp + ca, vUv.y), 0.001, 0.999)).b
    );
    float cyl = smoothstep(-1.0, 1.0, f);                      // cylindrical shading: bright left, dark right
    float spec = pow(clamp(1.0 - abs(f + 0.35) * 1.5, 0.0, 1.0), 3.0) * uHighlight * 2.2;
    float seam = smoothstep(0.88, 1.0, abs(f)) * uShadow * 0.55;
    col = col * (1.0 - uShadow * 0.30 * cyl - seam) + vec3(spec);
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
    vec2 bumpOff = vec2(0.0);
    if (uBump > 0.001) {
      vec2 bq = gl_FragCoord.xy / max(3.0, uBlur * 2.2);
      bumpOff = (vec2(vnoise(bq), vnoise(bq + 31.7)) - 0.5) * uBump * radius * 4.0 / uRes;
    }
    const float GOLDEN = 2.39996323;
    for (int i = 0; i < 24; i++) {
      float fi = float(i) + 0.5;
      float r = sqrt(fi / 24.0) * radius;
      float a = fi * GOLDEN + ang0;
      vec2 off = vec2(cos(a), sin(a)) * r / uRes;
      acc += texture(uTex, clamp(vUv + bumpOff + off, 0.001, 0.999)).rgb;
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
  // 18. GRADIENT MAP SHADER (4-Stop Luminance Recoloring)
  // =========================================================================
  const FS_GRADIENT_MAP = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec3 uC1, uC2, uC3, uC4;
uniform float uIntensity, uContrast;
uniform int uInvert;

vec3 sampleRamp4(float t) {
  t = clamp(t, 0.0, 1.0);
  if (t < 0.3333) return mix(uC1, uC2, smoothstep(0.0, 0.3333, t));
  if (t < 0.6667) return mix(uC2, uC3, smoothstep(0.3333, 0.6667, t));
  return mix(uC3, uC4, smoothstep(0.6667, 1.0, t));
}

void main() {
  vec3 base = texture(uTex, vUv).rgb;
  float y = luma(base);
  y = clamp((y - 0.5) * uContrast + 0.5, 0.0, 1.0);
  if (uInvert == 1) y = 1.0 - y;
  vec3 mapped = sampleRamp4(y);
  vec3 outCol = mix(base, mapped, clamp(uIntensity, 0.0, 1.0));
  fragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 19. WOODCUT SHADER (Medieval Woodblock Engraving & Cross-Hatch)
  // =========================================================================
  const FS_WOODCUT = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uDensity, uWaviness, uAngle, uCrosshatch;
uniform vec3 uInkColor, uPaperColor;

float vnoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash12(i);
  float b = hash12(i + vec2(1.0, 0.0));
  float c = hash12(i + vec2(0.0, 1.0));
  float d = hash12(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}

float wfbm(vec2 p) {
  float v = 0.0;
  float a = 0.5;
  for (int i = 0; i < 3; i++) {
    v += a * vnoise(p);
    p = p * 2.03 + vec2(13.7, 7.1);
    a *= 0.5;
  }
  return v;
}

void main() {
  vec2 px = 1.0 / max(uRes, vec2(1.0));
  // Soft local luminance sample to keep woodblock strokes clean
  float lC = luma(texture(uTex, vUv).rgb);
  float lL = luma(texture(uTex, clamp(vUv - vec2(px.x, 0.0), 0.001, 0.999)).rgb);
  float lR = luma(texture(uTex, clamp(vUv + vec2(px.x, 0.0), 0.001, 0.999)).rgb);
  float lU = luma(texture(uTex, clamp(vUv + vec2(0.0, px.y), 0.001, 0.999)).rgb);
  float lD = luma(texture(uTex, clamp(vUv - vec2(0.0, px.y), 0.001, 0.999)).rgb);
  float lum = lC * 0.5 + (lL + lR + lU + lD) * 0.125;
  // Crisp woodcut tonal curve
  float dark = clamp(1.0 - smoothstep(0.04, 0.94, lum), 0.0, 1.0);

  // Aspect-corrected rotated coordinates
  float aspect = uRes.x / max(1.0, uRes.y);
  vec2 p = (vUv - 0.5) * vec2(aspect, 1.0);
  float rad = radians(uAngle);
  float ca = cos(rad), sa = sin(rad);
  vec2 rp = mat2(ca, -sa, sa, ca) * p;

  // Undulating parallel gouge lines with woodgrain warp
  float grain = wfbm(rp * vec2(5.5, 11.0));
  float wave = sin(rp.x * 9.5 + grain * 4.2) * uWaviness * 0.95
             + (grain - 0.5) * uWaviness * 0.65;
  float edgeRough = (vnoise(rp * uDensity * 2.4) - 0.5) * 0.12;

  float lineCoord = rp.y * uDensity + wave;
  float dist1 = abs(fract(lineCoord) - 0.5) * 2.0; // 0 at stroke center, 1 at gap
  float width1 = clamp(dark * 1.08 + edgeRough, 0.0, 1.0);
  float aa = clamp(uDensity / max(uRes.y, 1.0) * 1.6, 0.02, 0.14);
  float ink1 = 1.0 - smoothstep(width1 - aa, width1 + aa, dist1);

  // Secondary cross-cut shadow hatching in deeper darks
  float ink2 = 0.0;
  if (uCrosshatch > 0.01) {
    float rad2 = radians(uAngle + 58.0);
    vec2 rp2 = mat2(cos(rad2), -sin(rad2), sin(rad2), cos(rad2)) * p;
    float wave2 = sin(rp2.x * 8.0 - grain * 3.0) * uWaviness * 0.55;
    float dist2 = abs(fract(rp2.y * (uDensity * 0.85) + wave2) - 0.5) * 2.0;
    float shadowDark = smoothstep(0.42, 0.92, dark) * uCrosshatch;
    float width2 = clamp(shadowDark * 0.96 + edgeRough * 0.8, 0.0, 1.0);
    ink2 = 1.0 - smoothstep(width2 - aa, width2 + aa, dist2);
  }

  // Deepest shadows fill solid woodblock ink
  float solidFill = smoothstep(0.88, 0.97, dark);
  float ink = clamp(max(max(ink1, ink2), solidFill), 0.0, 1.0);

  // Subtle paper fiber texture
  float paperTex = (vnoise(vUv * uRes * 0.35) - 0.5) * 0.035;
  vec3 paper = clamp(uPaperColor + vec3(paperTex), 0.0, 1.0);
  vec3 outCol = mix(paper, uInkColor, ink);
  fragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 20. JPEG GLITCH SHADER (8x8 Macroblock Quantization, Chroma Bleed & Slices)
  // =========================================================================
  const FS_JPEG_GLITCH = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uBlockSize, uCrush, uChromaCrush, uSlices, uShift, uTime;
uniform int uAnimate;

vec3 rgb2ycbcr(vec3 c) {
  float y  =  0.299 * c.r + 0.587 * c.g + 0.114 * c.b;
  float cb = -0.168736 * c.r - 0.331264 * c.g + 0.5 * c.b + 0.5;
  float cr =  0.5 * c.r - 0.418688 * c.g - 0.081312 * c.b + 0.5;
  return vec3(y, cb, cr);
}

vec3 ycbcr2rgb(vec3 ycc) {
  float y = ycc.x;
  float cb = ycc.y - 0.5;
  float cr = ycc.z - 0.5;
  return vec3(
    y + 1.402 * cr,
    y - 0.344136 * cb - 0.714136 * cr,
    y + 1.772 * cb
  );
}

void main() {
  float seed = (uAnimate == 1) ? floor(uTime * 7.5) : 1.0;
  vec2 uv = vUv;

  // Horizontal byte-shift glitch slices
  float sliceCount = max(1.0, uSlices);
  float bandId = floor(uv.y * sliceCount * 2.2);
  float hBand = hash12(vec2(bandId, seed * 13.7 + 3.1));
  float corruptSlice = step(1.0 - clamp(uSlices * 0.025, 0.05, 0.55), hBand);
  float shiftAmt = (hash12(vec2(bandId + 7.0, seed * 29.3)) - 0.5) * 2.0 * uShift * 0.22 * corruptSlice;
  uv.x = fract(uv.x + shiftAmt + 1.0);

  // Macroblock grid (default 8x8)
  float bs = max(2.0, uBlockSize);
  vec2 px = uv * uRes;
  vec2 blockIdx = floor(px / bs);
  vec2 blockLocal = fract(px / bs);
  vec2 blockCenterUv = clamp(((blockIdx + 0.5) * bs) / uRes, 0.001, 0.999);

  // 2x2 sub-block chroma subsampling grid (4:2:0 JPEG bleed)
  float cbs = bs * (1.0 + uChromaCrush * 1.6);
  vec2 chromaCenterUv = clamp(((floor(px / cbs) + 0.5) * cbs) / uRes, 0.001, 0.999);

  vec3 origCol = texture(uTex, clamp(uv, 0.001, 0.999)).rgb;
  vec3 blockCol = texture(uTex, blockCenterUv).rgb;
  vec3 chromaCol = texture(uTex, chromaCenterUv).rgb;

  vec3 yccOrig = rgb2ycbcr(origCol);
  vec3 yccBlock = rgb2ycbcr(blockCol);
  vec3 yccChroma = rgb2ycbcr(chromaCol);

  // DCT-like quantization on Y and aggressive quantization on Cb/Cr
  float yLevels = mix(48.0, 4.0, clamp(uCrush, 0.0, 1.0));
  float cLevels = mix(36.0, 3.0, clamp(uChromaCrush, 0.0, 1.0));

  // Blend pixel luma toward macroblock average + quantized DCT ringing
  float yMix = mix(yccOrig.x, yccBlock.x, clamp(uCrush * 0.72, 0.0, 0.88));
  float yQuant = floor(yMix * yLevels + 0.5) / yLevels;

  // Subtle 8x8 DCT ringing artifact inside high-contrast blocks
  float ring = cos(blockLocal.x * 6.2831853) * cos(blockLocal.y * 6.2831853);
  float contrast = abs(yccOrig.x - yccBlock.x);
  yQuant += ring * contrast * uCrush * 0.28;

  // Chroma subsampling + quantization
  float cbMix = mix(yccOrig.y, yccChroma.y, clamp(uChromaCrush * 0.92, 0.0, 0.98));
  float crMix = mix(yccOrig.z, yccChroma.z, clamp(uChromaCrush * 0.92, 0.0, 0.98));
  float cbQuant = floor(cbMix * cLevels + 0.5) / cLevels;
  float crQuant = floor(crMix * cLevels + 0.5) / cLevels;

  // Occasional macroblock chroma corruption on glitch slices
  float blkRand = hash12(blockIdx + vec2(seed * 19.1, seed * 7.3));
  if (corruptSlice > 0.5 && blkRand > 0.74) {
    float tmp = cbQuant;
    cbQuant = 1.0 - crQuant;
    crQuant = tmp;
  } else if (blkRand > 0.992 - uCrush * 0.014) {
    // Rare stray corrupted macroblock
    cbQuant = fract(cbQuant + 0.37);
    crQuant = fract(crQuant + 0.61);
  }

  vec3 outCol = ycbcr2rgb(vec3(yQuant, cbQuant, crQuant));
  // Subtle macroblock seam emphasis at high crush
  float seam = step(0.92, max(blockLocal.x, blockLocal.y)) * uCrush * 0.045;
  outCol -= vec3(seam);

  fragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 21. LENS FLARE, ANAMORPHIC STREAKS, PARTICLES & EPSILON GLOW SHADER
  // =========================================================================
  const FS_FLARE = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform vec2 uCenter;
uniform float uAnamorphic, uGhosts, uStarburst, uEpsilonGlow, uParticles, uTime;
uniform vec3 uColor;

void main() {
  vec3 base = texture(uTex, vUv).rgb;
  float aspect = uRes.x / max(1.0, uRes.y);
  vec2 anchor = vec2(uCenter.x, 1.0 - uCenter.y);
  vec2 d = (vUv - anchor) * vec2(aspect, 1.0);
  float dist = length(d);

  vec3 fx = vec3(0.0);

  // 1. Epsilon Glow: exponential-falloff dreamy halation from bright scene areas + core
  if (uEpsilonGlow > 0.01) {
    vec3 glowAcc = vec3(0.0);
    float wSum = 0.0;
    const float PI2 = 6.2831853;
    for (int ring = 1; ring <= 3; ring++) {
      float rad = float(ring) * 0.022 * (0.6 + uEpsilonGlow * 0.9);
      float w = exp(-float(ring) * 0.72);
      for (int k = 0; k < 8; k++) {
        float ang = (float(k) / 8.0) * PI2 + float(ring) * 0.4;
        vec2 off = vec2(cos(ang) / aspect, sin(ang)) * rad;
        vec3 s = texture(uTex, clamp(vUv + off, 0.002, 0.998)).rgb;
        float b = smoothstep(0.32, 0.95, luma(s));
        glowAcc += s * b * w;
        wSum += w;
      }
    }
    vec3 sceneGlow = (glowAcc / max(wSum, 0.001)) * uEpsilonGlow * 1.45;
    float coreExp = exp(-dist * (5.2 - uEpsilonGlow * 2.2)) * uEpsilonGlow * 0.72;
    fx += sceneGlow + mix(vec3(1.0), uColor, 0.55) * coreExp;
  }

  // 2. Anamorphic Wide Horizontal Streak
  if (uAnamorphic > 0.01) {
    float dy = abs(d.y);
    float dx = abs(d.x);
    float streakCore = exp(-dy * 42.0) * exp(-dx * 1.35);
    float streakWide = exp(-dy * 12.0) * exp(-dx * 0.85) * 0.42;
    float streak = (streakCore + streakWide) * uAnamorphic;
    // Chromatic anamorphic fringe
    vec3 fringe = vec3(
      exp(-abs(d.x - 0.04) * 1.5),
      exp(-dx * 1.35),
      exp(-abs(d.x + 0.04) * 1.2)
    );
    fx += mix(uColor, uColor * fringe * 1.35 + vec3(0.25, 0.35, 0.55) * streakCore, 0.55) * streak * 1.15;
  }

  // 3. Starburst Diffraction Rays
  if (uStarburst > 0.01) {
    float ang = atan(d.y, d.x) + uTime * 0.06;
    float rays = pow(abs(cos(ang * 4.0)), 14.0) + 0.55 * pow(abs(cos(ang * 4.0 + 0.3927)), 18.0);
    float star = rays * exp(-dist * 3.8) * uStarburst;
    float hotspot = exp(-dist * 18.0) * uStarburst * 0.9;
    fx += mix(uColor, vec3(1.0), 0.65) * (star * 0.85 + hotspot);
  }

  // 4. Multi-Ring Chromatic Lens Ghosts along optical axis
  if (uGhosts > 0.01) {
    vec2 axis = vec2(0.5) - anchor;
    for (int i = 0; i < 6; i++) {
      float fi = float(i);
      float scale = -0.35 + fi * 0.46;
      vec2 gPos = anchor + axis * (1.0 + scale);
      vec2 gd = (vUv - gPos) * vec2(aspect, 1.0);
      float gr = length(gd);
      float radius = 0.04 + mod(fi * 0.037, 0.11);
      // Chromatic RGB radial dispersion
      float rRing = smoothstep(0.022, 0.0, abs(gr - radius * 1.06)) + smoothstep(radius, 0.0, gr) * 0.22;
      float gRing = smoothstep(0.020, 0.0, abs(gr - radius))        + smoothstep(radius * 0.95, 0.0, gr) * 0.22;
      float bRing = smoothstep(0.022, 0.0, abs(gr - radius * 0.94)) + smoothstep(radius * 0.90, 0.0, gr) * 0.22;
      vec3 gCol = vec3(rRing, gRing, bRing) * mix(uColor, vec3(1.0, 0.72, 0.92), fract(fi * 0.37));
      fx += gCol * uGhosts * 0.26;
    }
  }

  // 5. Animated Atmospheric Bokeh Particles (3 parallax layers)
  if (uParticles > 0.01) {
    vec3 pAcc = vec3(0.0);
    for (int layer = 0; layer < 3; layer++) {
      float fl = float(layer) + 1.0;
      float grid = 6.0 + fl * 5.0;
      vec2 pUv = vUv * vec2(aspect, 1.0) * grid;
      pUv.y -= uTime * (0.14 + fl * 0.09);
      pUv.x += sin(uTime * 0.35 + fl * 2.1) * 0.45;
      vec2 cell = floor(pUv);
      vec2 f = fract(pUv) - 0.5;
      vec2 rnd = hash22(cell + fl * 37.0);
      float exists = step(0.68 - uParticles * 0.28, rnd.x);
      vec2 pos = (rnd - 0.5) * 0.62;
      float pd = length(f - pos);
      float size = (0.06 + rnd.y * 0.14) / (0.65 + fl * 0.25);
      float twinkle = 0.65 + 0.35 * sin(uTime * (2.0 + rnd.x * 4.0) + rnd.y * 6.283);
      float mote = smoothstep(size, size * 0.15, pd) * exists * twinkle;
      vec3 tint = mix(vec3(1.0, 0.96, 0.9), uColor, rnd.y * 0.75);
      pAcc += tint * mote * (0.45 / fl);
    }
    fx += pAcc * uParticles * 1.45;
  }

  // Soft screen + additive highlight-preserving blend
  vec3 screened = 1.0 - (1.0 - base) * (1.0 - clamp(fx, 0.0, 1.0));
  vec3 outCol = mix(screened, base + fx * 0.85, 0.35);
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


  // =========================================================================
  // 9b. PLAID LINES SHADER (Pryzm-style vertical / horizontal pin-stripes)
  // =========================================================================
  const FS_PLAID_LINES = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uColSize, uRowSize, uColStrength, uRowStrength, uBand, uAngle, uPaper;
uniform int uBlend;
uniform int uColorMode; // 0=source, 1=custom colour
uniform vec3 uColor;

float lineMask(float coord, float size, float band) {
  if (size < 1.0) return 0.0;
  float f = fract(coord / size);
  float d = min(f, 1.0 - f) * size;       // distance to the nearest line in px
  float px = max(0.9, size * band * 0.14);
  return 1.0 - smoothstep(px * 0.5, px * 0.5 + 0.9, d);
}

void main() {
  vec3 base = texture(uTex, vUv).rgb;
  vec2 pix = vUv * uRes;
  float c = cos(uAngle), s = sin(uAngle);
  vec2 rp = mat2(c, -s, s, c) * (pix - 0.5 * uRes) + 0.5 * uRes;
  float mc = lineMask(rp.x, uColSize, uBand) * uColStrength;
  float mr = lineMask(rp.y, uRowSize, uBand) * uRowStrength;
  float m = clamp(max(mc, mr), 0.0, 1.0);
  vec3 ink = (uColorMode == 1) ? uColor : clamp(base * 1.45 + 0.06, 0.0, 1.0);
  vec3 outCol = blendColor(base, ink, m, uBlend);
  fragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 12b. DITHER LEVELS SHADER (ordered Bayer 4x4 / 8x8 / blue-noise, N levels)
  // =========================================================================
  const FS_DITHER_LEVELS = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform float uScale, uStrength, uLevels;
uniform int uQuant;  // 0=rgb, 1=luma
uniform int uMatrix; // 0=bayer4, 1=bayer8, 2=blue noise

float bayer4(ivec2 p) {
  int x = p.x & 3;
  int y = p.y & 3;
  int xc = x ^ y;
  int v = 0;
  v |= ((xc & 2) >> 1) << 1;
  v |= ((y  & 2) >> 1) << 0;
  v |= ((xc & 1) >> 0) << 3;
  v |= ((y  & 1) >> 0) << 2;
  return (float(v) + 0.5) / 16.0 - 0.5;
}

float bayer8(ivec2 p) {
  int x = p.x & 7;
  int y = p.y & 7;
  int xc = x ^ y;
  int v = 0;
  v |= ((xc & 4) >> 2) << 1;
  v |= ((y  & 4) >> 2) << 0;
  v |= ((xc & 2) >> 1) << 3;
  v |= ((y  & 2) >> 1) << 2;
  v |= ((xc & 1) >> 0) << 5;
  v |= ((y  & 1) >> 0) << 4;
  return (float(v) + 0.5) / 64.0 - 0.5;
}

float blueish(vec2 p) {
  float a = fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  float b = hash12(p);
  return mix(a, b, 0.35) - 0.5;
}

void main() {
  float sc = max(1.0, uScale);
  vec2 cell = floor(gl_FragCoord.xy / sc);
  vec2 sampleUv = ((cell + 0.5) * sc) / uRes;
  vec3 c = texture(uTex, clamp(sampleUv, 0.001, 0.999)).rgb;

  float th = (uMatrix == 0) ? bayer4(ivec2(cell)) : ((uMatrix == 1) ? bayer8(ivec2(cell)) : blueish(cell));
  float steps = max(2.0, uLevels) - 1.0;
  vec3 q;
  if (uQuant == 1) {
    float y = luma(c);
    float yq = floor(clamp(y + th * uStrength / steps, 0.0, 1.0) * steps + 0.5) / steps;
    q = c * (yq / max(0.05, y));
    q += vec3(max(0.0, yq - luma(q)));
  } else {
    q = floor(clamp(c + th * uStrength / steps, 0.0, 1.0) * steps + 0.5) / steps;
  }
  fragColor = vec4(clamp(q, 0.0, 1.0), 1.0);
}
`;

  // =========================================================================
  // 11b. HALFTONE FX SHADER (Dots / Rings / Uniform grid + paper + emboss)
  // =========================================================================
  const FS_HALFTONE_FX = GLSL_COMMON + `
uniform sampler2D uTex;
uniform vec2 uRes;
uniform int uStyle; // 0=dots, 1=rings, 2=grid
uniform float uCell, uDotScale, uPaper, uEmboss, uStagger, uMix;
uniform int uOver; // 1 = dark dots grow with darkness, drawn over the source
uniform vec3 uPaperColor;
uniform int uMono;
uniform vec3 uInk;

void main() {
  vec2 pix = vUv * uRes;
  float cs = max(2.0, uCell);
  vec2 g = pix / cs;
  float row = floor(g.y);
  if (uStagger > 0.5) g.x += 0.5 * mod(row, 2.0);
  vec2 idx = floor(g);
  vec2 local = fract(g) - 0.5;
  vec2 centerPix = (idx + 0.5) * cs;
  if (uStagger > 0.5) centerPix.x -= 0.5 * mod(row, 2.0) * cs;
  vec3 col = texture(uTex, clamp(centerPix / uRes, 0.001, 0.999)).rgb;
  float l = luma(col);
  vec3 paper = uPaperColor * uPaper;
  vec3 inkCol = (uMono == 1) ? uInk : col;
  float aa = max(0.04, 1.2 / cs);
  float m = 0.0;
  vec3 shade = vec3(1.0);

  if (uStyle == 0) { // dots
    float r = uDotScale * sqrt(clamp(l, 0.0, 1.0)) * 0.62;
    m = 1.0 - smoothstep(r - aa, r + aa, length(local));
  } else if (uStyle == 1) { // concentric rings
    float d = length(local) * 2.0;
    float rr = clamp(l, 0.0, 1.0) * 0.95 * uDotScale;
    float thick = 0.12 + 0.34 * clamp(l, 0.0, 1.0);
    float ring = 1.0 - smoothstep(thick * 0.5 - aa * 2.0, thick * 0.5 + aa * 2.0, abs(d - rr));
    float inner = 1.0 - smoothstep(0.06 - aa, 0.06 + aa * 2.0, d);
    m = max(ring, inner * step(0.35, l));
  } else { // uniform grid of rounded cells
    float e = max(abs(local.x), abs(local.y)) * 2.0;
    float rad = length(local) * 2.0;
    float shape = mix(e, rad, 0.45);
    m = 1.0 - smoothstep(uDotScale * 0.92 - aa * 2.0, uDotScale * 0.92 + aa * 2.0, shape);
    if (uEmboss > 0.001) {
      float bev = dot(local, vec2(-0.7, 0.7));
      shade = vec3(1.0 + uEmboss * 0.9 * bev + uEmboss * 0.12);
      shade *= 1.0 - uEmboss * 0.35 * smoothstep(0.55, 0.95, shape);
    }
  }
  vec3 outCol = mix(paper, inkCol * shade, m);
  if (uOver == 1) {
    float dk = 1.0 - clamp(l, 0.0, 1.0);
    float mo = 0.0;
    if (uStyle == 1) {
      float d = length(local) * 2.0;
      float rr = dk * 0.95 * uDotScale;
      float thick = 0.14 + 0.36 * dk;
      float ring = 1.0 - smoothstep(thick * 0.5 - aa * 2.0, thick * 0.5 + aa * 2.0, abs(d - rr));
      float inner = 1.0 - smoothstep(0.1 - aa, 0.1 + aa * 2.0, d);
      mo = max(ring, inner * step(0.55, dk));
    } else {
      float r = uDotScale * sqrt(dk) * 0.62;
      mo = 1.0 - smoothstep(r - aa, r + aa, length(local));
    }
    vec3 src = texture(uTex, vUv).rgb;
    vec3 bg = mix(src, uPaperColor, uPaper);
    outCol = mix(bg, col * 0.42, mo);
  }
  if (uMix < 0.999) outCol = mix(texture(uTex, vUv).rgb, outCol, uMix);
  fragColor = vec4(clamp(outCol, 0.0, 1.0), 1.0);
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
    plaidLines: FS_PLAID_LINES,
    ditherLevels: FS_DITHER_LEVELS,
    halftoneFx: FS_HALFTONE_FX,
    edge: FS_EDGE,
    halftone: FS_HALFTONE,
    dither: FS_DITHER,
    ascii: FS_ASCII,
    blur: FS_BLUR,
    bloomComp: FS_BLOOM_COMP,
    light: FS_LIGHT,
    crt: FS_CRT,
    vhs: FS_VHS,
    gradientMap: FS_GRADIENT_MAP,
    woodcut: FS_WOODCUT,
    jpegGlitch: FS_JPEG_GLITCH,
    flare: FS_FLARE,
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
        const modeMap = { aurora: 0, linear: 1, radial: 2, conic: 3, warped: 4 };
        const blendMap = { normal: 0, screen: 1, overlay: 2, multiply: 3 };
        const stopsArr = Array.isArray(g.stops) && g.stops.length >= 2 ? g.stops.slice(0, 6) : null;
        this._u1i(p, "uUseStops", stopsArr ? 1 : 0);
        if (stopsArr) {
          const flat = new Float32Array(18);
          for (let i = 0; i < 6; i++) {
            const v = hexToVec3(stopsArr[Math.min(i, stopsArr.length - 1)]);
            flat[i * 3] = v[0]; flat[i * 3 + 1] = v[1]; flat[i * 3 + 2] = v[2];
          }
          this._u1i(p, "uStopCount", stopsArr.length);
          this._u3fv(p, "uStops[0]", flat);
        }
        this._u2f(p, "uCenter", g.centerX ?? 0.5, g.centerY ?? 0.5);
        this._u1f(p, "uReach", g.reach ?? 1.3);
        this._u1f(p, "uStretch", g.stretch ?? 1);
        this._u1f(p, "uBias", g.bias ?? 0);
        this._u1f(p, "uDetail", g.detail ?? 3);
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

      // ==== 2-5. REORDERABLE POST-SOURCE EFFECTS PIPELINE ====
      const DEFAULT_ORDER = [
        "adjust", "gradientMap", "optics", "waves", "glass", "pixelate", "plaid",
        "pixelSort", "edge", "halftone", "dither", "woodcut", "jpegGlitch",
        "ascii", "light", "flare", "crt", "vhs", "grain"
      ];
      const rawOrder = Array.isArray(state.pipelineOrder) && state.pipelineOrder.length
        ? state.pipelineOrder
        : DEFAULT_ORDER;
      const seenPass = new Set();
      const order = [];
      for (let i = 0; i < rawOrder.length; i++) {
        const id = rawOrder[i];
        if (!seenPass.has(id)) {
          seenPass.add(id);
          order.push(id);
        }
      }
      for (let i = 0; i < DEFAULT_ORDER.length; i++) {
        const id = DEFAULT_ORDER[i];
        if (!seenPass.has(id)) {
          seenPass.add(id);
          order.push(id);
        }
      }

      const runPass = (passId) => {
        switch (passId) {
          case "adjust": {
            if (!state.adjust || !state.adjust.enabled) return;
            const a = state.adjust;
            const p = this._use("adjust");
            this._bindTex(0, readFbo.tex);
            this._u1i(p, "uTex", 0);
            this._u2f(p, "uRes", w, h);
            this._u1f(p, "uBrightness", a.brightness ?? 0);
            this._u1f(p, "uContrast", a.contrast ?? 1.0);
            this._u1f(p, "uSaturation", a.saturation ?? 1.0);
            this._u1f(p, "uHue", a.hue ?? 0);
            this._u1f(p, "uGamma", a.gamma ?? 1.0);
            this._u1f(p, "uSharpness", a.sharpness ?? 0);
            this._u1i(p, "uInvert", a.invert ? 1 : 0);
            this._u1i(p, "uThreshold", a.threshold ? 1 : 0);
            this._u1f(p, "uThresholdLevel", a.thresholdLevel ?? 0.5);
            this._u3f(p, "uDuoDark", hexToVec3(a.duotoneDark || "#0A0A0F"));
            this._u3f(p, "uDuoLight", hexToVec3(a.duotoneLight || "#FF72B6"));
            this._drawTo(writeFbo);
            swap();
            return;
          }
          case "gradientMap": {
            if (!state.gradientMap || !state.gradientMap.enabled) return;
            const gm = state.gradientMap;
            const p = this._use("gradientMap");
            this._bindTex(0, readFbo.tex);
            this._u1i(p, "uTex", 0);
            this._u3f(p, "uC1", hexToVec3(gm.c1 || "#07031A"));
            this._u3f(p, "uC2", hexToVec3(gm.c2 || "#8F1D78"));
            this._u3f(p, "uC3", hexToVec3(gm.c3 || "#FF6B2B"));
            this._u3f(p, "uC4", hexToVec3(gm.c4 || "#FFF7B2"));
            this._u1f(p, "uIntensity", gm.intensity ?? 1.0);
            this._u1f(p, "uContrast", gm.contrast ?? 1.1);
            this._u1i(p, "uInvert", gm.invert ? 1 : 0);
            this._drawTo(writeFbo);
            swap();
            return;
          }
          case "optics": {
            if (!state.optics || !state.optics.enabled) return;
            const o = state.optics;
            if ((o.softness || 0) > 0.001) {
              const rad = (0.6 + o.softness * 5.5) * (w / 720);
              const reps = o.softness > 0.55 ? 2 : 1;
              for (let k = 0; k < reps; k++) {
                const b1 = this._use("blur");
                this._bindTex(0, readFbo.tex);
                this._u1i(b1, "uTex", 0);
                this._u2f(b1, "uDir", 1.0 / w, 0.0);
                this._u1f(b1, "uRadius", rad);
                this._drawTo(writeFbo);
                swap();
                const b2 = this._use("blur");
                this._bindTex(0, readFbo.tex);
                this._u1i(b2, "uTex", 0);
                this._u2f(b2, "uDir", 0.0, 1.0 / h);
                this._u1f(b2, "uRadius", rad);
                this._drawTo(writeFbo);
                swap();
              }
            }
            const p = this._use("optics");
            this._bindTex(0, readFbo.tex);
            this._u1i(p, "uTex", 0);
            this._u2f(p, "uRes", w, h);
            this._u1f(p, "uChromatic", o.chromatic ?? 10);
            this._u1f(p, "uBarrel", o.barrel ?? 0.15);
            this._u1f(p, "uPrism", o.prism ?? 0.35);
            this._drawTo(writeFbo);
            swap();
            return;
          }
          case "waves": {
            if (!state.waves || !state.waves.enabled) return;
            const wa = state.waves;
            const modeMap = { ripple: 0, sineH: 1, sineV: 2, swirl: 3, drift: 4 };
            const p = this._use("waves");
            this._bindTex(0, readFbo.tex);
            this._u1i(p, "uTex", 0);
            this._u2f(p, "uRes", w, h);
            this._u1i(p, "uMode", modeMap[wa.mode] ?? 0);
            this._u1f(p, "uAmplitude", wa.amplitude ?? 18);
            this._u1f(p, "uFrequency", wa.frequency ?? 4.5);
            this._u1f(p, "uSpeed", wa.speed ?? 1.0);
            this._u1f(p, "uTime", t);
            this._drawTo(writeFbo);
            swap();
            return;
          }
          case "glass": {
            if (!state.glass || !state.glass.enabled) return;
            const gls = state.glass;
            const modeMap = { fluted: 0, mosaic: 1, ripple: 2, frosted: 3, reeded: 4 };
            const p = this._use("glass");
            this._bindTex(0, readFbo.tex);
            this._u1i(p, "uTex", 0);
            this._u2f(p, "uRes", w, h);
            this._u1i(p, "uMode", modeMap[gls.mode] ?? 0);
            this._u1f(p, "uRibs", gls.ribs ?? 26);
            this._u1f(p, "uRefraction", gls.refraction ?? 0.7);
            this._u1f(p, "uHighlight", gls.highlight ?? 0.45);
            this._u1f(p, "uShadow", gls.shadow ?? 0.35);
            this._u1f(p, "uBlur", gls.blur ?? 3);
            this._u1f(p, "uBump", gls.bump ?? 0);
            this._u1f(p, "uTime", t);
            this._drawTo(writeFbo);
            swap();
            return;
          }
          case "pixelate": {
            if (!state.pixelate || !state.pixelate.enabled) return;
            const px = state.pixelate;
            const modeMap = { square: 0, mosaic: 1, diamond: 2 };
            const p = this._use("pixelate");
            this._bindTex(0, readFbo.tex);
            this._u1i(p, "uTex", 0);
            this._u2f(p, "uRes", w, h);
            this._u1i(p, "uMode", modeMap[px.mode] ?? 0);
            this._u1f(p, "uSize", px.rows > 0 ? h / px.rows : (px.size ?? 12));
            this._drawTo(writeFbo);
            swap();
            return;
          }
          case "plaid": {
            if (!state.plaid || !state.plaid.enabled) return;
            const pl = state.plaid;
            if (pl.mode === "lines") {
              const pb = { normal: 0, screen: 1, overlay: 2, multiply: 3, difference: 4, lighten: 5 };
              const pp = this._use("plaidLines");
              this._bindTex(0, readFbo.tex);
              this._u1i(pp, "uTex", 0);
              this._u2f(pp, "uRes", w, h);
              const sc = w / 720;
              this._u1f(pp, "uColSize", (pl.columnSize ?? 0) * sc);
              this._u1f(pp, "uRowSize", (pl.rowSize ?? 0) * sc);
              this._u1f(pp, "uColStrength", pl.columnStrength ?? 1);
              this._u1f(pp, "uRowStrength", pl.rowStrength ?? 0);
              this._u1f(pp, "uBand", pl.bandWidth ?? 0.1);
              this._u1f(pp, "uAngle", ((pl.angle ?? 0) * Math.PI) / 180);
              this._u1f(pp, "uPaper", pl.paper ?? 0);
              this._u1i(pp, "uBlend", pb[pl.blend] ?? 1);
              this._u1i(pp, "uColorMode", pl.colorMode === "custom" ? 1 : 0);
              this._u3f(pp, "uColor", hexToVec3(pl.color || "#FFFFFF"));
              this._drawTo(writeFbo);
              swap();
              return;
            }
            const p = this._use("plaid");
            this._bindTex(0, readFbo.tex);
            this._u1i(p, "uTex", 0);
            this._u2f(p, "uRes", w, h);
            this._u1f(p, "uScale", pl.scale ?? 24);
            this._u1f(p, "uStrength", pl.strength ?? 0.7);
            this._u1f(p, "uMix", pl.mix ?? 0.72);
            this._drawTo(writeFbo);
            swap();
            return;
          }
          case "pixelSort": {
            if (!state.pixelSort || !state.pixelSort.enabled) return;
            if (helpers && helpers.runPixelSort) {
              cpuRoundtrip((ctx2d) => helpers.runPixelSort(ctx2d, w, h, state.pixelSort));
            }
            return;
          }
          case "edge": {
            if (!state.edge || !state.edge.enabled) return;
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
            this._u1i(p, "uInvertBg", ed.invertBg ? 1 : 0);
            this._drawTo(writeFbo);
            swap();
            return;
          }
          case "halftone": {
            if (!state.halftone || !state.halftone.enabled) return;
            const ht = state.halftone;
            if (ht.style && ht.style !== "classic") {
              const hp = this._use("halftoneFx");
              this._bindTex(0, readFbo.tex);
              this._u1i(hp, "uTex", 0);
              this._u2f(hp, "uRes", w, h);
              this._u1i(hp, "uStyle", ht.style === "rings" ? 1 : ht.style === "grid" ? 2 : 0);
              this._u1f(hp, "uCell", (ht.cellSize ?? 8) * (w / 720));
              this._u1f(hp, "uDotScale", ht.dotScale ?? 1);
              this._u1f(hp, "uPaper", ht.paper ?? 0);
              this._u1f(hp, "uEmboss", ht.emboss ?? 0);
              this._u1f(hp, "uStagger", ht.staggerRows ? 1 : 0);
              this._u1f(hp, "uMix", ht.mix ?? 1);
              this._u1i(hp, "uOver", ht.over ? 1 : 0);
              this._u3f(hp, "uPaperColor", hexToVec3(ht.paperColor || "#FFFFFF"));
              this._u1i(hp, "uMono", ht.mode === "mono" ? 1 : 0);
              this._u3f(hp, "uInk", hexToVec3(ht.inkColor || "#FFFFFF"));
              this._drawTo(writeFbo);
              swap();
              return;
            }
            const modeMap = { mono: 0, color: 1, cmyk: 2 };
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
            return;
          }
          case "dither": {
            if (!state.dither || !state.dither.enabled) return;
            const dt = state.dither;
            if (dt.algorithm === "levels") {
              const dp = this._use("ditherLevels");
              this._bindTex(0, readFbo.tex);
              this._u1i(dp, "uTex", 0);
              this._u2f(dp, "uRes", w, h);
              this._u1f(dp, "uScale", (dt.scale ?? 2) * (w / 720));
              this._u1f(dp, "uStrength", dt.strength ?? 1);
              this._u1f(dp, "uLevels", dt.levels ?? 4);
              this._u1i(dp, "uQuant", dt.quantize === "luma" ? 1 : 0);
              this._u1i(dp, "uMatrix", dt.matrix === "bayer4" ? 0 : dt.matrix === "bayer8" ? 1 : 2);
              this._drawTo(writeFbo);
              swap();
              return;
            }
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
            return;
          }
          case "woodcut": {
            if (!state.woodcut || !state.woodcut.enabled) return;
            const wc = state.woodcut;
            const p = this._use("woodcut");
            this._bindTex(0, readFbo.tex);
            this._u1i(p, "uTex", 0);
            this._u2f(p, "uRes", w, h);
            this._u1f(p, "uDensity", wc.density ?? 54);
            this._u1f(p, "uWaviness", wc.waviness ?? 0.45);
            this._u1f(p, "uAngle", wc.angle ?? 14);
            this._u1f(p, "uCrosshatch", wc.crosshatch ?? 0.55);
            this._u3f(p, "uInkColor", hexToVec3(wc.inkColor || "#14110E"));
            this._u3f(p, "uPaperColor", hexToVec3(wc.paperColor || "#EFE7D6"));
            this._drawTo(writeFbo);
            swap();
            return;
          }
          case "jpegGlitch": {
            if (!state.jpegGlitch || !state.jpegGlitch.enabled) return;
            const jg = state.jpegGlitch;
            const p = this._use("jpegGlitch");
            this._bindTex(0, readFbo.tex);
            this._u1i(p, "uTex", 0);
            this._u2f(p, "uRes", w, h);
            this._u1f(p, "uBlockSize", jg.blockSize ?? 8);
            this._u1f(p, "uCrush", jg.crush ?? 0.65);
            this._u1f(p, "uChromaCrush", jg.chromaCrush ?? 0.72);
            this._u1f(p, "uSlices", jg.slices ?? 10);
            this._u1f(p, "uShift", jg.shift ?? 0.35);
            this._u1i(p, "uAnimate", jg.animate !== false ? 1 : 0);
            this._u1f(p, "uTime", t);
            this._drawTo(writeFbo);
            swap();
            return;
          }
          case "ascii": {
            if (!state.ascii || !state.ascii.enabled) return;
            const ac = state.ascii;
            const cols = clamp(Math.round(ac.cols || 92), 20, 220);
            const cellRatio = clamp(ac.cellRatio || 0.56, 0.35, 1.0);
            const rows = Math.max(8, Math.round((cols * h * cellRatio) / Math.max(1, w)));
            const isBraille = ac.style === "braille";
            const charset = ac.style === "custom" ? (ac.customCharset || " .:-=+*#%@") : (ac.charset || " .:-=+*#%@");
            const atlas = isBraille ? this._getGlyphAtlas(" .:-=+*#%@") : this._getGlyphAtlas(charset);

            const needOrig = (ac.mix ?? 1) < 0.99;
            if (needOrig) {
              const bp = this._use("blit");
              this._bindTex(0, readFbo.tex);
              this._u1i(bp, "uTex", 0);
              this._drawTo(this._fboAux);
            }

            const styleMap = {
              hero: 0, vermilion: 1, matrix: 2, braille: 3,
              newspaper: 4, mono: 5, color: 6, custom: 6,
            };
            const palObj = helpers && helpers.palettes && helpers.palettes[ac.style];
            const styleCode = palObj ? 7 : (styleMap[ac.style] ?? 0);
            const packed = palObj ? this._packPalette(palObj) : { len: 0, flat: new Float32Array(48) };

            const bgMap = {
              hero: "#04080B", vermilion: "#0A090B", matrix: "#030A05", braille: "#030A05",
              gameboy: "#0F380F", cga: "#000000", cyberpunk: "#0A0716", risograph: "#12182A",
              sepia: "#17100B", newspaper: "#F3EFE6", mono: "#07070B", color: "#07070B", custom: "#07070B",
            };
            const bgHex = ac.pureBlack && ac.style !== "newspaper" ? "#040407" : (bgMap[ac.style] || "#07070B");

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
            this._u1f(p, "uBrightness", ac.brightness ?? 0);
            this._u1f(p, "uThreshold", ac.threshold ?? 0.07);
            this._u1f(p, "uSideVig", ac.sideVignette ?? 0.15);
            this._u1i(p, "uSpatialDither", ac.spatialDither ? 1 : 0);
            this._u3f(p, "uBgColor", hexToVec3(bgHex));
            this._u1i(p, "uPalLen", packed.len);
            this._u3fv(p, "uPalette[0]", packed.flat);
            this._drawTo(writeFbo);
            swap();

            // Dual-pass GPU Gaussian screen bloom + mix
            const bloomAmt = ac.style === "newspaper" ? 0 : (ac.bloom ?? 0.48);
            if (bloomAmt > 0.02 || needOrig) {
              if (bloomAmt > 0.02) {
                const bw = this._fboBloomA.w;
                const bh = this._fboBloomA.h;
                const b1 = this._use("blur");
                this._bindTex(0, readFbo.tex);
                this._u1i(b1, "uTex", 0);
                this._u2f(b1, "uDir", 1.0 / bw, 0.0);
                this._u1f(b1, "uRadius", 1.2 + bloomAmt * 2.2);
                this._drawTo(this._fboBloomA);

                const b2 = this._use("blur");
                this._bindTex(0, this._fboBloomA.tex);
                this._u1i(b2, "uTex", 0);
                this._u2f(b2, "uDir", 0.0, 1.0 / bh);
                this._u1f(b2, "uRadius", 1.2 + bloomAmt * 2.2);
                this._drawTo(this._fboBloomB);
              }
              const cp = this._use("bloomComp");
              this._bindTex(0, readFbo.tex);
              this._bindTex(1, bloomAmt > 0.02 ? this._fboBloomB.tex : readFbo.tex);
              this._bindTex(2, needOrig ? this._fboAux.tex : readFbo.tex);
              this._u1i(cp, "uBase", 0);
              this._u1i(cp, "uBloom", 1);
              this._u1i(cp, "uOrig", 2);
              this._u1f(cp, "uBloomStrength", bloomAmt);
              this._u1f(cp, "uMix", ac.mix ?? 1.0);
              this._drawTo(writeFbo);
              swap();
            }
            return;
          }
          case "light": {
            if (!state.light || !state.light.enabled) return;
            const lt = state.light;
            const modeMap = { rays: 0, glow: 1, iridescence: 2, caustics: 3 };
            const p = this._use("light");
            this._bindTex(0, readFbo.tex);
            this._u1i(p, "uTex", 0);
            this._u2f(p, "uRes", w, h);
            this._u1i(p, "uMode", modeMap[lt.mode] ?? 0);
            this._u1f(p, "uIntensity", lt.intensity ?? 0.65);
            this._u1f(p, "uRadius", lt.radius ?? 0.55);
            this._u1f(p, "uAngle", lt.angle ?? 35);
            this._u3f(p, "uColor", hexToVec3(lt.color || "#FF8DC7"));
            this._u1f(p, "uTime", t);
            this._drawTo(writeFbo);
            swap();
            return;
          }
          case "flare": {
            if (!state.flare || !state.flare.enabled) return;
            const fl = state.flare;
            const p = this._use("flare");
            this._bindTex(0, readFbo.tex);
            this._u1i(p, "uTex", 0);
            this._u2f(p, "uRes", w, h);
            this._u2f(p, "uCenter", fl.centerX ?? 0.5, fl.centerY ?? 0.42);
            this._u1f(p, "uAnamorphic", fl.anamorphic ?? 0.75);
            this._u1f(p, "uGhosts", fl.ghosts ?? 0.65);
            this._u1f(p, "uStarburst", fl.starburst ?? 0.55);
            this._u1f(p, "uEpsilonGlow", fl.epsilonGlow ?? 0.6);
            this._u1f(p, "uParticles", fl.particles ?? 0.55);
            this._u3f(p, "uColor", hexToVec3(fl.color || "#7CE8FF"));
            this._u1f(p, "uTime", t);
            this._drawTo(writeFbo);
            swap();
            return;
          }
          case "crt": {
            if (!state.crt || !state.crt.enabled) return;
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
            return;
          }
          case "vhs": {
            if (!state.vhs || !state.vhs.enabled) return;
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
            return;
          }
          case "grain": {
            if (!state.grain || !state.grain.enabled) return;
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
            return;
          }
          default:
            return;
        }
      };

      for (let i = 0; i < order.length; i++) {
        runPass(order[i]);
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
