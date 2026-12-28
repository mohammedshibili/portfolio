/**
 * Lightweight, offscreen-pausable HTML5 Canvas engines for the 6-chapter #about experience:
 * 1) 3D perspective dotted wireframe wave mesh + glowing progression spline
 * 2) Halftone particle canvas (samples an approved portrait asset when provided on disk,
 *    or renders a non-fictional geometric MS. shield halftone emblem otherwise) with
 *    controlled bottom-edge particle dissolve and subtle cursor displacement.
 */

export interface TerrainController {
  setProgress: (value: number) => void;
  destroy: () => void;
}

export interface PortraitController {
  setActive: (active: boolean) => void;
  destroy: () => void;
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
        accentGlow: 'rgba(77, 124, 15, 0.28)',
        portraitPrimary: '15, 23, 42',
        portraitAccent: '77, 124, 15',
      };
}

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

  const projectPoint = (nx: number, nz: number, time: number, prog: number) => {
    const depth = Math.max(0.18, nz);
    const fov = 1.05;
    const scale = fov / (depth + 0.35);

    const horizonY = height * 0.38;
    const floorSpan = height * 0.62;
    const cameraShiftX = Math.sin(prog * Math.PI * 1.4) * 0.14;

    const wave =
      Math.sin((nx * 3.8 + time * 0.65) + nz * 2.6) * 0.045 +
      Math.cos((nx * 2.1 - prog * 2.2) + nz * 4.0) * 0.035;

    const sx = width * 0.5 + (nx - cameraShiftX) * width * 0.54 * scale;
    const sy = horizonY + floorSpan * (0.28 / (depth + 0.18) - 0.18) + wave * height * scale;

    return { sx, sy, scale };
  };

  const drawFrame = () => {
    const colors = getThemeColors();
    ctx.clearRect(0, 0, width, height);

    const rows = width < 768 ? 14 : 20;
    const cols = width < 768 ? 18 : 26;

    // 1) Subtle 3D dotted wireframe wave mesh
    ctx.lineWidth = 0.7;
    for (let r = 0; r < rows; r++) {
      const nz = 0.22 + (r / (rows - 1)) * 1.35;
      const alpha = Math.max(0.03, (1 - (nz - 0.22) / 1.45) * 0.16);
      ctx.strokeStyle = `rgba(${colors.lineRgb}, ${alpha.toFixed(3)})`;
      ctx.beginPath();

      for (let c = 0; c < cols; c++) {
        const nx = -1.15 + (c / (cols - 1)) * 2.3;
        const { sx, sy } = projectPoint(nx, nz, waveTime, currentProgress);
        if (c === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();

      // Wireframe vertices as crisp halftone dots
      ctx.fillStyle = `rgba(${colors.dotRgb}, ${(alpha * 1.9).toFixed(3)})`;
      for (let c = 0; c < cols; c++) {
        const nx = -1.15 + (c / (cols - 1)) * 2.3;
        const { sx, sy, scale } = projectPoint(nx, nz, waveTime, currentProgress);
        const dotR = Math.max(0.7, Math.min(2.1, scale * 1.05));
        ctx.beginPath();
        ctx.arc(sx, sy, dotR, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2) Concentric horizon milestone ring
    const ringCenter = projectPoint(Math.sin(currentProgress * Math.PI * 1.5) * 0.22, 0.92, waveTime, currentProgress);
    const ringR = Math.min(width, height) * 0.16;
    ctx.save();
    ctx.strokeStyle = colors.accentGlow;
    ctx.lineWidth = 1.25;
    ctx.beginPath();
    ctx.arc(ringCenter.sx, ringCenter.sy - ringR * 0.45, ringR, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = 0.8;
    ctx.globalAlpha = 0.4;
    ctx.beginPath();
    ctx.arc(ringCenter.sx, ringCenter.sy - ringR * 0.45, ringR * 1.45, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();

    // 3) Glowing progression spline across the 6 chapters
    const steps = 42;
    const drawLimit = Math.max(6, Math.round((0.18 + currentProgress * 0.82) * steps));
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const buildSplinePath = () => {
      ctx.beginPath();
      for (let i = 0; i <= drawLimit; i++) {
        const t = i / steps;
        const nz = 0.22 + t * 0.95;
        const nx = Math.sin(t * Math.PI * 2.1 - currentProgress * 1.8) * 0.28 + t * 0.18 - 0.06;
        const { sx, sy } = projectPoint(nx, nz, waveTime, currentProgress);
        if (i === 0) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
    };

    // Soft outer glow
    ctx.strokeStyle = colors.accentGlow;
    ctx.lineWidth = 7;
    buildSplinePath();
    ctx.stroke();

    // Sharp core stroke
    ctx.strokeStyle = colors.accent;
    ctx.lineWidth = 2.1;
    buildSplinePath();
    ctx.stroke();

    // End tip milestone dot
    const endT = drawLimit / steps;
    const endNz = 0.22 + endT * 0.95;
    const endNx = Math.sin(endT * Math.PI * 2.1 - currentProgress * 1.8) * 0.28 + endT * 0.18 - 0.06;
    const tip = projectPoint(endNx, endNz, waveTime, currentProgress);
    ctx.fillStyle = colors.accent;
    ctx.beginPath();
    ctx.arc(tip.sx, tip.sy, 4.2, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  };

  const loop = () => {
    if (destroyed || !inView || prefersReducedMotion) {
      rafId = 0;
      return;
    }
    waveTime += 0.014;
    currentProgress += (targetProgress - currentProgress) * 0.12;
    drawFrame();
    rafId = window.requestAnimationFrame(loop);
  };

  const startLoop = () => {
    if (destroyed || prefersReducedMotion) return;
    if (!rafId && inView) {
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
    },
  };
}

interface HalftoneDot {
  ox: number;
  oy: number;
  nx: number;
  ny: number;
  radius: number;
  alpha: number;
  isAccent: boolean;
  dissolve: number;
  jitterX: number;
  jitterY: number;
  phase: number;
}

export function initAboutPortraitCanvas(
  canvas: HTMLCanvasElement,
  portraitSrc: string,
  prefersReducedMotion: boolean
): PortraitController {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return { setActive: () => {}, destroy: () => {} };
  }

  let width = 0;
  let height = 0;
  let dpr = 1;
  let dots: HalftoneDot[] = [];
  let inView = true;
  let chapterActive = true;
  let rafId = 0;
  let time = 0;
  let destroyed = false;

  const pointer = { x: -9999, y: -9999, active: false };

  const sampleCanvas = (sourceCanvas: HTMLCanvasElement, invertContrast: boolean) => {
    const sCtx = sourceCanvas.getContext('2d');
    if (!sCtx) return;

    const sw = sourceCanvas.width;
    const sh = sourceCanvas.height;
    const pixels = sCtx.getImageData(0, 0, sw, sh).data;
    const nextDots: HalftoneDot[] = [];

    const padX = width * 0.08;
    const padY = height * 0.06;
    const drawW = width - padX * 2;
    const drawH = height - padY * 2;
    const cellX = drawW / sw;
    const cellY = drawH / sh;

    for (let y = 0; y < sh; y++) {
      const ny = y / (sh - 1);
      // Controlled bottom-edge particle dissolve (starts softly around 72% height)
      const dissolveStart = 0.72;
      const dissolve = ny > dissolveStart ? Math.min(1, (ny - dissolveStart) / (1 - dissolveStart)) : 0;

      for (let x = 0; x < sw; x++) {
        const idx = (y * sw + x) * 4;
        const r = pixels[idx];
        const g = pixels[idx + 1];
        const b = pixels[idx + 2];
        const a = pixels[idx + 3] / 255;

        if (a < 0.08) continue;

        const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
        const intensity = invertContrast ? 1 - lum : lum;
        if (intensity < 0.14) continue;

        // Randomly thin out particles inside the bottom dissolve zone
        const keepSeed = Math.abs(Math.sin(x * 12.9898 + y * 78.233) * 43758.5453) % 1;
        if (dissolve > 0 && keepSeed < dissolve * 0.72) continue;

        const baseR = Math.max(0.85, Math.min(2.75, intensity * Math.min(cellX, cellY) * 0.48));
        const nx = x / (sw - 1);
        const edgeHighlight = (Math.abs(nx - 0.5) > 0.28 || ny > 0.58) && keepSeed > 0.62;

        nextDots.push({
          ox: padX + x * cellX + cellX * 0.5,
          oy: padY + y * cellY + cellY * 0.5,
          nx,
          ny,
          radius: baseR * (1 - dissolve * 0.42),
          alpha: Math.min(0.94, a * (0.38 + intensity * 0.62) * (1 - dissolve * 0.85)),
          isAccent: edgeHighlight,
          dissolve,
          jitterX: (keepSeed - 0.5) * 18 * dissolve,
          jitterY: dissolve * dissolve * 28,
          phase: keepSeed * Math.PI * 2,
        });
      }
    }

    dots = nextDots;
  };

  // Non-fictional geometric MS. shield halftone emblem fallback (used only when no approved photo file is supplied)
  const buildGeometricEmblem = () => {
    const gw = width < 400 ? 44 : 56;
    const gh = width < 400 ? 52 : 66;
    const off = document.createElement('canvas');
    off.width = gw;
    off.height = gh;
    const oCtx = off.getContext('2d');
    if (!oCtx) return;

    oCtx.clearRect(0, 0, gw, gh);

    // Subtle halftone field backdrop inside a soft oval mask
    const grad = oCtx.createRadialGradient(gw * 0.5, gh * 0.42, gw * 0.05, gw * 0.5, gh * 0.48, gw * 0.54);
    grad.addColorStop(0, 'rgba(255,255,255,0.42)');
    grad.addColorStop(0.7, 'rgba(255,255,255,0.16)');
    grad.addColorStop(1, 'rgba(255,255,255,0)');
    oCtx.fillStyle = grad;
    oCtx.fillRect(0, 0, gw, gh);

    // Shield perimeter rings
    oCtx.strokeStyle = 'rgba(255,255,255,0.92)';
    oCtx.lineWidth = 2.2;
    oCtx.beginPath();
    oCtx.moveTo(gw * 0.5, gh * 0.1);
    oCtx.lineTo(gw * 0.84, gh * 0.24);
    oCtx.quadraticCurveTo(gw * 0.84, gh * 0.64, gw * 0.5, gh * 0.86);
    oCtx.quadraticCurveTo(gw * 0.16, gh * 0.64, gw * 0.16, gh * 0.24);
    oCtx.closePath();
    oCtx.stroke();

    // Inner orbit arc
    oCtx.strokeStyle = 'rgba(255,255,255,0.58)';
    oCtx.lineWidth = 1.3;
    oCtx.beginPath();
    oCtx.arc(gw * 0.5, gh * 0.46, gw * 0.22, 0, Math.PI * 2);
    oCtx.stroke();

    // Bold architectural "MS." mark centered in the shield
    oCtx.fillStyle = 'rgba(255,255,255,0.98)';
    oCtx.font = `800 ${Math.round(gw * 0.3)}px system-ui, sans-serif`;
    oCtx.textAlign = 'center';
    oCtx.textBaseline = 'middle';
    oCtx.fillText('MS.', gw * 0.5, gh * 0.46);

    sampleCanvas(off, false);
  };

  let loadedImg: HTMLImageElement | null = null;

  const buildFromPortraitImage = (img: HTMLImageElement) => {
    const gw = width < 400 ? 48 : 60;
    const aspect = img.naturalHeight / Math.max(1, img.naturalWidth);
    const gh = Math.max(40, Math.min(76, Math.round(gw * aspect)));
    const off = document.createElement('canvas');
    off.width = gw;
    off.height = gh;
    const oCtx = off.getContext('2d');
    if (!oCtx) return;

    oCtx.drawImage(img, 0, 0, gw, gh);
    sampleCanvas(off, false);
  };

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    width = Math.max(1, Math.floor(rect.width));
    height = Math.max(1, Math.floor(rect.height));
    dpr = Math.min(window.devicePixelRatio || 1, 1.75);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    if (loadedImg && loadedImg.complete && loadedImg.naturalWidth > 0) {
      buildFromPortraitImage(loadedImg);
    } else {
      buildGeometricEmblem();
    }
  };

  const render = () => {
    const colors = getThemeColors();
    ctx.clearRect(0, 0, width, height);

    const displaceRadius = 86;

    for (let i = 0; i < dots.length; i++) {
      const p = dots[i];
      const breathe = prefersReducedMotion ? 0 : Math.sin(time * 1.4 + p.phase) * (1.1 + p.dissolve * 3.5);
      let px = p.ox + p.jitterX;
      let py = p.oy + p.jitterY + breathe;

      if (pointer.active && !prefersReducedMotion) {
        const dx = px - pointer.x;
        const dy = py - pointer.y;
        const distSq = dx * dx + dy * dy;
        if (distSq < displaceRadius * displaceRadius && distSq > 0.01) {
          const dist = Math.sqrt(distSq);
          const force = (1 - dist / displaceRadius) * 16;
          px += (dx / dist) * force;
          py += (dy / dist) * force;
        }
      }

      const rgb = p.isAccent ? colors.portraitAccent : colors.portraitPrimary;
      ctx.fillStyle = `rgba(${rgb}, ${p.alpha.toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, p.radius, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const loop = () => {
    if (destroyed || !inView || !chapterActive || prefersReducedMotion) {
      rafId = 0;
      return;
    }
    time += 0.025;
    render();
    rafId = window.requestAnimationFrame(loop);
  };

  const syncPlayback = () => {
    if (destroyed || prefersReducedMotion) {
      render();
      return;
    }
    if (inView && chapterActive && !rafId) {
      rafId = window.requestAnimationFrame(loop);
    } else if ((!inView || !chapterActive) && rafId) {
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

  const onPointerMove = (e: PointerEvent) => {
    const rect = canvas.getBoundingClientRect();
    pointer.x = e.clientX - rect.left;
    pointer.y = e.clientY - rect.top;
    pointer.active = true;
  };

  const onPointerLeave = () => {
    pointer.active = false;
  };

  const onResize = () => {
    resize();
    render();
  };

  const onTheme = () => render();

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

  canvas.addEventListener('pointermove', onPointerMove, { passive: true });
  canvas.addEventListener('pointerleave', onPointerLeave, { passive: true });
  window.addEventListener('resize', onResize, { passive: true });
  window.addEventListener('portfolio-theme-change', onTheme);

  if (!prefersReducedMotion) syncPlayback();

  return {
    setActive(active: boolean) {
      chapterActive = active;
      syncPlayback();
    },
    destroy() {
      destroyed = true;
      if (rafId) window.cancelAnimationFrame(rafId);
      observer.disconnect();
      canvas.removeEventListener('pointermove', onPointerMove);
      canvas.removeEventListener('pointerleave', onPointerLeave);
      window.removeEventListener('resize', onResize);
      window.removeEventListener('portfolio-theme-change', onTheme);
    },
  };
}
