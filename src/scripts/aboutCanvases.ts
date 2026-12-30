/**
 * Unified Three.js 3D Network Packet Journey + Custom-Shader Halftone Portrait
 * for the five-stage `#about` experience (`01 — About me` through `05 — Workshops & Labs`):
 *
 * Single WebGLRenderer + Single requestAnimationFrame loop:
 *   1) Background Pass: 3D cyberspace network lattice, constellation `Points`, glowing
 *      `CatmullRomCurve3` fibre-optic route, 5 faceted router milestone nodes, peripheral
 *      routing branches, leading Visitor Packet, and streaming ambient packets.
 *   2) Foreground Pass (same WebGLRenderer, depth-cleared overlay): Custom GLSL
 *      `ShaderMaterial` 3D Halftone Portrait sampled from `/portrait.png` using
 *      edge-connected BFS flood-fill background removal (preserving facial highlights),
 *      minimum dark-tone dot floor (hair/clothing), Sobel/perimeter `#2EA8E0` cyan
 *      outlines & rim glow, softly glowing halo dots, smooth pointer/touch 3D turn,
 *      dynamic particle repulsion (+Z forward surge + cyan glow + spring return), and
 *      continuous scroll-driven Scatter -> Assembly -> Hold -> Dispersal lifecycle.
 *   3) Far-to-near entry zoom (`entryProgress` 0..1) seamlessly flowing into Stage 01
 *      through Stage 05 (`pacedProg` 0..1) with disjoint non-overlapping transitions,
 *      symmetric reverse scroll, Canvas 2D fallback, offscreen pause, and reduced motion.
 */

import * as THREE from 'three';

export interface AboutSceneController {
  setEntryProgress: (value: number) => void;
  setProgress: (value: number) => void;
  setPinnedMode: (pinned: boolean) => void;
  setActiveChapter: (chapterIdx: number) => void;
  destroy: () => void;
}

export interface AboutSceneOptions {
  sectionEl: HTMLElement;
  stageEl: HTMLElement;
  terrainCanvas: HTMLCanvasElement;
  chapterPanels: HTMLElement[];
  waypointLabelEls: HTMLElement[];
  portraitSrc: string;
  prefersReducedMotion: boolean;
}

const WAYPOINT_CURVE_T = [0.10, 0.32, 0.54, 0.76, 0.96];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function clamp01(v: number): number {
  return Math.min(1, Math.max(0, v));
}

function smoothstep01(t: number): number {
  const c = clamp01(t);
  return c * c * (3 - 2 * c);
}

function dampAlpha(lambda: number, dt: number): number {
  return 1 - Math.exp(-lambda * dt);
}

/**
 * Logistic-power easing per segment so scroll plateaus gently on each milestone
 * while gliding cleanly across the dead-zone handoff; 100% symmetric in reverse.
 */
function applyPlateauPacing(rawProg: number, stopsCount: number): number {
  const segs = Math.max(1, stopsCount - 1);
  const scaled = clamp01(rawProg) * segs;
  const segIdx = Math.min(segs - 1, Math.floor(scaled));
  const u = clamp01(scaled - segIdx);
  const p = 2.35;
  const uPow = Math.pow(u, p);
  const invPow = Math.pow(1 - u, p);
  const eased = uPow + invPow > 0 ? uPow / (uPow + invPow) : u;
  return (segIdx + eased) / segs;
}

function getPalette() {
  const isDark = document.documentElement.classList.contains('dark');
  return isDark
    ? {
        bgHex: 0x080b10,
        chassisHex: 0x0f172a,
        accentHex: 0x38bdf8,
        accentSoftHex: 0x0ea5e9,
        accentGlowHex: 0x7dd3fc,
        cyanAccentHex: 0x2ea8e0,
        packetCoreHex: 0xe0f2fe,
        gridLineHex: 0x1e293b,
        latticePrimaryRgb: [148, 163, 184],
        latticeAccentRgb: [46, 168, 224],
        canvasAccent: '#2EA8E0',
        canvasDot: '148, 163, 184',
        portraitDarkDot: [226, 232, 240],
        portraitLightDot: [15, 23, 42],
      }
    : {
        bgHex: 0xf8fafc,
        chassisHex: 0xe2e8f0,
        accentHex: 0x2563eb,
        accentSoftHex: 0x0284c7,
        accentGlowHex: 0x2ea8e0,
        cyanAccentHex: 0x2ea8e0,
        packetCoreHex: 0x1d4ed8,
        gridLineHex: 0xcbd5e1,
        latticePrimaryRgb: [100, 116, 139],
        latticeAccentRgb: [37, 99, 235],
        canvasAccent: '#2563EB',
        canvasDot: '71, 85, 105',
        portraitDarkDot: [226, 232, 240],
        portraitLightDot: [15, 23, 42],
      };
}

function createRadialGlowTexture(innerRgba: string, midRgba: string): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, innerRgba);
  grad.addColorStop(0.42, midRgba);
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

/* -------------------------------------------------------------------------- */
/* Portrait Image Sampling (Edge-Connected BFS Flood Fill + Contour Rim)      */
/* -------------------------------------------------------------------------- */
interface PortraitDotSample {
  bx: number;
  by: number;
  bz: number;
  lum: number;
  rim: number;
  isHalo: number;
  alpha: number;
  phase: number;
  sizeMul: number;
  scatterX: number;
  scatterY: number;
  scatterZ: number;
  disperseX: number;
  disperseY: number;
  disperseZ: number;
}

function samplePortraitFromImage(img: HTMLImageElement, viewW: number): PortraitDotSample[] {
  const natW = Math.max(1, img.naturalWidth);
  const natH = Math.max(1, img.naturalHeight);
  const isMobile = viewW < 640;
  const isTablet = viewW >= 640 && viewW < 1024;
  const sampleW = isMobile ? 320 : isTablet ? 360 : 460;
  const sampleH = Math.max(64, Math.round((sampleW * natH) / natW));

  const off = document.createElement('canvas');
  off.width = sampleW;
  off.height = sampleH;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx) return [];

  ctx.drawImage(img, 0, 0, sampleW, sampleH);
  const rgba = ctx.getImageData(0, 0, sampleW, sampleH).data;
  const total = sampleW * sampleH;

  // 1) Edge-connected BFS flood fill strips external studio white backdrop
  //    while keeping internal facial highlights & glasses reflections completely untouched.
  const isBg = new Uint8Array(total);
  const queue = new Int32Array(total);
  let qHead = 0;
  let qTail = 0;

  const isBgCandidate = (idx: number): boolean => {
    const p = idx * 4;
    const a = rgba[p + 3];
    if (a < 28) return true;
    const r = rgba[p];
    const g = rgba[p + 1];
    const b = rgba[p + 2];
    const maxC = Math.max(r, g, b);
    const minC = Math.min(r, g, b);
    const chroma = maxC - minC;
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    return lum > 224 && chroma < 28;
  };

  const trySeed = (x: number, y: number) => {
    const idx = y * sampleW + x;
    if (!isBg[idx] && isBgCandidate(idx)) {
      isBg[idx] = 1;
      queue[qTail++] = idx;
    }
  };

  for (let x = 0; x < sampleW; x++) {
    trySeed(x, 0);
    trySeed(x, sampleH - 1);
  }
  for (let y = 0; y < sampleH; y++) {
    trySeed(0, y);
    trySeed(sampleW - 1, y);
  }

  while (qHead < qTail) {
    const cur = queue[qHead++];
    const cx = cur % sampleW;
    const cy = (cur - cx) / sampleW;

    if (cx > 0) trySeed(cx - 1, cy);
    if (cx + 1 < sampleW) trySeed(cx + 1, cy);
    if (cy > 0) trySeed(cx, cy - 1);
    if (cy + 1 < sampleH) trySeed(cx, cy + 1);
  }

  // Strip tiny enclosed neutral-white studio pockets trapped behind glasses temple arms
  qHead = 0;
  qTail = 0;
  for (let i = 0; i < total; i++) {
    if (isBg[i]) continue;
    const p = i * 4;
    const r = rgba[p];
    const g = rgba[p + 1];
    const b = rgba[p + 2];
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (lum > 238 && chroma < 14) {
      isBg[i] = 1;
      queue[qTail++] = i;
    }
  }
  const tryPocket = (x: number, y: number) => {
    const idx = y * sampleW + x;
    if (isBg[idx]) return;
    const p = idx * 4;
    const r = rgba[p];
    const g = rgba[p + 1];
    const b = rgba[p + 2];
    const chroma = Math.max(r, g, b) - Math.min(r, g, b);
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    if (lum > 226 && chroma < 24) {
      isBg[idx] = 1;
      queue[qTail++] = idx;
    }
  };
  while (qHead < qTail) {
    const cur = queue[qHead++];
    const cx = cur % sampleW;
    const cy = (cur - cx) / sampleW;
    if (cx > 0) tryPocket(cx - 1, cy);
    if (cx + 1 < sampleW) tryPocket(cx + 1, cy);
    if (cy > 0) tryPocket(cx, cy - 1);
    if (cy + 1 < sampleH) tryPocket(cx, cy + 1);
  }

  // Keep only foreground components overlapping the main central portrait mass (prunes stray specks)
  const visited = new Uint8Array(total);
  const compQueue = new Int32Array(total);
  let largestIndices: number[] = [];

  for (let i = 0; i < total; i++) {
    if (isBg[i] || visited[i]) continue;
    visited[i] = 1;
    let ch = 0;
    let ct = 0;
    compQueue[ct++] = i;
    const curComp: number[] = [];
    while (ch < ct) {
      const idx = compQueue[ch++];
      curComp.push(idx);
      const x = idx % sampleW;
      const y = (idx - x) / sampleW;
      if (x > 0) {
        const n = idx - 1;
        if (!isBg[n] && !visited[n]) {
          visited[n] = 1;
          compQueue[ct++] = n;
        }
      }
      if (x + 1 < sampleW) {
        const n = idx + 1;
        if (!isBg[n] && !visited[n]) {
          visited[n] = 1;
          compQueue[ct++] = n;
        }
      }
      if (y > 0) {
        const n = idx - sampleW;
        if (!isBg[n] && !visited[n]) {
          visited[n] = 1;
          compQueue[ct++] = n;
        }
      }
      if (y + 1 < sampleH) {
        const n = idx + sampleW;
        if (!isBg[n] && !visited[n]) {
          visited[n] = 1;
          compQueue[ct++] = n;
        }
      }
    }
    if (curComp.length > largestIndices.length) {
      largestIndices = curComp;
    }
  }

  const keepMask = new Uint8Array(total);
  let minX = sampleW;
  let maxX = 0;
  let minY = sampleH;
  let maxY = 0;
  for (let k = 0; k < largestIndices.length; k++) {
    const idx = largestIndices[k];
    keepMask[idx] = 1;
    const x = idx % sampleW;
    const y = (idx - x) / sampleW;
    if (x < minX) minX = x;
    if (x > maxX) maxX = x;
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }

  const cropW = Math.max(12, maxX - minX + 1);
  const cropH = Math.max(12, maxY - minY + 1);

  // 2) Precompute foreground luminance for subtle local micro-contrast sharpening
  //    (reveals eyes behind tinted lenses, hair curls, eyebrows, nostrils, and lips crisply)
  const lumMap = new Float32Array(total);
  for (let i = 0; i < total; i++) {
    const p = i * 4;
    lumMap[i] = (0.299 * rgba[p] + 0.587 * rgba[p + 1] + 0.114 * rgba[p + 2]) / 255;
  }

  // 3) High-definition halftone grid preserving true aspect ratio & deep tonal contrast
  const gridCols = isMobile ? 162 : isTablet ? 204 : 244;
  const gridRows = Math.max(48, Math.round((gridCols * cropH) / cropW));
  const maxDim = Math.max(cropW, cropH);
  const normSpanW = (cropW / maxDim) * 1.48;
  const normSpanH = (cropH / maxDim) * 1.48;
  const samples: PortraitDotSample[] = [];
  const contourCandidates: Array<{ bx: number; by: number; bz: number; nx: number; ny: number; seed: number }> = [];

  for (let gy = 0; gy < gridRows; gy++) {
    const sy = Math.min(maxY, Math.round(minY + (gy / Math.max(1, gridRows - 1)) * (cropH - 1)));
    const rowNormY = gy / Math.max(1, gridRows - 1);
    // Smooth feathered stipple dissolve across lower chest/hem so portrait fades naturally into background
    const rawDissolve = rowNormY > 0.72 ? clamp01((rowNormY - 0.72) / 0.28) : 0;
    const dissolve = rawDissolve * rawDissolve * (3 - 2 * rawDissolve);
    const staggerX = (gy % 2) * 0.45;

    for (let gx = 0; gx < gridCols; gx++) {
      const fx = Math.min(maxX, minX + ((gx + staggerX) / Math.max(1, gridCols - 1)) * (cropW - 1));
      const sx = Math.min(sampleW - 1, Math.round(fx));
      const idx = sy * sampleW + sx;
      if (!keepMask[idx]) continue;

      const seed = Math.abs(Math.sin(gx * 12.9898 + gy * 78.233) * 43758.5453) % 1;
      if (dissolve > 0 && seed < dissolve * 0.94) continue;

      const rawLum = lumMap[idx];
      let sumLum = 0;
      let cntLum = 0;
      for (let oy = -1; oy <= 1; oy++) {
        for (let ox = -1; ox <= 1; ox++) {
          const nx = sx + ox;
          const ny = sy + oy;
          if (nx >= 0 && nx < sampleW && ny >= 0 && ny < sampleH) {
            const nIdx = ny * sampleW + nx;
            if (keepMask[nIdx]) {
              sumLum += lumMap[nIdx];
              cntLum++;
            }
          }
        }
      }
      const blurLum = cntLum > 0 ? sumLum / cntLum : rawLum;
      // Stronger local unsharp clarity brings out eyes behind tinted lenses, eyebrows, beard & hair curls
      const clarifiedLum = clamp01(rawLum + (rawLum - blurLum) * 0.92);

      // Rich photographic S-curve: deeper shadows without crushing highlights
      const sCurve =
        clarifiedLum < 0.5
          ? 0.5 * Math.pow(clarifiedLum * 2, 1.28)
          : 1 - 0.5 * Math.pow((1 - clarifiedLum) * 2, 1.28);
      const dotLum = clamp01(0.02 + sCurve * 0.98);

      // Outer silhouette detection ONLY (face interior stays neutral white/grey)
      let bgNeighbors = 0;
      const rad = 2;
      for (let oy = -rad; oy <= rad; oy++) {
        for (let ox = -rad; ox <= rad; ox++) {
          const nx = sx + ox;
          const ny = sy + oy;
          if (nx < 0 || nx >= sampleW || ny < 0 || ny >= sampleH || !keepMask[ny * sampleW + nx]) {
            bgNeighbors++;
          }
        }
      }
      const silhouetteEdge = bgNeighbors >= 2 ? clamp01(bgNeighbors / 13) : 0;
      const rim = silhouetteEdge;

      // Exact 1:1 original aspect ratio coordinates (zero horizontal/vertical stretching)
      const normX = (gx + staggerX) / Math.max(1, gridCols - 1) - 0.5;
      const normY = 0.5 - rowNormY;
      const bx = normX * normSpanW;
      const by = normY * normSpanH - dissolve * 0.048 * seed;

      // Smooth continuous facial relief without bumpy distortion across eyes/glasses
      const distSq = Math.min(1.0, bx * bx * 1.45 + by * by * 1.45);
      const relief = (1.0 - distSq) * 0.115;
      const bz = relief + rawLum * 0.032;

      const radialLen = Math.max(0.01, Math.hypot(bx, by));
      const ang = seed * Math.PI * 2;
      const scatterR = 0.78 + seed * 0.95;

      samples.push({
        bx,
        by,
        bz,
        lum: dotLum,
        rim,
        isHalo: 0,
        alpha: 1.0 - dissolve * 0.85,
        phase: seed * Math.PI * 2,
        sizeMul: 1,
        scatterX: Math.cos(ang) * scatterR + (bx / radialLen) * 0.4,
        scatterY: Math.sin(ang) * scatterR * 0.72 + 0.16 * (seed - 0.5),
        scatterZ: -1.05 - seed * 1.25,
        disperseX: (bx / radialLen) * (0.52 + seed * 0.82) - 0.3,
        disperseY: (by / radialLen) * 0.42 + (seed - 0.35) * 0.5,
        disperseZ: 1.2 + seed * 1.6,
      });

      if (silhouetteEdge > 0.35 && seed > 0.52 && rowNormY < 0.88) {
        contourCandidates.push({
          bx,
          by,
          bz,
          nx: bx / radialLen,
          ny: by / radialLen,
          seed,
        });
      }
    }
  }

  // 3) Sparse ambient halo particles strictly outside the outer silhouette contour
  const maxHalo = isMobile ? 48 : isTablet ? 70 : 96;
  const stride = Math.max(1, Math.floor(contourCandidates.length / maxHalo));
  for (let i = 0; i < contourCandidates.length; i += stride) {
    const c = contourCandidates[i];
    const push = 0.055 + c.seed * 0.11;
    const ang = c.seed * Math.PI * 2;
    samples.push({
      bx: c.bx + c.nx * push + Math.cos(ang) * 0.015,
      by: c.by + c.ny * push + Math.sin(ang) * 0.015,
      bz: c.bz - 0.09 - c.seed * 0.1,
      lum: 0.85,
      rim: 1.0,
      isHalo: 1,
      alpha: 0.20 + c.seed * 0.24,
      phase: c.seed * Math.PI * 2,
      sizeMul: 1.0 + c.seed * 0.65,
      scatterX: Math.cos(ang) * 1.3,
      scatterY: Math.sin(ang) * 1.0,
      scatterZ: -1.45 - c.seed * 1.1,
      disperseX: c.nx * 1.0,
      disperseY: c.ny * 0.82,
      disperseZ: 1.35 + c.seed * 1.4,
    });
  }

  return samples;
}

/* -------------------------------------------------------------------------- */
/* Custom GLSL Shaders for 3D Interactive Halftone Portrait                    */
/* -------------------------------------------------------------------------- */
const PORTRAIT_VERT = /* glsl */ `
  attribute vec3 aScatter;
  attribute vec3 aDisperse;
  attribute vec3 aRepulse;
  attribute vec4 aMeta; // x: lum, y: rimWeight, z: isHalo, w: phase
  attribute float aBaseAlpha;

  uniform float uTime;
  uniform float uEntryScatter; // 1.0 far entry -> 0.0 assembled
  uniform float uDisperse;     // 0.0 hold -> 1.0 dispersed along 3D route
  uniform vec2 uTilt;          // damped pointer/touch turn
  uniform vec3 uAnchor;        // viewport-responsive stage anchor
  uniform float uPortraitScale;
  uniform float uPointSize;
  uniform float uDarkMode;

  varying float vLum;
  varying float vRim;
  varying float vIsHalo;
  varying float vAlpha;
  varying float vRepelGlow;

  void main() {
    float lum = aMeta.x;
    float rim = aMeta.y;
    float isHalo = aMeta.z;
    float phase = aMeta.w;

    // Gentle living float ONLY on outer halo dots (keeps facial features rock-sharp)
    float breath = isHalo > 0.5 ? sin(uTime * 1.5 + phase) * 0.012 : 0.0;

    // 1) Local portrait coords + controlled spring repulsion (+Z forward surge)
    vec3 p = position + aRepulse + vec3(0.0, breath, 0.0);

    // 2) Turn portrait subtly toward pointer / touch without distorting facial geometry
    float cy = cos(uTilt.x);
    float sy = sin(uTilt.x);
    float cx = cos(uTilt.y);
    float sx = sin(uTilt.y);

    vec3 turned = vec3(
      p.x * cy + p.z * sy,
      p.y,
      -p.x * sy + p.z * cy
    );
    turned = vec3(
      turned.x,
      turned.y * cx - turned.z * sx,
      turned.y * sx + turned.z * cx
    );

    // 3) Synchronized scroll transitions: entry assembly + departure dispersal
    vec3 assembled = turned * uPortraitScale;
    vec3 entryPos = aScatter * uEntryScatter * (0.65 + 0.35 * sin(phase));
    vec3 departPos = aDisperse * uDisperse;

    vec3 worldPos = uAnchor + assembled + entryPos + departPos;
    vec4 mvPos = modelViewMatrix * vec4(worldPos, 1.0);
    gl_Position = projectionMatrix * mvPos;

    float repelLen = length(aRepulse);
    vRepelGlow = clamp(repelLen * 6.5, 0.0, 1.0);
    vLum = lum;
    vRim = rim;
    vIsHalo = isHalo;

    float fadeIn = clamp(1.0 - uEntryScatter * 0.72, 0.0, 1.0);
    float fadeOut = clamp(1.0 - uDisperse * 1.08, 0.0, 1.0);
    // Rich Light Mode ink depth vs high-contrast Dark Mode facial highlights & hair definition
    float toneVis = mix(0.28 + pow(1.0 - lum, 0.88) * 0.72, 0.62 + pow(lum, 0.82) * 0.38, uDarkMode);
    vAlpha = aBaseAlpha * toneVis * fadeIn * fadeOut * (isHalo > 0.5 ? (0.65 + 0.35 * sin(uTime * 1.8 + phase)) : 1.0);

    float depthScale = 3.3 / max(0.8, -mvPos.z);
    // Finer, sharper halftone dot variation matching high-definition grid pitch
    float halftoneFactor = mix(
      0.34 + pow(1.0 - lum, 1.06) * 0.76,
      0.32 + pow(lum, 1.02) * 0.82,
      uDarkMode
    );
    float sz = uPointSize * (halftoneFactor + vRepelGlow * 0.30 + rim * 0.14) * depthScale * uPortraitScale;
    if (isHalo > 0.5) sz *= 1.15;
    gl_PointSize = clamp(sz, 1.05, 16.0);
  }
`;

const PORTRAIT_FRAG = /* glsl */ `
  uniform float uDarkMode;
  uniform vec3 uCyanAccent;

  varying float vLum;
  varying float vRim;
  varying float vIsHalo;
  varying float vAlpha;
  varying float vRepelGlow;

  void main() {
    if (vAlpha <= 0.01) discard;

    vec2 c = gl_PointCoord - vec2(0.5);
    float d = length(c);
    if (d > 0.5) discard;

    // Crisp anti-aliased halftone circle on face, soft radial glow on sparse outer halo
    float dotMask = vIsHalo > 0.5
      ? smoothstep(0.5, 0.08, d)
      : smoothstep(0.48, 0.24, d);

    // High-contrast photographic grayscale: Dark mode deep slate-charcoal -> bright white; Light mode deep ink -> cool slate
    vec3 darkBody = mix(vec3(0.11, 0.14, 0.20), vec3(1.0, 1.0, 1.0), pow(vLum, 0.94));
    vec3 lightBody = mix(vec3(0.015, 0.025, 0.055), vec3(0.32, 0.39, 0.49), pow(vLum, 0.92));
    vec3 baseCol = mix(lightBody, darkBody, uDarkMode);

    // Restrict cyan (#2EA8E0) rim lighting strictly to the outer foreground silhouette
    vec3 rimTarget = mix(vec3(0.07, 0.44, 0.84), uCyanAccent, uDarkMode);
    vec3 col = mix(baseCol, rimTarget, clamp(vRim * mix(0.68, 0.84, uDarkMode), 0.0, 0.88));

    // Ambient halo particles glow cleanly in cyan
    col = mix(col, uCyanAccent, vIsHalo * 0.92);

    // Interactive repelled particles glow cyan locally
    vec3 brightCyan = mix(uCyanAccent, vec3(0.52, 0.88, 1.0), uDarkMode * 0.42);
    col = mix(col, brightCyan, clamp(vRepelGlow * 0.92, 0.0, 0.92));

    gl_FragColor = vec4(col, vAlpha * dotMask);
  }
`;

/* -------------------------------------------------------------------------- */
/* Unified Five-Stage About + 3D Halftone Portrait + 3D Network Route         */
/* -------------------------------------------------------------------------- */
export function initAboutExperience(opts: AboutSceneOptions): AboutSceneController {
  const {
    sectionEl,
    stageEl,
    terrainCanvas,
    chapterPanels,
    waypointLabelEls,
    portraitSrc,
    prefersReducedMotion,
  } = opts;

  const stopsCount = chapterPanels.length; // 5 stages (01 About me .. 05 Workshops & Labs)

  let targetEntry = prefersReducedMotion ? 1 : 0;
  let currentEntry = prefersReducedMotion ? 1 : 0;
  let targetProgress = 0;
  let currentProgress = 0;
  let activeChapter = 0;
  let isPinned = false;
  let inView = false;
  let destroyed = false;
  let rafId = 0;
  let lastTime = 0;
  let elapsedTime = 0;
  let tapDecayTimer = 0;

  const pointer = {
    clientX: -9999,
    clientY: -9999,
    nx: 0,
    ny: 0,
    tiltX: 0,
    tiltY: 0,
    active: false,
  };

  /* --- Single Shared WebGLRenderer: Background Network Scene + Overlay Portrait Scene --- */
  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let fog: THREE.FogExp2 | null = null;

  let portraitScene: THREE.Scene | null = null;
  let portraitCam: THREE.PerspectiveCamera | null = null;
  let portraitMat: THREE.ShaderMaterial | null = null;
  let portraitGeo: THREE.BufferGeometry | null = null;
  let portraitPoints: THREE.Points | null = null;
  let portraitSamples: PortraitDotSample[] = [];
  let repulseAttr: THREE.BufferAttribute | null = null;
  let repulseArr: Float32Array | null = null;
  let repulseActive = false;

  let netPoints: THREE.Points | null = null;
  let netGeo: THREE.BufferGeometry | null = null;
  let netMat: THREE.PointsMaterial | null = null;
  let gridSegments: THREE.LineSegments | null = null;
  let gridGeo: THREE.BufferGeometry | null = null;
  let gridMat: THREE.LineBasicMaterial | null = null;

  let dotTexture: THREE.CanvasTexture | null = null;
  let haloTexture: THREE.CanvasTexture | null = null;
  let curve: THREE.CatmullRomCurve3 | null = null;
  let coreGeo: THREE.TubeGeometry | null = null;
  let glowGeo: THREE.TubeGeometry | null = null;
  let coreMat: THREE.MeshBasicMaterial | null = null;
  let glowMat: THREE.MeshBasicMaterial | null = null;
  let totalCoreIndices = 0;
  let totalGlowIndices = 0;

  interface RouterWaypoint {
    group: THREE.Group;
    chassisMat: THREE.MeshBasicMaterial;
    wireMat: THREE.LineBasicMaterial;
    innerRing: THREE.Mesh;
    outerRing: THREE.Mesh;
    coreNode: THREE.Mesh;
    beaconMesh: THREE.Mesh;
    haloSprite: THREE.Sprite;
    worldPos: THREE.Vector3;
  }
  const routers: RouterWaypoint[] = [];

  interface BranchLine {
    curve: THREE.CatmullRomCurve3;
    mat: THREE.LineBasicMaterial;
    endNode: THREE.Mesh;
  }
  const branches: BranchLine[] = [];

  interface AmbientPacket {
    mesh: THREE.Mesh;
    halo: THREE.Sprite;
    pathCurve: THREE.CatmullRomCurve3;
    offset: number;
    speed: number;
    dir: 1 | -1;
  }
  const ambientPackets: AmbientPacket[] = [];

  let heroPacketGroup: THREE.Group | null = null;
  let heroPacketMat: THREE.MeshBasicMaterial | null = null;
  let heroPacketHaloMat: THREE.SpriteMaterial | null = null;

  const disposableExtras: Array<{ dispose: () => void }> = [];

  const camTargetPos = new THREE.Vector3();
  const camTargetLook = new THREE.Vector3();
  const smoothCamPos = new THREE.Vector3(0, 2.2, 8);
  const smoothLookAt = new THREE.Vector3(0, 0, -10);
  const tempVec = new THREE.Vector3();
  const tempTangent = new THREE.Vector3();
  const zAxis = new THREE.Vector3(0, 0, 1);
  const portraitAnchor = new THREE.Vector3(0.72, 0.0, 0);

  const computePortraitAnchor = (viewW: number, viewH: number) => {
    const isDesktop = viewW >= 1024;
    const isTabletPortrait = viewW >= 640 && viewW < 1024;
    if (isDesktop) {
      return {
        x: 0.62,
        y: -0.02,
        z: 0,
        scale: viewW >= 1280 ? 1.06 : 0.92,
        ptSize: viewW >= 1280 ? 2.55 : 2.30,
      };
    }
    if (isTabletPortrait) {
      return {
        x: 0,
        y: 0.40,
        z: 0,
        scale: 0.78,
        ptSize: 2.25,
      };
    }
    // Mobile portrait (< 640px): cleanly side-by-side on the TOP RIGHT opposite "Hello! About me." (left)
    const halfH = Math.tan(THREE.MathUtils.degToRad(18)) * 3.3;
    const aspect = Math.max(0.4, viewW / Math.max(1, viewH));
    const halfW = halfH * aspect;
    const desiredScale = Math.min(0.56, Math.max(0.37, (halfW * 1.04) / 1.3));
    const yBias = viewH < 640 ? 0.55 : viewH < 780 ? 0.53 : 0.56;
    return {
      x: halfW * 0.43,
      y: yBias,
      z: 0,
      scale: desiredScale,
      ptSize: viewW < 380 ? 2.28 : 2.48,
    };
  };

  try {
    const isCompact = window.innerWidth < 768;
    const isMobile = window.innerWidth < 640;

    renderer = new THREE.WebGLRenderer({
      canvas: terrainCanvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, isCompact ? 1.85 : 2.0));
    renderer.setClearColor(0x000000, 0);
    renderer.autoClear = false;

    scene = new THREE.Scene();
    const palette = getPalette();
    fog = new THREE.FogExp2(palette.bgHex, 0.0145);
    scene.fog = fog;

    const rect = terrainCanvas.getBoundingClientRect();
    const viewW = Math.max(1, rect.width);
    const viewH = Math.max(1, rect.height);
    const aspect = Math.max(0.4, viewW / viewH);
    camera = new THREE.PerspectiveCamera(isMobile ? 54 : isCompact ? 50 : 48, aspect, 0.25, 175);
    renderer.setSize(viewW, viewH, false);

    // 1) Winding CatmullRomCurve3 Internet Fibre Backbone (5 router milestones)
    curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(1.1, -1.2, 6),
        new THREE.Vector3(3.2, -0.8, -10),
        new THREE.Vector3(-4.2, 0.1, -26),
        new THREE.Vector3(3.6, 0.7, -44),
        new THREE.Vector3(-3.8, 0.3, -62),
        new THREE.Vector3(3.0, 1.0, -80),
        new THREE.Vector3(-1.8, 1.35, -97),
        new THREE.Vector3(0.4, 1.65, -112),
      ],
      false,
      'catmullrom',
      0.5
    );

    // 2) Cyberspace Network Floor Lattice & Peripheral Edge Nodes
    const gridCols = isCompact ? 14 : 24;
    const gridRows = isCompact ? 18 : 32;
    const spanX = 96;
    const spanZ = 134;
    const startZ = 14;
    const floorY = -3.8;

    const gridPositions: number[] = [];
    for (let r = 0; r < gridRows; r++) {
      const z = startZ - (r / (gridRows - 1)) * spanZ;
      gridPositions.push(-spanX * 0.5, floorY, z, spanX * 0.5, floorY, z);
    }
    for (let c = 0; c < gridCols; c++) {
      const x = ((c / (gridCols - 1)) - 0.5) * spanX;
      gridPositions.push(x, floorY, startZ, x, floorY, startZ - spanZ);
    }

    gridGeo = new THREE.BufferGeometry();
    gridGeo.setAttribute('position', new THREE.Float32BufferAttribute(gridPositions, 3));
    gridMat = new THREE.LineBasicMaterial({
      color: palette.gridLineHex,
      transparent: true,
      opacity: 0.32,
      depthWrite: false,
    });
    gridSegments = new THREE.LineSegments(gridGeo, gridMat);
    scene.add(gridSegments);

    const cloudCount = isCompact ? 190 : 420;
    const cloudPos = new Float32Array(cloudCount * 3);
    const cloudCols = new Float32Array(cloudCount * 3);

    for (let i = 0; i < cloudCount; i++) {
      const seedA = Math.abs(Math.sin(i * 19.31 + 1.7) * 43758.5453) % 1;
      const seedB = Math.abs(Math.cos(i * 41.17 + 3.1) * 23421.631) % 1;
      const seedC = Math.abs(Math.sin(i * 73.89 + 5.9) * 19283.417) % 1;

      cloudPos[i * 3] = (seedA - 0.5) * 86;
      cloudPos[i * 3 + 1] = seedB * 18 - 3.6;
      cloudPos[i * 3 + 2] = startZ - seedC * spanZ;
    }

    netGeo = new THREE.BufferGeometry();
    netGeo.setAttribute('position', new THREE.BufferAttribute(cloudPos, 3));
    netGeo.setAttribute('color', new THREE.BufferAttribute(cloudCols, 3));

    dotTexture = createRadialGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.6)');
    netMat = new THREE.PointsMaterial({
      size: isCompact ? 0.56 : 0.48,
      map: dotTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      sizeAttenuation: true,
    });
    netPoints = new THREE.Points(netGeo, netMat);
    scene.add(netPoints);

    // 3) Glowing Primary Fibre-Optic Tubular Rail
    const tubeSegs = isCompact ? 120 : 220;
    coreGeo = new THREE.TubeGeometry(curve, tubeSegs, 0.095, isCompact ? 6 : 8, false);
    glowGeo = new THREE.TubeGeometry(curve, tubeSegs, 0.29, isCompact ? 6 : 8, false);
    totalCoreIndices = coreGeo.index ? coreGeo.index.count : 0;
    totalGlowIndices = glowGeo.index ? glowGeo.index.count : 0;

    coreMat = new THREE.MeshBasicMaterial({
      color: palette.accentHex,
      transparent: true,
      opacity: 0.95,
    });
    glowMat = new THREE.MeshBasicMaterial({
      color: palette.accentGlowHex,
      transparent: true,
      opacity: 0.24,
      depthWrite: false,
    });
    scene.add(new THREE.Mesh(glowGeo, glowMat));
    scene.add(new THREE.Mesh(coreGeo, coreMat));

    // 4) Five Futuristic 3D Router Milestones + Secondary Branch Fibres
    haloTexture = createRadialGlowTexture('rgba(255,255,255,0.95)', 'rgba(46,168,224,0.28)');

    const ringSegs = isCompact ? 28 : 48;
    const chassisGeo = new THREE.CylinderGeometry(0.95, 1.08, 0.28, 8);
    const chassisEdgesGeo = new THREE.EdgesGeometry(chassisGeo);
    const ringInnerGeo = new THREE.TorusGeometry(1.52, 0.026, 6, ringSegs);
    const ringOuterGeo = new THREE.TorusGeometry(2.22, 0.017, 6, ringSegs + 8);
    const nodeCoreGeo = new THREE.SphereGeometry(0.32, isCompact ? 12 : 16, isCompact ? 12 : 16);
    const beaconGeo = new THREE.CylinderGeometry(0.015, 0.04, 5.2, 6);
    const branchEndGeo = new THREE.OctahedronGeometry(0.28, 0);
    disposableExtras.push(chassisGeo, chassisEdgesGeo, ringInnerGeo, ringOuterGeo, nodeCoreGeo, beaconGeo, branchEndGeo);

    WAYPOINT_CURVE_T.forEach((t, idx) => {
      const worldPos = curve!.getPointAt(t);
      const tangent = curve!.getTangentAt(t).normalize();

      const group = new THREE.Group();
      group.position.copy(worldPos);

      const routerBase = new THREE.Group();
      routerBase.position.y = -0.78;
      routerBase.rotation.y = Math.atan2(tangent.x, tangent.z);

      const chassisMat = new THREE.MeshBasicMaterial({
        color: palette.chassisHex,
        transparent: true,
        opacity: 0.9,
      });
      const wireMat = new THREE.LineBasicMaterial({
        color: palette.accentHex,
        transparent: true,
        opacity: 0.78,
      });
      const chassisMesh = new THREE.Mesh(chassisGeo, chassisMat);
      const chassisEdges = new THREE.LineSegments(chassisEdgesGeo, wireMat);
      routerBase.add(chassisMesh, chassisEdges);

      const beaconMat = new THREE.MeshBasicMaterial({
        color: palette.accentGlowHex,
        transparent: true,
        opacity: 0.16,
        depthWrite: false,
      });
      const beaconMesh = new THREE.Mesh(beaconGeo, beaconMat);
      beaconMesh.position.y = 2.6;

      const portalGroup = new THREE.Group();
      portalGroup.quaternion.setFromUnitVectors(zAxis, tangent);

      const innerMat = new THREE.MeshBasicMaterial({
        color: palette.accentHex,
        transparent: true,
        opacity: 0.75,
      });
      const outerMat = new THREE.MeshBasicMaterial({
        color: palette.accentSoftHex,
        transparent: true,
        opacity: 0.36,
      });
      const coreNodeMat = new THREE.MeshBasicMaterial({
        color: palette.accentHex,
        transparent: true,
        opacity: 0.95,
      });
      const haloMat = new THREE.SpriteMaterial({
        map: haloTexture!,
        color: palette.accentHex,
        transparent: true,
        opacity: 0.56,
        depthWrite: false,
      });

      const innerRing = new THREE.Mesh(ringInnerGeo, innerMat);
      const outerRing = new THREE.Mesh(ringOuterGeo, outerMat);
      const coreNode = new THREE.Mesh(nodeCoreGeo, coreNodeMat);
      const haloSprite = new THREE.Sprite(haloMat);
      haloSprite.scale.set(3.4, 3.4, 1);

      portalGroup.add(innerRing, outerRing, coreNode, haloSprite);
      group.add(routerBase, beaconMesh, portalGroup);
      scene!.add(group);

      disposableExtras.push(chassisMat, wireMat, beaconMat, innerMat, outerMat, coreNodeMat, haloMat);

      routers.push({
        group,
        chassisMat,
        wireMat,
        innerRing,
        outerRing,
        coreNode,
        beaconMesh,
        haloSprite,
        worldPos,
      });

      for (const side of [-1, 1]) {
        const reachX = side * (9 + ((idx + 1) % 3) * 4.5);
        const midPt = new THREE.Vector3(
          worldPos.x + reachX * 0.48,
          lerp(worldPos.y - 0.5, floorY + 0.5, 0.5),
          worldPos.z - 2.5 * side
        );
        const endPt = new THREE.Vector3(worldPos.x + reachX, floorY + 0.35, worldPos.z - 6.5);
        const bCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(worldPos.x, worldPos.y - 0.65, worldPos.z),
          midPt,
          endPt,
        ]);
        const bGeo = new THREE.BufferGeometry().setFromPoints(bCurve.getPoints(18));
        const bMat = new THREE.LineBasicMaterial({
          color: palette.accentSoftHex,
          transparent: true,
          opacity: 0.28,
        });
        const bLine = new THREE.Line(bGeo, bMat);

        const endMat = new THREE.MeshBasicMaterial({
          color: palette.accentHex,
          transparent: true,
          opacity: 0.72,
        });
        const endMesh = new THREE.Mesh(branchEndGeo, endMat);
        endMesh.position.copy(endPt);

        scene!.add(bLine, endMesh);
        disposableExtras.push(bGeo, bMat, endMat);
        branches.push({ curve: bCurve, mat: bMat, endNode: endMesh });
      }
    });

    // 5) Primary Visitor Packet + Ambient Streaming Packets
    const heroPacketGeo = new THREE.CapsuleGeometry(0.14, 0.42, 4, 8);
    heroPacketGeo.rotateX(Math.PI * 0.5);
    heroPacketMat = new THREE.MeshBasicMaterial({ color: palette.packetCoreHex });
    heroPacketHaloMat = new THREE.SpriteMaterial({
      map: haloTexture!,
      color: palette.accentHex,
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    const heroPacketMesh = new THREE.Mesh(heroPacketGeo, heroPacketMat);
    const heroPacketHalo = new THREE.Sprite(heroPacketHaloMat);
    heroPacketHalo.scale.set(2.1, 2.1, 1);
    heroPacketGroup = new THREE.Group();
    heroPacketGroup.add(heroPacketMesh, heroPacketHalo);
    scene.add(heroPacketGroup);
    disposableExtras.push(heroPacketGeo, heroPacketMat, heroPacketHaloMat);

    const pulseGeo = new THREE.CapsuleGeometry(0.065, 0.22, 4, 6);
    pulseGeo.rotateX(Math.PI * 0.5);
    disposableExtras.push(pulseGeo);

    const packetPaths: THREE.CatmullRomCurve3[] = [curve, ...branches.map((b) => b.curve)];
    const packetTotal = isCompact ? 9 : 18;
    for (let i = 0; i < packetTotal; i++) {
      const pCurve = i < 6 ? curve : packetPaths[(i - 5) % packetPaths.length];
      const pMat = new THREE.MeshBasicMaterial({
        color: palette.accentGlowHex,
        transparent: true,
        opacity: 0.9,
      });
      const sMat = new THREE.SpriteMaterial({
        map: haloTexture!,
        color: palette.accentHex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      });
      const mesh = new THREE.Mesh(pulseGeo, pMat);
      const halo = new THREE.Sprite(sMat);
      halo.scale.set(0.95, 0.95, 1);
      scene.add(mesh, halo);
      disposableExtras.push(pMat, sMat);

      ambientPackets.push({
        mesh,
        halo,
        pathCurve: pCurve,
        offset: (i * 0.23) % 1,
        speed: i < 6 ? 0.08 + (i % 3) * 0.025 : 0.22 + (i % 4) * 0.06,
        dir: i % 2 === 0 ? 1 : -1,
      });
    }

    // 6) Interactive Custom-Shader Halftone Portrait Scene (Pass 2 on same WebGLRenderer)
    portraitScene = new THREE.Scene();
    portraitCam = new THREE.PerspectiveCamera(36, aspect, 0.1, 30);
    portraitCam.position.set(0, 0, 3.3);

    const anchorCfg = computePortraitAnchor(viewW, viewH);
    portraitAnchor.set(anchorCfg.x, anchorCfg.y, anchorCfg.z);

    portraitMat = new THREE.ShaderMaterial({
      vertexShader: PORTRAIT_VERT,
      fragmentShader: PORTRAIT_FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uEntryScatter: { value: prefersReducedMotion ? 0 : 1 },
        uDisperse: { value: 0 },
        uTilt: { value: new THREE.Vector2(0, 0) },
        uAnchor: { value: portraitAnchor },
        uPortraitScale: { value: anchorCfg.scale },
        uPointSize: { value: anchorCfg.ptSize * Math.min(window.devicePixelRatio || 1, isCompact ? 1.85 : 2.0) },
        uDarkMode: { value: document.documentElement.classList.contains('dark') ? 1 : 0 },
        uCyanAccent: { value: new THREE.Color('#2EA8E0') },
      },
    });

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (destroyed || !portraitScene || !portraitMat) return;
      portraitSamples = samplePortraitFromImage(img, window.innerWidth);
      if (!portraitSamples.length) return;

      const n = portraitSamples.length;
      const posArr = new Float32Array(n * 3);
      const scatterArr = new Float32Array(n * 3);
      const disperseArr = new Float32Array(n * 3);
      repulseArr = new Float32Array(n * 3);
      const metaArr = new Float32Array(n * 4);
      const alphaArr = new Float32Array(n);

      for (let i = 0; i < n; i++) {
        const s = portraitSamples[i];
        posArr[i * 3] = s.bx;
        posArr[i * 3 + 1] = s.by;
        posArr[i * 3 + 2] = s.bz;

        scatterArr[i * 3] = s.scatterX;
        scatterArr[i * 3 + 1] = s.scatterY;
        scatterArr[i * 3 + 2] = s.scatterZ;

        disperseArr[i * 3] = s.disperseX;
        disperseArr[i * 3 + 1] = s.disperseY;
        disperseArr[i * 3 + 2] = s.disperseZ;

        metaArr[i * 4] = s.lum;
        metaArr[i * 4 + 1] = s.rim;
        metaArr[i * 4 + 2] = s.isHalo;
        metaArr[i * 4 + 3] = s.phase;

        alphaArr[i] = s.alpha;
      }

      portraitGeo = new THREE.BufferGeometry();
      portraitGeo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
      portraitGeo.setAttribute('aScatter', new THREE.BufferAttribute(scatterArr, 3));
      portraitGeo.setAttribute('aDisperse', new THREE.BufferAttribute(disperseArr, 3));
      repulseAttr = new THREE.BufferAttribute(repulseArr, 3);
      repulseAttr.setUsage(THREE.DynamicDrawUsage);
      portraitGeo.setAttribute('aRepulse', repulseAttr);
      portraitGeo.setAttribute('aMeta', new THREE.BufferAttribute(metaArr, 4));
      portraitGeo.setAttribute('aBaseAlpha', new THREE.BufferAttribute(alphaArr, 1));

      portraitPoints = new THREE.Points(portraitGeo, portraitMat);
      portraitPoints.frustumCulled = false;
      portraitScene.add(portraitPoints);

      renderFrame(1 / 60);
    };
    if (portraitSrc) {
      img.src = portraitSrc;
    }

    const applyThemeToScene = () => {
      const pal = getPalette();
      const isDark = document.documentElement.classList.contains('dark');

      if (fog) fog.color.setHex(pal.bgHex);
      if (gridMat) {
        gridMat.color.setHex(pal.gridLineHex);
        gridMat.opacity = isDark ? 0.34 : 0.45;
      }
      if (coreMat) coreMat.color.setHex(pal.accentHex);
      if (glowMat) {
        glowMat.color.setHex(pal.accentGlowHex);
        glowMat.opacity = isDark ? 0.24 : 0.18;
      }
      if (netMat) netMat.opacity = isDark ? 0.72 : 0.55;
      if (heroPacketMat) heroPacketMat.color.setHex(pal.packetCoreHex);
      if (heroPacketHaloMat) heroPacketHaloMat.color.setHex(pal.accentHex);

      if (portraitMat) {
        portraitMat.uniforms.uDarkMode.value = isDark ? 1.0 : 0.0;
      }

      routers.forEach((rt) => {
        rt.chassisMat.color.setHex(pal.chassisHex);
        rt.wireMat.color.setHex(pal.accentHex);
        (rt.innerRing.material as THREE.MeshBasicMaterial).color.setHex(pal.accentHex);
        (rt.outerRing.material as THREE.MeshBasicMaterial).color.setHex(pal.accentSoftHex);
        (rt.coreNode.material as THREE.MeshBasicMaterial).color.setHex(pal.accentHex);
        (rt.beaconMesh.material as THREE.MeshBasicMaterial).color.setHex(pal.accentGlowHex);
        (rt.haloSprite.material as THREE.SpriteMaterial).color.setHex(pal.accentHex);
      });

      branches.forEach((br) => {
        br.mat.color.setHex(pal.accentSoftHex);
        br.mat.opacity = isDark ? 0.28 : 0.36;
        (br.endNode.material as THREE.MeshBasicMaterial).color.setHex(pal.accentHex);
      });

      ambientPackets.forEach((pkt) => {
        (pkt.mesh.material as THREE.MeshBasicMaterial).color.setHex(pal.accentGlowHex);
        (pkt.halo.material as THREE.SpriteMaterial).color.setHex(pal.accentHex);
      });

      if (netGeo) {
        const colAttr = netGeo.getAttribute('color') as THREE.BufferAttribute;
        const posAttr = netGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < posAttr.count; i++) {
          const x = posAttr.getX(i);
          const mix = (Math.sin(x * 0.27 + i) + 1) * 0.5;
          const rBase = pal.latticePrimaryRgb[0] / 255;
          const gBase = pal.latticePrimaryRgb[1] / 255;
          const bBase = pal.latticePrimaryRgb[2] / 255;
          const rAcc = pal.latticeAccentRgb[0] / 255;
          const gAcc = pal.latticeAccentRgb[1] / 255;
          const bAcc = pal.latticeAccentRgb[2] / 255;
          colAttr.setXYZ(
            i,
            lerp(rBase, rAcc, mix * 0.72),
            lerp(gBase, gAcc, mix * 0.72),
            lerp(bBase, bAcc, mix * 0.72)
          );
        }
        colAttr.needsUpdate = true;
      }
    };

    applyThemeToScene();
    window.addEventListener('portfolio-theme-change', applyThemeToScene);
    disposableExtras.push({
      dispose: () => window.removeEventListener('portfolio-theme-change', applyThemeToScene),
    });

    const p0 = curve.getPointAt(0.02);
    const l0 = curve.getPointAt(0.14);
    smoothCamPos.set(p0.x - 1.1, p0.y + 2.2, p0.z + 5.2);
    smoothLookAt.set(l0.x, l0.y + 0.3, l0.z);
    camera.position.copy(smoothCamPos);
    camera.lookAt(smoothLookAt);
  } catch {
    renderer = null;
    scene = null;
    camera = null;
    portraitScene = null;
    portraitCam = null;
  }

  /* --- Pointer / Touch Spring Repulsion on Portrait Particles --- */
  const stepPortraitRepulsion = (dt: number, pacedProg: number, viewW: number, viewH: number) => {
    if (!portraitArrOrReady()) return;
    if (!repulseArr || !repulseAttr || !portraitMat || !portraitSamples.length || !portraitCam) return;

    const stepSize = 1 / Math.max(1, stopsCount - 1); // 0.25 across 5 stages
    const d0 = pacedProg / stepSize; // 0 at About me, 1 at Skills
    const disperse = smoothstep01((d0 - 0.04) / 0.40);
    const portraitVisible = disperse < 0.96 && currentEntry > 0.05;

    let localMX = 999;
    let localMY = 999;
    if (pointer.active && portraitVisible && !prefersReducedMotion) {
      const rect = terrainCanvas.getBoundingClientRect();
      const ndcX = ((pointer.clientX - rect.left) / Math.max(1, rect.width)) * 2 - 1;
      const ndcY = -(((pointer.clientY - rect.top) / Math.max(1, rect.height)) * 2 - 1);
      // Project NDC ray onto portrait anchor depth plane (z = anchor.z, cam at z = 3.3)
      const camZ = portraitCam.position.z - portraitAnchor.z;
      const halfH = Math.tan(THREE.MathUtils.degToRad(portraitCam.fov * 0.5)) * camZ;
      const halfW = halfH * portraitCam.aspect;
      const worldX = ndcX * halfW;
      const worldY = ndcY * halfH;
      const sc = Math.max(0.25, portraitMat.uniforms.uPortraitScale.value as number);
      localMX = (worldX - portraitAnchor.x) / sc;
      localMY = (worldY - portraitAnchor.y) / sc;
    }

    const activeInteract = pointer.active && portraitVisible && Math.hypot(localMX, localMY) < 1.25;
    if (!activeInteract && !repulseActive) return;

    const radius = 0.175;
    const radiusSq = radius * radius;
    const spring = dampAlpha(8.5, dt);
    let anyMoved = false;

    for (let i = 0; i < portraitSamples.length; i++) {
      const s = portraitSamples[i];
      let rx = repulseArr[i * 3];
      let ry = repulseArr[i * 3 + 1];
      let rz = repulseArr[i * 3 + 2];

      let tx = 0;
      let ty = 0;
      let tz = 0;

      if (activeInteract) {
        const dx = s.bx - localMX;
        const dy = s.by - localMY;
        const d2 = dx * dx + dy * dy;
        if (d2 < radiusSq && d2 > 1e-6) {
          const dist = Math.sqrt(d2);
          const fall = 1 - dist / radius;
          const push = fall * fall;
          tx = (dx / dist) * push * 0.095;
          ty = (dy / dist) * push * 0.095;
          tz = push * 0.18; // Subtle forward surge & localized cyan glow keeping likeness intact
        }
      }

      rx += (tx - rx) * spring;
      ry += (ty - ry) * spring;
      rz += (tz - rz) * spring;

      if (Math.abs(rx) > 0.0008 || Math.abs(ry) > 0.0008 || Math.abs(rz) > 0.0008) {
        anyMoved = true;
      } else {
        rx = 0;
        ry = 0;
        rz = 0;
      }

      repulseArr[i * 3] = rx;
      repulseArr[i * 3 + 1] = ry;
      repulseArr[i * 3 + 2] = rz;
    }

    repulseActive = anyMoved || activeInteract;
    repulseAttr.needsUpdate = true;
  };

  function portraitArrOrReady(): boolean {
    return Boolean(repulseArr && repulseAttr && portraitSamples.length);
  }

  /* --- Fallback 2D Fiber Network Drawer (if WebGL fails) --- */
  const ctx2d = !renderer ? terrainCanvas.getContext('2d') : null;
  const drawNetwork2DFallback = (prog: number, time: number) => {
    if (!ctx2d) return;
    const rect = terrainCanvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    if (terrainCanvas.width !== Math.floor(w * dpr)) {
      terrainCanvas.width = Math.floor(w * dpr);
      terrainCanvas.height = Math.floor(h * dpr);
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const pal = getPalette();
    ctx2d.clearRect(0, 0, w, h);

    const project2D = (wx: number, wz: number) => {
      const camX = Math.sin(prog * Math.PI * 1.4) * 0.2;
      const depth = Math.max(0.24, wz + 0.45);
      const scale = 1.1 / depth;
      return {
        sx: w * 0.5 + (wx - camX) * w * 0.52 * scale,
        sy: h * 0.46 + 0.48 * h * 0.5 * scale,
        scale,
      };
    };

    ctx2d.strokeStyle = `rgba(${pal.canvasDot}, 0.22)`;
    ctx2d.lineWidth = 1;
    for (let c = -4; c <= 4; c++) {
      const a = project2D(c * 0.4, 0.2);
      const b = project2D(c * 0.4, 2.4);
      ctx2d.beginPath();
      ctx2d.moveTo(a.sx, a.sy);
      ctx2d.lineTo(b.sx, b.sy);
      ctx2d.stroke();
    }

    const limit = Math.max(6, Math.round((0.14 + prog * 0.86) * 40));
    ctx2d.strokeStyle = pal.canvasAccent;
    ctx2d.lineWidth = 2.2;
    ctx2d.beginPath();
    for (let i = 0; i <= limit; i++) {
      const t = i / 40;
      const pt = project2D(Math.sin(t * Math.PI * 2 - prog * 1.8) * 0.28, 0.2 + t * 1.6);
      if (i === 0) ctx2d.moveTo(pt.sx, pt.sy);
      else ctx2d.lineTo(pt.sx, pt.sy);
    }
    ctx2d.stroke();

    const leadT = ((limit / 40) + (prefersReducedMotion ? 0 : (time * 0.15) % 0.1)) % 1;
    const pk = project2D(Math.sin(leadT * Math.PI * 2 - prog * 1.8) * 0.28, 0.2 + leadT * 1.6);
    ctx2d.fillStyle = pal.canvasAccent;
    ctx2d.beginPath();
    ctx2d.arc(pk.sx, pk.sy, 4.5, 0, Math.PI * 2);
    ctx2d.fill();
  };

  /* --- Zero-Overlap Far-to-Near-to-Past Camera Transforms for All 5 Stages --- */
  const updateStageTransforms = (pacedProg: number) => {
    if (!stopsCount) return;

    if (!isPinned) {
      chapterPanels.forEach((panel) => {
        panel.style.transform = '';
        panel.style.opacity = '';
        panel.style.visibility = '';
        panel.style.pointerEvents = '';
        panel.removeAttribute('aria-hidden');
      });
      return;
    }

    const stepSize = 1 / Math.max(1, stopsCount - 1); // 0.25 across 5 stages
    const viewW = window.innerWidth;
    const isDesktopAlt = viewW >= 1024;
    const isMobileLayout = viewW < 640;
    const entryEase = prefersReducedMotion ? 1 : smoothstep01(currentEntry);

    chapterPanels.forEach((panel, idx) => {
      const targetT = idx * stepSize;
      // Offset: negative = approaching from horizon, 0 = settled, positive = exiting past camera
      const d = (pacedProg - targetT) / stepSize;
      const isLeft = idx % 2 === 0; // On >=1024px: 01 About, 03 Education, 05 Workshops Left; 02 Skills, 04 Certs Right
      const sideSign = isDesktopAlt ? (isLeft ? -1 : 1) : 0;

      // For Stage 01 (`About me`), zoom smoothly from distance (`entryEase: 0 -> 1`) on pre-pin arrival
      if (idx === 0 && d < 0.05) {
        const entryD = (1 - entryEase) * -0.46; // maps [0..1] entry into [-0.46..0] horizon approach
        const combinedD = Math.min(d, entryD);
        if (Math.abs(combinedD) <= 0.035) {
          panel.style.visibility = 'visible';
          panel.style.opacity = '1';
          panel.style.transform = 'translate3d(0%, 0px, 0px) scale(1) rotate(0deg)';
          panel.style.pointerEvents = 'auto';
          panel.setAttribute('aria-hidden', 'false');
          return;
        }
        const u = clamp01((combinedD + 0.50) / 0.465);
        const ease = smoothstep01(u);
        const scale = lerp(isMobileLayout ? 0.60 : 0.52, 1.0, ease);
        const txPct = -sideSign * 9.5 * (1 - ease);
        const tyPx = lerp(isMobileLayout ? -22 : -32, 0, ease);
        const rotDeg = sideSign ? -sideSign * 1.15 * (1 - ease) : 0;
        const opacity = clamp01(0.12 + ease * 0.88);
        panel.style.visibility = 'visible';
        panel.style.opacity = opacity.toFixed(3);
        panel.style.transform = `translate3d(${txPct.toFixed(2)}%, ${tyPx.toFixed(1)}px, 0px) scale(${scale.toFixed(4)}) rotate(${rotDeg.toFixed(3)}deg)`;
        panel.style.pointerEvents = ease > 0.65 ? 'auto' : 'none';
        panel.setAttribute('aria-hidden', String(ease <= 0.65));
        return;
      }

      // Strictly disjoint active windows (-0.50 .. +0.44 => span 0.94 < 1.0): ZERO overlapping text
      if (d < -0.50 || d > 0.44) {
        panel.style.opacity = '0';
        panel.style.visibility = 'hidden';
        panel.style.pointerEvents = 'none';
        panel.style.transform = 'translate3d(0, 0, 0) scale(0.5)';
        panel.setAttribute('aria-hidden', 'true');
        return;
      }

      let scale = 1;
      let txPct = 0;
      let tyPx = 0;
      let rotDeg = 0;
      let opacity = 1;
      const isReadable = Math.abs(d) <= 0.24;

      if (Math.abs(d) <= 0.05) {
        scale = 1;
        txPct = 0;
        tyPx = 0;
        rotDeg = 0;
        opacity = 1;
      } else if (d < -0.05) {
        const u = clamp01((d + 0.50) / (0.50 - 0.05));
        const ease = smoothstep01(u);
        scale = lerp(isMobileLayout ? 0.58 : 0.50, 1.0, ease);
        txPct = -sideSign * 10.5 * (1 - ease);
        tyPx = lerp(isMobileLayout ? -24 : -34, 0, ease);
        rotDeg = sideSign ? -sideSign * 1.25 * (1 - ease) : (isLeft ? -0.6 : 0.6) * (1 - ease);
        opacity = clamp01(u / 0.44);
      } else {
        const v = clamp01((d - 0.05) / (0.44 - 0.05));
        const rush = Math.pow(v, 1.05);
        scale = lerp(1.0, isMobileLayout ? 1.46 : 1.64, rush);
        txPct = sideSign ? sideSign * 6.5 * rush : (isLeft ? -1.8 : 1.8) * rush;
        tyPx = (isMobileLayout ? 34 : 50) * rush;
        rotDeg = sideSign ? sideSign * 1.25 * rush : (isLeft ? -0.75 : 0.75) * rush;
        opacity = Math.max(0, 1 - smoothstep01((v - 0.08) / 0.84));
      }

      panel.style.visibility = opacity > 0.015 ? 'visible' : 'hidden';
      panel.style.opacity = opacity.toFixed(3);
      panel.style.transform = `translate3d(${txPct.toFixed(2)}%, ${tyPx.toFixed(1)}px, 0px) scale(${scale.toFixed(4)}) rotate(${rotDeg.toFixed(3)}deg)`;
      panel.style.pointerEvents = isReadable && opacity > 0.55 ? 'auto' : 'none';
      panel.setAttribute('aria-hidden', String(!(isReadable && opacity > 0.55)));
    });
  };

  /* --- Combined Render Pass --- */
  const renderFrame = (dt: number) => {
    const viewRect = terrainCanvas.getBoundingClientRect();
    const viewW = Math.max(1, viewRect.width);
    const viewH = Math.max(1, viewRect.height);
    const pacedProg = applyPlateauPacing(currentProgress, stopsCount);
    const entryEase = prefersReducedMotion ? 1 : smoothstep01(currentEntry);

    if (renderer && scene && camera && curve) {
      renderer.clear();

      const railFrac = 0.08 + entryEase * 0.08 + pacedProg * 0.82;
      if (coreGeo && totalCoreIndices) {
        coreGeo.setDrawRange(0, Math.max(24, Math.floor(railFrac * totalCoreIndices)));
      }
      if (glowGeo && totalGlowIndices) {
        glowGeo.setDrawRange(0, Math.max(24, Math.floor(railFrac * totalGlowIndices)));
      }

      // Camera flies along spline starting slightly further back before Stage 01 holds
      const entryOffset = (1 - entryEase) * -0.025;
      const camT = clamp01(lerp(0.01, 0.84, pacedProg) + entryOffset);
      const lookT = clamp01(camT + 0.115);
      curve.getPointAt(camT, camTargetPos);
      curve.getPointAt(lookT, camTargetLook);

      const lateralSway = Math.cos(pacedProg * Math.PI * 1.8) * 1.05;
      camTargetPos.x += lateralSway + pointer.tiltX * 0.42;
      camTargetPos.y += 2.15 + Math.sin(pacedProg * Math.PI) * 0.45 - pointer.tiltY * 0.2;
      camTargetPos.z += 5.1 + (1 - entryEase) * 2.4;

      camTargetLook.y += 0.3 - pointer.tiltY * 0.12;
      camTargetLook.x += pointer.tiltX * 0.18;

      const camAlpha = prefersReducedMotion ? 1 : dampAlpha(8.5, dt);
      smoothCamPos.lerp(camTargetPos, camAlpha);
      smoothLookAt.lerp(camTargetLook, camAlpha);

      camera.position.copy(smoothCamPos);
      camera.lookAt(smoothLookAt);

      if (heroPacketGroup) {
        const leadPacketT = clamp01(camT + 0.065);
        curve.getPointAt(leadPacketT, tempVec);
        curve.getTangentAt(leadPacketT, tempTangent);
        heroPacketGroup.position.copy(tempVec);
        heroPacketGroup.quaternion.setFromUnitVectors(zAxis, tempTangent.normalize());
      }

      for (let i = 0; i < ambientPackets.length; i++) {
        const pkt = ambientPackets[i];
        const rawT = pkt.offset + elapsedTime * pkt.speed * pkt.dir + pacedProg * 0.15;
        const t = ((rawT % 1) + 1) % 1;
        pkt.pathCurve.getPointAt(t, tempVec);
        pkt.pathCurve.getTangentAt(t, tempTangent);
        pkt.mesh.position.copy(tempVec);
        pkt.halo.position.copy(tempVec);
        pkt.mesh.quaternion.setFromUnitVectors(zAxis, tempTangent.normalize());
      }

      const rAlpha = dampAlpha(10, dt);
      routers.forEach((rt, idx) => {
        const isCurrent = idx === activeChapter;
        const isReached = pacedProg >= idx / Math.max(1, stopsCount - 1) - 0.05;

        if (!prefersReducedMotion) {
          rt.innerRing.rotation.z = elapsedTime * 0.42 + idx;
          rt.outerRing.rotation.z = -elapsedTime * 0.26 - idx;
        }

        const targetScale = isCurrent ? 1.22 : isReached ? 1.0 : 0.84;
        rt.group.scale.lerp(tempVec.set(targetScale, targetScale, targetScale), rAlpha);

        (rt.innerRing.material as THREE.MeshBasicMaterial).opacity = isCurrent ? 0.96 : isReached ? 0.56 : 0.24;
        (rt.outerRing.material as THREE.MeshBasicMaterial).opacity = isCurrent ? 0.5 : isReached ? 0.26 : 0.12;
        (rt.coreNode.material as THREE.MeshBasicMaterial).opacity = isCurrent ? 1.0 : isReached ? 0.82 : 0.36;
        (rt.haloSprite.material as THREE.SpriteMaterial).opacity = isCurrent ? 0.78 : isReached ? 0.42 : 0.16;
        (rt.beaconMesh.material as THREE.MeshBasicMaterial).opacity = isCurrent ? 0.26 : isReached ? 0.12 : 0.04;

        // Upcoming router pill hidden during settled plateau or before About Me completes entry
        const labelEl = waypointLabelEls[idx];
        if (labelEl) {
          const stepSpan = Math.max(1, stopsCount - 1);
          const dNext = (pacedProg - idx / stepSpan) * stepSpan;
          const dActive = (pacedProg - activeChapter / stepSpan) * stepSpan;
          if (!isPinned || entryEase < 0.85 || idx !== activeChapter + 1 || dNext > -0.52 || Math.abs(dActive) < 0.24) {
            labelEl.style.opacity = '0';
          } else {
            tempVec.copy(rt.worldPos).add(new THREE.Vector3(0, 2.35, 0)).project(camera!);
            const sx = (tempVec.x * 0.5 + 0.5) * viewW;
            const sy = (-tempVec.y * 0.5 + 0.5) * viewH;
            const inFront = tempVec.z < 1 && tempVec.z > -1;
            const distCam = camera!.position.distanceTo(rt.worldPos);
            const onScreen = sx > 56 && sx < viewW - 56 && sy > 76 && sy < viewH * 0.56;
            const visible = inFront && onScreen && distCam >= 14 && distCam <= 58;
            labelEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
            labelEl.style.opacity = visible ? '0.68' : '0';
          }
        }
      });

      renderer.render(scene, camera);

      // Pass 2: 3D Shader Halftone Portrait (Synchronized Scatter -> Assembly -> Hold -> Dispersal)
      if (portraitScene && portraitCam && portraitMat && portraitPoints) {
        const stepSize = 1 / Math.max(1, stopsCount - 1);
        const d0 = pacedProg / stepSize;
        const scatter = 1 - entryEase;
        const disperse = smoothstep01((d0 - 0.04) / 0.40);

        if (isPinned && disperse < 0.99 && currentEntry > 0.02) {
          stepPortraitRepulsion(dt, pacedProg, viewW, viewH);
          const cfg = computePortraitAnchor(window.innerWidth, window.innerHeight);
          const scaleZoom = lerp(0.58, 1.0, entryEase) * (1 + disperse * 0.28);
          portraitAnchor.set(
            cfg.x + disperse * (cfg.x >= 0 ? 0.16 : -0.05),
            cfg.y + lerp(-0.18, 0, entryEase),
            0
          );
          portraitMat.uniforms.uTime.value = elapsedTime;
          portraitMat.uniforms.uEntryScatter.value = scatter;
          portraitMat.uniforms.uDisperse.value = disperse;
          portraitMat.uniforms.uPortraitScale.value = cfg.scale * scaleZoom;
          portraitMat.uniforms.uTilt.value.set(
            pointer.tiltX * 0.13,
            pointer.tiltY * 0.08
          );
          renderer.clearDepth();
          renderer.render(portraitScene, portraitCam);
        }
      }
    } else {
      drawNetwork2DFallback(pacedProg, elapsedTime);
      waypointLabelEls.forEach((el) => {
        el.style.opacity = '0';
      });
    }

    updateStageTransforms(pacedProg);
  };

  /* --- Single Unified RAF Animation Loop --- */
  const tick = (now: number) => {
    if (destroyed || !inView || document.hidden || prefersReducedMotion) {
      rafId = 0;
      lastTime = 0;
      return;
    }

    const dt = lastTime ? Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000)) : 1 / 60;
    lastTime = now;
    elapsedTime += dt;

    currentEntry += (targetEntry - currentEntry) * dampAlpha(10.5, dt);
    currentProgress += (targetProgress - currentProgress) * dampAlpha(9.0, dt);

    const targetTiltX = pointer.active ? pointer.nx : 0;
    const targetTiltY = pointer.active ? pointer.ny : 0;
    const tiltAlpha = dampAlpha(6.5, dt);
    pointer.tiltX += (targetTiltX - pointer.tiltX) * tiltAlpha;
    pointer.tiltY += (targetTiltY - pointer.tiltY) * tiltAlpha;

    renderFrame(dt);
    rafId = window.requestAnimationFrame(tick);
  };

  const syncLoop = () => {
    if (destroyed || prefersReducedMotion || document.hidden) {
      renderFrame(1 / 60);
      return;
    }
    if (inView && !rafId) {
      lastTime = 0;
      rafId = window.requestAnimationFrame(tick);
    } else if (!inView && rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const observer = new IntersectionObserver(
    (entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
      if (inView) renderFrame(1 / 60);
      syncLoop();
    },
    { threshold: 0.01 }
  );

  const updatePointer = (e: PointerEvent) => {
    const rect = stageEl.getBoundingClientRect();
    pointer.clientX = e.clientX;
    pointer.clientY = e.clientY;
    pointer.nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    pointer.ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    pointer.active = true;
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    window.clearTimeout(tapDecayTimer);
    updatePointer(e);
  };

  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' && !pointer.active) return;
    updatePointer(e);
  };

  const onPointerLeave = () => {
    pointer.active = false;
  };

  const onPointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    window.clearTimeout(tapDecayTimer);
    tapDecayTimer = window.setTimeout(() => {
      pointer.active = false;
    }, 520);
  };

  const onResize = () => {
    const rect = terrainCanvas.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    if (renderer && camera) {
      const vw = window.innerWidth;
      const dpr = Math.min(window.devicePixelRatio || 1, vw < 768 ? 1.85 : 2.0);
      const aspect = Math.max(0.4, w / h);
      camera.fov = vw < 640 ? 54 : vw < 768 ? 50 : 48;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();

      if (portraitCam && portraitMat) {
        portraitCam.aspect = aspect;
        portraitCam.updateProjectionMatrix();
        const cfg = computePortraitAnchor(vw, window.innerHeight);
        portraitMat.uniforms.uPointSize.value = cfg.ptSize * dpr;
      }

      renderer.setPixelRatio(dpr);
      renderer.setSize(w, h, false);
    }
    renderFrame(1 / 60);
  };

  const onVisibility = () => {
    if (!document.hidden && inView) syncLoop();
  };

  observer.observe(sectionEl);
  stageEl.addEventListener('pointerdown', onPointerDown, { passive: true });
  stageEl.addEventListener('pointermove', onPointerMove, { passive: true });
  stageEl.addEventListener('pointerleave', onPointerLeave, { passive: true });
  stageEl.addEventListener('pointerup', onPointerUp, { passive: true });
  stageEl.addEventListener('pointercancel', onPointerLeave, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);

  renderFrame(1 / 60);
  if (!prefersReducedMotion) syncLoop();

  return {
    setEntryProgress(value: number) {
      targetEntry = clamp01(value);
      if (prefersReducedMotion) {
        currentEntry = 1;
        renderFrame(1 / 60);
      }
    },
    setProgress(value: number) {
      targetProgress = clamp01(value);
      if (prefersReducedMotion) {
        currentProgress = targetProgress;
        renderFrame(1 / 60);
      }
    },
    setPinnedMode(pinned: boolean) {
      if (isPinned !== pinned) {
        isPinned = pinned;
        onResize();
      }
    },
    setActiveChapter(idx: number) {
      activeChapter = Math.max(0, Math.min(Math.max(0, stopsCount - 1), idx));
    },
    destroy() {
      destroyed = true;
      window.clearTimeout(tapDecayTimer);
      if (rafId) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      stageEl.removeEventListener('pointerdown', onPointerDown);
      stageEl.removeEventListener('pointermove', onPointerMove);
      stageEl.removeEventListener('pointerleave', onPointerLeave);
      stageEl.removeEventListener('pointerup', onPointerUp);
      stageEl.removeEventListener('pointercancel', onPointerLeave);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);

      portraitGeo?.dispose();
      portraitMat?.dispose();
      netGeo?.dispose();
      netMat?.dispose();
      gridGeo?.dispose();
      gridMat?.dispose();
      dotTexture?.dispose();
      haloTexture?.dispose();
      coreGeo?.dispose();
      glowGeo?.dispose();
      coreMat?.dispose();
      glowMat?.dispose();
      disposableExtras.forEach((d) => d.dispose());
      renderer?.dispose();
    },
  };
}
