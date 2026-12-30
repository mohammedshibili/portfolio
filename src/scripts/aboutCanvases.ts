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
import { createChapterMilestones, type ChapterMilestonesHandle } from './aboutMilestones';
import { computeResponsiveProfile, type ResponsiveProfile } from './aboutResponsive';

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
  portraitSrc: string;
  basePath?: string;
  certUrls?: string[];
  prefersReducedMotion: boolean;
}

/**
 * S-curve lateral path center as a function of depth Z so terrain hills frame a gentle valley.
 */
function trailCenterX(z: number): number {
  return Math.sin(z * 0.048 + 0.55) * 4.8 + Math.cos(z * 0.022) * 1.4;
}

/**
 * Organic rolling heightfield: smooth central fibre valley flanked by gently undulating ridges.
 */
function terrainHeight(x: number, z: number): number {
  const dx = Math.abs(x - trailCenterX(z));
  const valleyWall = smoothstep01((dx - 2.6) / 14.5);
  const centralFloor = -2.35 + Math.sin(z * 0.032) * 0.48 + Math.cos(z * 0.017) * 0.35;
  const rollingHills =
    (Math.sin(x * 0.17 + z * 0.09) * 1.15 +
      Math.cos(x * 0.11 - z * 0.13) * 0.85 +
      Math.sin((x + z) * 0.065) * 0.72) *
    valleyWall;
  const flankRise = valleyWall * 2.45;
  return centralFloor + flankRise + rollingHills;
}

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
 * Piecewise smooth rhythm matching requested chapter timing (~0-20% plateau,
 * 20-40% accelerate, 40-70% travel, 70-90% emerge, 90-100% settle),
 * strictly monotonic and 100% symmetric for reverse scrolling.
 */
function applyPlateauPacing(rawProg: number, stopsCount: number): number {
  const segs = Math.max(1, stopsCount - 1);
  const scaled = clamp01(rawProg) * segs;
  const segIdx = Math.min(segs - 1, Math.floor(scaled));
  const u = clamp01(scaled - segIdx);
  let eased: number;
  if (u <= 0.14) {
    eased = u * 0.18;
  } else if (u >= 0.86) {
    eased = 1 - (1 - u) * 0.18;
  } else {
    const t = (u - 0.14) / 0.72;
    const s = t * t * (3 - 2 * t);
    eased = 0.0252 + s * (1 - 0.0504);
  }
  return (segIdx + eased) / segs;
}

function getPalette() {
  const isDark = document.documentElement.classList.contains('dark');
  return isDark
    ? {
        bgHex: 0x080b10,
        particleHex: 0x334155,
        wireHex: 0x1e3a5f,
        primaryTrailHex: 0x38bdf8,
        coreFilamentHex: 0x67e8f9,
        secondaryGlowHex: 0x38bdf8,
        highlightHex: 0x67e8f9,
        accentHex: 0x38bdf8,
        canvasAccent: '#38BDF8',
        canvasDot: '51, 65, 85',
      }
    : {
        bgHex: 0xf8fafc,
        particleHex: 0x94a3b8,
        wireHex: 0xcbd5e1,
        primaryTrailHex: 0x2563eb,
        coreFilamentHex: 0xe0f2fe,
        secondaryGlowHex: 0x60a5fa,
        highlightHex: 0xf8fafc,
        accentHex: 0x2563eb,
        canvasAccent: '#2563EB',
        canvasDot: '148, 163, 184',
      };
}

/* -------------------------------------------------------------------------- */
/* Custom GLSL Shaders for Rolling Terrain & Fibre-Optic Trail                */
/* -------------------------------------------------------------------------- */
const TERRAIN_VERT = /* glsl */ `
  attribute float aCrest;
  attribute float aSeed;

  uniform float uTime;
  uniform float uPointSize;

  varying float vCrest;
  varying float vFogDepth;
  varying float vAlpha;

  void main() {
    vec3 pos = position;
    pos.y += sin(pos.z * 0.09 + pos.x * 0.12 + uTime * 0.65 + aSeed * 6.28) * 0.09;

    vec4 mvPos = modelViewMatrix * vec4(pos, 1.0);
    vFogDepth = -mvPos.z;
    vCrest = aCrest;
    vAlpha = 0.42 + 0.50 * aCrest;

    gl_Position = projectionMatrix * mvPos;
    float sz = uPointSize * (0.72 + aCrest * 0.68) * (14.0 / max(2.2, -mvPos.z));
    gl_PointSize = clamp(sz, 1.15, 7.5);
  }
`;

const TERRAIN_FRAG = /* glsl */ `
  uniform vec3 uBaseColor;
  uniform vec3 uHighlightColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uDarkMode;
  uniform float uExitFade;

  varying float vCrest;
  varying float vFogDepth;
  varying float vAlpha;

  void main() {
    vec2 c = gl_PointCoord - vec2(0.5);
    float d = length(c);
    if (d > 0.5) discard;

    float mask = smoothstep(0.5, 0.14, d);
    float fogFactor = exp(-pow(uFogDensity * vFogDepth, 2.0));
    float nearFade = smoothstep(0.8, 3.2, vFogDepth);

    vec3 col = mix(uBaseColor, uHighlightColor, clamp(vCrest * mix(0.45, 0.62, uDarkMode), 0.0, 0.72));
    col = mix(uFogColor, col, clamp(fogFactor, 0.0, 1.0));

    float alpha = vAlpha * mask * nearFade * clamp(fogFactor, 0.0, 1.0) * uExitFade;
    if (alpha <= 0.008) discard;
    gl_FragColor = vec4(col, alpha);
  }
`;

const TRAIL_VERT = /* glsl */ `
  varying float vU;
  varying float vRim;
  varying float vFogDepth;

  void main() {
    vU = uv.x;
    vec4 mvPos = modelViewMatrix * vec4(position, 1.0);
    vec3 viewN = normalize(normalMatrix * normal);
    vec3 viewV = normalize(-mvPos.xyz);
    vRim = abs(dot(viewN, viewV));
    vFogDepth = -mvPos.z;
    gl_Position = projectionMatrix * mvPos;
  }
`;

const TRAIL_FRAG = /* glsl */ `
  uniform float uTime;
  uniform float uReveal;
  uniform float uIsGlowLayer;
  uniform float uPulseSpeed;
  uniform float uBaseOpacity;
  uniform float uDarkMode;
  uniform vec3 uPrimaryColor;
  uniform vec3 uCoreColor;
  uniform vec3 uFogColor;
  uniform float uFogDensity;
  uniform float uExitFade;

  varying float vU;
  varying float vRim;
  varying float vFogDepth;

  void main() {
    float revealMask = smoothstep(uReveal + 0.065, uReveal - 0.02, vU);
    float horizonFade = 1.0 - smoothstep(0.84, 0.995, vU);
    float fogFactor = clamp(exp(-pow(uFogDensity * vFogDepth, 2.0)), 0.0, 1.0);

    float pulseA = pow(0.5 + 0.5 * sin((vU - uTime * uPulseSpeed) * 26.0), 12.0);
    float pulseB = pow(0.5 + 0.5 * sin((vU - uTime * (uPulseSpeed * 1.45) + 0.35) * 42.0), 16.0);
    float pulseBoost = max(pulseA, pulseB * 0.85);

    float falloff = uIsGlowLayer > 0.5
      ? pow(clamp(vRim, 0.0, 1.0), 3.1)
      : pow(clamp(vRim, 0.0, 1.0), 0.72);

    vec3 glowMix = mix(uPrimaryColor, uCoreColor, uIsGlowLayer > 0.5 ? pulseBoost * 0.45 : (0.35 + pulseBoost * 0.65));
    vec3 col = mix(uFogColor, glowMix, uDarkMode > 0.5 ? 1.0 : fogFactor);

    float alpha = falloff * uBaseOpacity * revealMask * horizonFade * fogFactor * uExitFade;
    alpha *= (1.0 + pulseBoost * (uIsGlowLayer > 0.5 ? 0.55 : 0.42));
    if (alpha <= 0.004) discard;
    gl_FragColor = vec4(col, clamp(alpha, 0.0, 0.98));
  }
`;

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

function samplePortraitFromImage(
  img: HTMLImageElement,
  sampleWOpt: number,
  gridColsOpt: number
): PortraitDotSample[] {
  const natW = Math.max(1, img.naturalWidth);
  const natH = Math.max(1, img.naturalHeight);
  const sampleW = Math.max(240, Math.round(sampleWOpt));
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
  const gridCols = Math.max(96, Math.round(gridColsOpt));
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
  const maxHalo = gridCols < 170 ? 44 : gridCols < 210 ? 68 : 96;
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
  uniform float uCompactBoost;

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
    // Crisp high-DPI facial visibility in both Light ink and Dark contrast modes
    float lightFloor = mix(0.28, 0.36, uCompactBoost);
    float darkFloor = mix(0.62, 0.72, uCompactBoost);
    float toneVis = mix(
      lightFloor + pow(1.0 - lum, 0.90) * (1.0 - lightFloor),
      darkFloor + pow(lum, 0.84) * (1.0 - darkFloor),
      uDarkMode
    );
    vAlpha = aBaseAlpha * toneVis * fadeIn * fadeOut * (isHalo > 0.5 ? (0.65 + 0.35 * sin(uTime * 1.8 + phase)) : 1.0);

    float depthScale = 3.3 / max(0.8, -mvPos.z);
    // Prevent dot size collapse on smaller mobile viewports while leaving Desktop (uPortraitScale>=1) identical
    float scaleComp = mix(0.74, 1.0, clamp((uPortraitScale - 0.36) / 0.66, 0.0, 1.0));
    float halftoneFactor = mix(
      0.34 + pow(1.0 - lum, 1.06) * 0.76,
      0.34 + pow(lum, 1.02) * 0.80,
      uDarkMode
    );
    float sz = uPointSize * (halftoneFactor + vRepelGlow * 0.30 + rim * 0.14) * depthScale * scaleComp;
    if (isHalo > 0.5) sz *= 1.15;
    gl_PointSize = clamp(sz, 1.35, 16.0);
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
    portraitSrc,
    basePath = '',
    certUrls = ['/certifications/ccna.png', '/certifications/md-102.png', '/certifications/az-104.jpg'],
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
  let baseFovDesktop = 47;

  const pointer = {
    clientX: -9999,
    clientY: -9999,
    nx: 0,
    ny: 0,
    tiltX: 0,
    tiltY: 0,
    active: false,
  };

  /* --- Single Shared WebGLRenderer: Rolling Terrain + Fibre-Optic Trail + Milestones + Portrait --- */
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

  let terrainPoints: THREE.Points | null = null;
  let terrainGeo: THREE.BufferGeometry | null = null;
  let terrainMat: THREE.ShaderMaterial | null = null;
  let wireMesh: THREE.LineSegments | null = null;
  let wireGeo: THREE.BufferGeometry | null = null;
  let wireMat: THREE.LineBasicMaterial | null = null;
  let dustPoints: THREE.Points | null = null;
  let dustGeo: THREE.BufferGeometry | null = null;
  let dustMat: THREE.PointsMaterial | null = null;

  let dotTexture: THREE.CanvasTexture | null = null;
  let haloTexture: THREE.CanvasTexture | null = null;
  let curve: THREE.CatmullRomCurve3 | null = null;
  let trailCoreMat: THREE.ShaderMaterial | null = null;
  let trailGlowMat: THREE.ShaderMaterial | null = null;
  let subTrailLeftMat: THREE.ShaderMaterial | null = null;
  let subTrailRightMat: THREE.ShaderMaterial | null = null;
  let milestones: ChapterMilestonesHandle | null = null;

  const disposableExtras: Array<{ dispose: () => void }> = [];

  const camTargetPos = new THREE.Vector3();
  const camTargetLook = new THREE.Vector3();
  const smoothCamPos = new THREE.Vector3(0, 2.2, 10);
  const smoothLookAt = new THREE.Vector3(0, 0, -14);
  const lookMatrix = new THREE.Matrix4();
  const targetQuat = new THREE.Quaternion();
  const tempVec = new THREE.Vector3();
  const tempTangent = new THREE.Vector3();
  const upVec = new THREE.Vector3(0, 1, 0);
  const portraitAnchor = new THREE.Vector3(0.62, -0.02, 0);
  let trailParticles: THREE.Points | null = null;
  let trailPartGeo: THREE.BufferGeometry | null = null;
  let trailPartMat: THREE.PointsMaterial | null = null;
  let trailPartAttr: THREE.BufferAttribute | null = null;
  const trailPartSeeds: number[] = [];

  // Synchronized box-free SVG brand logos for Chapter 02 (`Skills`)
  const logoOverlayEls = new Map<string, HTMLElement>();
  stageEl.querySelectorAll<HTMLElement>('[data-skill-logo]').forEach((el) => {
    const key = el.dataset.skillLogo;
    if (key) logoOverlayEls.set(key, el);
  });

  const LOGO_BASE_DIMS: Record<string, { w: number; h: number }> = {
    azure: { w: 112, h: 112 },
    aws: { w: 152, h: 91 },
    cisco: { w: 162, h: 85.5 },
    fortinet: { w: 248, h: 30 },
    sophos: { w: 212, h: 38 },
  };

  const updateFloatingLogos = (pacedProg: number, time: number, viewW: number, viewH: number) => {
    if (!logoOverlayEls.size) return;

    if (!isPinned) {
      logoOverlayEls.forEach((el) => {
        el.style.opacity = '0';
        el.style.visibility = 'hidden';
      });
      return;
    }

    const stepSize = 1 / Math.max(1, stopsCount - 1);
    const d = (pacedProg - stepSize) / stepSize; // 0 at Ch 02 Skills, negative approaching, positive exiting

    if (d < -0.50 || d > 0.44) {
      logoOverlayEls.forEach((el) => {
        el.style.opacity = '0';
        el.style.visibility = 'hidden';
      });
      return;
    }

    let scrollOpacity = 1;
    let scrollScale = 1;
    let scrollTy = 0;
    if (Math.abs(d) <= 0.05) {
      scrollOpacity = 1;
      scrollScale = 1;
      scrollTy = 0;
    } else if (d < -0.05) {
      const u = clamp01((d + 0.50) / 0.45);
      const ease = smoothstep01(u);
      scrollOpacity = clamp01(u / 0.42);
      scrollScale = lerp(0.56, 1.0, ease);
      scrollTy = lerp(-26, 0, ease);
    } else {
      const v = clamp01((d - 0.05) / 0.39);
      const rush = Math.pow(v, 1.05);
      scrollOpacity = Math.max(0, 1 - smoothstep01((v - 0.08) / 0.82));
      scrollScale = lerp(1.0, activeProfile.isSideSplit ? 1.48 : 1.24, rush);
      scrollTy = (activeProfile.isSideSplit ? 36 : 18) * rush;
    }

    const pTiltX = prefersReducedMotion ? 0 : pointer.tiltX;
    const pTiltY = prefersReducedMotion ? 0 : pointer.tiltY;
    const camDriftX = camera ? -camera.position.x * 3.5 : 0;

    if (activeProfile.isSideSplit) {
      // DESKTOP & LANDSCAPE: Asymmetrical suspended composition in the left half opposite Skills copy
      //              Azure
      //       AWS             Cisco
      //          Fortinet   Sophos
      const leftPad = Math.max(24, viewW * 0.045);
      const rightEdge = Math.min(viewW * 0.45, Math.max(320, viewW * 0.47 - 24));
      const zoneW = Math.max(220, rightEdge - leftPad);
      const zoneCx = leftPad + zoneW * 0.5;
      const topSafe = activeProfile.tier === 'mobile-landscape' ? 62 : 96;
      const botSafe = viewH - (activeProfile.tier === 'mobile-landscape' ? 58 : 78);
      const zoneH = Math.max(180, botSafe - topSafe);
      const zoneCy = topSafe + zoneH * 0.5;

      const splitScaleFit = Math.min(
        1.0,
        zoneW / 515,
        zoneH / 410
      );

      const layoutSpecs: Array<{
        id: string;
        rx: number;
        ry: number;
        depthMul: number;
        scale: number;
        phase: number;
        tiltAmp: number;
      }> = [
        { id: 'azure', rx: -0.01, ry: -0.32, depthMul: 1.08, scale: 0.78, phase: 0.2, tiltAmp: 2.2 },
        { id: 'aws', rx: -0.24, ry: -0.02, depthMul: 1.24, scale: 0.82, phase: 1.35, tiltAmp: 2.6 },
        { id: 'cisco', rx: 0.23, ry: -0.05, depthMul: 0.84, scale: 0.78, phase: 2.5, tiltAmp: 2.0 },
        { id: 'fortinet', rx: -0.22, ry: 0.28, depthMul: 1.12, scale: 0.84, phase: 3.6, tiltAmp: 1.8 },
        { id: 'sophos', rx: 0.23, ry: 0.29, depthMul: 0.92, scale: 0.78, phase: 4.8, tiltAmp: 2.0 },
      ];

      layoutSpecs.forEach((cfg) => {
        const el = logoOverlayEls.get(cfg.id);
        const dim = LOGO_BASE_DIMS[cfg.id];
        if (!el || !dim) return;

        const floatY = prefersReducedMotion ? 0 : Math.sin(time * 1.15 + cfg.phase) * 7.5 * cfg.depthMul;
        const floatX = prefersReducedMotion ? 0 : Math.cos(time * 0.78 + cfg.phase) * 3.5;
        const parX = pTiltX * 16 * cfg.depthMul + camDriftX * 0.35 * cfg.depthMul;
        const parY = pTiltY * 11 * cfg.depthMul;

        const finalScale = Math.min(1.06, splitScaleFit * cfg.scale * scrollScale);
        const halfW = dim.w * finalScale * 0.5;
        const rawX = zoneCx + cfg.rx * zoneW + floatX + parX;
        const clampedX = Math.max(leftPad + halfW, Math.min(rightEdge - halfW, rawX));
        const rawY = zoneCy + cfg.ry * zoneH + floatY + parY + scrollTy;

        const rotY = pTiltX * 6.5 * cfg.depthMul + Math.sin(time * 0.7 + cfg.phase) * 3.2;
        const rotZ = Math.sin(time * 0.95 + cfg.phase) * cfg.tiltAmp;

        el.style.visibility = scrollOpacity > 0.015 ? 'visible' : 'hidden';
        el.style.opacity = scrollOpacity.toFixed(3);
        el.style.transform = `translate3d(${clampedX.toFixed(1)}px, ${rawY.toFixed(1)}px, 0) translate(-50%, -50%) perspective(720px) rotateY(${rotY.toFixed(2)}deg) rotateZ(${rotZ.toFixed(2)}deg) scale(${finalScale.toFixed(4)})`;
      });
      return;
    }

    // MOBILE & TABLET PORTRAIT: Clean 3 + 2 box-free showcase inside safe `showcaseRect` above copy
    const boxLeft = activeProfile.showcaseRect.left * viewW;
    const boxRight = activeProfile.showcaseRect.right * viewW;
    const boxTop = activeProfile.showcaseRect.top * viewH;
    const boxBot = activeProfile.showcaseRect.bottom * viewH;
    const boxW = Math.max(200, boxRight - boxLeft);
    const boxH = Math.max(100, boxBot - boxTop);
    const boxCx = (boxLeft + boxRight) * 0.5;

    const row1Y = boxTop + boxH * 0.30;
    const row2Y = boxTop + boxH * 0.75;

    // Row 1 (3 logos): Azure, AWS, Cisco (balanced optical height)
    const r1ScaleTarget = Math.min(boxH * 0.38 / 92, boxW * 0.19 / 120, activeProfile.tier === 'tablet-portrait' ? 0.68 : 0.48);
    const r1Configs = [
      { id: 'azure', mul: 0.96, phase: 0.2, depth: 1.05 },
      { id: 'aws', mul: 1.04, phase: 1.35, depth: 1.15 },
      { id: 'cisco', mul: 1.04, phase: 2.5, depth: 0.92 },
    ];
    const r1Widths = r1Configs.map((c) => LOGO_BASE_DIMS[c.id].w * r1ScaleTarget * c.mul);
    const r1Gap = Math.max(16, Math.min(44, (boxW * 0.88 - (r1Widths[0] + r1Widths[1] + r1Widths[2])) * 0.5));
    const r1TotalW = r1Widths[0] + r1Widths[1] + r1Widths[2] + r1Gap * 2;
    const r1Fit = Math.min(1, (boxW * 0.92) / Math.max(1, r1TotalW));

    let curX = boxCx - (r1TotalW * r1Fit) * 0.5;
    r1Configs.forEach((cfg, idx) => {
      const el = logoOverlayEls.get(cfg.id);
      if (!el) return;
      const wScaled = r1Widths[idx] * r1Fit;
      const cx = curX + wScaled * 0.5;
      curX += wScaled + r1Gap * r1Fit;

      const s = r1ScaleTarget * cfg.mul * r1Fit * scrollScale;
      const floatY = prefersReducedMotion ? 0 : Math.sin(time * 1.15 + cfg.phase) * 3.5;
      const parX = pTiltX * 6 * cfg.depth;
      const parY = pTiltY * 4 * cfg.depth;
      const rotZ = prefersReducedMotion ? 0 : Math.sin(time * 0.85 + cfg.phase) * 1.8;

      el.style.visibility = scrollOpacity > 0.015 ? 'visible' : 'hidden';
      el.style.opacity = scrollOpacity.toFixed(3);
      el.style.transform = `translate3d(${(cx + parX).toFixed(1)}px, ${(row1Y + floatY + parY + scrollTy).toFixed(1)}px, 0) translate(-50%, -50%) rotateZ(${rotZ.toFixed(2)}deg) scale(${s.toFixed(4)})`;
    });

    // Row 2 (2 wide wordmarks): Fortinet, Sophos (generous horizontal room)
    const r2ScaleTarget = Math.min(boxH * 0.25 / 32, boxW * 0.42 / 236, activeProfile.tier === 'tablet-portrait' ? 0.92 : 0.64);
    const r2Configs = [
      { id: 'fortinet', mul: 1.0, phase: 3.6, depth: 1.08 },
      { id: 'sophos', mul: 0.96, phase: 4.8, depth: 0.94 },
    ];
    const r2Widths = r2Configs.map((c) => LOGO_BASE_DIMS[c.id].w * r2ScaleTarget * c.mul);
    const r2Gap = Math.max(18, Math.min(54, boxW * 0.88 - (r2Widths[0] + r2Widths[1])));
    const r2TotalW = r2Widths[0] + r2Widths[1] + r2Gap;
    const r2Fit = Math.min(1, (boxW * 0.92) / Math.max(1, r2TotalW));

    let curX2 = boxCx - (r2TotalW * r2Fit) * 0.5;
    r2Configs.forEach((cfg, idx) => {
      const el = logoOverlayEls.get(cfg.id);
      if (!el) return;
      const wScaled = r2Widths[idx] * r2Fit;
      const cx = curX2 + wScaled * 0.5;
      curX2 += wScaled + r2Gap * r2Fit;

      const s = r2ScaleTarget * cfg.mul * r2Fit * scrollScale;
      const floatY = prefersReducedMotion ? 0 : Math.sin(time * 1.1 + cfg.phase) * 3.5;
      const parX = pTiltX * 6 * cfg.depth;
      const parY = pTiltY * 4 * cfg.depth;
      const rotZ = prefersReducedMotion ? 0 : Math.sin(time * 0.8 + cfg.phase) * 1.5;

      el.style.visibility = scrollOpacity > 0.015 ? 'visible' : 'hidden';
      el.style.opacity = scrollOpacity.toFixed(3);
      el.style.transform = `translate3d(${(cx + parX).toFixed(1)}px, ${(row2Y + floatY + parY + scrollTy).toFixed(1)}px, 0) translate(-50%, -50%) rotateZ(${rotZ.toFixed(2)}deg) scale(${s.toFixed(4)})`;
    });
  };

  const initRect = terrainCanvas.getBoundingClientRect();
  let activeProfile: ResponsiveProfile = computeResponsiveProfile(
    initRect.width || window.innerWidth,
    initRect.height || window.innerHeight,
    window.devicePixelRatio || 1
  );
  sectionEl.dataset.aboutLayout = activeProfile.tier;
  let loadedPortraitImg: HTMLImageElement | null = null;
  let builtGridCols = 0;

  const rebuildPortraitGeometry = (img: HTMLImageElement, prof: ResponsiveProfile) => {
    if (destroyed || !portraitScene || !portraitMat) return;
    if (builtGridCols === prof.portraitGridCols && portraitGeo) return;

    portraitSamples = samplePortraitFromImage(img, prof.portraitSampleW, prof.portraitGridCols);
    if (!portraitSamples.length) return;
    builtGridCols = prof.portraitGridCols;

    if (portraitPoints) {
      portraitScene.remove(portraitPoints);
      portraitPoints = null;
    }
    portraitGeo?.dispose();
    portraitGeo = null;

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
  };

  try {
    const isLowPower = typeof navigator !== 'undefined' && (navigator.hardwareConcurrency || 8) <= 4;
    const isCompact = !activeProfile.isDesktop || isLowPower;
    const dpr = activeProfile.dpr;
    baseFovDesktop = activeProfile.cameraFov;

    renderer = new THREE.WebGLRenderer({
      canvas: terrainCanvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(dpr);
    renderer.setClearColor(0x000000, 0);
    renderer.autoClear = false;

    scene = new THREE.Scene();
    const palette = getPalette();
    const fogDensity = 0.0155;
    fog = new THREE.FogExp2(palette.bgHex, fogDensity);
    scene.fog = fog;

    const viewW = Math.max(1, initRect.width || window.innerWidth);
    const viewH = Math.max(1, initRect.height || window.innerHeight);
    const aspect = Math.max(0.35, viewW / viewH);
    camera = new THREE.PerspectiveCamera(baseFovDesktop, aspect, 0.25, 195);
    camera.up.set(0, 1, 0);
    renderer.setSize(viewW, viewH, false);

    // 1) Continuous Organic S-Shaped CatmullRomCurve3 Following Rolling Terrain Elevation
    const controlZ = [10, -10, -34, -56, -80, -106, -132, -162];
    const controlOffsets = [3.1, 1.4, -3.4, -2.0, 3.6, -2.8, 3.2, -1.2];
    const curvePts = controlZ.map((z, idx) => {
      const x = trailCenterX(z) + controlOffsets[idx] * 0.55;
      return new THREE.Vector3(x, terrainHeight(x, z) + 0.16, z);
    });
    curve = new THREE.CatmullRomCurve3(curvePts, false, 'catmullrom', 0.5);

    // 2) Rolling Terrain Field: Thousands of Fine Particles + Ultra-Subtle Contour Wireframe
    const cols = isCompact ? 42 : 76;
    const rows = isCompact ? 54 : 88;
    const widthX = 112;
    const minZ = -174;
    const maxZ = 16;

    const terrainPos = new Float32Array(cols * rows * 3);
    const terrainCrest = new Float32Array(cols * rows);
    const terrainSeed = new Float32Array(cols * rows);

    let pIdx = 0;
    for (let r = 0; r < rows; r++) {
      const rz = r / (rows - 1);
      const z = lerp(maxZ, minZ, rz);
      for (let c = 0; c < cols; c++) {
        const cx = c / (cols - 1);
        const seed = Math.abs(Math.sin(c * 17.13 + r * 53.71) * 43758.5453) % 1;
        const jx = (seed - 0.5) * 0.85;
        const jz = (((seed * 7.31) % 1) - 0.5) * 1.1;
        const px = (cx - 0.5) * widthX + jx;
        const pz = z + jz;
        const py = terrainHeight(px, pz);
        terrainPos[pIdx * 3] = px;
        terrainPos[pIdx * 3 + 1] = py;
        terrainPos[pIdx * 3 + 2] = pz;
        terrainCrest[pIdx] = clamp01((py + 2.3) / 4.2);
        terrainSeed[pIdx] = seed;
        pIdx++;
      }
    }

    terrainGeo = new THREE.BufferGeometry();
    terrainGeo.setAttribute('position', new THREE.BufferAttribute(terrainPos, 3));
    terrainGeo.setAttribute('aCrest', new THREE.BufferAttribute(terrainCrest, 1));
    terrainGeo.setAttribute('aSeed', new THREE.BufferAttribute(terrainSeed, 1));

    const isDarkInit = document.documentElement.classList.contains('dark');
    terrainMat = new THREE.ShaderMaterial({
      vertexShader: TERRAIN_VERT,
      fragmentShader: TERRAIN_FRAG,
      transparent: true,
      depthWrite: false,
      uniforms: {
        uTime: { value: 0 },
        uPointSize: { value: (isCompact ? 2.8 : 2.35) * dpr },
        uBaseColor: { value: new THREE.Color(palette.particleHex) },
        uHighlightColor: { value: new THREE.Color(palette.highlightHex) },
        uFogColor: { value: new THREE.Color(palette.bgHex) },
        uFogDensity: { value: fogDensity },
        uDarkMode: { value: isDarkInit ? 1 : 0 },
        uExitFade: { value: 1 },
      },
    });
    terrainPoints = new THREE.Points(terrainGeo, terrainMat);
    scene.add(terrainPoints);

    // Subtle undulating wireframe contour threads tracing terrain waves
    const wireCols = isCompact ? 14 : 26;
    const wireRows = isCompact ? 42 : 70;
    const wirePositions: number[] = [];
    for (let c = 0; c < wireCols; c++) {
      const cx = ((c / (wireCols - 1)) - 0.5) * 96;
      for (let r = 0; r < wireRows - 1; r++) {
        const z1 = lerp(maxZ, minZ, r / (wireRows - 1));
        const z2 = lerp(maxZ, minZ, (r + 1) / (wireRows - 1));
        wirePositions.push(
          cx,
          terrainHeight(cx, z1) + 0.02,
          z1,
          cx,
          terrainHeight(cx, z2) + 0.02,
          z2
        );
      }
    }
    for (let r = 0; r < wireRows; r += 3) {
      const z = lerp(maxZ, minZ, r / (wireRows - 1));
      for (let c = 0; c < wireCols - 1; c++) {
        const x1 = ((c / (wireCols - 1)) - 0.5) * 96;
        const x2 = (((c + 1) / (wireCols - 1)) - 0.5) * 96;
        wirePositions.push(
          x1,
          terrainHeight(x1, z) + 0.02,
          z,
          x2,
          terrainHeight(x2, z) + 0.02,
          z
        );
      }
    }
    wireGeo = new THREE.BufferGeometry();
    wireGeo.setAttribute('position', new THREE.Float32BufferAttribute(wirePositions, 3));
    wireMat = new THREE.LineBasicMaterial({
      color: palette.wireHex,
      transparent: true,
      opacity: isDarkInit ? 0.19 : 0.24,
      depthWrite: false,
    });
    wireMesh = new THREE.LineSegments(wireGeo, wireMat);
    scene.add(wireMesh);

    // Luminous Signal Particles Travelling Smoothly Along Main Fibre Trail
    const trailPartCount = isCompact ? 20 : 38;
    const trailPartArr = new Float32Array(trailPartCount * 3);
    for (let i = 0; i < trailPartCount; i++) {
      const seed = (i / trailPartCount) + ((i * 17) % 10) * 0.007;
      trailPartSeeds.push(seed % 1);
      const pt = curve.getPointAt(trailPartSeeds[i]);
      trailPartArr[i * 3] = pt.x;
      trailPartArr[i * 3 + 1] = pt.y + 0.04;
      trailPartArr[i * 3 + 2] = pt.z;
    }
    const signalGlowTex = createRadialGlowTexture('rgba(255,255,255,1)', 'rgba(103,232,249,0.55)');
    trailPartGeo = new THREE.BufferGeometry();
    trailPartAttr = new THREE.BufferAttribute(trailPartArr, 3);
    trailPartAttr.setUsage(THREE.DynamicDrawUsage);
    trailPartGeo.setAttribute('position', trailPartAttr);
    trailPartMat = new THREE.PointsMaterial({
      size: isCompact ? 0.34 : 0.28,
      map: signalGlowTex,
      color: palette.coreFilamentHex,
      transparent: true,
      opacity: isDarkInit ? 0.88 : 0.72,
      depthWrite: false,
      blending: isDarkInit ? THREE.AdditiveBlending : THREE.NormalBlending,
      sizeAttenuation: true,
    });
    trailParticles = new THREE.Points(trailPartGeo, trailPartMat);
    scene.add(trailParticles);
    disposableExtras.push(signalGlowTex);

    // Sparse Ambient Atmospheric Particles above valley
    const dustCount = isCompact ? 80 : 165;
    const dustArr = new Float32Array(dustCount * 3);
    for (let i = 0; i < dustCount; i++) {
      const sA = Math.abs(Math.sin(i * 31.7 + 2.1) * 43758.5453) % 1;
      const sB = Math.abs(Math.cos(i * 67.3 + 4.9) * 23421.631) % 1;
      const sC = Math.abs(Math.sin(i * 97.1 + 1.3) * 19283.417) % 1;
      dustArr[i * 3] = (sA - 0.5) * 76;
      dustArr[i * 3 + 1] = sB * 14 + 0.4;
      dustArr[i * 3 + 2] = lerp(maxZ, minZ, sC);
    }
    dotTexture = createRadialGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.45)');
    dustGeo = new THREE.BufferGeometry();
    dustGeo.setAttribute('position', new THREE.BufferAttribute(dustArr, 3));
    dustMat = new THREE.PointsMaterial({
      size: isCompact ? 0.24 : 0.19,
      map: dotTexture,
      color: palette.primaryTrailHex,
      transparent: true,
      opacity: isDarkInit ? 0.42 : 0.28,
      depthWrite: false,
      sizeAttenuation: true,
    });
    dustPoints = new THREE.Points(dustGeo, dustMat);
    scene.add(dustPoints);

    // 3) Glowing Fibre-Optic Trail Assembly (Core Filament + Soft Feathered Glow + 2 Secondary Parallel Filaments)
    const buildOffsetCurve = (latOffset: number) => {
      const pts: THREE.Vector3[] = [];
      const segs = 44;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const p = curve!.getPointAt(t);
        const tan = curve!.getTangentAt(t).normalize();
        const binorm = new THREE.Vector3().crossVectors(tan, upVec).normalize();
        const ox = p.x + binorm.x * latOffset;
        const oz = p.z + binorm.z * latOffset;
        pts.push(new THREE.Vector3(ox, terrainHeight(ox, oz) + 0.15, oz));
      }
      return new THREE.CatmullRomCurve3(pts, false, 'catmullrom', 0.5);
    };

    const makeTrailShaderMat = (optsMat: {
      isGlow: boolean;
      opacity: number;
      pulseSpeed: number;
      blending: THREE.Blending;
    }) =>
      new THREE.ShaderMaterial({
        vertexShader: TRAIL_VERT,
        fragmentShader: TRAIL_FRAG,
        transparent: true,
        depthWrite: false,
        blending: optsMat.blending,
        uniforms: {
          uTime: { value: 0 },
          uReveal: { value: 0.24 },
          uIsGlowLayer: { value: optsMat.isGlow ? 1 : 0 },
          uPulseSpeed: { value: optsMat.pulseSpeed },
          uBaseOpacity: { value: optsMat.opacity },
          uDarkMode: { value: isDarkInit ? 1 : 0 },
          uPrimaryColor: { value: new THREE.Color(palette.primaryTrailHex) },
          uCoreColor: { value: new THREE.Color(palette.coreFilamentHex) },
          uFogColor: { value: new THREE.Color(palette.bgHex) },
          uFogDensity: { value: fogDensity },
          uExitFade: { value: 1 },
        },
      });

    const tubeSegs = isCompact ? 160 : 280;
    const coreTubeGeo = new THREE.TubeGeometry(curve, tubeSegs, 0.055, isCompact ? 6 : 8, false);
    const glowTubeGeo = new THREE.TubeGeometry(curve, tubeSegs, 0.34, isCompact ? 8 : 10, false);
    const leftCurve = buildOffsetCurve(-0.72);
    const rightCurve = buildOffsetCurve(0.72);
    const leftTubeGeo = new THREE.TubeGeometry(leftCurve, isCompact ? 110 : 180, 0.022, 5, false);
    const rightTubeGeo = new THREE.TubeGeometry(rightCurve, isCompact ? 110 : 180, 0.022, 5, false);

    trailCoreMat = makeTrailShaderMat({
      isGlow: false,
      opacity: 0.96,
      pulseSpeed: 0.14,
      blending: isDarkInit ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    trailGlowMat = makeTrailShaderMat({
      isGlow: true,
      opacity: isDarkInit ? 0.54 : 0.42,
      pulseSpeed: 0.14,
      blending: isDarkInit ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    subTrailLeftMat = makeTrailShaderMat({
      isGlow: false,
      opacity: isDarkInit ? 0.42 : 0.34,
      pulseSpeed: 0.19,
      blending: isDarkInit ? THREE.AdditiveBlending : THREE.NormalBlending,
    });
    subTrailRightMat = makeTrailShaderMat({
      isGlow: false,
      opacity: isDarkInit ? 0.42 : 0.34,
      pulseSpeed: 0.11,
      blending: isDarkInit ? THREE.AdditiveBlending : THREE.NormalBlending,
    });

    scene.add(new THREE.Mesh(glowTubeGeo, trailGlowMat));
    scene.add(new THREE.Mesh(coreTubeGeo, trailCoreMat));
    scene.add(new THREE.Mesh(leftTubeGeo, subTrailLeftMat));
    scene.add(new THREE.Mesh(rightTubeGeo, subTrailRightMat));
    disposableExtras.push(coreTubeGeo, glowTubeGeo, leftTubeGeo, rightTubeGeo);

    haloTexture = createRadialGlowTexture('rgba(255,255,255,0.95)', 'rgba(56,189,248,0.28)');

    // 4) Interactive Custom-Shader Halftone Portrait + Compact Foreground Scene (Pass 2 on same WebGLRenderer)
    portraitScene = new THREE.Scene();
    portraitCam = new THREE.PerspectiveCamera(36, aspect, 0.1, 30);
    portraitCam.position.set(0, 0, 3.3);

    // 5) 3D Chapter Milestones (Desktop in world `scene`; Mobile/Tablet inside fog-free `portraitScene` Pass 2)
    milestones = createChapterMilestones({
      worldScene: scene,
      fgScene: portraitScene,
      curve,
      terrainHeight,
      basePath,
      isDark: isDarkInit,
      isCompact,
      maxAnisotropy: renderer.capabilities.getMaxAnisotropy(),
      certUrls,
      haloTexture,
    });

    portraitAnchor.set(activeProfile.portrait.x, activeProfile.portrait.y, 0);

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
        uPortraitScale: { value: activeProfile.portrait.scale },
        uPointSize: { value: activeProfile.portraitDotCssPx * dpr },
        uDarkMode: { value: isDarkInit ? 1 : 0 },
        uCompactBoost: { value: activeProfile.isDesktop ? 0 : 1 },
        uCyanAccent: { value: new THREE.Color('#2EA8E0') },
      },
    });

    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedPortraitImg = img;
      rebuildPortraitGeometry(img, activeProfile);
      renderFrame(1 / 60);
    };
    if (portraitSrc) {
      img.src = portraitSrc;
    }

    const applyThemeToScene = () => {
      const pal = getPalette();
      const isDark = document.documentElement.classList.contains('dark');

      if (fog) fog.color.setHex(pal.bgHex);
      if (terrainMat) {
        terrainMat.uniforms.uBaseColor.value.setHex(pal.particleHex);
        terrainMat.uniforms.uHighlightColor.value.setHex(pal.highlightHex);
        terrainMat.uniforms.uFogColor.value.setHex(pal.bgHex);
        terrainMat.uniforms.uDarkMode.value = isDark ? 1 : 0;
      }
      if (wireMat) {
        wireMat.color.setHex(pal.wireHex);
        wireMat.opacity = isDark ? 0.19 : 0.24;
      }
      if (trailPartMat) {
        trailPartMat.color.setHex(pal.coreFilamentHex);
        trailPartMat.opacity = isDark ? 0.88 : 0.72;
        trailPartMat.blending = isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
        trailPartMat.needsUpdate = true;
      }
      if (dustMat) {
        dustMat.color.setHex(pal.primaryTrailHex);
        dustMat.opacity = isDark ? 0.42 : 0.28;
      }

      const blend = isDark ? THREE.AdditiveBlending : THREE.NormalBlending;
      [trailCoreMat, trailGlowMat, subTrailLeftMat, subTrailRightMat].forEach((m, idx) => {
        if (!m) return;
        m.blending = blend;
        m.needsUpdate = true;
        m.uniforms.uDarkMode.value = isDark ? 1 : 0;
        m.uniforms.uFogColor.value.setHex(pal.bgHex);
        if (idx === 1) {
          m.uniforms.uPrimaryColor.value.setHex(pal.secondaryGlowHex);
          m.uniforms.uCoreColor.value.setHex(pal.coreFilamentHex);
          m.uniforms.uBaseOpacity.value = isDark ? 0.54 : 0.42;
        } else if (idx === 0) {
          m.uniforms.uPrimaryColor.value.setHex(pal.primaryTrailHex);
          m.uniforms.uCoreColor.value.setHex(pal.coreFilamentHex);
        } else {
          m.uniforms.uPrimaryColor.value.setHex(pal.secondaryGlowHex);
          m.uniforms.uCoreColor.value.setHex(pal.primaryTrailHex);
          m.uniforms.uBaseOpacity.value = isDark ? 0.42 : 0.34;
        }
      });

      if (portraitMat) {
        portraitMat.uniforms.uDarkMode.value = isDark ? 1 : 0;
      }

      milestones?.setTheme(isDark, pal.accentHex, pal.wireHex);
    };

    applyThemeToScene();
    window.addEventListener('portfolio-theme-change', applyThemeToScene);
    disposableExtras.push({
      dispose: () => window.removeEventListener('portfolio-theme-change', applyThemeToScene),
    });

    const p0 = curve.getPointAt(0.01);
    const l0 = curve.getPointAt(0.11);
    smoothCamPos.set(p0.x - 0.6, p0.y + 2.5, p0.z + 5.6);
    smoothLookAt.set(l0.x, l0.y + 0.4, l0.z);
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
        const copyEl = panel.querySelector<HTMLElement>('.journey-copy');
        if (copyEl) copyEl.style.transform = '';
      });
      return;
    }

    const stepSize = 1 / Math.max(1, stopsCount - 1); // 0.25 across 5 stages
    const isDesktopAlt = activeProfile.isSideSplit;
    const isMobileLayout = activeProfile.isCompactStacked;
    const travelMul = activeProfile.travelSpeedFactor;
    const entryEase = prefersReducedMotion ? 1 : smoothstep01(currentEntry);

    chapterPanels.forEach((panel, idx) => {
      const targetT = idx * stepSize;
      // Offset: negative = approaching from horizon, 0 = settled, positive = exiting past camera
      const d = (pacedProg - targetT) / stepSize;
      const isLeft = idx % 2 === 0; // On side-split: 01 About, 03 Education, 05 Workshops Left; 02 Skills, 04 Certs Right
      const sideSign = isDesktopAlt ? (isLeft ? -1 : 1) : 0;

      // Intra-chapter subtle vertical reveal ONLY past center reading dwell (keeps settled headings pinned cleanly at top)
      const copyEl = panel.querySelector<HTMLElement>('.journey-copy');
      if (copyEl) {
        if (idx > 0 && isMobileLayout && activeProfile.viewH < 660) {
          const innerBox = panel.querySelector<HTMLElement>('.journey-stage-inner');
          const boxH = innerBox ? innerBox.clientHeight : 0;
          const padTopPx = innerBox ? parseFloat(getComputedStyle(innerBox).paddingTop) || 0 : 0;
          const copyH = copyEl.scrollHeight;
          const availH = Math.max(150, boxH - padTopPx - 12);
          const extra = Math.max(0, copyH - availH);
          if (extra > 12) {
            const intra = clamp01((d - 0.015) / 0.16);
            copyEl.style.transform = `translate3d(0, ${(-extra * intra).toFixed(1)}px, 0)`;
          } else {
            copyEl.style.transform = '';
          }
        } else {
          copyEl.style.transform = '';
        }
      }

      // For Stage 01 (`About me`), zoom smoothly from distance (`entryEase: 0 -> 1`) on pre-pin arrival
      if (idx === 0 && d < 0.05) {
        const entryD = (1 - entryEase) * -0.46;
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
        const scale = lerp(isMobileLayout ? 0.68 : 0.52, 1.0, ease);
        const txPct = -sideSign * 9.5 * travelMul * (1 - ease);
        const tyPx = lerp(isMobileLayout ? -16 : -32, 0, ease);
        const rotDeg = sideSign ? -sideSign * 1.15 * travelMul * (1 - ease) : 0;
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
        scale = lerp(isMobileLayout ? 0.66 : 0.50, 1.0, ease);
        txPct = -sideSign * 10.5 * travelMul * (1 - ease);
        tyPx = lerp(isMobileLayout ? -18 : -34, 0, ease);
        rotDeg = sideSign ? -sideSign * 1.25 * travelMul * (1 - ease) : (isLeft ? -0.45 : 0.45) * (1 - ease);
        opacity = clamp01(u / 0.44);
      } else {
        const v = clamp01((d - 0.05) / (0.44 - 0.05));
        const rush = Math.pow(v, 1.05);
        scale = lerp(1.0, isMobileLayout ? 1.32 : 1.64, rush);
        txPct = sideSign ? sideSign * 6.5 * travelMul * rush : (isLeft ? -1.4 : 1.4) * rush;
        tyPx = (isMobileLayout ? 24 : 50) * rush;
        rotDeg = sideSign ? sideSign * 1.25 * travelMul * rush : (isLeft ? -0.55 : 0.55) * rush;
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
    const compactLayout = window.innerWidth < 1024;
    const isDark = document.documentElement.classList.contains('dark');
    const pacedProg = applyPlateauPacing(currentProgress, stopsCount);
    const entryEase = prefersReducedMotion ? 1 : smoothstep01(currentEntry);

    if (renderer && scene && camera && curve) {
      renderer.clear();

      // Master scroll-driven trail reveal + gentle fade near final handoff into Experience
      const trailReveal = clamp01(0.16 + entryEase * 0.08 + pacedProg * 0.76);
      const baseExitFade = pacedProg > 0.93 ? 1 - ((pacedProg - 0.93) / 0.07) * 0.42 : 1;
      // Restrained terrain intensity behind compact portrait/stacked text while keeping foreground bright in Pass 2
      const bgDim = activeProfile.isCompactStacked ? 0.68 : 1.0;
      const exitFade = baseExitFade * bgDim;

      if (terrainMat) {
        terrainMat.uniforms.uTime.value = elapsedTime;
        terrainMat.uniforms.uExitFade.value = exitFade;
      }

      [trailCoreMat, trailGlowMat, subTrailLeftMat, subTrailRightMat].forEach((m) => {
        if (!m) return;
        m.uniforms.uTime.value = elapsedTime;
        m.uniforms.uReveal.value = trailReveal;
        m.uniforms.uExitFade.value = baseExitFade;
      });

      // Physical 3D camera rail using getPointAt() and getTangentAt() smoothed look-ahead
      const entryOffset = (1 - entryEase) * -0.022;
      const camT = clamp01(lerp(0.015, 0.865, pacedProg) + entryOffset);
      const lookT = clamp01(camT + 0.085);
      curve.getPointAt(camT, camTargetPos);
      curve.getTangentAt(camT, tempTangent).normalize();
      curve.getPointAt(lookT, camTargetLook);

      // Gentle framing offsets keeping camera comfortably above rolling hills with zero harsh banking
      const baseCamY = Math.max(camTargetPos.y + 2.45, terrainHeight(camTargetPos.x, camTargetPos.z) + 1.85);
      const swayScale = activeProfile.travelSpeedFactor;
      camTargetPos.x += Math.sin(pacedProg * Math.PI * 1.4) * 0.35 * swayScale + pointer.tiltX * 0.42 * swayScale;
      camTargetPos.y = baseCamY + Math.sin(pacedProg * Math.PI * 0.85) * 0.25 - pointer.tiltY * 0.18 * swayScale;
      camTargetPos.z += 4.9 + (1 - entryEase) * 2.2 * swayScale;

      camTargetLook.y = Math.max(camTargetLook.y + 0.55, terrainHeight(camTargetLook.x, camTargetLook.z) + 0.65) - pointer.tiltY * 0.10 * swayScale;
      camTargetLook.x += pointer.tiltX * 0.22 * swayScale;

      // Subtle cinematic FOV zoom during travel transitions between chapters
      const segPhase = (pacedProg * Math.max(1, stopsCount - 1)) % 1;
      const transitPulse = Math.sin(segPhase * Math.PI);
      const targetFov = baseFovDesktop - transitPulse * 3.0 * swayScale;
      if (Math.abs(camera.fov - targetFov) > 0.02) {
        camera.fov = lerp(camera.fov, targetFov, prefersReducedMotion ? 1 : dampAlpha(6.5, dt));
        camera.updateProjectionMatrix();
      }

      // Smooth quaternion orientation damping & stabilized horizon
      const camAlpha = prefersReducedMotion ? 1 : dampAlpha(7.2, dt);
      smoothCamPos.lerp(camTargetPos, camAlpha);
      smoothLookAt.lerp(camTargetLook, camAlpha);

      camera.up.set(0, 1, 0);
      camera.position.copy(smoothCamPos);
      lookMatrix.lookAt(smoothCamPos, smoothLookAt, upVec);
      targetQuat.setFromRotationMatrix(lookMatrix);
      camera.quaternion.slerp(targetQuat, camAlpha);

      // Move luminous signal particles gently forward along the continuous curve
      if (trailPartAttr && trailPartSeeds.length > 0 && trailPartMat) {
        const arr = trailPartAttr.array as Float32Array;
        for (let i = 0; i < trailPartSeeds.length; i++) {
          const u = (trailPartSeeds[i] + elapsedTime * 0.055) % 0.96;
          curve.getPointAt(u, tempVec);
          arr[i * 3] = tempVec.x;
          arr[i * 3 + 1] = tempVec.y + 0.04;
          arr[i * 3 + 2] = tempVec.z;
        }
        trailPartAttr.needsUpdate = true;
        trailPartMat.opacity = (isDark ? 0.88 : 0.72) * baseExitFade;
      }

      // Update 3D Milestone Objects (World pass on Desktop, depth-cleared Foreground pass on Mobile/Tablet)
      if (portraitCam) {
        milestones?.update({
          time: elapsedTime,
          pacedProg,
          profile: activeProfile,
          fgCam: portraitCam,
          tiltX: pointer.tiltX * swayScale,
          tiltY: pointer.tiltY * swayScale,
          isDark,
        });
      }

      renderer.render(scene, camera);

      // Pass 2: Crisp Fog-Free Foreground Scene (Halftone Portrait Ch 01 + Responsive Milestones Ch 02..05)
      if (portraitScene && portraitCam) {
        const stepSize = 1 / Math.max(1, stopsCount - 1);
        const d0 = pacedProg / stepSize;
        const scatter = 1 - entryEase;
        const disperse = smoothstep01((d0 - 0.04) / 0.42);
        const portraitVisible = Boolean(
          portraitPoints && portraitMat && isPinned && disperse < 0.99 && currentEntry > 0.02
        );

        if (portraitPoints && portraitMat) {
          portraitPoints.visible = portraitVisible;
          if (portraitVisible) {
            stepPortraitRepulsion(dt, pacedProg, viewW, viewH);
            const pCfg = activeProfile.portrait;
            const scaleZoom = lerp(0.58, 1.0, entryEase) * (1 + disperse * 0.28);
            portraitAnchor.set(
              pCfg.x + disperse * (pCfg.x >= 0 ? 0.16 : -0.05),
              pCfg.y + lerp(-0.18, 0, entryEase),
              0
            );
            portraitMat.uniforms.uTime.value = elapsedTime;
            portraitMat.uniforms.uEntryScatter.value = scatter;
            portraitMat.uniforms.uDisperse.value = disperse;
            portraitMat.uniforms.uPortraitScale.value = pCfg.scale * scaleZoom;
            portraitMat.uniforms.uCompactBoost.value = activeProfile.isDesktop ? 0 : 1;
            portraitMat.uniforms.uTilt.value.set(
              pointer.tiltX * 0.13 * swayScale,
              pointer.tiltY * 0.08 * swayScale
            );
          }
        }

        if (isPinned && (portraitVisible || !activeProfile.isDesktop)) {
          renderer.clearDepth();
          renderer.render(portraitScene, portraitCam);
        }
      }
    } else {
      drawNetwork2DFallback(pacedProg, elapsedTime);
    }

    updateFloatingLogos(pacedProg, elapsedTime, viewW, viewH);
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
    const w = Math.max(1, rect.width || window.innerWidth);
    const h = Math.max(1, rect.height || window.innerHeight);
    activeProfile = computeResponsiveProfile(w, h, window.devicePixelRatio || 1);
    sectionEl.dataset.aboutLayout = activeProfile.tier;

    if (renderer && camera) {
      const dprNow = activeProfile.dpr;
      const aspect = activeProfile.aspect;
      baseFovDesktop = activeProfile.cameraFov;
      camera.fov = baseFovDesktop;
      camera.aspect = aspect;
      camera.updateProjectionMatrix();

      if (terrainMat) {
        terrainMat.uniforms.uPointSize.value = activeProfile.terrainPointSize * dprNow;
      }

      if (portraitCam && portraitMat) {
        portraitCam.aspect = aspect;
        portraitCam.updateProjectionMatrix();
        portraitMat.uniforms.uPointSize.value = activeProfile.portraitDotCssPx * dprNow;
        portraitMat.uniforms.uCompactBoost.value = activeProfile.isDesktop ? 0 : 1;
      }

      if (loadedPortraitImg && builtGridCols !== activeProfile.portraitGridCols) {
        rebuildPortraitGeometry(loadedPortraitImg, activeProfile);
      }

      renderer.setPixelRatio(dprNow);
      renderer.setSize(w, h, false);
    }
    renderFrame(1 / 60);
  };

  let resizeObserver: ResizeObserver | null = null;
  if (typeof ResizeObserver !== 'undefined') {
    let roTimer = 0;
    resizeObserver = new ResizeObserver(() => {
      window.clearTimeout(roTimer);
      roTimer = window.setTimeout(() => onResize(), 60);
    });
    resizeObserver.observe(stageEl);
  }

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
  window.addEventListener('orientationchange', onResize, { passive: true });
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
      resizeObserver?.disconnect();
      stageEl.removeEventListener('pointerdown', onPointerDown);
      stageEl.removeEventListener('pointermove', onPointerMove);
      stageEl.removeEventListener('pointerleave', onPointerLeave);
      stageEl.removeEventListener('pointerup', onPointerUp);
      stageEl.removeEventListener('pointercancel', onPointerLeave);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('orientationchange', onResize);
      document.removeEventListener('visibilitychange', onVisibility);

      portraitGeo?.dispose();
      portraitMat?.dispose();
      terrainGeo?.dispose();
      terrainMat?.dispose();
      wireGeo?.dispose();
      wireMat?.dispose();
      dustGeo?.dispose();
      dustMat?.dispose();
      trailPartGeo?.dispose();
      trailPartMat?.dispose();
      dotTexture?.dispose();
      haloTexture?.dispose();
      trailCoreMat?.dispose();
      trailGlowMat?.dispose();
      subTrailLeftMat?.dispose();
      subTrailRightMat?.dispose();
      milestones?.dispose();
      disposableExtras.forEach((d) => d.dispose());
      renderer?.dispose();
    },
  };
}
