/**
 * Signature Liquid Glass AI Particle Orb for Ask Shibili!
 * Efficient Canvas 2D renderer with spherical Fibonacci particles, flowing optical
 * filaments, holographic glass perimeter rim, pointer responsiveness, and 8 states:
 *   idle | hover | typing | thinking | generating | complete | error | stopped
 */

export type OrbState =
  | 'idle'
  | 'hover'
  | 'typing'
  | 'thinking'
  | 'generating'
  | 'complete'
  | 'error'
  | 'stopped';

export interface AiOrbController {
  setState: (state: OrbState) => void;
  triggerCompletionPulse: () => void;
  setPointerOffset: (nx: number, ny: number) => void;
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

export function mountAiOrb(canvas: HTMLCanvasElement, particleCount = 56): AiOrbController {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) {
    return {
      setState: () => {},
      triggerCompletionPulse: () => {},
      setPointerOffset: () => {},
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
  let smoothSpeed = 0.5;
  let pointerX = 0;
  let pointerY = 0;
  let targetPtrX = 0;
  let targetPtrY = 0;
  let pulseProgress = -1; // 0..1 when completion pulse plays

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
      size: 0.72 + ((i * 19) % 10) * 0.08,
      isFilament: i % 4 === 0,
    });
  }

  const syncSize = () => {
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(24, rect.width || canvas.width || 48);
    const h = Math.max(24, rect.height || canvas.height || 48);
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

    const cx = w * 0.5 + pointerX * (w * 0.03);
    const cy = h * 0.5 + pointerY * (h * 0.03);
    const breath = 1 + Math.sin(time * 1.8) * (0.038 + smoothIntensity * 0.032);
    const rBase = Math.min(w, h) * 0.345 * smoothExpansion * breath;

    const isErr = targetState === 'error';
    const primaryRgb = isErr
      ? isDark
        ? '148, 163, 184'
        : '100, 116, 139'
      : isDark
        ? '56, 189, 248'
        : '37, 99, 235';
    const highlightRgb = isErr
      ? isDark
        ? '203, 213, 225'
        : '148, 163, 184'
      : isDark
        ? '103, 232, 249'
        : '147, 197, 253';
    const indigoRgb = isDark ? '99, 102, 241' : '196, 181, 253';

    // 1. Central atmospheric luminescence inside glass sphere
    const pulseBoost = pulseProgress >= 0 ? Math.sin(pulseProgress * Math.PI) * 0.24 : 0;
    const halo = ctx.createRadialGradient(
      cx - rBase * 0.14,
      cy - rBase * 0.18,
      rBase * 0.08,
      cx,
      cy,
      rBase * 1.42
    );
    halo.addColorStop(0, `rgba(${highlightRgb}, ${Math.min(0.9, 0.28 + smoothIntensity * 0.18 + pulseBoost).toFixed(2)})`);
    halo.addColorStop(0.45, `rgba(${primaryRgb}, ${(0.12 + smoothIntensity * 0.10 + pulseBoost * 0.5).toFixed(2)})`);
    halo.addColorStop(0.76, `rgba(${indigoRgb}, ${(0.06 + smoothIntensity * 0.06).toFixed(2)})`);
    halo.addColorStop(1, `rgba(${primaryRgb}, 0)`);
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, rBase * 1.42, 0, Math.PI * 2);
    ctx.fill();

    // 2. Delicate liquid-glass shell rim & upper holographic specular crescent
    ctx.save();
    ctx.lineWidth = Math.max(0.8, rBase * 0.036);
    ctx.strokeStyle = isDark ? 'rgba(186, 230, 253, 0.24)' : 'rgba(255, 255, 255, 0.65)';
    ctx.beginPath();
    ctx.arc(cx, cy, rBase * 1.03, 0, Math.PI * 2);
    ctx.stroke();

    ctx.lineWidth = Math.max(0.7, rBase * 0.032);
    ctx.strokeStyle = isDark ? 'rgba(255, 255, 255, 0.28)' : 'rgba(255, 255, 255, 0.85)';
    ctx.beginPath();
    ctx.arc(cx, cy, rBase * 0.94, Math.PI * 1.12, Math.PI * 1.62);
    ctx.stroke();
    ctx.restore();

    // 3. Flowing internal fibre-optic filaments (3 nested tilted arcs)
    ctx.lineWidth = Math.max(0.75, Math.min(w, h) * 0.017);
    const filamentCount = w >= 42 ? 3 : 2;
    for (let ring = 0; ring < filamentCount; ring++) {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(angle * (ring % 2 === 0 ? 0.36 : -0.29) + ring * 0.95);
      ctx.scale(1, 0.36 + Math.sin(time * 1.2 + ring * 1.4) * 0.09);
      const colRgb = ring === 2 ? indigoRgb : highlightRgb;
      ctx.strokeStyle = `rgba(${colRgb}, ${(0.22 + smoothIntensity * 0.24 + pulseBoost * 0.4).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(0, 0, rBase * (0.92 + ring * 0.06), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // 4. Completion halo ring pulse synchronized with sound chime
    if (pulseProgress >= 0 && pulseProgress < 1) {
      const pRingR = rBase * (1.02 + pulseProgress * 0.48);
      const pAlpha = (1 - pulseProgress) * 0.55;
      ctx.strokeStyle = `rgba(${highlightRgb}, ${pAlpha.toFixed(2)})`;
      ctx.lineWidth = Math.max(1.0, rBase * 0.045 * (1 - pulseProgress * 0.6));
      ctx.beginPath();
      ctx.arc(cx, cy, pRingR, 0, Math.PI * 2);
      ctx.stroke();
    }

    // 5. Spherical Fibonacci particles
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const tiltX = 0.34 + Math.sin(time * 0.65) * 0.1 + pointerY * 0.24;
    const tiltY = pointerX * 0.24;
    const cosT = Math.cos(tiltX);
    const sinT = Math.sin(tiltX);

    const waveAmp =
      targetState === 'generating'
        ? 0.13
        : targetState === 'thinking'
          ? 0.075
          : targetState === 'typing'
            ? 0.045
            : 0.022;
    const inwardPull = targetState === 'thinking' ? 0.85 : 1.0;

    for (let i = 0; i < dots.length; i++) {
      const d = dots[i];
      const wave = 1 + Math.sin(time * 3.1 + d.lat * 4 + d.phase) * waveAmp;
      const rad = rBase * inwardPull * wave;

      const x0 = rad * Math.cos(d.lat) * Math.cos(d.lon + tiltY);
      const y0 = rad * Math.sin(d.lat);
      const z0 = rad * Math.cos(d.lat) * Math.sin(d.lon + tiltY);

      const rx = x0 * cosA + z0 * sinA;
      const rz = -x0 * sinA + z0 * cosA;
      const ry = y0 * cosT - rz * sinT;
      const zFinal = y0 * sinT + rz * cosT;

      const depth = (zFinal / Math.max(1, rBase) + 1) * 0.5;
      const px = cx + rx;
      const py = cy + ry;
      const dotR = Math.max(0.65, Math.min(w, h) * 0.022 * d.size * (0.58 + depth * 0.68));
      const alpha = Math.min(0.98, (0.24 + depth * 0.66) * (1 + smoothIntensity * 0.22 + pulseBoost));

      ctx.fillStyle =
        d.isFilament || depth > 0.72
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

    if (pulseProgress >= 0) {
      pulseProgress += dt * 1.9;
      if (pulseProgress >= 1) {
        pulseProgress = -1;
        if (targetState === 'complete') targetState = 'idle';
      }
    }

    const desiredSpeed =
      targetState === 'thinking'
        ? 2.35
        : targetState === 'generating'
          ? 1.72
          : targetState === 'typing'
            ? 1.15
            : targetState === 'hover'
              ? 1.05
              : targetState === 'error'
                ? 0.22
                : 0.48;
    const desiredExpand =
      targetState === 'hover'
        ? 1.11
        : targetState === 'generating'
          ? 1.06
          : targetState === 'thinking'
            ? 0.96
            : 1.0;
    const desiredIntensity =
      targetState === 'idle' || targetState === 'stopped'
        ? 0
        : targetState === 'hover' || targetState === 'typing'
          ? 0.52
          : 0.95;

    const alpha = 1 - Math.exp(-7.5 * dt);
    smoothSpeed += (desiredSpeed - smoothSpeed) * alpha;
    smoothExpansion += (desiredExpand - smoothExpansion) * alpha;
    smoothIntensity += (desiredIntensity - smoothIntensity) * alpha;
    pointerX += (targetPtrX - pointerX) * alpha;
    pointerY += (targetPtrY - pointerY) * alpha;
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

  const ro =
    'ResizeObserver' in window
      ? new ResizeObserver(() => {
          box = syncSize();
          drawFrame();
        })
      : null;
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
    triggerCompletionPulse() {
      if (reducedMotion.matches) return;
      pulseProgress = 0;
      targetState = 'complete';
    },
    setPointerOffset(nx: number, ny: number) {
      targetPtrX = Math.max(-1, Math.min(1, nx));
      targetPtrY = Math.max(-1, Math.min(1, ny));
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
