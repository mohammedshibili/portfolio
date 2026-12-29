import * as THREE from 'three';
import type { LensInputState } from './liquidChromeTorus';

export interface HeroTextLensOptions {
  containerEl: HTMLElement;
  leftWordEl: HTMLElement;
  rightWordEl: HTMLElement;
  heroSection?: HTMLElement | null;
}

export interface HeroTextLensHandle {
  updateLens: (state: LensInputState) => void;
  refreshTypography: () => void;
  dispose: () => void;
}

const VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  varying vec2 vScreenPx;

  void main() {
    vUv = uv;
    vec4 worldPos = modelMatrix * vec4(position, 1.0);
    // Camera uses top=0, bottom=-canvasH, so -worldPos.y equals screen-space px downward
    vScreenPx = vec2(worldPos.x, -worldPos.y);
    gl_Position = projectionMatrix * viewMatrix * worldPos;
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform sampler2D uMap;
  uniform vec2 uQuadOriginPx;
  uniform vec2 uQuadSizePx;
  uniform vec2 uMousePx;
  uniform float uRadiusPx;
  uniform float uHover;
  uniform vec2 uVelocity;
  uniform float uTime;
  uniform vec3 uAccentColor;
  uniform float uDarkMode;

  varying vec2 vUv;
  varying vec2 vScreenPx;

  float hash31(vec3 p) {
    p = fract(p * 0.1031);
    p += dot(p, p.yzx + 33.33);
    return fract((p.x + p.y) * p.z);
  }

  float noise3D(vec3 x) {
    vec3 i = floor(x);
    vec3 f = fract(x);
    f = f * f * (3.0 - 2.0 * f);
    return mix(
      mix(
        mix(hash31(i), hash31(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x),
        f.y
      ),
      mix(
        mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x),
        f.y
      ),
      f.z
    );
  }

  float bubbleHeight(vec2 screenPx, vec2 mousePx, float radiusPx, float hover, float time, vec2 velocity) {
    float d = length(screenPx - mousePx);
    float f = smoothstep(radiusPx, 0.0, d) * hover;
    if (f <= 0.0001) return 0.0;
    float dome = f * f * (3.0 - 2.0 * f);
    float n = noise3D(vec3(screenPx * 0.036, time * 2.1)) - 0.5;
    float velAmp = 0.28 + 0.72 * min(1.0, length(velocity) * 0.0018);
    float wave = sin(d * 0.19 - time * 7.2) * 0.12 * velAmp;
    return dome + f * (n * 0.18 + wave);
  }

  void main() {
    vec2 delta = vScreenPx - uMousePx;
    float dist = length(delta);
    float falloff = smoothstep(uRadiusPx, 0.0, dist) * uHover;

    if (falloff <= 0.0001) {
      vec4 crispTex = texture2D(uMap, vUv);
      if (crispTex.a <= 0.004) discard;
      gl_FragColor = crispTex;
      return;
    }

    float dome = falloff * falloff * (3.0 - 2.0 * falloff);
    vec2 dir = dist > 0.0001 ? delta / dist : vec2(0.0);
    vec2 perp = vec2(-dir.y, dir.x);

    // Optical convex magnification pulls UV sample radially inward toward cursor center
    float bulgePx = 19.0 * dome;
    float n1 = noise3D(vec3(vScreenPx * 0.036, uTime * 2.2)) - 0.5;
    float n2 = noise3D(vec3(vScreenPx * 0.048 + vec2(17.3, 9.1), -uTime * 1.8)) - 0.5;

    float velMag = length(uVelocity);
    float curlFactor = falloff * (5.5 + min(12.0, velMag * 0.015));
    vec2 rippleShift = vec2(n1, n2) * (9.5 * falloff) + uVelocity * (0.012 * falloff);

    vec2 samplePx = vScreenPx - dir * bulgePx - perp * curlFactor - rippleShift;

    // Map displaced screen pixels back into word quad UV (with Y flipped up)
    vec2 rel = samplePx - uQuadOriginPx;
    vec2 displacedUv = vec2(rel.x / uQuadSizePx.x, 1.0 - rel.y / uQuadSizePx.y);

    if (displacedUv.x < 0.0 || displacedUv.x > 1.0 || displacedUv.y < 0.0 || displacedUv.y > 1.0) {
      discard;
    }

    vec4 tex = texture2D(uMap, displacedUv);
    if (tex.a <= 0.004) discard;

    // Recompute perturbed surface normal from bubble heightfield for wet specular & Fresnel catchlight
    float eps = 2.0;
    float hC = bubbleHeight(vScreenPx, uMousePx, uRadiusPx, uHover, uTime, uVelocity);
    float hX = bubbleHeight(vScreenPx + vec2(eps, 0.0), uMousePx, uRadiusPx, uHover, uTime, uVelocity);
    float hY = bubbleHeight(vScreenPx + vec2(0.0, eps), uMousePx, uRadiusPx, uHover, uTime, uVelocity);

    vec3 N = normalize(vec3((hC - hX) * 5.2, (hY - hC) * 5.2, 1.0));
    vec3 V = vec3(0.0, 0.0, 1.0);
    vec3 L = normalize(vec3(-0.35, 0.65, 0.7));
    vec3 H = normalize(L + V);

    float spec = pow(max(0.0, dot(N, H)), 24.0) * falloff;
    float fresnel = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 1.8) * falloff;

    vec3 litRgb = tex.rgb;
    // Wet mercury rim tint + glossy highlight only along curved lens strokes
    litRgb = mix(litRgb, uAccentColor, fresnel * mix(0.68, 0.85, uDarkMode));
    litRgb += vec3(1.0) * spec * mix(0.65, 0.9, uDarkMode);

    gl_FragColor = vec4(clamp(litRgb, 0.0, 1.0), tex.a);
  }
`;

export function initHeroTextLens({
  containerEl,
  leftWordEl,
  rightWordEl,
  heroSection = null,
}: HeroTextLensOptions): HeroTextLensHandle {
  const noop: HeroTextLensHandle = {
    updateLens: () => {},
    refreshTypography: () => {},
    dispose: () => {},
  };

  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (prefersReducedMotion) {
    return noop;
  }

  const PAD = 56; // Allows wider circular convex magnification bulge cleanly without clipping

  const canvas = document.createElement('canvas');
  canvas.id = 'hero-text-lens-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.position = 'absolute';
  canvas.style.pointerEvents = 'none';
  canvas.style.zIndex = '5';
  canvas.style.left = `-${PAD}px`;
  canvas.style.top = `-${PAD}px`;
  canvas.style.width = `calc(100% + ${PAD * 2}px)`;
  canvas.style.height = `calc(100% + ${PAD * 2}px)`;
  containerEl.appendChild(canvas);

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch {
    canvas.remove();
    return noop;
  }

  if (!renderer.getContext()) {
    renderer.dispose();
    canvas.remove();
    return noop;
  }

  const getMaxDpr = () => (window.innerWidth < 768 ? 1.5 : 2);
  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, getMaxDpr()));

  const scene = new THREE.Scene();
  const camera = new THREE.OrthographicCamera(0, 100, 0, -100, -10, 10);
  camera.position.z = 5;

  const sharedUniforms = {
    uMousePx: { value: new THREE.Vector2(-9999, -9999) },
    uRadiusPx: { value: 74 },
    uHover: { value: 0 },
    uVelocity: { value: new THREE.Vector2(0, 0) },
    uTime: { value: 0 },
    uAccentColor: { value: new THREE.Color('#38bdf8') },
    uDarkMode: { value: 1 },
  };

  interface WordPlane {
    el: HTMLElement;
    mesh: THREE.Mesh;
    material: THREE.ShaderMaterial;
    texture: THREE.CanvasTexture | null;
    originPx: THREE.Vector2;
    sizePx: THREE.Vector2;
  }

  const createWordPlane = (el: HTMLElement): WordPlane => {
    const originPx = new THREE.Vector2(0, 0);
    const sizePx = new THREE.Vector2(100, 100);
    const material = new THREE.ShaderMaterial({
      vertexShader: VERTEX_SHADER,
      fragmentShader: FRAGMENT_SHADER,
      uniforms: {
        ...sharedUniforms,
        uMap: { value: null },
        uQuadOriginPx: { value: originPx },
        uQuadSizePx: { value: sizePx },
      },
      transparent: true,
      depthTest: false,
    });
    const geom = new THREE.PlaneGeometry(1, 1);
    const mesh = new THREE.Mesh(geom, material);
    scene.add(mesh);
    return { el, mesh, material, texture: null, originPx, sizePx };
  };

  const rawWordEls = Array.from(containerEl.querySelectorAll<HTMLElement>('[data-hero-word]'));
  const wordEls: HTMLElement[] = [];
  const seen = new Set<HTMLElement>();
  for (const candidate of [...rawWordEls, leftWordEl, rightWordEl]) {
    if (candidate && !seen.has(candidate)) {
      seen.add(candidate);
      wordEls.push(candidate);
    }
  }

  const planes: WordPlane[] = wordEls.map((el) => createWordPlane(el));

  let disposed = false;
  let rafId = 0;
  let inView = true;
  let lastTime = 0;
  let elapsed = 0;
  let overlayRect = canvas.getBoundingClientRect();

  const resolveDarkMode = (): boolean => {
    const html = document.documentElement;
    if (html.classList.contains('dark')) return true;
    const attr = html.getAttribute('data-theme');
    if (attr === 'dark') return true;
    if (attr === 'light') return false;
    return false;
  };

  const syncTheme = () => {
    if (disposed) return;
    const isDark = resolveDarkMode();
    sharedUniforms.uDarkMode.value = isDark ? 1.0 : 0.0;
    const rawAccent =
      getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() ||
      (isDark ? '#38bdf8' : '#2563eb');
    try {
      sharedUniforms.uAccentColor.value.set(rawAccent);
    } catch {
      sharedUniforms.uAccentColor.value.set(isDark ? '#38bdf8' : '#2563eb');
    }
  };

  const rasterizeWordPlane = (plane: WordPlane, containerRect: DOMRect, parentScale: number) => {
    const elRect = plane.el.getBoundingClientRect();
    if (elRect.width <= 1 || elRect.height <= 1) {
      plane.mesh.visible = false;
      plane.el.style.color = '';
      return;
    }
    plane.mesh.visible = true;

    const invS = 1 / Math.max(0.2, parentScale);
    const elW = elRect.width * invS;
    const elH = elRect.height * invS;

    const cs = getComputedStyle(plane.el);
    const dpr = Math.min(window.devicePixelRatio || 1, getMaxDpr());

    const quadW = elW + PAD * 2;
    const quadH = elH + PAD * 2;
    const texCanvas = document.createElement('canvas');
    texCanvas.width = Math.max(2, Math.round(quadW * dpr));
    texCanvas.height = Math.max(2, Math.round(quadH * dpr));

    const ctx = texCanvas.getContext('2d');
    if (!ctx) return;

    ctx.scale(dpr, dpr);
    ctx.clearRect(0, 0, quadW, quadH);

    // Ensure crisp text uses current computed theme color before transparent swap
    const savedColor = plane.el.style.color;
    plane.el.style.color = '';
    const textColor = getComputedStyle(plane.el).color;
    plane.el.style.color = savedColor;

    const fontSize = parseFloat(cs.fontSize) || 64;
    const fontStr = `${cs.fontStyle} ${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
    ctx.font = fontStr;
    if ('letterSpacing' in ctx && cs.letterSpacing && cs.letterSpacing !== 'normal') {
      (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = cs.letterSpacing;
    }

    const text = plane.el.textContent?.trim() ?? '';
    ctx.fillStyle = textColor;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';

    const tm = ctx.measureText(text);
    const ascent = tm.fontBoundingBoxAscent || fontSize * 0.78;
    const descent = tm.fontBoundingBoxDescent || fontSize * 0.22;
    const glyphBoxH = ascent + descent;
    const halfLeading = (elH - glyphBoxH) / 2;
    const baselineY = PAD + halfLeading + ascent;

    ctx.fillText(text, PAD + elW / 2, baselineY);

    plane.texture?.dispose();
    const tex = new THREE.CanvasTexture(texCanvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = false;
    tex.needsUpdate = true;

    plane.texture = tex;
    plane.material.uniforms.uMap.value = tex;

    // Position quad accurately inside unscaled overlay pixel coordinates
    const relX = (elRect.left - containerRect.left) * invS;
    const relY = (elRect.top - containerRect.top) * invS;

    plane.originPx.set(relX, relY);
    plane.sizePx.set(quadW, quadH);
    plane.mesh.scale.set(quadW, quadH, 1);
    plane.mesh.position.set(relX + quadW / 2, -(relY + quadH / 2), 0);
  };

  const refreshTypography = () => {
    if (disposed) return;
    syncTheme();
    const containerRect = containerEl.getBoundingClientRect();
    const layoutW = Math.max(1, containerEl.offsetWidth);
    const parentScale = containerRect.width > 1 ? containerRect.width / layoutW : 1;
    const layoutH = Math.max(1, containerEl.offsetHeight);
    overlayRect = canvas.getBoundingClientRect();
    const canvasW = Math.max(100, Math.round(layoutW + PAD * 2));
    const canvasH = Math.max(40, Math.round(layoutH + PAD * 2));

    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, getMaxDpr()));
    renderer.setSize(canvasW, canvasH, false);

    camera.left = 0;
    camera.right = canvasW;
    camera.top = 0;
    camera.bottom = -canvasH;
    camera.updateProjectionMatrix();

    planes.forEach((p) => rasterizeWordPlane(p, containerRect, parentScale));

    // Only make visible DOM text spans transparent once crisp WebGL textures are built & rendered
    renderer.render(scene, camera);
    planes.forEach((p) => {
      if (p.mesh.visible) p.el.style.color = 'transparent';
    });
  };

  const renderOnce = () => {
    if (disposed) return;
    renderer.render(scene, camera);
  };

  const stopLoop = () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTime = 0;
  };

  const tick = (now: number) => {
    if (disposed || !inView || document.hidden) {
      stopLoop();
      return;
    }
    if (!lastTime) lastTime = now;
    const delta = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    elapsed += delta;
    sharedUniforms.uTime.value = elapsed;

    renderer.render(scene, camera);
    // Keep RAF active only while lens hover/spring is non-zero (0 GPU idle overhead when away)
    if (sharedUniforms.uHover.value > 0.002) {
      rafId = window.requestAnimationFrame(tick);
    } else {
      sharedUniforms.uHover.value = 0;
      renderer.render(scene, camera);
      stopLoop();
    }
  };

  const startLoop = () => {
    if (disposed || !inView || document.hidden || rafId) return;
    lastTime = 0;
    rafId = window.requestAnimationFrame(tick);
  };

  const updateLens = (state: LensInputState) => {
    if (disposed) return;
    if (overlayRect.width <= 0 || state.hover > 0.002) {
      overlayRect = canvas.getBoundingClientRect();
    }
    const localScaleX = Math.max(0.2, overlayRect.width / Math.max(1, canvas.clientWidth));
    const localScaleY = Math.max(0.2, overlayRect.height / Math.max(1, canvas.clientHeight));
    const mx = (state.clientX - overlayRect.left) / localScaleX;
    const my = (state.clientY - overlayRect.top) / localScaleY;

    sharedUniforms.uMousePx.value.set(mx, my);
    sharedUniforms.uRadiusPx.value = state.radiusPx / Math.max(0.5, (localScaleX + localScaleY) * 0.5);
    sharedUniforms.uHover.value = state.hover;
    sharedUniforms.uVelocity.value.set(state.velX, state.velY);

    if (state.hover > 0.002) {
      startLoop();
    } else if (rafId === 0) {
      renderOnce();
    }
  };

  refreshTypography();
  if ('fonts' in document) {
    document.fonts.ready.then(() => {
      if (!disposed) refreshTypography();
    });
  }

  let io: IntersectionObserver | null = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        inView = entry.isIntersecting;
        if (!inView) stopLoop();
        else if (sharedUniforms.uHover.value > 0.002) startLoop();
      },
      { threshold: 0.02 }
    );
    io.observe(heroSection ?? containerEl);
  }

  let ro: ResizeObserver | null = null;
  if ('ResizeObserver' in window) {
    ro = new ResizeObserver(refreshTypography);
    ro.observe(containerEl);
  }
  const onScroll = () => {
    overlayRect = canvas.getBoundingClientRect();
  };
  window.addEventListener('resize', refreshTypography, { passive: true });
  window.addEventListener('scroll', onScroll, { passive: true });

  const mo = new MutationObserver(refreshTypography);
  mo.observe(document.documentElement, {
    attributes: true,
    attributeFilter: ['class', 'data-theme', 'style'],
  });
  window.addEventListener('portfolio-theme-change', refreshTypography);

  const onContextLost = (e: Event) => {
    e.preventDefault();
    stopLoop();
    planes.forEach((p) => {
      p.el.style.color = '';
    });
    canvas.style.display = 'none';
  };
  canvas.addEventListener('webglcontextlost', onContextLost);

  return {
    updateLens,
    refreshTypography,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      stopLoop();
      io?.disconnect();
      ro?.disconnect();
      mo.disconnect();
      window.removeEventListener('resize', refreshTypography);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('portfolio-theme-change', refreshTypography);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      planes.forEach((p) => {
        p.el.style.color = '';
        p.texture?.dispose();
        p.mesh.geometry.dispose();
        p.material.dispose();
      });
      renderer.dispose();
      canvas.remove();
    },
  };
}
