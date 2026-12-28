/**
 * Interactive Visual Controllers for #about (Standalone Halftone Visual)
 * and #network-journey (Four-Stage 3D Packet & Router Scroll Experience):
 *
 * 1) `initHalftoneShield`: Standalone interactive 3D particle portrait / MS. shield
 *    for the editorial #about section with smooth formation entrance, pointer tilt/repulsion,
 *    light/dark palette awareness, and offscreen RAF pause.
 *
 * 2) `initJourneyExperience`: Single Three.js WebGLRenderer + RAF loop for:
 *    - `01 — Skills`, `02 — Education`, `03 — Certificates`, `04 — Workshops & Labs`
 *    - Cyberspace internet lattice, constellation nodes, and `FogExp2`
 *    - Winding `CatmullRomCurve3` fibre-optic route & 4 faceted 3D router milestone nodes
 *    - Primary Visitor Packet ahead of camera + streaming ambient packets
 *    - Plateau-paced, zero-overlap far-to-near-to-past-camera stage transforms
 *    - Canvas 2D fallback if WebGL fails & static frame for `prefers-reduced-motion`
 */

import * as THREE from 'three';

export interface HalftoneShieldController {
  destroy: () => void;
}

export interface JourneySceneController {
  setProgress: (value: number) => void;
  setPinnedMode: (pinned: boolean) => void;
  setActiveChapter: (chapterIdx: number) => void;
  destroy: () => void;
}

export interface JourneySceneOptions {
  sectionEl: HTMLElement;
  stageEl: HTMLElement;
  terrainCanvas: HTMLCanvasElement;
  chapterPanels: HTMLElement[];
  waypointLabelEls: HTMLElement[];
  prefersReducedMotion: boolean;
}

const WAYPOINT_CURVE_T = [0.14, 0.41, 0.68, 0.95];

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
 * Logistic-power ease inside each segment so scroll slows comfortably on
 * readable milestones (~12% at 30% scroll, 50% at 50% scroll, ~88% at 70% scroll)
 * and remains strictly symmetric forward & reverse.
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
        packetCoreHex: 0xe0f2fe,
        gridLineHex: 0x1e293b,
        latticePrimaryRgb: [148, 163, 184],
        latticeAccentRgb: [56, 189, 248],
        shieldPrimary: '248, 250, 252',
        shieldAccent: '56, 189, 248',
        canvasAccent: '#38BDF8',
        canvasDot: '148, 163, 184',
      }
    : {
        bgHex: 0xf8fafc,
        chassisHex: 0xe2e8f0,
        accentHex: 0x2563eb,
        accentSoftHex: 0x0284c7,
        accentGlowHex: 0x38bdf8,
        packetCoreHex: 0x1d4ed8,
        gridLineHex: 0xcbd5e1,
        latticePrimaryRgb: [100, 116, 139],
        latticeAccentRgb: [37, 99, 235],
        shieldPrimary: '15, 23, 42',
        shieldAccent: '37, 99, 235',
        canvasAccent: '#2563EB',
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
/* Standalone Interactive MS. Halftone Shield for Editorial #about            */
/* -------------------------------------------------------------------------- */
interface ShieldParticle3D {
  bx: number;
  by: number;
  bz: number;
  sx0: number;
  sy0: number;
  sz0: number;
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

export function initHalftoneShield(
  sectionEl: HTMLElement,
  canvas: HTMLCanvasElement,
  portraitSrc: string,
  prefersReducedMotion: boolean
): HalftoneShieldController {
  const ctx = canvas.getContext('2d');
  let width = 0;
  let height = 0;
  let dpr = 1;
  let particles: ShieldParticle3D[] = [];
  let projected: ProjectedShieldDot[] = [];
  let loadedImg: HTMLImageElement | null = null;
  let destroyed = false;
  let inView = false;
  let rafId = 0;
  let lastTime = 0;
  let elapsedTime = 0;
  let settleProgress = prefersReducedMotion ? 1 : 0;

  const pointer = {
    clientX: -9999,
    clientY: -9999,
    nx: 0,
    ny: 0,
    tiltX: 0,
    tiltY: 0,
    active: false,
  };

  const sampleTo3D = (source: HTMLCanvasElement) => {
    const sCtx = source.getContext('2d');
    if (!sCtx) return;

    const sw = source.width;
    const sh = source.height;
    const data = sCtx.getImageData(0, 0, sw, sh).data;
    const next: ShieldParticle3D[] = [];

    for (let y = 0; y < sh; y++) {
      const ny = y / (sh - 1);
      const dissolveStart = 0.73;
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

        const nxUnit = x / (sw - 1);
        const isAccent = (Math.abs(nxUnit - 0.5) > 0.24 || ny > 0.56) && seed > 0.6;
        const ang = seed * Math.PI * 2;
        const rad = 0.55 + ((seed * 17) % 0.6);

        next.push({
          bx,
          by,
          bz,
          sx0: Math.cos(ang) * rad,
          sy0: Math.sin(ang) * rad,
          sz0: (seed - 0.5) * 0.9,
          baseRadius: Math.max(1.05, Math.min(3.15, lum * 2.95)) * (1 - dissolve * 0.42),
          alpha: Math.min(0.95, a * (0.4 + lum * 0.6) * (1 - dissolve * 0.84)),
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
    const isSmall = width < 380;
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
    const gw = width < 380 ? 44 : 52;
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

  const draw = () => {
    if (!ctx || !particles.length) return;
    ctx.clearRect(0, 0, width, height);

    const palette = getPalette();
    const formEase = smoothstep01(settleProgress);
    const anchorX = width * 0.5;
    const anchorY = height * 0.48;
    const unitPx = Math.min(width, height) * 0.44;

    const rotX = 0.08 + pointer.tiltY * 0.22;
    const rotY = -0.22 + pointer.tiltX * 0.28 + (prefersReducedMotion ? 0 : Math.sin(elapsedTime * 0.55) * 0.05);
    const camZ = 3.15;

    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);

    const rect = canvas.getBoundingClientRect();
    const localMX = pointer.clientX - rect.left;
    const localMY = pointer.clientY - rect.top;
    const repulseRadius = 115;
    const fov = 2.65;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const breathe = prefersReducedMotion ? 0 : Math.sin(elapsedTime * 1.45 + p.phase) * (0.012 + p.dissolve * 0.04);

      const x = lerp(p.sx0, p.bx + p.jitterX, formEase);
      const y = lerp(p.sy0, p.by + p.jitterY + breathe, formEase);
      const z = lerp(p.sz0, p.bz, formEase);

      const x1 = x * cosY + z * sinY;
      const z1 = -x * sinY + z * cosY;
      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;

      const relZ = Math.max(0.35, camZ - z2);
      const persp = fov / relZ;

      let sx = anchorX + x1 * unitPx * persp;
      let sy = anchorY + y2 * unitPx * persp;

      if (pointer.active && !prefersReducedMotion) {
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

      const depthFade = Math.max(0.3, Math.min(1.12, (persp - 0.35) * 1.15));
      const slot = projected[i];
      slot.sx = sx;
      slot.sy = sy;
      slot.zDepth = relZ;
      slot.r = Math.max(0.75, Math.min(4.2, p.baseRadius * persp * 1.05));
      slot.alpha = Math.min(0.96, p.alpha * depthFade * (0.25 + 0.75 * formEase));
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

  const tick = (now: number) => {
    if (destroyed || !inView || document.hidden || prefersReducedMotion) {
      rafId = 0;
      lastTime = 0;
      return;
    }

    const dt = lastTime ? Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000)) : 1 / 60;
    lastTime = now;
    elapsedTime += dt;
    if (settleProgress < 1) {
      settleProgress = Math.min(1, settleProgress + dt / 1.15);
    }

    const targetTiltX = pointer.active ? pointer.nx : 0;
    const targetTiltY = pointer.active ? pointer.ny : 0;
    const tiltAlpha = dampAlpha(6.5, dt);
    pointer.tiltX += (targetTiltX - pointer.tiltX) * tiltAlpha;
    pointer.tiltY += (targetTiltY - pointer.tiltY) * tiltAlpha;

    draw();
    rafId = window.requestAnimationFrame(tick);
  };

  const syncLoop = () => {
    if (destroyed || prefersReducedMotion || document.hidden) {
      draw();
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
      if (inView) draw();
      syncLoop();
    },
    { threshold: 0.05 }
  );

  const onPointerMove = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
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
    resize();
    draw();
  };

  const onThemeChange = () => draw();

  observer.observe(sectionEl);
  canvas.addEventListener('pointermove', onPointerMove, { passive: true });
  canvas.addEventListener('pointerleave', onPointerLeave, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('portfolio-theme-change', onThemeChange);
  document.addEventListener('visibilitychange', syncLoop);

  resize();
  draw();

  return {
    destroy() {
      destroyed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('portfolio-theme-change', onThemeChange);
      document.removeEventListener('visibilitychange', syncLoop);
    },
  };
}

/* -------------------------------------------------------------------------- */
/* Four-Stage 3D Network Packet Journey (Skills -> Education -> Certs -> Labs) */
/* -------------------------------------------------------------------------- */
export function initJourneyExperience(opts: JourneySceneOptions): JourneySceneController {
  const {
    sectionEl,
    stageEl,
    terrainCanvas,
    chapterPanels,
    waypointLabelEls,
    prefersReducedMotion,
  } = opts;

  const stopsCount = chapterPanels.length; // 4 stages

  let targetProgress = 0;
  let currentProgress = 0;
  let activeChapter = 0;
  let isPinned = false;
  let inView = false;
  let destroyed = false;
  let rafId = 0;
  let lastTime = 0;
  let elapsedTime = 0;

  const pointer = {
    nx: 0,
    ny: 0,
    tiltX: 0,
    tiltY: 0,
    active: false,
  };

  /* --- Three.js Cyberspace Internet Infrastructure Setup --- */
  let renderer: THREE.WebGLRenderer | null = null;
  let scene: THREE.Scene | null = null;
  let camera: THREE.PerspectiveCamera | null = null;
  let fog: THREE.FogExp2 | null = null;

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
  const smoothCamPos = new THREE.Vector3(0, 2.1, 8);
  const smoothLookAt = new THREE.Vector3(0, 0, -10);
  const tempVec = new THREE.Vector3();
  const tempTangent = new THREE.Vector3();
  const zAxis = new THREE.Vector3(0, 0, 1);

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
    fog = new THREE.FogExp2(palette.bgHex, 0.0145);
    scene.fog = fog;

    const rect = terrainCanvas.getBoundingClientRect();
    const aspect = Math.max(0.5, rect.width / Math.max(1, rect.height));
    camera = new THREE.PerspectiveCamera(48, aspect, 0.25, 175);
    renderer.setSize(Math.max(1, rect.width), Math.max(1, rect.height), false);

    // 1) Winding CatmullRomCurve3 Internet Fibre Backbone (4 balanced router spans)
    curve = new THREE.CatmullRomCurve3(
      [
        new THREE.Vector3(1.0, -1.1, 6),
        new THREE.Vector3(3.1, -0.7, -11),
        new THREE.Vector3(-4.0, 0.1, -30),
        new THREE.Vector3(3.5, 0.6, -50),
        new THREE.Vector3(-3.2, 0.8, -71),
        new THREE.Vector3(1.4, 1.2, -91),
        new THREE.Vector3(0.0, 1.5, -106),
      ],
      false,
      'catmullrom',
      0.5
    );

    // 2) Cyberspace Network Floor Lattice & Peripheral Edge Nodes
    const isCompact = window.innerWidth < 768;
    const gridCols = isCompact ? 14 : 24;
    const gridRows = isCompact ? 20 : 32;
    const spanX = 96;
    const spanZ = 128;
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

    const cloudCount = isCompact ? 200 : 440;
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
    coreGeo = new THREE.TubeGeometry(curve, 220, 0.095, 8, false);
    glowGeo = new THREE.TubeGeometry(curve, 220, 0.29, 8, false);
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

    // 4) Four 3D Router Milestones + Secondary Branch Fibres
    haloTexture = createRadialGlowTexture('rgba(255,255,255,0.95)', 'rgba(56,189,248,0.28)');

    const chassisGeo = new THREE.CylinderGeometry(0.95, 1.08, 0.28, 8);
    const chassisEdgesGeo = new THREE.EdgesGeometry(chassisGeo);
    const ringInnerGeo = new THREE.TorusGeometry(1.52, 0.026, 8, 48);
    const ringOuterGeo = new THREE.TorusGeometry(2.22, 0.017, 8, 56);
    const nodeCoreGeo = new THREE.SphereGeometry(0.32, 16, 16);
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

    // 5) Primary Visitor Packet + Ambient Luminous Streaming Packets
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
    const packetTotal = isCompact ? 10 : 18;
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
  }

  /* --- Fallback 2D Fiber Network Drawer --- */
  const ctx2d = !renderer ? terrainCanvas.getContext('2d') : null;
  const drawNetwork2DFallback = (prog: number, time: number) => {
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

  /* --- Zero-Overlap Far-to-Near-to-Past Camera Transforms for the 4 Stages --- */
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

    const stepSize = 1 / Math.max(1, stopsCount - 1); // 1/3 across 4 stages

    chapterPanels.forEach((panel, idx) => {
      const targetT = idx * stepSize;
      // Normalized stage offset: negative = ahead in horizon; 0 = settled; positive = passed camera
      const d = (pacedProg - targetT) / stepSize;
      const isLeft = idx % 2 === 0; // 01 Skills & 03 Certificates Left; 02 Education & 04 Workshops Right
      const sideSign = isLeft ? -1 : 1;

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
        // Approaches cleanly from the distant horizon router toward resting left/right column
        const u = clamp01((d + 0.50) / (0.50 - 0.05));
        const ease = smoothstep01(u);
        scale = lerp(0.50, 1.0, ease);
        txPct = -sideSign * 10.5 * (1 - ease);
        tyPx = lerp(-34, 0, ease);
        rotDeg = -sideSign * 1.25 * (1 - ease);
        opacity = clamp01(u / 0.44);
      } else {
        // Exits smoothly past the camera outward and downward before the next stage enters
        const v = clamp01((d - 0.05) / (0.44 - 0.05));
        const rush = Math.pow(v, 1.05);
        scale = lerp(1.0, 1.64, rush);
        txPct = sideSign * 6.5 * rush;
        tyPx = 50 * rush;
        rotDeg = sideSign * 1.25 * rush;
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

    if (renderer && scene && camera && curve) {
      const railFrac = 0.14 + pacedProg * 0.84;
      if (coreGeo && totalCoreIndices) {
        coreGeo.setDrawRange(0, Math.max(24, Math.floor(railFrac * totalCoreIndices)));
      }
      if (glowGeo && totalGlowIndices) {
        glowGeo.setDrawRange(0, Math.max(24, Math.floor(railFrac * totalGlowIndices)));
      }

      // Steady forward camera gliding behind our Visitor Packet along the fibre route
      const camT = clamp01(lerp(0.02, 0.83, pacedProg));
      const lookT = clamp01(camT + 0.12);
      curve.getPointAt(camT, camTargetPos);
      curve.getPointAt(lookT, camTargetLook);

      const lateralSway = Math.cos(pacedProg * Math.PI * 1.6) * 0.95;
      camTargetPos.x += lateralSway + pointer.tiltX * 0.42;
      camTargetPos.y += 2.1 + Math.sin(pacedProg * Math.PI) * 0.45 - pointer.tiltY * 0.2;
      camTargetPos.z += 5.1;

      camTargetLook.y += 0.3 - pointer.tiltY * 0.12;
      camTargetLook.x += pointer.tiltX * 0.18;

      const camAlpha = prefersReducedMotion ? 1 : dampAlpha(8.0, dt);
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

        // Subtle upcoming router waypoint pill shown ONLY during clear transit between settled stages
        const labelEl = waypointLabelEls[idx];
        if (labelEl) {
          const stepSpan = Math.max(1, stopsCount - 1);
          const dNext = (pacedProg - idx / stepSpan) * stepSpan;
          const dActive = (pacedProg - activeChapter / stepSpan) * stepSpan;
          if (!isPinned || idx !== activeChapter + 1 || dNext > -0.52 || Math.abs(dActive) < 0.24) {
            labelEl.style.opacity = '0';
          } else {
            tempVec.copy(rt.worldPos).add(new THREE.Vector3(0, 2.35, 0)).project(camera!);
            const sx = (tempVec.x * 0.5 + 0.5) * viewW;
            const sy = (-tempVec.y * 0.5 + 0.5) * viewH;
            const inFront = tempVec.z < 1 && tempVec.z > -1;
            const distCam = camera!.position.distanceTo(rt.worldPos);
            const onScreen = sx > 80 && sx < viewW - 80 && sy > 84 && sy < viewH * 0.56;
            const visible = inFront && onScreen && distCam >= 14 && distCam <= 58;
            labelEl.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%)`;
            labelEl.style.opacity = visible ? '0.68' : '0';
          }
        }
      });

      renderer.render(scene, camera);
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

  const onPointerMove = (e: PointerEvent) => {
    const rect = stageEl.getBoundingClientRect();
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
        onResize();
      }
    },
    setActiveChapter(idx: number) {
      activeChapter = Math.max(0, Math.min(Math.max(0, stopsCount - 1), idx));
    },
    destroy() {
      destroyed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      stageEl.removeEventListener('pointermove', onPointerMove);
      stageEl.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', onResize);
      document.removeEventListener('visibilitychange', onVisibility);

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
