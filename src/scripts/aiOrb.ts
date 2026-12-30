/**
 * Lightweight Canvas 2D animated spherical AI Particle Orb (`idle`, `hover`,
 * `thinking`, `generating`, `stopped`). Visually echoes the 3D particle network
 * journey without instantiating extra WebGL renderers.
 */

export type OrbState = 'idle' | 'hover' | 'thinking' | 'generating' | 'stopped';

export interface AiOrbController {
  setState: (state: OrbState) => void;
  setVisible: (visible: boolean) => void;
  dispose: () => void;
}

interface OrbDot {
  lat: number;
  lon: number;
  phase: number;
  size: number;
  isFilament: boolean;
}

export function mountAiOrb(canvas: HTMLCanvasElement, particleCount = 46): AiOrbController {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) {
    return {
      setState: () => {},
      setVisible: () => {},
      dispose: () => {},
    };
  }

  let disposed = false;
  let rafId = 0;
  let visible = true;
  let lastTime = 0;
  let angle = 0;
  let time = 0;
  let targetState: OrbState = 'idle';
  let smoothIntensity = 0;
  let smoothExpansion = 1;
  let smoothSpeed = 0.55;

  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let isDark = document.documentElement.classList.contains('dark');

  const dots: OrbDot[] = [];
  const goldenAngle = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < particleCount; i++) {
    const y = 1 - (i / Math.max(1, particleCount - 1)) * 2;
    const lat = Math.asin(Math.max(-1, Math.min(1, y)));
    const lon = goldenAngle * i;
    dots.push({
      lat,
      lon,
      phase: (i * 0.618) % (Math.PI * 2),
      size: 0.75 + ((i * 19) % 10) * 0.08,
      isFilament: i % 5 === 0,
    });
  }

  const syncSize = () => {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(20, rect.width || canvas.width || 48);
    const h = Math.max(20, rect.height || canvas.height || 48);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(w * dpr);
    canvas.height = Math.round(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { w, h };
  };

  let box = syncSize();

  const drawFrame = () => {
    const { w, h } = box;
    ctx.clearRect(0, 0, w, h);

    const cx = w * 0.5;
    const cy = h * 0.5;
    const breath = 1 + Math.sin(time * 1.9) * (0.045 + smoothIntensity * 0.04);
    const rBase = Math.min(w, h) * 0.34 * smoothExpansion * breath;

    const primaryRgb = isDark ? '56, 189, 248' : '37, 99, 235';
    const highlightRgb = isDark ? '103, 232, 249' : '147, 197, 253';

    // Subtle soft internal orb glow
    const halo = ctx.createRadialGradient(cx, cy, rBase * 0.12, cx, cy, rBase * 1.38);
    halo.addColorStop(0, `rgba(${highlightRgb}, ${(0.22 + smoothIntensity * 0.16).toFixed(2)})`);
    halo.addColorStop(0.55, `rgba(${primaryRgb}, ${(0.10 + smoothIntensity * 0.08).toFixed(2)})`);
    halo.addColorStop(1, `rgba(${primaryRgb}, 0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, rBase * 1.38, 0, Math.PI * 2);
    ctx.fill();

    // Flowing subtle equatorial & tilted orbital filaments
    ctx.lineWidth = Math.max(0.8, Math.min(w, h) * 0.022);
    for (let ring = 0; ring < 2; ring++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle * (ring === 0 ? 0.35 : -0.28) + ring * 1.05);
      ctx.scale(1, 0.38 + Math.sin(time * 1.3 + ring) * 0.08);
      ctx.strokeStyle = `rgba(${highlightRgb}, ${(0.26 + smoothIntensity * 0.24).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, 0, rBase * (0.98 + ring * 0.08), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 3D rotated Fibonacci sphere particles
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const tiltX = 0.35 + Math.sin(time * 0.7) * 0.1;
    const cosT = Math.cos(tiltX);
    const sinT = Math.sin(tiltX);

    const waveAmp = targetState === 'generating' ? 0.13 : targetState === 'thinking' ? 0.08 : 0.025;
    const inwardPull = targetState === 'thinking' ? 0.88 : 1.0;

    for (let i = 0; i < dots.length; i++) {
      const d = dots[i];
      const wave = 1 + Math.sin(time * 3.4 + d.lat * 4 + d.phase) * waveAmp;
      const rad = rBase * inwardPull * wave;

      const x0 = rad * Math.cos(d.lat) * Math.cos(d.lon);
      const y0 = rad * Math.sin(d.lat);
      const z0 = rad * Math.cos(d.lat) * Math.sin(d.lon);

      const rx = x0 * cosA + z0 * sinA;
      const rz = -x0 * sinA + z0 * cosA;
      const ry = y0 * cosT - rz * sinT;
      const zFinal = y0 * sinT + rz * cosT;

      const depth = (zFinal / Math.max(1, rBase) + 1) * 0.5; // 0 back .. 1 front
      const px = cx + rx;
      const py = cy + ry;
      const dotR = Math.max(0.7, (Math.min(w, h) * 0.025) * d.size * (0.62 + depth * 0.65));
      const alpha = Math.min(0.98, (0.28 + depth * 0.62) * (1 + smoothIntensity * 0.25));

      ctx.fillStyle = d.isFilament || depth > 0.72
        ? `rgba(${highlightRgb}, ${alpha.toFixed(2)})`
        : `rgba(${primaryRgb}, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px, py, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const tick = (now: number) => {
    if (disposed || !visible || document.hidden || reducedMotion.matches) {
      rafId = 0;
      lastTime = 0;
      return;
    }

    const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
    lastTime = now;
    time += dt;

    const desiredSpeed =
      targetState === 'thinking'
        ? 2.4
        : targetState === 'generating'
          ? 1.75
          : targetState === 'hover'
            ? 1.05
            : 0.52;
    const desiredExpand = targetState === 'hover' ? 1.12 : targetState === 'generating' ? 1.06 : 1.0;
    const desiredIntensity =
      targetState === 'idle' || targetState === 'stopped' ? 0 : targetState === 'hover' ? 0.55 : 0.95;

    const alpha = 1 - Math.exp(-7.5 * dt);
    smoothSpeed += (desiredSpeed - smoothSpeed) * alpha;
    smoothExpansion += (desiredExpand - smoothExpansion) * alpha;
    smoothIntensity += (desiredIntensity - smoothIntensity) * alpha;
    angle += dt * smoothSpeed;

    drawFrame();
    rafId = requestAnimationFrame(tick);
  };

  const syncLoop = () => {
    box = syncSize();
    drawFrame();
    if (disposed || !visible || document.hidden || reducedMotion.matches) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      return;
    }
    if (!rafId) {
      lastTime = 0;
      rafId = requestAnimationFrame(tick);
    }
  };

  const onTheme = () => {
    isDark = document.documentElement.classList.contains('dark');
    drawFrame();
  };

  const onVisibility = () => {
    if (document.hidden) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    } else {
      syncLoop();
    }
  };

  const ro = 'ResizeObserver' in window ? new ResizeObserver(() => {
    box = syncSize();
    drawFrame();
  }) : null;
  ro?.observe(canvas);

  window.addEventListener('portfolio-theme-change', onTheme);
  document.addEventListener('visibilitychange', onVisibility);
  reducedMotion.addEventListener('change', syncLoop);

  syncLoop();

  return {
    setState(next: OrbState) {
      targetState = next;
      if (reducedMotion.matches) drawFrame();
    },
    setVisible(nextVisible: boolean) {
      if (visible === nextVisible) return;
      visible = nextVisible;
      syncLoop();
    },
    dispose() {
      disposed = true;
      if (rafId) cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('portfolio-theme-change', onTheme);
      document.removeEventListener('visibilitychange', onVisibility);
      reducedMotion.removeEventListener('change', syncLoop);
    },
  };
}
