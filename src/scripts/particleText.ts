export interface ParticleTextHandle {
  refresh: () => void;
  dispose: () => void;
}

interface Particle {
  hx: number;
  hy: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  size: number;
}

interface RGB {
  r: number;
  g: number;
  b: number;
}

function parseColor(color: string, fallback: RGB): RGB {
  const m = color.match(/rgba?\((\d+)[,\s]+(\d+)[,\s]+(\d+)/i);
  if (m) {
    return { r: Number(m[1]), g: Number(m[2]), b: Number(m[3]) };
  }
  const hex = color.trim().replace('#', '');
  if (hex.length === 6) {
    const n = Number.parseInt(hex, 16);
    if (!Number.isNaN(n)) {
      return { r: (n >> 16) & 255, g: (n >> 8) & 255, b: n & 255 };
    }
  }
  return fallback;
}

function mixRgb(a: RGB, b: RGB, t: number): string {
  const u = Math.max(0, Math.min(1, t));
  const r = Math.round(a.r + (b.r - a.r) * u);
  const g = Math.round(a.g + (b.g - a.g) * u);
  const bl = Math.round(a.b + (b.b - a.b) * u);
  return `rgb(${r}, ${g}, ${bl})`;
}

export function initParticleText(
  textEl: HTMLElement,
  opts: {
    stepPx?: number;
    radiusPx?: number;
    padPx?: number;
    accentHoverShift?: boolean;
    hitTargetEl?: HTMLElement;
  } = {}
): ParticleTextHandle {
  const noop: ParticleTextHandle = { refresh: () => {}, dispose: () => {} };

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion) {
    return noop;
  }

  const text = textEl.textContent?.replace(/\s+/g, ' ').trim() ?? '';
  if (!text) return noop;

  const pad = opts.padPx ?? 54;
  const hitEl = opts.hitTargetEl ?? textEl;
  const accentHoverShift = Boolean(opts.accentHoverShift);

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  canvas.className = 'pointer-events-none absolute left-1/2 top-1/2 max-w-none -translate-x-1/2 -translate-y-1/2';
  textEl.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return noop;
  }

  let disposed = false;
  let particles: Particle[] = [];
  let boxW = 0;
  let boxH = 0;
  let fullW = 0;
  let fullH = 0;
  let activeRadius = opts.radiusPx ?? 88;
  let baseInk: RGB = { r: 248, g: 250, b: 252 };
  let accentInk: RGB = { r: 56, g: 189, b: 248 };

  let pointerInside = false;
  let hoverMix = 0;
  let mx = -9999;
  let my = -9999;
  let pvx = 0;
  let pvy = 0;
  let lastClientX = 0;
  let lastClientY = 0;
  let hasLastPointer = false;
  let lastTickTs = 0;
  let rafId = 0;

  const syncPalette = () => {
    const isDark = document.documentElement.classList.contains('dark');
    const rootStyle = getComputedStyle(document.documentElement);
    const fgVar = rootStyle.getPropertyValue('--fg').trim();
    const accentVar = rootStyle.getPropertyValue('--accent').trim();

    baseInk = parseColor(
      fgVar || (isDark ? '#F8FAFC' : '#0F172A'),
      isDark ? { r: 248, g: 250, b: 252 } : { r: 15, g: 23, b: 42 }
    );
    accentInk = parseColor(
      accentVar || (isDark ? '#38BDF8' : '#2563EB'),
      isDark ? { r: 56, g: 189, b: 248 } : { r: 37, g: 99, b: 235 }
    );
  };

  const sampleParticles = () => {
    if (disposed) return;
    syncPalette();

    const rect = textEl.getBoundingClientRect();
    boxW = Math.round(rect.width);
    boxH = Math.round(rect.height);
    if (boxW < 8 || boxH < 8) return;

    const cs = getComputedStyle(textEl);
    const fontSize = parseFloat(cs.fontSize) || 48;
    const step = opts.stepPx ?? Math.max(fontSize < 30 ? 1.2 : 1.7, Math.min(4.4, fontSize / 28));
    activeRadius = opts.radiusPx ?? Math.round(Math.max(58, Math.min(138, boxH * 0.9)));

    fullW = boxW + pad * 2;
    fullH = boxH + pad * 2;
    const dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 2);

    canvas.width = Math.max(2, Math.round(fullW * dpr));
    canvas.height = Math.max(2, Math.round(fullH * dpr));
    canvas.style.width = `${fullW}px`;
    canvas.style.height = `${fullH}px`;

    // Sample crisp glyphs into an offscreen 1x logical-pixel buffer
    const off = document.createElement('canvas');
    off.width = fullW;
    off.height = fullH;
    const octx = off.getContext('2d');
    if (!octx) return;

    octx.clearRect(0, 0, fullW, fullH);
    octx.font = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    if ('letterSpacing' in octx && cs.letterSpacing && cs.letterSpacing !== 'normal') {
      (octx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = cs.letterSpacing;
    }
    octx.fillStyle = '#000';
    octx.textAlign = 'center';
    octx.textBaseline = 'alphabetic';

    const tm = octx.measureText(text);
    const ascent = tm.fontBoundingBoxAscent || fontSize * 0.78;
    const descent = tm.fontBoundingBoxDescent || fontSize * 0.22;
    const glyphBoxH = ascent + descent;
    const halfLeading = (boxH - glyphBoxH) / 2;
    const baselineY = pad + halfLeading + ascent;

    octx.fillText(text, pad + boxW / 2, baselineY);

    const img = octx.getImageData(0, 0, fullW, fullH).data;
    const nextParticles: Particle[] = [];
    const dotSize = Math.max(1.05, Math.min(3.0, step * 0.8));

    for (let y = pad - 4; y < fullH - pad + 4; y += step) {
      const sy = Math.round(y);
      if (sy < 0 || sy >= fullH) continue;
      for (let x = pad - 4; x < fullW - pad + 4; x += step) {
        const sx = Math.round(x);
        if (sx < 0 || sx >= fullW) continue;
        const alpha = img[(sy * fullW + sx) * 4 + 3];
        if (alpha > 105) {
          nextParticles.push({
            hx: x,
            hy: y,
            x,
            y,
            z: 0,
            vx: 0,
            vy: 0,
            vz: 0,
            size: dotSize * (0.86 + (alpha / 255) * 0.22),
          });
        }
      }
    }

    if (nextParticles.length === 0) return;
    particles = nextParticles;
    textEl.style.color = 'transparent';
    textEl.dataset.particleSampled = 'true';
    drawFrame(dpr);
  };

  const drawFrame = (dpr = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 2)) => {
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, fullW, fullH);

    const cx = fullW * 0.5;
    const cy = fullH * 0.5;
    const focal = 280;
    const baseBlend = accentHoverShift ? hoverMix * 0.88 : 0;
    const activeBaseRgb: RGB =
      baseBlend > 0.01
        ? {
            r: Math.round(baseInk.r + (accentInk.r - baseInk.r) * baseBlend),
            g: Math.round(baseInk.g + (accentInk.g - baseInk.g) * baseBlend),
            b: Math.round(baseInk.b + (accentInk.b - baseInk.b) * baseBlend),
          }
        : baseInk;
    const baseHoverColor = `rgb(${activeBaseRgb.r}, ${activeBaseRgb.g}, ${activeBaseRgb.b})`;

    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];
      const depthDenom = Math.max(95, focal - p.z);
      const scale = focal / depthDenom;
      const px = cx + (p.x - cx) * scale;
      const py = cy + (p.y - cy) * scale;
      const sz = p.size * scale;

      const speed = Math.hypot(p.vx, p.vy) + Math.abs(p.vz) * 0.4;
      const energy = Math.min(1, speed / 340);

      if (energy > 0.06) {
        ctx.fillStyle = mixRgb(activeBaseRgb, accentInk, energy);
        if (speed > 65) {
          ctx.strokeStyle = ctx.fillStyle;
          ctx.lineWidth = Math.max(1, sz * 0.72);
          ctx.beginPath();
          ctx.moveTo(px - p.vx * 0.016, py - p.vy * 0.016);
          ctx.lineTo(px, py);
          ctx.stroke();
        }
      } else {
        ctx.fillStyle = baseHoverColor;
      }

      if (sz < 1.65) {
        ctx.beginPath();
        ctx.arc(px, py, sz * 0.54, 0, Math.PI * 2);
        ctx.fill();
      } else {
        ctx.fillRect(px - sz * 0.5, py - sz * 0.5, sz, sz);
      }
    }
  };

  const stopLoop = () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTickTs = 0;
  };

  const stepPhysics = (now: number) => {
    if (disposed) {
      stopLoop();
      return;
    }
    if (!lastTickTs) lastTickTs = now;
    const dt = Math.min(0.036, Math.max(0.004, (now - lastTickTs) / 1000));
    lastTickTs = now;

    const targetHover = pointerInside ? 1 : 0;
    hoverMix += (targetHover - hoverMix) * (1 - Math.exp(-10 * dt));

    const rSq = activeRadius * activeRadius;
    const springK = 148;
    const springZ = 116;
    const damping = Math.exp(-8.8 * dt);

    let maxActivity = Math.abs(targetHover - hoverMix);

    for (let i = 0; i < particles.length; i += 1) {
      const p = particles[i];

      if (pointerInside) {
        const dx = p.x - mx;
        const dy = p.y - my;
        const distSq = dx * dx + dy * dy;
        if (distSq < rSq && distSq > 0.01) {
          const dist = Math.sqrt(distSq);
          const falloff = 1 - dist / activeRadius;
          const strength = falloff * falloff;
          const push = (820 + Math.min(420, Math.hypot(pvx, pvy) * 0.42)) * strength * dt;
          p.vx += (dx / dist) * push + pvx * 0.065 * strength;
          p.vy += (dy / dist) * push + pvy * 0.065 * strength;
          p.vz += 460 * strength * dt;
        }
      }

      p.vx = (p.vx + (p.hx - p.x) * springK * dt) * damping;
      p.vy = (p.vy + (p.hy - p.y) * springK * dt) * damping;
      p.vz = (p.vz + (0 - p.z) * springZ * dt) * damping;

      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;

      const activity = Math.abs(p.x - p.hx) + Math.abs(p.y - p.hy) + Math.abs(p.z) + Math.abs(p.vx) * 0.02 + Math.abs(p.vy) * 0.02;
      if (activity > maxActivity) maxActivity = activity;
    }

    pvx *= Math.exp(-16 * dt);
    pvy *= Math.exp(-16 * dt);

    drawFrame();

    if (!pointerInside && maxActivity < 0.06 && hoverMix < 0.008) {
      hoverMix = 0;
      for (let i = 0; i < particles.length; i += 1) {
        const p = particles[i];
        p.x = p.hx;
        p.y = p.hy;
        p.z = 0;
        p.vx = 0;
        p.vy = 0;
        p.vz = 0;
      }
      drawFrame();
      stopLoop();
      return;
    }

    rafId = window.requestAnimationFrame(stepPhysics);
  };

  const ensureLoop = () => {
    if (!rafId && !disposed && particles.length > 0) {
      lastTickTs = 0;
      rafId = window.requestAnimationFrame(stepPhysics);
    }
  };

  const updatePointerCoords = (e: PointerEvent) => {
    const cRect = canvas.getBoundingClientRect();
    mx = e.clientX - cRect.left;
    my = e.clientY - cRect.top;
    if (hasLastPointer) {
      pvx = Math.max(-900, Math.min(900, (e.clientX - lastClientX) * 28));
      pvy = Math.max(-900, Math.min(900, (e.clientY - lastClientY) * 28));
    }
    lastClientX = e.clientX;
    lastClientY = e.clientY;
    hasLastPointer = true;
  };

  let touchBurstTimer = 0;

  const onPointerEnter = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    pointerInside = true;
    hasLastPointer = false;
    updatePointerCoords(e);
    ensureLoop();
  };

  const onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    window.clearTimeout(touchBurstTimer);
    pointerInside = true;
    hasLastPointer = false;
    updatePointerCoords(e);
    ensureLoop();
  };

  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' && !pointerInside) return;
    pointerInside = true;
    updatePointerCoords(e);
    ensureLoop();
  };

  const onPointerUp = (e: PointerEvent) => {
    if (e.pointerType === 'mouse') return;
    window.clearTimeout(touchBurstTimer);
    touchBurstTimer = window.setTimeout(() => {
      pointerInside = false;
      hasLastPointer = false;
      ensureLoop();
    }, 320);
  };

  const onPointerLeave = () => {
    pointerInside = false;
    hasLastPointer = false;
    ensureLoop();
  };

  hitEl.addEventListener('pointerenter', onPointerEnter, { passive: true });
  hitEl.addEventListener('pointerdown', onPointerDown, { passive: true });
  hitEl.addEventListener('pointermove', onPointerMove, { passive: true });
  hitEl.addEventListener('pointerup', onPointerUp, { passive: true });
  hitEl.addEventListener('pointercancel', onPointerLeave, { passive: true });
  hitEl.addEventListener('pointerleave', onPointerLeave, { passive: true });

  const onThemeChange = () => {
    if (disposed) return;
    syncPalette();
    if (!rafId && particles.length > 0) {
      drawFrame();
    }
  };

  const mo = new MutationObserver(onThemeChange);
  mo.observe(document.documentElement, { attributes: true, attributeFilter: ['class'] });
  window.addEventListener('portfolio-theme-change', onThemeChange);

  let resizeTimer: number | undefined;
  let lastSampleWidth = 0;
  const ro =
    'ResizeObserver' in window
      ? new ResizeObserver(() => {
          const nextW = Math.round(textEl.getBoundingClientRect().width);
          if (Math.abs(nextW - lastSampleWidth) < 2) return;
          lastSampleWidth = nextW;
          if (resizeTimer) window.clearTimeout(resizeTimer);
          resizeTimer = window.setTimeout(sampleParticles, 90);
        })
      : null;
  ro?.observe(textEl);

  const boot = () => {
    if (disposed) return;
    lastSampleWidth = Math.round(textEl.getBoundingClientRect().width);
    sampleParticles();
  };

  if ('fonts' in document) {
    document.fonts.ready.then(boot);
  } else {
    boot();
  }

  return {
    refresh: sampleParticles,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      stopLoop();
      if (resizeTimer) window.clearTimeout(resizeTimer);
      window.clearTimeout(touchBurstTimer);
      hitEl.removeEventListener('pointerenter', onPointerEnter);
      hitEl.removeEventListener('pointerdown', onPointerDown);
      hitEl.removeEventListener('pointermove', onPointerMove);
      hitEl.removeEventListener('pointerup', onPointerUp);
      hitEl.removeEventListener('pointercancel', onPointerLeave);
      hitEl.removeEventListener('pointerleave', onPointerLeave);
      mo.disconnect();
      window.removeEventListener('portfolio-theme-change', onThemeChange);
      ro?.disconnect();
      textEl.style.color = '';
      delete textEl.dataset.particleSampled;
      canvas.remove();
    },
  };
}
