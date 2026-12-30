/**
 * Lightweight, physically grounded Ambient Mode atmospheric & surface-interaction engine.
 * Strictly isolated to Ambient Mode (`html.ambient-active`); manual Light/Dark modes do not run it.
 * Zero GPS, zero IP APIs, single shared requestAnimationFrame loop, capped particle counts.
 */

export interface AmbientPhysicsController {
  refreshEnvironment: () => void;
  dispose: () => void;
}

type SurfaceKind = 'pill' | 'circle' | 'rect';

interface TrackedSurface {
  id: string;
  el: HTMLElement;
  kind: SurfaceKind;
  left: number;
  right: number;
  top: number;
  bottom: number;
  width: number;
  height: number;
  radius: number;
  vx: number;
  vy: number;
  prevLeft: number;
  prevTop: number;
  visible: boolean;
  /** Thin snow accumulation buckets (0..maxCapPx) per surface segment */
  snowBins: Float32Array;
}

interface RainDrop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  len: number;
  alpha: number;
  width: number;
}

interface SurfaceBead {
  surfaceIndex: number;
  /** Normalized horizontal offset along surface [0..1] */
  u: number;
  radius: number;
  slideV: number;
  falling: boolean;
  x: number;
  y: number;
  vy: number;
  vx: number;
  alpha: number;
}

interface SnowFlake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  freq: number;
  alpha: number;
}

interface SnowClump {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

interface SeasonParticle {
  kind: 'petal' | 'leaf' | 'frost' | 'mote';
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  vRot: number;
  phase: number;
  hue: string;
  alpha: number;
  settledSurface: number;
  settledU: number;
  settleTimer: number;
}

interface StarDot {
  nx: number;
  ny: number;
  r: number;
  phase: number;
  speed: number;
  baseAlpha: number;
}

const SNOW_BINS = 14;

export function mountAmbientPhysics(canvas: HTMLCanvasElement): AmbientPhysicsController {
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) {
    return {
      refreshEnvironment: () => {},
      dispose: () => {},
    };
  }

  let disposed = false;
  let rafId = 0;
  let lastTime = 0;
  let frameCounter = 0;
  let width = window.innerWidth;
  let height = window.innerHeight;
  let dpr = 1;

  // Current HTML state synced from `document.documentElement`
  let isAmbientActive = false;
  let phase: 'sunrise' | 'day' | 'sunset' | 'night' = 'day';
  let weather: 'clear' | 'sunny' | 'cloudy' | 'rain' | 'snow' = 'clear';
  let season: 'spring' | 'summer' | 'autumn' | 'winter' = 'summer';

  const reducedMotionMedia = window.matchMedia('(prefers-reduced-motion: reduce)');
  let prefersReduced = reducedMotionMedia.matches;

  // Pointer state for interactive wind, snow dislodging & leaf lifting
  let pointerX = -9999;
  let pointerY = -9999;
  let pointerVx = 0;
  let pointerVy = 0;
  let pointerActive = false;
  let lastScrollY = window.scrollY;
  let scrollVelocity = 0;

  // Tracked hero UI surfaces (wordmark parts, chrome ring, parallax badges, CTA pills)
  let surfaces: TrackedSurface[] = [];
  const surfaceMap = new WeakMap<HTMLElement, TrackedSurface>();

  // Pools
  const rainDrops: RainDrop[] = [];
  const surfaceBeads: SurfaceBead[] = [];
  const snowFlakes: SnowFlake[] = [];
  const snowClumps: SnowClump[] = [];
  const seasonParticles: SeasonParticle[] = [];
  const stars: StarDot[] = [];

  for (let i = 0; i < 42; i++) {
    stars.push({
      nx: ((i * 73 + 17) % 997) / 997,
      ny: ((i * 137 + 41) % 613) / 997, // mostly upper 62% of sky
      r: 0.7 + ((i * 29) % 10) * 0.11,
      phase: (i * 1.17) % (Math.PI * 2),
      speed: 0.7 + ((i * 13) % 7) * 0.18,
      baseAlpha: 0.25 + ((i * 19) % 10) * 0.045,
    });
  }

  const getScaleFactor = () => {
    if (width < 640) return 0.56;
    if (width < 1024) return 0.78;
    return 1.0;
  };

  const discoverSurfaces = () => {
    const hero = document.getElementById('hero');
    if (!hero) {
      surfaces = [];
      return;
    }

    const candidates: Array<{ el: HTMLElement; kind: SurfaceKind; id: string }> = [];

    const chromeCanvas = document.getElementById('hero-chrome-canvas');
    const chromeFallback = document.getElementById('hero-chrome-fallback');
    if (chromeCanvas && chromeCanvas.offsetWidth > 0) {
      candidates.push({ el: chromeCanvas, kind: 'circle', id: 'chrome-o' });
    } else if (chromeFallback && chromeFallback.offsetWidth > 0) {
      candidates.push({ el: chromeFallback, kind: 'circle', id: 'chrome-o-fb' });
    }

    hero.querySelectorAll<HTMLElement>('[data-hero-word]').forEach((el, idx) => {
      if (el.offsetWidth > 0 && el.offsetHeight > 0) {
        candidates.push({ el, kind: 'rect', id: `word-${idx}` });
      }
    });

    hero.querySelectorAll<HTMLElement>('[data-parallax-item] > .hero-orbiter').forEach((el, idx) => {
      if (el.offsetWidth > 0 && el.offsetHeight > 0) {
        candidates.push({ el, kind: 'rect', id: `orbiter-${idx}` });
      }
    });

    hero.querySelectorAll<HTMLElement>('a.magnetic-pill').forEach((el, idx) => {
      if (el.offsetWidth > 0 && el.offsetHeight > 0) {
        candidates.push({ el, kind: 'pill', id: `cta-${idx}` });
      }
    });

    const nextList: TrackedSurface[] = [];
    for (const c of candidates) {
      let existing = surfaceMap.get(c.el);
      const rect = c.el.getBoundingClientRect();
      if (!existing) {
        existing = {
          id: c.id,
          el: c.el,
          kind: c.kind,
          left: rect.left,
          right: rect.right,
          top: rect.top,
          bottom: rect.bottom,
          width: rect.width,
          height: rect.height,
          radius: c.kind === 'pill' ? rect.height * 0.48 : c.kind === 'circle' ? rect.width * 0.42 : 14,
          vx: 0,
          vy: 0,
          prevLeft: rect.left,
          prevTop: rect.top,
          visible: rect.width > 4 && rect.height > 4,
          snowBins: new Float32Array(SNOW_BINS),
        };
        surfaceMap.set(c.el, existing);
      }
      nextList.push(existing);
    }
    surfaces = nextList;
  };

  const updateSurfaceBounds = (dt: number) => {
    const invDt = dt > 0.001 ? 1 / dt : 60;
    for (let i = 0; i < surfaces.length; i++) {
      const s = surfaces[i];
      const rect = s.el.getBoundingClientRect();
      const visible =
        rect.width > 4 &&
        rect.height > 4 &&
        rect.bottom > -20 &&
        rect.top < height + 20 &&
        rect.right > -20 &&
        rect.left < width + 20;

      s.visible = visible;
      if (!visible) continue;

      const rawVx = (rect.left - s.prevLeft) * invDt;
      const rawVy = (rect.top - s.prevTop) * invDt;
      s.vx = s.vx * 0.65 + rawVx * 0.35;
      s.vy = s.vy * 0.65 + rawVy * 0.35;
      s.prevLeft = rect.left;
      s.prevTop = rect.top;

      // Inset word spans slightly vertically so snow sits cleanly on top letterforms rather than font ascender padding
      const padTop = s.id.startsWith('word-') ? rect.height * 0.14 : 0;
      const padX = s.id.startsWith('word-') ? rect.width * 0.02 : 2;
      s.left = rect.left + padX;
      s.right = rect.right - padX;
      s.top = rect.top + padTop;
      s.bottom = rect.bottom;
      s.width = Math.max(8, s.right - s.left);
      s.height = Math.max(8, s.bottom - s.top);
      s.radius =
        s.kind === 'pill'
          ? s.height * 0.5
          : s.kind === 'circle'
            ? s.width * 0.42
            : Math.min(16, s.height * 0.25);
    }
  };

  /** Compute top surface Y and slope for a given surface at normalized u in [0..1] */
  const surfaceTopProfile = (s: TrackedSurface, u: number): { y: number; slope: number } => {
    const xOffset = (u - 0.5) * s.width;
    if (s.kind === 'circle') {
      const r = s.width * 0.42;
      const clampedX = Math.max(-r * 0.94, Math.min(r * 0.94, xOffset));
      const cy = (s.top + s.bottom) * 0.5;
      const dy = Math.sqrt(Math.max(0, r * r - clampedX * clampedX));
      const slope = clampedX / Math.max(6, dy);
      return { y: cy - dy + 1, slope };
    }
    if (s.kind === 'pill') {
      const r = Math.min(s.radius, s.width * 0.45);
      const innerHalf = Math.max(0, s.width * 0.5 - r);
      const absX = Math.abs(xOffset);
      if (absX <= innerHalf) {
        return { y: s.top + 0.5, slope: 0 };
      }
      const dx = Math.min(r * 0.95, absX - innerHalf);
      const dy = Math.sqrt(Math.max(0, r * r - dx * dx));
      const slope = (Math.sign(xOffset) * dx) / Math.max(5, dy);
      return { y: s.top + (r - dy) + 0.5, slope };
    }
    // Rounded orbiter / flat letterforms
    const r = s.id.startsWith('orbiter-') ? Math.min(14, s.width * 0.25) : 3;
    const innerHalf = Math.max(0, s.width * 0.5 - r);
    const absX = Math.abs(xOffset);
    if (absX <= innerHalf) {
      return { y: s.top + 0.5, slope: 0 };
    }
    const dx = Math.min(r * 0.9, absX - innerHalf);
    const dy = Math.sqrt(Math.max(0, r * r - dx * dx));
    const slope = (Math.sign(xOffset) * dx) / Math.max(4, dy);
    return { y: s.top + (r - dy) + 0.5, slope };
  };

  const syncCanvasSize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    dpr = Math.min(window.devicePixelRatio || 1, width < 768 ? 1.5 : 2);
    canvas.width = Math.max(1, Math.round(width * dpr));
    canvas.height = Math.max(1, Math.round(height * dpr));
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    discoverSurfaces();
  };

  const seedParticlePools = () => {
    const scale = getScaleFactor();
    rainDrops.length = 0;
    surfaceBeads.length = 0;
    snowFlakes.length = 0;
    snowClumps.length = 0;
    seasonParticles.length = 0;
    for (const s of surfaces) s.snowBins.fill(0);

    if (weather === 'rain') {
      const target = Math.round(64 * scale);
      for (let i = 0; i < target; i++) {
        rainDrops.push(spawnRainDrop(true));
      }
    } else if (weather === 'snow') {
      const target = Math.round(52 * scale);
      for (let i = 0; i < target; i++) {
        snowFlakes.push(spawnSnowFlake(true));
      }
    } else {
      // Clear / Sunny / Cloudy seasonal atmosphere
      if (season === 'spring') {
        const target = Math.round(16 * scale);
        const palette = ['#fbcfe8', '#f9a8d4', '#fdf2f8', '#f472b6'];
        for (let i = 0; i < target; i++) {
          seasonParticles.push(spawnSeasonParticle('petal', true, palette[i % palette.length]));
        }
      } else if (season === 'autumn') {
        const target = Math.round(18 * scale);
        const palette = ['#f59e0b', '#ea580c', '#d97706', '#b45309'];
        for (let i = 0; i < target; i++) {
          seasonParticles.push(spawnSeasonParticle('leaf', true, palette[i % palette.length]));
        }
      } else if (season === 'summer') {
        const target = Math.round(14 * scale);
        for (let i = 0; i < target; i++) {
          seasonParticles.push(spawnSeasonParticle('mote', true, '#fef08a'));
        }
      } else if (season === 'winter') {
        const target = Math.round(16 * scale);
        for (let i = 0; i < target; i++) {
          seasonParticles.push(spawnSeasonParticle('frost', true, '#e0f2fe'));
        }
      }
    }
  };

  function spawnRainDrop(randomY: boolean): RainDrop {
    const isSunsetOrDay = phase === 'day' || phase === 'sunrise' || phase === 'sunset';
    const speedBase = isSunsetOrDay ? 680 : 620;
    const speed = speedBase + Math.random() * 260;
    return {
      x: Math.random() * (width + 140) - 70,
      y: randomY ? Math.random() * height : -20 - Math.random() * 140,
      vx: 72 + Math.random() * 24,
      vy: speed,
      len: 13 + Math.random() * 15,
      alpha: phase === 'night' ? 0.28 + Math.random() * 0.22 : 0.22 + Math.random() * 0.2,
      width: 0.9 + Math.random() * 0.65,
    };
  }

  function spawnSnowFlake(randomY: boolean): SnowFlake {
    const r = 1.3 + Math.random() * 2.1;
    return {
      x: Math.random() * width,
      y: randomY ? Math.random() * height : -8 - Math.random() * 80,
      r,
      vy: 28 + r * 14 + Math.random() * 14,
      vx: (Math.random() - 0.5) * 14,
      phase: Math.random() * Math.PI * 2,
      freq: 0.9 + Math.random() * 1.1,
      alpha: 0.45 + (r / 3.4) * 0.42,
    };
  }

  function spawnSeasonParticle(
    kind: SeasonParticle['kind'],
    randomY: boolean,
    hue: string
  ): SeasonParticle {
    return {
      kind,
      x: Math.random() * (width + 60) - 30,
      y: randomY ? Math.random() * height : -15 - Math.random() * 70,
      vx: kind === 'mote' ? (Math.random() - 0.5) * 10 : 12 + Math.random() * 18,
      vy:
        kind === 'mote'
          ? -5 - Math.random() * 10
          : kind === 'frost'
            ? 14 + Math.random() * 14
            : 22 + Math.random() * 18,
      size: kind === 'leaf' ? 5.2 + Math.random() * 3.8 : kind === 'petal' ? 3.8 + Math.random() * 2.5 : 1.5 + Math.random() * 1.5,
      rot: Math.random() * Math.PI * 2,
      vRot: (Math.random() - 0.5) * 1.6,
      phase: Math.random() * Math.PI * 2,
      hue,
      alpha: kind === 'mote' ? 0.24 + Math.random() * 0.24 : 0.62 + Math.random() * 0.26,
      settledSurface: -1,
      settledU: 0.5,
      settleTimer: 0,
    };
  }

  const readEnvironmentFromDOM = () => {
    const html = document.documentElement;
    const prevKey = `${isAmbientActive}|${phase}|${weather}|${season}`;

    isAmbientActive = html.classList.contains('ambient-active');
    const p = html.getAttribute('data-ambient-phase');
    const w = html.getAttribute('data-ambient-weather');
    const s = html.getAttribute('data-ambient-season');

    phase = p === 'sunrise' || p === 'day' || p === 'sunset' || p === 'night' ? p : 'day';
    weather =
      w === 'rain' || w === 'snow' || w === 'sunny' || w === 'cloudy' || w === 'clear'
        ? w
        : 'clear';
    season = s === 'spring' || s === 'summer' || s === 'autumn' || s === 'winter' ? s : 'summer';

    const nextKey = `${isAmbientActive}|${phase}|${weather}|${season}`;

    if (!isAmbientActive) {
      stopLoop();
      ctx.clearRect(0, 0, width, height);
      canvas.style.opacity = '0';
      return;
    }

    canvas.style.opacity = '1';
    if (prevKey !== nextKey || (rainDrops.length === 0 && snowFlakes.length === 0 && seasonParticles.length === 0)) {
      discoverSurfaces();
      seedParticlePools();
    }

    if (prefersReduced) {
      stopLoop();
      drawReducedMotionSnapshot();
    } else {
      startLoop();
    }
  };

  const drawSkyAtmosphere = (t: number) => {
    // 1. Night sparse stars & subtle indirect moonlight sky wash (no visible moon disc)
    if (phase === 'night') {
      const washX = width * 0.82;
      const washY = Math.min(height * 0.14, 120);
      const washRadius = Math.max(width, height) * 0.42;
      const moonWash = ctx.createRadialGradient(washX, washY, 24, washX, washY, washRadius);
      moonWash.addColorStop(0, 'rgba(148, 197, 255, 0.10)');
      moonWash.addColorStop(0.45, 'rgba(56, 189, 248, 0.045)');
      moonWash.addColorStop(1, 'rgba(7, 12, 24, 0)');
      ctx.fillStyle = moonWash;
      ctx.fillRect(0, 0, width, height * 0.72);

      const starCount = weather === 'rain' || weather === 'cloudy' ? 16 : stars.length;
      for (let i = 0; i < starCount; i++) {
        const st = stars[i];
        const twinkle = 0.65 + 0.35 * Math.sin(t * st.speed + st.phase);
        ctx.fillStyle = `rgba(226, 232, 240, ${(st.baseAlpha * twinkle).toFixed(3)})`;
        ctx.beginPath();
        ctx.arc(st.nx * width, st.ny * height, st.r, 0, Math.PI * 2);
        ctx.fill();
      }
      return;
    }

    // 2. Sunrise / Sunset horizon reflection band (gentle atmospheric tint)
    if (phase === 'sunrise' || phase === 'sunset') {
      const gx = phase === 'sunrise' ? width * 0.22 : width * 0.78;
      const gy = Math.min(height * 0.26, 220);
      const radius = Math.max(width, height) * 0.45;
      const grad = ctx.createRadialGradient(gx, gy, 10, gx, gy, radius);
      if (phase === 'sunrise') {
        grad.addColorStop(0, 'rgba(253, 186, 116, 0.14)');
        grad.addColorStop(0.45, 'rgba(251, 146, 60, 0.05)');
        grad.addColorStop(1, 'rgba(255, 237, 213, 0)');
      } else {
        grad.addColorStop(0, 'rgba(251, 146, 60, 0.13)');
        grad.addColorStop(0.45, 'rgba(192, 132, 252, 0.06)');
        grad.addColorStop(1, 'rgba(254, 215, 170, 0)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height * 0.75);
    }

    // 3. Daytime sunny / summer moving sunlight caustic shimmer
    if ((phase === 'day' || phase === 'sunrise') && (weather === 'sunny' || weather === 'clear') && season === 'summer') {
      const sweepX = width * (0.25 + 0.5 * (0.5 + 0.5 * Math.sin(t * 0.16)));
      const sunGrad = ctx.createLinearGradient(sweepX - 240, 0, sweepX + 240, height * 0.65);
      sunGrad.addColorStop(0, 'rgba(254, 249, 195, 0)');
      sunGrad.addColorStop(0.5, 'rgba(255, 251, 235, 0.11)');
      sunGrad.addColorStop(1, 'rgba(254, 249, 195, 0)');
      ctx.fillStyle = sunGrad;
      ctx.fillRect(0, 0, width, height * 0.7);
    }
  };

  const spawnBeadOnSurface = (surfaceIndex: number, u: number, initialR: number) => {
    // Check merge with nearby bead on same surface
    for (let i = 0; i < surfaceBeads.length; i++) {
      const b = surfaceBeads[i];
      if (!b.falling && b.surfaceIndex === surfaceIndex && Math.abs(b.u - u) < 0.075) {
        b.radius = Math.min(3.6, Math.hypot(b.radius, initialR * 0.88));
        b.u = b.u * 0.65 + u * 0.35;
        return;
      }
    }
    if (surfaceBeads.length >= 38) return;
    const s = surfaces[surfaceIndex];
    if (!s) return;
    const prof = surfaceTopProfile(s, u);
    surfaceBeads.push({
      surfaceIndex,
      u,
      radius: initialR,
      slideV: 0,
      falling: false,
      x: s.left + u * s.width,
      y: prof.y,
      vy: 0,
      vx: 0,
      alpha: 0.72,
    });
  };

  const updateAndDrawRain = (dt: number, t: number) => {
    const strokeColor =
      phase === 'night'
        ? '148, 197, 255'
        : phase === 'sunset'
          ? '253, 213, 177'
          : phase === 'sunrise'
            ? '254, 215, 170'
            : '59, 130, 246';

    ctx.lineCap = 'round';
    for (let i = 0; i < rainDrops.length; i++) {
      const d = rainDrops[i];
      const windX = Math.sin(t * 0.8 + d.y * 0.004) * 14 + (pointerActive ? pointerVx * 0.04 : 0);
      const nextX = d.x + (d.vx + windX) * dt;
      const nextY = d.y + d.vy * dt;

      // Check collision against visible hero top contours
      let hit = false;
      for (let sIdx = 0; sIdx < surfaces.length; sIdx++) {
        const s = surfaces[sIdx];
        if (!s.visible || nextX < s.left || nextX > s.right) continue;
        const u = (nextX - s.left) / s.width;
        const prof = surfaceTopProfile(s, u);
        if (d.y <= prof.y + 4 && nextY >= prof.y) {
          hit = true;
          if (Math.random() < 0.42) {
            spawnBeadOnSurface(sIdx, u, 1.2 + Math.random() * 0.8);
          }
          break;
        }
      }

      if (hit || nextY > height + 30) {
        const fresh = spawnRainDrop(false);
        rainDrops[i] = fresh;
        continue;
      }

      d.x = nextX;
      d.y = nextY;

      ctx.strokeStyle = `rgba(${strokeColor}, ${d.alpha.toFixed(3)})`;
      ctx.lineWidth = d.width;
      ctx.beginPath();
      ctx.moveTo(d.x, d.y);
      ctx.lineTo(d.x - (d.vx + windX) * 0.022, d.y - d.len);
      ctx.stroke();
    }

    // Update & draw micro-droplets beading along edges, merging, sliding, and dripping
    for (let i = surfaceBeads.length - 1; i >= 0; i--) {
      const b = surfaceBeads[i];
      if (!b.falling) {
        const s = surfaces[b.surfaceIndex];
        if (!s || !s.visible) {
          surfaceBeads.splice(i, 1);
          continue;
        }
        const prof = surfaceTopProfile(s, b.u);
        // Gravity along curved edge + surface motion shedding
        const motionKick = (s.vx * 0.002 + (pointerActive && Math.hypot(b.x - pointerX, b.y - pointerY) < 42 ? pointerVx * 0.0015 : 0));
        b.slideV = b.slideV * 0.94 + (prof.slope * 0.19 * (b.radius / 2.2) - motionKick) * dt;
        b.u += b.slideV * dt * 2.2;
        b.x = s.left + b.u * s.width;
        b.y = prof.y;

        // If heavy enough or slid off rounded corner, drip vertically down from bottom edge
        if (b.radius >= 2.85 || b.u < 0.03 || b.u > 0.97) {
          b.falling = true;
          b.vx = s.vx * 0.25 + (b.u < 0.5 ? -8 : 8);
          b.vy = 25;
        }
      } else {
        b.vy += 760 * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;
        b.alpha -= dt * 0.45;
        if (b.y > height + 10 || b.alpha <= 0.03) {
          surfaceBeads.splice(i, 1);
          continue;
        }
      }

      const beadFill =
        phase === 'night'
          ? `rgba(186, 230, 253, ${(b.alpha * 0.85).toFixed(2)})`
          : `rgba(147, 197, 253, ${(b.alpha * 0.78).toFixed(2)})`;
      ctx.fillStyle = beadFill;
      ctx.beginPath();
      ctx.arc(b.x, b.y - b.radius * 0.45, b.radius, 0, Math.PI * 2);
      ctx.fill();

      // Tiny specular highlight dot inside bead
      ctx.fillStyle = `rgba(255, 255, 255, ${(b.alpha * 0.75).toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(b.x - b.radius * 0.28, b.y - b.radius * 0.72, Math.max(0.5, b.radius * 0.34), 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const spawnSnowClump = (x: number, y: number, vx: number, vy: number, r: number) => {
    if (snowClumps.length >= 44) return;
    snowClumps.push({
      x,
      y,
      vx: Math.max(-220, Math.min(220, vx)),
      vy: Math.max(-90, Math.min(180, vy)),
      r,
      alpha: 0.85,
    });
  };

  const updateAndDrawSnow = (dt: number, t: number) => {
    const isDark = phase === 'night';
    const maxCapPx = 4.4;

    // 1. Falling snowflakes
    for (let i = 0; i < snowFlakes.length; i++) {
      const f = snowFlakes[i];
      const sway = Math.sin(t * f.freq + f.phase) * 18;
      // Gentle cursor repulsion swirl
      let pushX = 0;
      let pushY = 0;
      if (pointerActive) {
        const dx = f.x - pointerX;
        const dy = f.y - pointerY;
        const dist = Math.hypot(dx, dy);
        if (dist < 78 && dist > 0.5) {
          const factor = (1 - dist / 78) * 110;
          pushX = (dx / dist) * factor + pointerVx * 0.08;
          pushY = (dy / dist) * factor * 0.5;
        }
      }

      const nextX = f.x + (f.vx + sway + pushX) * dt;
      const nextY = f.y + (f.vy + pushY) * dt;

      let landed = false;
      for (let sIdx = 0; sIdx < surfaces.length; sIdx++) {
        const s = surfaces[sIdx];
        if (!s.visible || nextX < s.left || nextX > s.right) continue;
        const u = Math.max(0, Math.min(0.999, (nextX - s.left) / s.width));
        const prof = surfaceTopProfile(s, u);
        if (f.y <= prof.y + 3 && nextY >= prof.y) {
          const bin = Math.min(SNOW_BINS - 1, Math.floor(u * SNOW_BINS));
          const maxAtAngle = maxCapPx * (Math.abs(prof.slope) > 0.5 ? 0.5 : 1.0);
          if (s.snowBins[bin] < maxAtAngle) {
            s.snowBins[bin] = Math.min(maxAtAngle, s.snowBins[bin] + 0.55 + f.r * 0.25);
          } else {
            // Slips off full cap as a tiny sliding clump
            spawnSnowClump(nextX, prof.y, prof.slope * 55 + s.vx * 0.4, 24, 1.8);
          }
          landed = true;
          break;
        }
      }

      if (landed || nextY > height + 12) {
        snowFlakes[i] = spawnSnowFlake(false);
        continue;
      }

      f.x = nextX < -10 ? width + 8 : nextX > width + 10 ? -8 : nextX;
      f.y = nextY;

      const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 1.45);
      grad.addColorStop(0, `rgba(${isDark ? '248, 250, 252' : '255, 255, 255'}, ${f.alpha.toFixed(2)})`);
      grad.addColorStop(0.65, `rgba(224, 242, 254, ${(f.alpha * 0.55).toFixed(2)})`);
      grad.addColorStop(1, 'rgba(224, 242, 254, 0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r * 1.45, 0, Math.PI * 2);
      ctx.fill();
    }

    // 2. Surface snow accumulation, natural melting, sliding & dislodging
    for (let sIdx = 0; sIdx < surfaces.length; sIdx++) {
      const s = surfaces[sIdx];
      if (!s.visible) continue;

      const speedSq = s.vx * s.vx + s.vy * s.vy;
      const shakeImpulse = speedSq > 1600 || Math.abs(scrollVelocity) > 480;

      // Diffuse neighbors & melt gently + shed on rapid motion / cursor proximity
      for (let b = 0; b < SNOW_BINS; b++) {
        let h = s.snowBins[b];
        if (h <= 0.02) {
          s.snowBins[b] = 0;
          continue;
        }

        const u = (b + 0.5) / SNOW_BINS;
        const prof = surfaceTopProfile(s, u);
        const bx = s.left + u * s.width;
        const pointerDist = pointerActive ? Math.hypot(bx - pointerX, prof.y - pointerY) : 9999;

        // Progressive realistic melting + pointer hover dislodging
        const meltRate = 0.24 + (phase === 'day' || phase === 'sunrise' ? 0.08 : 0);
        h = Math.max(0, h - meltRate * dt);

        if ((shakeImpulse || pointerDist < 54) && h > 0.6) {
          const dropAmount = Math.min(h, 1.3);
          h -= dropAmount;
          spawnSnowClump(
            bx,
            prof.y,
            s.vx * 0.75 + pointerVx * 0.14 + prof.slope * 42 + (Math.random() - 0.5) * 35,
            18 + Math.random() * 28,
            1.4 + dropAmount * 0.65
          );
        } else if (Math.abs(prof.slope) > 0.48 && h > 1.2 && Math.random() < 0.08) {
          h -= 0.75;
          spawnSnowClump(bx, prof.y, prof.slope * 48, 22, 1.6);
        }

        s.snowBins[b] = h;
      }

      // Render smooth thin contoured snow cap ribbon along top surface
      let hasSnow = false;
      for (let b = 0; b < SNOW_BINS; b++) {
        if (s.snowBins[b] > 0.12) {
          hasSnow = true;
          break;
        }
      }
      if (!hasSnow) continue;

      ctx.save();
      ctx.beginPath();
      const firstProf = surfaceTopProfile(s, 0.02);
      ctx.moveTo(s.left + s.width * 0.02, firstProf.y + 0.8);
      for (let b = 0; b < SNOW_BINS; b++) {
        const u = (b + 0.5) / SNOW_BINS;
        const prof = surfaceTopProfile(s, u);
        const cx = s.left + u * s.width;
        const cy = prof.y - s.snowBins[b];
        ctx.lineTo(cx, cy);
      }
      const lastProf = surfaceTopProfile(s, 0.98);
      ctx.lineTo(s.left + s.width * 0.98, lastProf.y + 0.8);
      for (let b = SNOW_BINS - 1; b >= 0; b--) {
        const u = (b + 0.5) / SNOW_BINS;
        const prof = surfaceTopProfile(s, u);
        ctx.lineTo(s.left + u * s.width, prof.y + 0.8);
      }
      ctx.closePath();

      ctx.fillStyle = isDark ? 'rgba(241, 245, 249, 0.88)' : 'rgba(255, 255, 255, 0.94)';
      ctx.strokeStyle = isDark ? 'rgba(186, 230, 253, 0.55)' : 'rgba(148, 163, 184, 0.45)';
      ctx.lineWidth = 0.75;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 3. Dislodged snow clumps falling with gravity & air resistance
    for (let i = snowClumps.length - 1; i >= 0; i--) {
      const c = snowClumps[i];
      c.vy += 310 * dt;
      c.vx *= Math.pow(0.28, dt);
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.alpha -= dt * 0.52;
      if (c.y > height + 10 || c.alpha <= 0.03) {
        snowClumps.splice(i, 1);
        continue;
      }
      ctx.fillStyle = `rgba(248, 250, 252, ${c.alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
    }
  };

  const updateAndDrawSeasonParticles = (dt: number, t: number) => {
    const breeze = Math.sin(t * 0.45) * 14;
    for (let i = 0; i < seasonParticles.length; i++) {
      const p = seasonParticles[i];

      if (p.settledSurface >= 0) {
        const s = surfaces[p.settledSurface];
        if (!s || !s.visible) {
          p.settledSurface = -1;
          continue;
        }
        const prof = surfaceTopProfile(s, p.settledU);
        p.x = s.left + p.settledU * s.width;
        p.y = prof.y - 1.5;
        p.settleTimer -= dt;

        const speedSq = s.vx * s.vx + s.vy * s.vy;
        const ptrDist = pointerActive ? Math.hypot(p.x - pointerX, p.y - pointerY) : 9999;
        // Lift off gracefully on breeze gust, motion, or pointer approach
        if (p.settleTimer <= 0 || speedSq > 900 || ptrDist < 68 || Math.abs(scrollVelocity) > 280) {
          p.settledSurface = -1;
          p.vy = -26 - Math.random() * 20;
          p.vx = 28 + (Math.random() - 0.5) * 35 + s.vx * 0.35;
        }
      } else {
        p.rot += p.vRot * dt;
        const sway = Math.sin(t * 1.4 + p.phase) * (p.kind === 'mote' ? 8 : 22);
        p.x += (p.vx + breeze + sway) * dt;
        p.y += p.vy * dt;

        // Autumn leaves gently settle onto top edges temporarily
        if (p.kind === 'leaf' && p.vy > 0) {
          for (let sIdx = 0; sIdx < surfaces.length; sIdx++) {
            const s = surfaces[sIdx];
            if (!s.visible || p.x < s.left + 8 || p.x > s.right - 8) continue;
            const u = (p.x - s.left) / s.width;
            const prof = surfaceTopProfile(s, u);
            if (p.y >= prof.y - 2 && p.y <= prof.y + 4 && Math.abs(prof.slope) < 0.3 && Math.random() < 0.25) {
              p.settledSurface = sIdx;
              p.settledU = u;
              p.settleTimer = 2.6 + Math.random() * 3.5;
              break;
            }
          }
        }

        if (p.kind === 'mote' && p.y < -12) {
          p.y = height + 8;
          p.x = Math.random() * width;
        } else if (p.kind !== 'mote' && p.y > height + 18) {
          p.y = -14;
          p.x = Math.random() * width;
        }
        if (p.x > width + 24) p.x = -18;
        if (p.x < -24) p.x = width + 18;
      }

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = p.alpha;
      ctx.fillStyle = p.hue;

      if (p.kind === 'petal') {
        ctx.beginPath();
        ctx.ellipse(0, 0, p.size, p.size * 0.56, 0, 0, Math.PI * 2);
        ctx.fill();
      } else if (p.kind === 'leaf') {
        ctx.beginPath();
        ctx.moveTo(-p.size, 0);
        ctx.quadraticCurveTo(0, -p.size * 0.72, p.size, 0);
        ctx.quadraticCurveTo(0, p.size * 0.72, -p.size, 0);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }
  };

  function drawReducedMotionSnapshot() {
    if (!isAmbientActive) return;
    ctx.clearRect(0, 0, width, height);
    drawSkyAtmosphere(1.0);
    // Static sample flakes/leaves/beads so reduced-motion users see the weather cue without continuous motion
    if (weather === 'snow') {
      for (let i = 0; i < Math.min(18, snowFlakes.length); i++) {
        const f = snowFlakes[i];
        ctx.fillStyle = `rgba(248, 250, 252, ${(f.alpha * 0.75).toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (weather === 'rain') {
      for (let i = 0; i < Math.min(20, rainDrops.length); i++) {
        const d = rainDrops[i];
        ctx.strokeStyle = 'rgba(147, 197, 253, 0.25)';
        ctx.lineWidth = d.width;
        ctx.beginPath();
        ctx.moveTo(d.x, d.y);
        ctx.lineTo(d.x - 1.5, d.y - d.len);
        ctx.stroke();
      }
    }
  }

  const tick = (now: number) => {
    if (disposed || !isAmbientActive || prefersReduced) {
      rafId = 0;
      return;
    }

    const dt = lastTime ? Math.min(0.05, (now - lastTime) / 1000) : 0.016;
    lastTime = now;
    const t = now * 0.001;

    frameCounter++;
    if (frameCounter % 6 === 0) {
      updateSurfaceBounds(dt * 6);
    }

    const curScrollY = window.scrollY;
    scrollVelocity = scrollVelocity * 0.75 + ((curScrollY - lastScrollY) / Math.max(0.008, dt)) * 0.25;
    lastScrollY = curScrollY;
    pointerVx *= 0.88;
    pointerVy *= 0.88;

    ctx.clearRect(0, 0, width, height);
    drawSkyAtmosphere(t);

    if (weather === 'rain') {
      updateAndDrawRain(dt, t);
    } else if (weather === 'snow') {
      updateAndDrawSnow(dt, t);
    } else {
      updateAndDrawSeasonParticles(dt, t);
    }

    rafId = requestAnimationFrame(tick);
  };

  const startLoop = () => {
    if (disposed || rafId || !isAmbientActive || prefersReduced) return;
    lastTime = 0;
    rafId = requestAnimationFrame(tick);
  };

  const stopLoop = () => {
    if (rafId) {
      cancelAnimationFrame(rafId);
      rafId = 0;
    }
  };

  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse') return;
    const nextVx = (e.clientX - pointerX) * 28;
    const nextVy = (e.clientY - pointerY) * 28;
    pointerVx = Number.isFinite(nextVx) ? Math.max(-450, Math.min(450, nextVx)) : 0;
    pointerVy = Number.isFinite(nextVy) ? Math.max(-450, Math.min(450, nextVy)) : 0;
    pointerX = e.clientX;
    pointerY = e.clientY;
    pointerActive = true;
  };

  const onPointerLeave = () => {
    pointerActive = false;
  };

  const onVisibilityChange = () => {
    if (document.hidden) stopLoop();
    else if (isAmbientActive && !prefersReduced) startLoop();
  };

  const onReducedMotionChange = (e: MediaQueryListEvent) => {
    prefersReduced = e.matches;
    readEnvironmentFromDOM();
  };

  const onThemeEvent = () => {
    readEnvironmentFromDOM();
  };

  const mo = new MutationObserver(readEnvironmentFromDOM);
  mo.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class', 'data-theme-mode', 'data-ambient-phase', 'data-ambient-weather', 'data-ambient-season'],
  });

  syncCanvasSize();
  window.addEventListener('resize', syncCanvasSize, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('mouseleave', onPointerLeave, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);
  window.addEventListener('portfolio-theme-change', onThemeEvent);
  reducedMotionMedia.addEventListener('change', onReducedMotionChange);

  readEnvironmentFromDOM();

  return {
    refreshEnvironment: readEnvironmentFromDOM,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      stopLoop();
      mo.disconnect();
      window.removeEventListener('resize', syncCanvasSize);
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('portfolio-theme-change', onThemeEvent);
      reducedMotionMedia.removeEventListener('change', onReducedMotionChange);
    },
  };
}
