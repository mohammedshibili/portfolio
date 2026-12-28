/**
 * True 3D HTML5 Canvas engines for the 5-chapter #about showcase:
 * 1) `initAboutTerrainCanvas`: Perspective-projected 3D dotted wave terrain mesh + progressive
 *    glowing lime spline synchronized with continuous damped scroll progress [0..1].
 * 2) `initAboutPortraitCanvas`: True 3D (x, y, z) perspective-projected, depth-sorted halftone
 *    particle MS. shield (or approved portrait photo when supplied) with unique 3D camera/pose
 *    keyframes per chapter (01–05), controlled bottom dissolve, orbital transition & additive
 *    pointer 3D tilt + radial repulsion.
 *
 * Frame-rate-independent exponential damping, DPR capping (<= 1.75), IntersectionObserver +
 * visibilitychange offscreen pausing, and static reduced-motion fallbacks included.
 */

export interface TerrainController {
  setProgress: (value: number) => void;
  destroy: () => void;
}

export interface PortraitController {
  setProgress: (value: number) => void;
  setPinnedMode: (pinned: boolean) => void;
  destroy: () => void;
}

interface PoseKeyframe {
  rotX: number;
  rotY: number;
  rotZ: number;
  camZ: number;
  camY: number;
  spread: number;
  layerDepth: number;
  orbitMix: number;
  stageX: number; // Normalized viewport X when pinned desktop [0..1]
  stageY: number; // Normalized viewport Y when pinned desktop [0..1]
  scale: number;
  opacityScale: number;
}

const CHAPTER_POSES: PoseKeyframe[] = [
  // 01 / 05 — About me: assembled shield with elegant 3/4 perspective on right column
  {
    rotX: 0.08,
    rotY: -0.26,
    rotZ: 0.0,
    camZ: 3.15,
    camY: 0.0,
    spread: 0.0,
    layerDepth: 1.0,
    orbitMix: 0.0,
    stageX: 0.72,
    stageY: 0.49,
    scale: 1.0,
    opacityScale: 1.0,
  },
  // 02 / 05 — Skills: controlled rotation and radial 3D particle expansion
  {
    rotX: 0.16,
    rotY: 0.48,
    rotZ: -0.06,
    camZ: 3.55,
    camY: 0.04,
    spread: 0.56,
    layerDepth: 1.45,
    orbitMix: 0.12,
    stageX: 0.5,
    stageY: 0.5,
    scale: 1.06,
    opacityScale: 0.28,
  },
  // 03 / 05 — Education: elevated camera angle looking slightly downward + depth shift
  {
    rotX: 0.54,
    rotY: -0.2,
    rotZ: 0.06,
    camZ: 3.25,
    camY: -0.18,
    spread: 0.22,
    layerDepth: 1.65,
    orbitMix: 0.05,
    stageX: 0.5,
    stageY: 0.36,
    scale: 0.96,
    opacityScale: 0.3,
  },
  // 04 / 05 — Certificates: refined frontal reveal with strong Z-layered emblem depth
  {
    rotX: 0.02,
    rotY: 0.04,
    rotZ: 0.0,
    camZ: 2.98,
    camY: 0.0,
    spread: 0.08,
    layerDepth: 2.4,
    orbitMix: 0.0,
    stageX: 0.5,
    stageY: 0.44,
    scale: 0.98,
    opacityScale: 0.28,
  },
  // 05 / 05 — Workshops & Labs: dramatic controlled orbital transition peaking between 04->05, settling into clean reassembly below left copy
  {
    rotX: -0.06,
    rotY: 0.2,
    rotZ: 0.04,
    camZ: 3.12,
    camY: 0.02,
    spread: 0.04,
    layerDepth: 1.25,
    orbitMix: 0.12,
    stageX: 0.27,
    stageY: 0.75,
    scale: 0.74,
    opacityScale: 0.44,
  },
];

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function smoothstep(t: number): number {
  const c = Math.min(1, Math.max(0, t));
  return c * c * (3 - 2 * c);
}

function dampAlpha(lambda: number, dt: number): number {
  return 1 - Math.exp(-lambda * dt);
}

function getThemeColors() {
  const isDark = document.documentElement.classList.contains('dark');
  return isDark
    ? {
        dotRgb: '148, 163, 184',
        lineRgb: '148, 163, 184',
        accent: '#B8FF00',
        accentSoft: '#A3E635',
        accentGlow: 'rgba(184, 255, 0, 0.45)',
        portraitPrimary: '248, 250, 252',
        portraitAccent: '184, 255, 0',
      }
    : {
        dotRgb: '71, 85, 105',
        lineRgb: '100, 116, 139',
        accent: '#4D7C0F',
        accentSoft: '#65A30D',
        accentGlow: 'rgba(77, 124, 15, 0.26)',
        portraitPrimary: '15, 23, 42',
        portraitAccent: '77, 124, 15',
      };
}

function samplePoseAtProgress(progress: number, out: PoseKeyframe): void {
  const clamped = Math.min(1, Math.max(0, progress));
  const maxIdx = CHAPTER_POSES.length - 1;
  const scaled = clamped * maxIdx;
  const i0 = Math.min(maxIdx - 1, Math.floor(scaled));
  const i1 = Math.min(maxIdx, i0 + 1);
  const localT = scaled - i0;
  const e = smoothstep(localT);

  const a = CHAPTER_POSES[i0];
  const b = CHAPTER_POSES[i1];

  out.rotX = lerp(a.rotX, b.rotX, e);
  out.rotY = lerp(a.rotY, b.rotY, e);
  out.rotZ = lerp(a.rotZ, b.rotZ, e);
  out.camZ = lerp(a.camZ, b.camZ, e);
  out.camY = lerp(a.camY, b.camY, e);
  out.spread = lerp(a.spread, b.spread, e);
  out.layerDepth = lerp(a.layerDepth, b.layerDepth, e);
  out.stageX = lerp(a.stageX, b.stageX, e);
  out.stageY = lerp(a.stageY, b.stageY, e);
  out.scale = lerp(a.scale, b.scale, e);
  out.opacityScale = lerp(a.opacityScale, b.opacityScale, e);

  // Mid-transition orbital surge between Chapter 04 and Chapter 05 before reassembling at 05
  const baseOrbit = lerp(a.orbitMix, b.orbitMix, e);
  const finalTransitionBell = i0 === maxIdx - 1 ? Math.sin(localT * Math.PI) * 0.78 : 0;
  out.orbitMix = Math.min(0.95, baseOrbit + finalTransitionBell);
}

/* -------------------------------------------------------------------------- */
/* 1. 3D PERSPECTIVE DOTTED WAVE TERRAIN & PROGRESSIVE GLOWING SPLINE          */
/* -------------------------------------------------------------------------- */
export function initAboutTerrainCanvas(
  canvas: HTMLCanvasElement,
  prefersReducedMotion: boolean
): TerrainController {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { setProgress: () => {}, destroy: () => {} };
  }

  let width = 0;
  let height = 0;
  let dpr = 1;
  let targetProgress = 0;
  let currentProgress = 0;
  let waveTime = 0;
  let rafId = 0;
  let lastTime = 0;
  let inView = true;
  let destroyed = false;

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  // True 3D camera transform + perspective projection for terrain coordinates
  const projectTerrain = (wx: number, wz: number, time: number, prog: number) => {
    const camX = Math.sin(prog * Math.PI * 1.4) * 0.22;
    const camY = 0.56 - prog * 0.08 + Math.sin(prog * Math.PI) * 0.06;
    const camPitch = 0.22 + prog * 0.05;
    const cosP = Math.cos(camPitch);
    const sinP = Math.sin(camPitch);

    // Synchronized scrolling wave field
    const travelZ = wz - prog * 1.15;
    const wy =
      Math.sin(wx * 2.4 + time * 0.7 + travelZ * 2.8) * 0.095 +
      Math.cos(wx * 1.5 - prog * 3.1 + travelZ * 3.8) * 0.065;

    const dx = wx - camX;
    const dy = wy - camY;
    const dz = wz + 0.55;

    const ry = dy * cosP - dz * sinP;
    const rz = Math.max(0.24, dy * sinP + dz * cosP);

    const fov = 1.18;
    const persp = fov / rz;

    const sx = width * 0.5 + dx * width * 0.56 * persp;
    const sy = height * 0.44 - ry * height * 0.58 * persp;

    return { sx, sy, rz, persp };
  };

  const drawFrame = () => {
    const colors = getThemeColors();
    ctx.clearRect(0, 0, width, height);

    const isCompact = width < 768;
    const rows = isCompact ? 12 : 20;
    const cols = isCompact ? 16 : 26;

    // 1) Perspective 3D dotted wave terrain rows
    ctx.lineWidth = 0.7;
    for (let r = 0; r < rows; r++) {
      const wz = 0.15 + (r / (rows - 1)) * 2.55;
      const depthFade = Math.max(0.025, (1 - r / rows) * 0.16);
      ctx.strokeStyle = `rgba(${colors.lineRgb}, ${depthFade.toFixed(3)})`;
      ctx.beginPath();

      for (let c = 0; c < cols; c++) {
        const wx = -1.6 + (c / (cols - 1)) * 3.2;
        const { sx, sy } = projectTerrain(wx, wz, waveTime, currentProgress);
        if (c === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      ctx.fillStyle = `rgba(${colors.dotRgb}, ${Math.min(0.45, depthFade * 2.25).toFixed(3)})`;
      for (let c = 0; c < cols; c++) {
        const wx = -1.6 + (c / (cols - 1)) * 3.2;
        const { sx, sy, persp } = projectTerrain(wx, wz, waveTime, currentProgress);
        const dotR = Math.max(0.65, Math.min(2.2, persp * 1.05));
        ctx.beginPath();
        ctx.arc(sx, sy, dotR, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2) Concentric 3D horizon portal beacon
    const beaconX = Math.sin(currentProgress * Math.PI * 1.5) * 0.24;
    const beacon = projectTerrain(beaconX, 1.85, waveTime, currentProgress);
    const ringR = Math.min(width, height) * 0.14 * Math.max(0.7, Math.min(1.25, beacon.persp * 1.1));
    ctx.save();
    ctx.strokeStyle = colors.accentGlow;
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(beacon.sx, beacon.sy - ringR * 0.65, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.globalAlpha = 0.36;
    ctx.lineWidth = 0.75;
    ctx.beginPath();
    ctx.arc(beacon.sx, beacon.sy - ringR * 0.65, ringR * 1.48, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 3) Glowing lime spline winding smoothly across all 5 chapters
    const steps = 48;
    const drawLimit = Math.max(8, Math.round((0.18 + currentProgress * 0.82) * steps));
    const splinePos = (t: number) => {
      const wz = 0.18 + t * 1.75;
      const wx = Math.sin(t * Math.PI * 2.2 - currentProgress * 1.9) * 0.32 + t * 0.12 - 0.06;
      return projectTerrain(wx, wz, waveTime, currentProgress);
    };

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const tracePath = () => {
      ctx.beginPath();
      for (let i = 0; i <= drawLimit; i++) {
        const pt = splinePos(i / steps);
        if (i === 0) ctx.moveTo(pt.sx, pt.sy);
        else ctx.lineTo(pt.sx, pt.sy);
      }
    };

    ctx.strokeStyle = colors.accentGlow;
    ctx.lineWidth = 7.5;
    tracePath();
    ctx.stroke();

    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 2.2;
    tracePath();
    ctx.stroke();

    // Milestone nodes along the spline for chapters 01..05
    for (let m = 0; m < 5; m++) {
      const mt = (m / 4) * (drawLimit / steps);
      const mp = splinePos(mt);
      const reached = currentProgress >= m / 4 - 0.04;
      ctx.fillStyle = reached ? colors.accent : colors.accentGlow;
      ctx.beginPath();
      ctx.arc(mp.sx, mp.sy, reached ? 3.2 : 2.1, 0, Math.PI * 2);
      ctx.fill();
    }

    const tip = splinePos(drawLimit / steps);
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.arc(tip.sx, tip.sy, 4.4, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const loop = (now: number) => {
    if (destroyed || !inView || document.hidden || prefersReducedMotion) {
      rafId = 0;
      lastTime = 0;
      return;
    }

    const dt = lastTime ? Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000)) : 1 / 60;
    lastTime = now;

    waveTime += dt * 0.9;
    currentProgress += (targetProgress - currentProgress) * dampAlpha(8.5, dt);
    drawFrame();
    rafId = window.requestAnimationFrame(loop);
  };

  const startLoop = () => {
    if (destroyed || prefersReducedMotion || document.hidden || !inView) return;
    if (!rafId) {
      lastTime = 0;
      rafId = window.requestAnimationFrame(loop);
    }
  };

  const observer = new IntersectionObserver(
    (entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
      if (inView) {
        drawFrame();
        startLoop();
      } else if (rafId) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    },
    { threshold: 0.02 }
  );

  const onVisibility = () => {
    if (!document.hidden && inView) startLoop();
  };

  resize();
  drawFrame();
  observer.observe(canvas);
  if (!prefersReducedMotion) startLoop();

  const onResize = () => {
    resize();
    drawFrame();
  };
  const onTheme = () => drawFrame();

  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('portfolio-theme-change', onTheme);
  document.addEventListener('visibilitychange', onVisibility);

  return {
    setProgress(value: number) {
      targetProgress = Math.min(1, Math.max(0, value));
      if (prefersReducedMotion) {
        currentProgress = targetProgress;
        drawFrame();
      }
    },
    destroy() {
      destroyed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      window.removeEventListener('resize', onResize);
      window.removeEventListener('portfolio-theme-change', onTheme);
      document.removeEventListener('visibilitychange', onVisibility);
    },
  };
}

/* -------------------------------------------------------------------------- */
/* 2. TRUE 3D HALFTONE PARTICLE SHIELD / PORTRAIT ENGINE                      */
/* -------------------------------------------------------------------------- */
interface Particle3D {
  bx: number;
  by: number;
  bz: number;
  nx: number;
  ny: number;
  nz: number;
  orbitAngle: number;
  orbitRadius: number;
  orbitHeight: number;
  baseRadius: number;
  alpha: number;
  isAccent: boolean;
  dissolve: number;
  jitterX: number;
  jitterY: number;
  phase: number;
}

interface ProjectedParticle {
  sx: number;
  sy: number;
  zDepth: number;
  r: number;
  alpha: number;
  isAccent: boolean;
}

export function initAboutPortraitCanvas(
  canvas: HTMLCanvasElement,
  portraitSrc: string,
  prefersReducedMotion: boolean
): PortraitController {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { setProgress: () => {}, setPinnedMode: () => {}, destroy: () => {} };
  }

  let width = 0;
  let height = 0;
  let dpr = 1;
  let isPinned = false;
  let particles: Particle3D[] = [];
  let projected: ProjectedParticle[] = [];

  let targetProgress = 0;
  let currentProgress = 0;
  let time = 0;
  let lastTime = 0;
  let rafId = 0;
  let inView = true;
  let destroyed = false;

  const pointer = {
    clientX: -9999,
    clientY: -9999,
    nx: 0,
    ny: 0,
    tiltX: 0,
    tiltY: 0,
    active: false,
  };

  const livePose: PoseKeyframe = { ...CHAPTER_POSES[0] };

  const sampleCanvasTo3D = (sourceCanvas: HTMLCanvasElement) => {
    const sCtx = sourceCanvas.getContext('2d');
    if (!sCtx) return;

    const sw = sourceCanvas.width;
    const sh = sourceCanvas.height;
    const pixels = sCtx.getImageData(0, 0, sw, sh).data;
    const nextParticles: Particle3D[] = [];

    for (let y = 0; y < sh; y++) {
      const ny = y / (sh - 1);
      const dissolveStart = 0.74;
      const dissolve = ny > dissolveStart ? Math.min(1, (ny - dissolveStart) / (1 - dissolveStart)) : 0;

      for (let x = 0; x < sw; x++) {
        const idx = (y * sw + x) * 4;
        const r = pixels[idx];
        const g = pixels[idx + 1];
        const b = pixels[idx + 2];
        const a = pixels[idx + 3] / 255;
        if (a < 0.08) continue;

        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        if (lum < 0.14) continue;

        const seed = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
        if (dissolve > 0 && seed < dissolve * 0.74) continue;

        const bx = ((x / (sw - 1)) - 0.5) * 1.65;
        const by = ((y / (sh - 1)) - 0.48) * 1.9;
        const distFromCenter = Math.hypot(bx * 0.75, by * 0.65);

        // Authentic 3D z-relief: convex curvature + foreground emboss on bright MS/shield strokes
        const radialCurve = Math.max(-0.22, (1 - distFromCenter * 1.05) * 0.28);
        const layerZ = lum > 0.78 ? 0.24 : lum > 0.45 ? 0.06 : -0.18;
        const bz = radialCurve + layerZ + (seed - 0.5) * 0.12;

        // 3D normal vector for outward expansion
        const len = Math.max(0.001, Math.hypot(bx, by, bz + 0.18));
        const nx = bx / len;
        const nyNorm = by / len;
        const nz = (bz + 0.18) / len;

        const nxUnit = x / (sw - 1);
        const isAccent = (Math.abs(nxUnit - 0.5) > 0.24 || ny > 0.56) && seed > 0.6;

        nextParticles.push({
          bx,
          by,
          bz,
          nx,
          ny: nyNorm,
          nz,
          orbitAngle: Math.atan2(by, bx) + seed * 1.6,
          orbitRadius: 0.65 + distFromCenter * 0.95,
          orbitHeight: (seed - 0.5) * 0.9,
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

    particles = nextParticles;
    projected = nextParticles.map(() => ({
      sx: 0,
      sy: 0,
      zDepth: 0,
      r: 1,
      alpha: 1,
      isAccent: false,
    }));
  };

  // Geometric MS. Shield Emblem sampler (non-fictional fallback until a portrait file is supplied)
  const buildGeometricEmblem = () => {
    const isSmall = width < 640;
    const gw = isSmall ? 40 : 48;
    const gh = isSmall ? 48 : 56;
    const off = document.createElement('canvas');
    off.width = gw;
    off.height = gh;
    const oCtx = off.getContext('2d');
    if (!oCtx) return;

    oCtx.clearRect(0, 0, gw, gh);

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

    sampleCanvasTo3D(off);
  };

  let loadedImg: HTMLImageElement | null = null;

  const buildFromPortraitImage = (img: HTMLImageElement) => {
    const gw = width < 640 ? 44 : 52;
    const aspect = img.naturalHeight / Math.max(1, img.naturalWidth);
    const gh = Math.max(38, Math.min(68, Math.round(gw * aspect)));
    const off = document.createElement('canvas');
    off.width = gw;
    off.height = gh;
    const oCtx = off.getContext('2d');
    if (!oCtx) return;

    oCtx.drawImage(img, 0, 0, gw, gh);
    sampleCanvasTo3D(off);
  };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (!particles.length) {
      if (loadedImg && loadedImg.complete && loadedImg.naturalWidth > 0) {
        buildFromPortraitImage(loadedImg);
      } else {
        buildGeometricEmblem();
      }
    }
  };

  const render = () => {
    if (!particles.length) return;
    const colors = getThemeColors();
    ctx.clearRect(0, 0, width, height);

    samplePoseAtProgress(currentProgress, livePose);

    // Stage placement & visual scale adapt smoothly between Desktop Sticky Stage vs Mobile Vertical Card
    const anchorX = isPinned ? width * livePose.stageX : width * 0.5;
    const anchorY = isPinned ? height * livePose.stageY : height * 0.48;
    const unitPx = isPinned
      ? Math.min(width * 0.16, height * 0.24) * livePose.scale
      : Math.min(width, height) * 0.43;
    const globalOpacity = isPinned ? livePose.opacityScale : 1.0;

    // Additive subtle cursor 3D tilt (never overrides scroll motion)
    const rx = livePose.rotX + pointer.tiltY * 0.22;
    const ry = livePose.rotY + pointer.tiltX * 0.28 + (prefersReducedMotion ? 0 : Math.sin(time * 0.55) * 0.05);
    const rz = livePose.rotZ;

    const cosX = Math.cos(rx);
    const sinX = Math.sin(rx);
    const cosY = Math.cos(ry);
    const sinY = Math.sin(ry);
    const cosZ = Math.cos(rz);
    const sinZ = Math.sin(rz);

    const rect = canvas.getBoundingClientRect();
    const localMouseX = pointer.clientX - rect.left;
    const localMouseY = pointer.clientY - rect.top;
    const repulseRadius = 110;
    const fov = 2.65;

    let count = 0;
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      const breathe = prefersReducedMotion ? 0 : Math.sin(time * 1.45 + p.phase) * (0.012 + p.dissolve * 0.045);

      // 3D base coordinates + spread along surface normals + layered Z relief + bottom dissolve
      let x = p.bx + p.nx * livePose.spread + p.jitterX;
      let y = p.by + p.ny * livePose.spread + p.jitterY + breathe;
      let z = p.bz * livePose.layerDepth + p.nz * livePose.spread;

      // Chapter 05 controlled 3D particle orbit blend
      if (livePose.orbitMix > 0.005) {
        const angle = p.orbitAngle + (prefersReducedMotion ? 0 : time * 0.42) + currentProgress * 3.8;
        const ox = Math.cos(angle) * p.orbitRadius;
        const oz = Math.sin(angle) * p.orbitRadius;
        const oy = p.orbitHeight + Math.sin(angle * 2 + p.phase) * 0.14;
        x = lerp(x, ox, livePose.orbitMix);
        y = lerp(y, oy, livePose.orbitMix);
        z = lerp(z, oz, livePose.orbitMix);
      }

      // Apply 3D Euler rotations (Y -> X -> Z)
      const x1 = x * cosY + z * sinY;
      const z1 = -x * sinY + z * cosY;

      const y2 = y * cosX - z1 * sinX;
      const z2 = y * sinX + z1 * cosX;

      const x3 = x1 * cosZ - y2 * sinZ;
      const y3 = x1 * sinZ + y2 * cosZ;

      const relZ = Math.max(0.35, livePose.camZ - z2);

      const persp = fov / relZ;
      let sx = anchorX + x3 * unitPx * persp;
      let sy = anchorY + (y3 - livePose.camY) * unitPx * persp;

      // Additive pointer radial repulsion in screen space
      if (pointer.active && !prefersReducedMotion) {
        const dx = sx - localMouseX;
        const dy = sy - localMouseY;
        const distSq = dx * dx + dy * dy;
        if (distSq < repulseRadius * repulseRadius && distSq > 0.01) {
          const dist = Math.sqrt(distSq);
          const force = (1 - dist / repulseRadius) * 20;
          sx += (dx / dist) * force;
          sy += (dy / dist) * force;
        }
      }

      // Depth-aware size and alpha attenuation
      const depthFade = Math.max(0.28, Math.min(1.12, (persp - 0.35) * 1.15));
      const slot = projected[count++];
      slot.sx = sx;
      slot.sy = sy;
      slot.zDepth = relZ; // smaller relZ = closer to camera
      slot.r = Math.max(0.75, Math.min(4.2, p.baseRadius * persp * 1.05));
      slot.alpha = Math.min(0.96, p.alpha * depthFade * globalOpacity);
      slot.isAccent = p.isAccent;
    }

    // In-place Painter's depth sort (back-to-front: largest zDepth drawn first, closest zDepth drawn last)
    projected.sort((a, b) => b.zDepth - a.zDepth);

    for (let i = 0; i < count; i++) {
      const pt = projected[i];
      const rgb = pt.isAccent ? colors.portraitAccent : colors.portraitPrimary;
      ctx.fillStyle = `rgba(${rgb}, ${pt.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(pt.sx, pt.sy, pt.r, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const loop = (now: number) => {
    if (destroyed || !inView || document.hidden || prefersReducedMotion) {
      rafId = 0;
      lastTime = 0;
      return;
    }

    const dt = lastTime ? Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000)) : 1 / 60;
    lastTime = now;

    time += dt * 1.25;
    currentProgress += (targetProgress - currentProgress) * dampAlpha(8.0, dt);

    const targetTiltX = pointer.active ? pointer.nx : 0;
    const targetTiltY = pointer.active ? pointer.ny : 0;
    const tiltAlpha = dampAlpha(6.5, dt);
    pointer.tiltX += (targetTiltX - pointer.tiltX) * tiltAlpha;
    pointer.tiltY += (targetTiltY - pointer.tiltY) * tiltAlpha;

    render();
    rafId = window.requestAnimationFrame(loop);
  };

  const syncPlayback = () => {
    if (destroyed || prefersReducedMotion || document.hidden) {
      render();
      return;
    }
    if (inView && !rafId) {
      lastTime = 0;
      rafId = window.requestAnimationFrame(loop);
    } else if (!inView && rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const observer = new IntersectionObserver(
    (entries) => {
      inView = entries.some((entry) => entry.isIntersecting);
      if (inView) render();
      syncPlayback();
    },
    { threshold: 0.02 }
  );

  const stageTarget = canvas.closest<HTMLElement>('.about-stage') || canvas;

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
    particles = [];
    resize();
    render();
  };

  const onTheme = () => render();
  const onVisibility = () => {
    if (!document.hidden && inView) syncPlayback();
  };

  resize();
  render();
  observer.observe(canvas);

  if (portraitSrc) {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      if (destroyed) return;
      loadedImg = img;
      buildFromPortraitImage(img);
      render();
    };
    img.src = portraitSrc;
  }

  stageTarget.addEventListener('pointermove', onPointerMove, { passive: true });
  stageTarget.addEventListener('pointerleave', onPointerLeave, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('portfolio-theme-change', onTheme);
  document.addEventListener('visibilitychange', onVisibility);

  if (!prefersReducedMotion) syncPlayback();

  return {
    setProgress(value: number) {
      targetProgress = Math.min(1, Math.max(0, value));
      if (prefersReducedMotion) {
        currentProgress = targetProgress;
        render();
      }
    },
    setPinnedMode(pinned: boolean) {
      if (isPinned !== pinned) {
        isPinned = pinned;
        particles = [];
        resize();
        render();
      }
    },
    destroy() {
      destroyed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      stageTarget.removeEventListener('pointermove', onPointerMove);
      stageTarget.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('portfolio-theme-change', onTheme);
      document.removeEventListener('visibilitychange', onVisibility);
    },
  };
}
