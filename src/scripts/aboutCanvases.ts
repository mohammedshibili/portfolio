/**
 * Unified Three.js WebGL Spline Camera Fly-Through + 3D Halftone Shield Transition
 * for the five-chapter #about showcase:
 *
 * - Reuses ONE Three.js WebGLRenderer & ONE requestAnimationFrame loop:
 *   1) Wide dotted point-cloud terrain with organic rolling dunes + distance fog (`FogExp2`)
 *   2) Winding `THREE.CatmullRomCurve3` spline with progressively drawn/retracted glowing tubular rail
 *   3) Five milestone waypoints (`t = 0.12, 0.32, 0.54, 0.76, 0.96`) with concentric orbital rings,
 *      glowing sphere nodes, and screen-projected floating labels (`01`–`05`)
 *   4) Scroll-driven camera fly-through (`camT`, smooth tangent lookAt, additive pointer parallax,
 *      frame-rate-independent exponential damping `1 - exp(-lambda * dt)`)
 *   5) Interactive MS. halftone shield preserved on Chapter 01, transitioning smoothly out into
 *      the spline journey as scroll progress advances (`0.0 -> 0.28`), and reassembling in reverse
 *   6) Lightweight Canvas 2D fallback if WebGL context is unavailable + static single-frame
 *      rendering for `prefers-reduced-motion: reduce`, pausing whenever #about is offscreen.
 */

import * as THREE from 'three';

export interface AboutSceneController {
  setProgress: (value: number) => void;
  setPinnedMode: (pinned: boolean) => void;
  setActiveChapter: (chapterIdx: number) => void;
  destroy: () => void;
}

export interface AboutSceneOptions {
  sectionEl: HTMLElement;
  stageEl: HTMLElement;
  terrainCanvas: HTMLCanvasElement;
  portraitCanvas: HTMLCanvasElement;
  waypointLabelEls: HTMLElement[];
  portraitSrc: string;
  prefersReducedMotion: boolean;
}

const WAYPOINT_CURVE_T = [0.12, 0.32, 0.54, 0.76, 0.96];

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

function getPalette() {
  const isDark = document.documentElement.classList.contains('dark');
  return isDark
    ? {
        bgHex: 0x080b10,
        accentHex: 0x38bdf8,
        accentSoftHex: 0x0ea5e9,
        accentGlowHex: 0x7dd3fc,
        terrainPrimaryRgb: [148, 163, 184],
        terrainAccentRgb: [56, 189, 248],
        shieldPrimary: '248, 250, 252',
        shieldAccent: '56, 189, 248',
        canvasAccent: '#38BDF8',
        canvasGlow: 'rgba(56, 189, 248, 0.42)',
        canvasDot: '148, 163, 184',
      }
    : {
        bgHex: 0xf8fafc,
        accentHex: 0x2563eb,
        accentSoftHex: 0x0284c7,
        accentGlowHex: 0x38bdf8,
        terrainPrimaryRgb: [71, 85, 105],
        terrainAccentRgb: [37, 99, 235],
        shieldPrimary: '15, 23, 42',
        shieldAccent: '37, 99, 235',
        canvasAccent: '#2563EB',
        canvasGlow: 'rgba(37, 99, 235, 0.28)',
        canvasDot: '71, 85, 105',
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
/* Halftone Shield Helper (shares single outer RAF + pointer/scroll progress) */
/* -------------------------------------------------------------------------- */
interface ShieldParticle3D {
  bx: number;
  by: number;
  bz: number;
  nx: number;
  ny: number;
  nz: number;
  baseRadius: number;
  alpha: number;
  isAccent: boolean;
  dissolve: number;
  jitterX: number;
  jitterY: number;
  phase: number;
}

interface ProjectedShieldDot {
  sx: number;
  sy: number;
  zDepth: number;
  r: number;
  alpha: number;
  isAccent: boolean;
}

function createShieldRenderer(
  canvas: HTMLCanvasElement,
  portraitSrc: string,
  prefersReducedMotion: boolean
) {
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let dpr = 1;
  let isPinned = false;
  let particles: ShieldParticle3D[] = [];
  let projected: ProjectedShieldDot[] = [];
  let loadedImg: HTMLImageElement | null = null;

  const sampleTo3D = (source: HTMLCanvasElement) => {
    const sCtx = source.getContext('2d');
    if (!sCtx) return;

    const sw = source.width;
    const sh = source.height;
    const data = sCtx.getImageData(0, 0, sw, sh).data;
    const next: ShieldParticle3D[] = [];

    for (let y = 0; y < sh; y++) {
      const ny = y / (sh - 1);
      const dissolveStart = 0.74;
      const dissolve = ny > dissolveStart ? clamp01((ny - dissolveStart) / (1 - dissolveStart)) : 0;

      for (let x = 0; x < sw; x++) {
        const idx = (y * sw + x) * 4;
        const r = data[idx];
        const g = data[idx + 1];
        const b = data[idx + 2];
        const a = data[idx + 3] / 255;
        if (a < 0.08) continue;

        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (lum < 0.14) continue;

        const seed = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
        if (dissolve > 0 && seed < dissolve * 0.74) continue;

        const bx = ((x / (sw - 1)) - 0.5) * 1.65;
        const by = ((y / (sh - 1)) - 0.48) * 1.9;
        const distCenter = Math.hypot(bx * 0.75, by * 0.65);

        const radialCurve = Math.max(-0.22, (1 - distCenter * 1.05) * 0.28);
        const layerZ = lum > 0.78 ? 0.24 : lum > 0.45 ? 0.06 : -0.18;
        const bz = radialCurve + layerZ + (seed - 0.5) * 0.12;

        const len = Math.max(0.001, Math.hypot(bx, by, bz + 0.18));
        const nxUnit = x / (sw - 1);
        const isAccent = (Math.abs(nxUnit - 0.5) > 0.24 || ny > 0.56) && seed > 0.6;

        next.push({
          bx,
          by,
          bz,
          nx: bx / len,
          ny: by / len,
          nz: (bz + 0.18) / len,
          baseRadius: Math.max(1.0, Math.min(3.1, lum * 2.9)) * (1 - dissolve * 0.42),
          alpha: Math.min(0.95, a * (0.4 + lum * 0.6) * (1 - dissolve * 0.85)),
          isAccent,
          dissolve,
          jitterX: (seed - 0.5) * 0.16 * dissolve,
          jitterY: dissolve * dissolve * 0.28,
          phase: seed * Math.PI * 2,
        });
      }
    }

    particles = next;
    projected = next.map(() => ({ sx: 0, sy: 0, zDepth: 0, r: 1, alpha: 1, isAccent: false }));
  };

  const buildEmblem = () => {
    const isSmall = width < 640;
    const gw = isSmall ? 40 : 48;
    const gh = isSmall ? 48 : 56;
    const off = document.createElement('canvas');
    off.width = gw;
    off.height = gh;
    const oCtx = off.getContext('2d');
    if (!oCtx) return;

    const grad = oCtx.createRadialGradient(gw * 0.5, gh * 0.42, gw * 0.05, gw * 0.5, gh * 0.48, gw * 0.54);
    grad.addColorStop(0, 'rgba(255,255,255,0.44)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.16)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    oCtx.fillStyle = grad;
    oCtx.fillRect(0, 0, gw, gh);

    oCtx.strokeStyle = 'rgba(255,255,255,0.94)';
    oCtx.lineWidth = 2.2;
    oCtx.beginPath();
    oCtx.moveTo(gw * 0.5, gh * 0.1);
    oCtx.lineTo(gw * 0.84, gh * 0.24);
    oCtx.quadraticCurveTo(gw * 0.84, gh * 0.64, gw * 0.5, gh * 0.86);
    oCtx.quadraticCurveTo(gw * 0.16, gh * 0.64, gw * 0.16, gh * 0.24);
    oCtx.closePath();
    oCtx.stroke();

    oCtx.strokeStyle = 'rgba(255,255,255,0.6)';
    oCtx.lineWidth = 1.3;
    oCtx.beginPath();
    oCtx.arc(gw * 0.5, gh * 0.46, gw * 0.22, 0, Math.PI * 2);
    oCtx.stroke();

    oCtx.fillStyle = 'rgba(255,255,255,0.98)';
    oCtx.font = `800 ${Math.round(gw * 0.3)}px system-ui, sans-serif`;
    oCtx.textAlign = 'center';
    oCtx.textBaseline = 'middle';
    oCtx.fillText('MS.', gw * 0.5, gh * 0.46);

    sampleTo3D(off);
  };

  const buildFromImage = (img: HTMLImageElement) => {
    const gw = width < 640 ? 44 : 52;
    const aspect = img.naturalHeight / Math.max(1, img.naturalWidth);
    const gh = Math.max(38, Math.min(68, Math.round(gw * aspect)));
    const off = document.createElement('canvas');
    off.width = gw;
    off.height = gh;
    const oCtx = off.getContext('2d');
    if (!oCtx) return;
    oCtx.drawImage(img, 0, 0, gw, gh);
    sampleTo3D(off);
  };

  if (portraitSrc) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      loadedImg = img;
      particles = [];
      resize();
    };
    img.src = portraitSrc;
  }

  const resize = () => {
    if (!ctx) return;
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (!particles.length) {
      if (loadedImg && loadedImg.complete && loadedImg.naturalWidth > 0) {
        buildFromImage(loadedImg);
      } else {
        buildEmblem();
      }
    }
  };

  const draw = (
    progress: number,
    time: number,
    pointer: { active: boolean; clientX: number; clientY: number; tiltX: number; tiltY: number }
  ) => {
    if (!ctx || !particles.length) return;
    ctx.clearRect(0, 0, width, height);

    // Chapter 01 -> Spline transition:
    // At p=0.0 shield is crisp & assembled on right column.
    // Over p=0.0 -> 0.28 it disperses smoothly toward the spline corridor and fades cleanly out.
    const handoff = isPinned ? smoothstep01(progress / 0.28) : 0;
    const opacityScale = isPinned ? Math.max(0, 1 - smoothstep01((progress - 0.04) / 0.24)) : 1;
    if (opacityScale <= 0.01) return;

    const palette = getPalette();
    const anchorX = isPinned ? lerp(width * 0.72, width * 0.56, handoff) : width * 0.5;
    const anchorY = isPinned ? lerp(height * 0.49, height * 0.43, handoff) : height * 0.48;
    const unitPx = isPinned
      ? Math.min(width * 0.16, height * 0.24) * lerp(1.0, 0.56, handoff)
      : Math.min(width, height) * 0.43;

    const rotX = lerp(0.08, 0.26, handoff) + pointer.tiltY * 0.22;
    const rotY =
      lerp(-0.26, 0.42, handoff) +
      pointer.tiltX * 0.28 +
      (prefersReducedMotion ? 0 : Math.sin(time * 0.55) * 0.05);
    const camZ = lerp(3.15, 3.85, handoff);
    const spread = handoff * 0.95;

    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);

    const rect = canvas.getBoundingClientRect();
    const localMX = pointer.clientX - rect.left;
    const localMY = pointer.clientY - rect.top;
    const repulseRadius = 110;
    const fov = 2.65;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const breathe = prefersReducedMotion ? 0 : Math.sin(time * 1.45 + p.phase) * (0.012 + p.dissolve * 0.045);

      const x = p.bx + p.nx * spread + p.jitterX;
      const y = p.by + p.ny * spread + p.jitterY + breathe;
      const z = p.bz + p.nz * spread;

      const x1 = x * cosY + z * sinY;
      const z1 = -x * sinY + z * cosY;
      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;

      const relZ = Math.max(0.35, camZ - z2);
      const persp = fov / relZ;

      let sx = anchorX + x1 * unitPx * persp;
      let sy = anchorY + y2 * unitPx * persp;

      if (pointer.active && !prefersReducedMotion && handoff < 0.75) {
        const dx = sx - localMX;
        const dy = sy - localMY;
        const d2 = dx * dx + dy * dy;
        if (d2 < repulseRadius * repulseRadius && d2 > 0.01) {
          const dist = Math.sqrt(d2);
          const push = (1 - dist / repulseRadius) * 20;
          sx += (dx / dist) * push;
          sy += (dy / dist) * push;
        }
      }

      const depthFade = Math.max(0.28, Math.min(1.12, (persp - 0.35) * 1.15));
      const slot = projected[i];
      slot.sx = sx;
      slot.sy = sy;
      slot.zDepth = relZ;
      slot.r = Math.max(0.75, Math.min(4.2, p.baseRadius * persp * 1.05));
      slot.alpha = Math.min(0.96, p.alpha * depthFade * opacityScale);
      slot.isAccent = p.isAccent;
    }

    projected.sort((a, b) => b.zDepth - a.zDepth);

    for (let i = 0; i < projected.length; i++) {
      const pt = projected[i];
      if (pt.alpha <= 0.01) continue;
      const rgb = pt.isAccent ? palette.shieldAccent : palette.shieldPrimary;
      ctx.fillStyle = `rgba(${rgb}, ${pt.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  return {
    resize,
    setPinned(pinned: boolean) {
      if (isPinned !== pinned) {
        isPinned = pinned;
        particles = [];
        resize();
      }
    },
    draw,
  };
}

/* -------------------------------------------------------------------------- */
/* Unified Scene Orchestrator (WebGL Three.js + 2D Fallback in ONE RAF loop)  */
/* -------------------------------------------------------------------------- */
export function initAboutExperience(opts: AboutSceneOptions): AboutSceneController {
  const {
    sectionEl,
    stageEl,
    terrainCanvas,
    portraitCanvas,
    waypointLabelEls,
    portraitSrc,
    prefersReducedMotion,
  } = opts;

  let targetProgress = 0;
  let currentProgress = 0;
  let activeChapter = 0;
  let isPinned = false;
  let inView = true;
  let destroyed = false;
  let rafId = 0;
  let lastTime = 0;
  let elapsedTime = 0;

  interface ObstacleBox {
    l: number;
    t: number;
    r: number;
    b: number;
  }
  let obstacleRects: ObstacleBox[] = [];

  const updateObstacleRects = () => {
    if (!isPinned) {
      obstacleRects = [];
      return;
    }
    const stageRect = stageEl.getBoundingClientRect();
    const panel = sectionEl.querySelector<HTMLElement>(`[data-chapter-panel="${activeChapter}"]`);
    if (!panel) {
      obstacleRects = [];
      return;
    }
    const targets = panel.querySelectorAll<HTMLElement>('h2, p, .note-script, .about-card, .about-cta');
    const boxes: ObstacleBox[] = [];
    const pad = 16;
    targets.forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return;
      boxes.push({
        l: r.left - stageRect.left - pad,
        t: r.top - stageRect.top - pad,
        r: r.right - stageRect.left + pad,
        b: r.bottom - stageRect.top + pad,
      });
    });
    obstacleRects = boxes;
  };

  const pointer = {
    clientX: -9999,
    clientY: -9999,
    nx: 0,
    ny: 0,
    tiltX: 0,
    tiltY: 0,
    active: false,
  };

  const shield = createShieldRenderer(portraitCanvas, portraitSrc, prefersReducedMotion);
  shield.resize();

  /* --- Attempt Single Three.js WebGLRenderer Setup --- */
  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let fog: THREE.FogExp2 | null = null;
  let terrainPoints: THREE.Points | null = null;
  let terrainGeo: THREE.BufferGeometry | null = null;
  let terrainMat: THREE.PointsMaterial | null = null;
  let dotTexture: THREE.CanvasTexture | null = null;
  let haloTexture: THREE.CanvasTexture | null = null;
  let curve: THREE.CatmullRomCurve3 | null = null;
  let coreGeo: THREE.TubeGeometry | null = null;
  let glowGeo: THREE.TubeGeometry | null = null;
  let coreMat: THREE.MeshBasicMaterial | null = null;
  let glowMat: THREE.MeshBasicMaterial | null = null;
  let totalCoreIndices = 0;
  let totalGlowIndices = 0;

  interface WaypointVisual {
    group: THREE.Group;
    innerRing: THREE.Mesh;
    outerRing: THREE.Mesh;
    coreMesh: THREE.Mesh;
    haloSprite: THREE.Sprite;
    worldPos: THREE.Vector3;
    t: number;
  }
  const waypoints: WaypointVisual[] = [];
  const disposableExtras: Array<{ dispose: () => void }> = [];

  const camTargetPos = new THREE.Vector3();
  const camTargetLook = new THREE.Vector3();
  const smoothCamPos = new THREE.Vector3(0, 2.2, 8);
  const smoothLookAt = new THREE.Vector3(0, 0, -10);
  const tempVec = new THREE.Vector3();

  try {
    renderer = new THREE.WebGLRenderer({
      canvas: terrainCanvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
    renderer.setClearColor(0x000000, 0);

    scene = new THREE.Scene();
    const palette = getPalette();
    fog = new THREE.FogExp2(palette.bgHex, 0.0175);
    scene.fog = fog;

    const rect = terrainCanvas.getBoundingClientRect();
    const aspect = Math.max(0.5, rect.width / Math.max(1, rect.height));
    camera = new THREE.PerspectiveCamera(48, aspect, 0.25, 160);
    renderer.setSize(Math.max(1, rect.width), Math.max(1, rect.height), false);

    // 1) Spline path winding cleanly through the valley floor across all 5 milestones
    curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(1.5, -1.5, 6),
        new THREE.Vector3(3.2, -1.3, -8),
        new THREE.Vector3(-4.2, -0.4, -22),
        new THREE.Vector3(3.6, 0.4, -38),
        new THREE.Vector3(-3.8, 0.1, -55),
        new THREE.Vector3(2.8, 0.8, -72),
        new THREE.Vector3(-1.8, 1.3, -88),
        new THREE.Vector3(0.4, 1.6, -102),
      ],
      false,
      'catmullrom',
      0.5
    );

    // Pre-sample spline points so dune terrain dips into a natural winding corridor
    const curveSamples = curve.getPoints(90);
    const getCurveMinDist = (x: number, z: number) => {
      let minD = 999;
      let splineY = -1;
      for (let i = 0; i < curveSamples.length; i++) {
        const pt = curveSamples[i];
        const d = Math.hypot(x - pt.x, z - pt.z);
        if (d < minD) {
          minD = d;
          splineY = pt.y;
        }
      }
      return { minD, splineY };
    };

    // 2) Wide dotted point-cloud terrain with organic rolling dunes
    const isCompact = window.innerWidth < 768;
    const cols = isCompact ? 54 : 96;
    const rows = isCompact ? 38 : 68;
    const totalVerts = cols * rows;
    const positions = new Float32Array(totalVerts * 3);
    const colors = new Float32Array(totalVerts * 3);

    const widthSpan = 96;
    const depthSpan = 122;

    let ptr = 0;
    for (let r = 0; r < rows; r++) {
      const zNorm = r / (rows - 1);
      const z = 12 - zNorm * depthSpan;
      for (let c = 0; c < cols; c++) {
        const xNorm = c / (cols - 1);
        const x = (xNorm - 0.5) * widthSpan;

        const { minD, splineY } = getCurveMinDist(x, z);
        const canyonFactor = smoothstep01((minD - 3.0) / 14.0);
        const duneA = Math.sin(x * 0.14 + z * 0.09) * 2.4;
        const duneB = Math.cos(x * 0.07 - z * 0.13) * 1.9;
        const ridgeLift = canyonFactor * (4.8 + duneA + duneB);
        const floorRipple = (1 - canyonFactor) * Math.sin(x * 0.3 + z * 0.25) * 0.25;
        const y = lerp(splineY - 1.1 + floorRipple, splineY - 0.8 + ridgeLift, canyonFactor);

        positions[ptr * 3] = x;
        positions[ptr * 3 + 1] = y;
        positions[ptr * 3 + 2] = z;
        ptr++;
      }
    }

    terrainGeo = new THREE.BufferGeometry();
    terrainGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    terrainGeo.setAttribute('color', new THREE.BufferAttribute(colors, 3));

    dotTexture = createRadialGlowTexture('rgba(255,255,255,1)', 'rgba(255,255,255,0.65)');
    terrainMat = new THREE.PointsMaterial({
      size: isCompact ? 0.52 : 0.44,
      map: dotTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
      sizeAttenuation: true,
    });
    terrainPoints = new THREE.Points(terrainGeo, terrainMat);
    scene.add(terrainPoints);

    // 3) Glowing tubular spline rail (core + soft outer halo drawn progressively with setDrawRange)
    coreGeo = new THREE.TubeGeometry(curve, 220, 0.11, 8, false);
    glowGeo = new THREE.TubeGeometry(curve, 220, 0.34, 8, false);
    totalCoreIndices = coreGeo.index ? coreGeo.index.count : 0;
    totalGlowIndices = glowGeo.index ? glowGeo.index.count : 0;

    coreMat = new THREE.MeshBasicMaterial({
      color: palette.accentHex,
      transparent: true,
      opacity: 0.96,
    });
    glowMat = new THREE.MeshBasicMaterial({
      color: palette.accentGlowHex,
      transparent: true,
      opacity: 0.26,
      depthWrite: false,
    });

    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    const glowMesh = new THREE.Mesh(glowGeo, glowMat);
    scene.add(glowMesh);
    scene.add(coreMesh);

    // 4) Five Milestone Waypoints (orbital rings + glowing nodes perpendicular to spline tangent)
    haloTexture = createRadialGlowTexture('rgba(255,255,255,0.95)', 'rgba(56,189,248,0.28)');
    const ringInnerGeo = new THREE.TorusGeometry(1.45, 0.028, 8, 48);
    const ringOuterGeo = new THREE.TorusGeometry(2.15, 0.018, 8, 56);
    const sphereGeo = new THREE.SphereGeometry(0.32, 16, 16);
    disposableExtras.push(ringInnerGeo, ringOuterGeo, sphereGeo);

    const zAxis = new THREE.Vector3(0, 0, 1);

    WAYPOINT_CURVE_T.forEach((t) => {
      const worldPos = curve!.getPointAt(t);
      const tangent = curve!.getTangentAt(t).normalize();

      const group = new THREE.Group();
      group.position.copy(worldPos);
      group.quaternion.setFromUnitVectors(zAxis, tangent);

      const innerMat = new THREE.MeshBasicMaterial({
        color: palette.accentHex,
        transparent: true,
        opacity: 0.72,
      });
      const outerMat = new THREE.MeshBasicMaterial({
        color: palette.accentSoftHex,
        transparent: true,
        opacity: 0.36,
      });
      const nodeMat = new THREE.MeshBasicMaterial({
        color: palette.accentHex,
        transparent: true,
        opacity: 0.95,
      });
      const spriteMat = new THREE.SpriteMaterial({
        map: haloTexture!,
        color: palette.accentHex,
        transparent: true,
        opacity: 0.55,
        depthWrite: false,
      });
      disposableExtras.push(innerMat, outerMat, nodeMat, spriteMat);

      const innerRing = new THREE.Mesh(ringInnerGeo, innerMat);
      const outerRing = new THREE.Mesh(ringOuterGeo, outerMat);
      const coreNode = new THREE.Mesh(sphereGeo, nodeMat);
      const haloSprite = new THREE.Sprite(spriteMat);
      haloSprite.scale.set(3.2, 3.2, 1);

      group.add(innerRing, outerRing, coreNode, haloSprite);
      scene!.add(group);

      waypoints.push({
        group,
        innerRing,
        outerRing,
        coreMesh: coreNode,
        haloSprite,
        worldPos,
        t,
      });
    });

    // Helper to tint terrain vertices accurately for Dark/Light themes
    const applyThemeToScene = () => {
      const pal = getPalette();
      if (fog) fog.color.setHex(pal.bgHex);
      if (coreMat) coreMat.color.setHex(pal.accentHex);
      if (glowMat) glowMat.color.setHex(pal.accentGlowHex);

      const isDark = document.documentElement.classList.contains('dark');
      if (glowMat) glowMat.opacity = isDark ? 0.28 : 0.2;
      if (terrainMat) terrainMat.opacity = isDark ? 0.76 : 0.56;

      waypoints.forEach((wp) => {
        (wp.innerRing.material as THREE.MeshBasicMaterial).color.setHex(pal.accentHex);
        (wp.outerRing.material as THREE.MeshBasicMaterial).color.setHex(pal.accentSoftHex);
        (wp.coreMesh.material as THREE.MeshBasicMaterial).color.setHex(pal.accentHex);
        (wp.haloSprite.material as THREE.SpriteMaterial).color.setHex(pal.accentHex);
      });

      if (terrainGeo) {
        const colAttr = terrainGeo.getAttribute('color') as THREE.BufferAttribute;
        const posAttr = terrainGeo.getAttribute('position') as THREE.BufferAttribute;
        for (let i = 0; i < posAttr.count; i++) {
          const x = posAttr.getX(i);
          const y = posAttr.getY(i);
          const mix = clamp01((y + 2.0) / 7.5);
          const rBase = pal.terrainPrimaryRgb[0] / 255;
          const gBase = pal.terrainPrimaryRgb[1] / 255;
          const bBase = pal.terrainPrimaryRgb[2] / 255;
          const rAcc = pal.terrainAccentRgb[0] / 255;
          const gAcc = pal.terrainAccentRgb[1] / 255;
          const bAcc = pal.terrainAccentRgb[2] / 255;

          const accentTint = Math.abs(Math.sin(x * 0.19)) * 0.35 + (1 - mix) * 0.45;
          colAttr.setXYZ(
            i,
            lerp(rBase, rAcc, accentTint * 0.65),
            lerp(gBase, gAcc, accentTint * 0.65),
            lerp(bBase, bAcc, accentTint * 0.65)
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

    // Initialize camera immediately at t=0 pose
    const p0 = curve.getPointAt(0.01);
    const l0 = curve.getPointAt(0.14);
    smoothCamPos.set(p0.x - 1.6, p0.y + 2.4, p0.z + 5.5);
    smoothLookAt.set(l0.x, l0.y + 0.5, l0.z);
    camera.position.copy(smoothCamPos);
    camera.lookAt(smoothLookAt);
  } catch {
    // WebGL unavailable -> cleanly clean up partial objects and fall back to Canvas 2D
    renderer = null;
    scene = null;
    camera = null;
  }

  /* --- Fallback 2D Terrain Drawer (used only if WebGL is unavailable) --- */
  const ctx2d = !renderer ? terrainCanvas.getContext('2d') : null;
  const drawTerrain2DFallback = (prog: number, time: number) => {
    if (!ctx2d) return;
    const rect = terrainCanvas.getBoundingClientRect();
    const w = Math.max(1, Math.floor(rect.width));
    const h = Math.max(1, Math.floor(rect.height));
    const dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    if (terrainCanvas.width !== Math.floor(w * dpr)) {
      terrainCanvas.width = Math.floor(w * dpr);
      terrainCanvas.height = Math.floor(h * dpr);
      ctx2d.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    const pal = getPalette();
    ctx2d.clearRect(0, 0, w, h);

    const project2D = (wx: number, wz: number) => {
      const camX = Math.sin(prog * Math.PI * 1.4) * 0.2;
      const wy = Math.sin(wx * 2.3 + time * 0.65 + (wz - prog) * 2.8) * 0.08;
      const depth = Math.max(0.24, wz + 0.45);
      const scale = 1.1 / depth;
      return {
        sx: w * 0.5 + (wx - camX) * w * 0.52 * scale,
        sy: h * 0.44 - (wy - 0.52) * h * 0.54 * scale,
        scale,
      };
    };

    for (let r = 0; r < 14; r++) {
      const wz = 0.2 + (r / 13) * 2.2;
      ctx2d.fillStyle = `rgba(${pal.canvasDot}, ${(0.28 * (1 - r / 15)).toFixed(3)})`;
      for (let c = 0; c < 18; c++) {
        const pt = project2D(-1.4 + (c / 17) * 2.8, wz);
        ctx2d.beginPath();
        ctx2d.arc(pt.sx, pt.sy, Math.max(0.8, pt.scale * 1.1), 0, Math.PI * 2);
        ctx2d.fill();
      }
    }

    const limit = Math.max(6, Math.round((0.18 + prog * 0.82) * 36));
    ctx2d.strokeStyle = pal.canvasAccent;
    ctx2d.lineWidth = 2;
    ctx2d.beginPath();
    for (let i = 0; i <= limit; i++) {
      const t = i / 36;
      const pt = project2D(Math.sin(t * Math.PI * 2 - prog * 1.8) * 0.28, 0.22 + t * 1.6);
      if (i === 0) ctx2d.moveTo(pt.sx, pt.sy);
      else ctx2d.lineTo(pt.sx, pt.sy);
    }
    ctx2d.stroke();
  };

  /* --- Render Frame (WebGL Scene + Floating Waypoint Labels + Shield Canvas) --- */
  const renderFrame = (dt: number) => {
    const viewRect = terrainCanvas.getBoundingClientRect();
    const viewW = Math.max(1, viewRect.width);
    const viewH = Math.max(1, viewRect.height);

    if (renderer && scene && camera && curve) {
      // Progressive glowing tubular rail draw/retract
      const railFrac = 0.12 + currentProgress * 0.84;
      if (coreGeo && totalCoreIndices) {
        coreGeo.setDrawRange(0, Math.max(24, Math.floor(railFrac * totalCoreIndices)));
      }
      if (glowGeo && totalGlowIndices) {
        glowGeo.setDrawRange(0, Math.max(24, Math.floor(railFrac * totalGlowIndices)));
      }

      // Camera flies smoothly behind the active rail front along the winding valley
      const camT = clamp01(lerp(0.015, 0.845, currentProgress));
      const lookT = clamp01(camT + 0.115);
      curve.getPointAt(camT, camTargetPos);
      curve.getPointAt(lookT, camTargetLook);

      // Gentle chapter-aware lateral sway + camera altitude (readable behind typography)
      const lateralSway = Math.cos(currentProgress * Math.PI * 2.0) * 1.9;
      camTargetPos.x += lateralSway + pointer.tiltX * 0.55;
      camTargetPos.y += 2.35 + Math.sin(currentProgress * Math.PI) * 0.7 - pointer.tiltY * 0.28;
      camTargetPos.z += 5.2;

      camTargetLook.y += 0.45 - pointer.tiltY * 0.14;
      camTargetLook.x += pointer.tiltX * 0.24;

      const camAlpha = prefersReducedMotion ? 1 : dampAlpha(7.2, dt);
      smoothCamPos.lerp(camTargetPos, camAlpha);
      smoothLookAt.lerp(camTargetLook, camAlpha);

      camera.position.copy(smoothCamPos);
      camera.lookAt(smoothLookAt);

      // Subtle atmospheric terrain wave drift
      if (terrainGeo && !prefersReducedMotion) {
        terrainPoints!.position.y = Math.sin(elapsedTime * 0.45) * 0.16;
      }

      // Animate & highlight 5 milestone waypoints + update projected HTML labels
      const labelAlpha = dampAlpha(10, dt);
      waypoints.forEach((wp, idx) => {
        const isCurrent = idx === activeChapter;
        const isReached = currentProgress >= idx / 4 - 0.05;

        if (!prefersReducedMotion) {
          wp.innerRing.rotation.z = elapsedTime * 0.35 + idx;
          wp.outerRing.rotation.z = -elapsedTime * 0.22 - idx;
        }

        const targetScale = isCurrent ? 1.24 : isReached ? 1.0 : 0.82;
        wp.group.scale.lerp(tempVec.set(targetScale, targetScale, targetScale), labelAlpha);

        (wp.innerRing.material as THREE.MeshBasicMaterial).opacity = isCurrent ? 0.95 : isReached ? 0.52 : 0.22;
        (wp.outerRing.material as THREE.MeshBasicMaterial).opacity = isCurrent ? 0.48 : isReached ? 0.26 : 0.12;
        (wp.coreMesh.material as THREE.MeshBasicMaterial).opacity = isCurrent ? 1.0 : isReached ? 0.78 : 0.35;
        (wp.haloSprite.material as THREE.SpriteMaterial).opacity = isCurrent ? 0.72 : isReached ? 0.38 : 0.14;

        const labelEl = waypointLabelEls[idx];
        if (labelEl) {
          if (!isPinned) {
            labelEl.style.opacity = '0';
          } else {
            tempVec.copy(wp.worldPos).add(new THREE.Vector3(0, 2.55, 0)).project(camera!);
            const sx = (tempVec.x * 0.5 + 0.5) * viewW;
            const sy = (-tempVec.y * 0.5 + 0.5) * viewH;
            const inFront = tempVec.z < 1 && tempVec.z > -1;
            const distCam = camera!.position.distanceTo(wp.worldPos);
            const isSpotlightWaypoint = idx === activeChapter || idx === activeChapter + 1;
            const distFade = !isSpotlightWaypoint
              ? 0
              : distCam < 10.5 || distCam > 54
                ? 0
                : idx === activeChapter
                  ? 0.88
                  : 0.56;
            const onScreen = sx > 80 && sx < viewW - 80 && sy > 90 && sy < viewH - 92;
            const halfW = 76;
            const halfH = 18;
            let overlapsCopy = false;
            for (let k = 0; k < obstacleRects.length; k++) {
              const box = obstacleRects[k];
              if (sx + halfW > box.l && sx - halfW < box.r && sy + halfH > box.t && sy - halfH < box.b) {
                overlapsCopy = true;
                break;
              }
            }

            labelEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
            labelEl.style.opacity = inFront && onScreen && !overlapsCopy ? String(distFade) : '0';
            labelEl.classList.toggle('is-active', isCurrent);
          }
        }
      });

      renderer.render(scene, camera);
    } else {
      drawTerrain2DFallback(currentProgress, elapsedTime);
      waypointLabelEls.forEach((el) => {
        el.style.opacity = '0';
      });
    }

    shield.draw(currentProgress, elapsedTime, pointer);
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

    currentProgress += (targetProgress - currentProgress) * dampAlpha(8.0, dt);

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

  /* --- Viewport Visibility, Pointer & Resize Listeners --- */
  const observer = new IntersectionObserver(
    (entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
      if (inView) renderFrame(1 / 60);
      syncLoop();
    },
    { threshold: 0.01 }
  );

  const onPointerMove = (e: PointerEvent) => {
    const rect = stageEl.getBoundingClientRect();
    pointer.clientX = e.clientX;
    pointer.clientY = e.clientY;
    pointer.nx = ((e.clientX - rect.left) / Math.max(1, rect.width) - 0.5) * 2;
    pointer.ny = ((e.clientY - rect.top) / Math.max(1, rect.height) - 0.5) * 2;
    pointer.active = true;
  };

  const onPointerLeave = () => {
    pointer.active = false;
  };

  const onResize = () => {
    const rect = terrainCanvas.getBoundingClientRect();
    const w = Math.max(1, rect.width);
    const h = Math.max(1, rect.height);
    if (renderer && camera) {
      camera.aspect = Math.max(0.5, w / h);
      camera.updateProjectionMatrix();
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
      renderer.setSize(w, h, false);
    }
    shield.resize();
    updateObstacleRects();
    renderFrame(1 / 60);
  };

  const onVisibility = () => {
    if (!document.hidden && inView) syncLoop();
  };

  observer.observe(sectionEl);
  stageEl.addEventListener('pointermove', onPointerMove, { passive: true });
  stageEl.addEventListener('pointerleave', onPointerLeave, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  document.addEventListener('visibilitychange', onVisibility);

  updateObstacleRects();
  renderFrame(1 / 60);
  if (!prefersReducedMotion) syncLoop();

  return {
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
        shield.setPinned(pinned);
        onResize();
      } else {
        updateObstacleRects();
      }
    },
    setActiveChapter(idx: number) {
      activeChapter = Math.max(0, Math.min(4, idx));
      updateObstacleRects();
    },
    destroy() {
      destroyed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      stageEl.removeEventListener('pointermove', onPointerMove);
      stageEl.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);

      terrainGeo?.dispose();
      terrainMat?.dispose();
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
