import * as THREE from 'three';

export interface LensInputState {
  clientX: number;
  clientY: number;
  velX: number;
  velY: number;
  hover: number;
  radiusPx: number;
}

export interface LiquidChromeTorusHandle {
  updateLens: (state: LensInputState) => void;
  setParallax: (nx: number, ny: number) => void;
  dispose: () => void;
}

export interface LiquidChromeTorusOptions {
  canvas: HTMLCanvasElement;
  heroSection?: HTMLElement | null;
  fallbackEl?: HTMLElement | null;
}

const VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform vec2 uMouseNDC;
  uniform float uCanvasSizePx;
  uniform float uRadiusPx;
  uniform float uHover;
  uniform vec2 uVelocity;

  varying vec3 vObjPos;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;
  varying float vLensFalloff;

  // Compact 3D simplex-style value noise for vertex ripples inside the circular lens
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

  vec3 computeDisplacedViewPos(vec3 objPos, out float outFalloff) {
    vec4 mvPos = modelViewMatrix * vec4(objPos, 1.0);
    vec4 clipPos = projectionMatrix * mvPos;
    vec2 ndc = clipPos.xy / max(0.0001, clipPos.w);

    // Exact screen-pixel offset relative to the pointer within the 0.88em canvas
    vec2 deltaNdc = ndc - uMouseNDC;
    vec2 offsetViewPx = deltaNdc * (uCanvasSizePx * 0.5);
    float distPx = length(offsetViewPx);

    float falloff = smoothstep(uRadiusPx, 0.0, distPx) * uHover;
    outFalloff = falloff;

    if (falloff <= 0.0001) {
      return mvPos.xyz;
    }

    float dome = falloff * falloff * (3.0 - 2.0 * falloff);
    vec2 dirView = distPx > 0.0001 ? offsetViewPx / distPx : vec2(0.0);

    // Rotational curl / swirl weighted by pointer velocity + radial bulge
    float swirlAngle = falloff * (0.42 + min(0.65, length(uVelocity) * 0.0016));
    vec2 perpView = vec2(-dirView.y, dirView.x);

    float rippleNoise = noise3D(objPos * 3.8 + vec3(uTime * 2.1, -uTime * 1.7, uTime * 1.5)) - 0.5;
    float velRipple = sin(distPx * 0.16 - uTime * 7.0) * 0.5 + 0.5;

    float bulgeXY = 0.22 * dome;
    float bulgeZ = 0.28 * dome + falloff * (rippleNoise * 0.085 + velRipple * 0.032 * min(1.0, length(uVelocity) * 0.002 + 0.35));

    mvPos.xy += dirView * bulgeXY + perpView * (swirlAngle * 0.14 * falloff) + vec2(rippleNoise * 0.035 * falloff);
    mvPos.z += bulgeZ;
    return mvPos.xyz;
  }

  void main() {
    vObjPos = position;

    float falloffCenter = 0.0;
    vec3 displacedView = computeDisplacedViewPos(position, falloffCenter);
    vLensFalloff = falloffCenter;

    vec3 baseViewNormal = normalize(normalMatrix * normal);

    if (falloffCenter > 0.001) {
      // Build orthonormal tangent frame around object normal to recompute perturbed dome normals cleanly
      vec3 upHint = abs(normal.z) < 0.9 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0);
      vec3 tangent = normalize(cross(upHint, normal));
      vec3 bitangent = normalize(cross(normal, tangent));

      float eps = 0.025;
      float fUnused = 0.0;
      vec3 pT = computeDisplacedViewPos(position + tangent * eps, fUnused);
      vec3 pB = computeDisplacedViewPos(position + bitangent * eps, fUnused);

      vec3 perturbedNormal = normalize(cross(pT - displacedView, pB - displacedView));
      // Blend cleanly so outside boundary normals remain undisturbed
      if (dot(perturbedNormal, baseViewNormal) < 0.0) {
        perturbedNormal = -perturbedNormal;
      }
      vViewNormal = normalize(mix(baseViewNormal, perturbedNormal, smoothstep(0.0, 0.25, falloffCenter)));
    } else {
      vViewNormal = baseViewNormal;
    }

    vViewDir = normalize(-displacedView);
    gl_Position = projectionMatrix * vec4(displacedView, 1.0);
  }
`;

const FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uDarkMode;
  uniform vec3 uAccentColor;
  uniform vec2 uPointer;
  uniform float uWetness;
  uniform vec3 uAmbientSkyTint;

  varying vec3 vObjPos;
  varying vec3 vViewNormal;
  varying vec3 vViewDir;
  varying float vLensFalloff;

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
        mix(hash31(i + vec3(0.0, 0.0, 0.0)), hash31(i + vec3(1.0, 0.0, 0.0)), f.x),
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

  float domainWarp3D(vec3 p, float t) {
    vec3 q = vec3(
      noise3D(p * 1.15 + vec3(0.0, t * 0.06, 0.0)),
      noise3D(p * 1.15 + vec3(5.2, -t * 0.05, 1.3)),
      noise3D(p * 1.15 + vec3(2.4, 7.1, t * 0.05))
    );
    vec3 r = vec3(
      noise3D(p * 1.35 + 2.3 * q + vec3(1.7, 9.2, 3.1)),
      noise3D(p * 1.35 + 2.3 * q + vec3(8.3, 2.8, 6.4)),
      noise3D(p * 1.35 + 2.3 * q + vec3(4.1, 3.7, 7.9))
    );
    return noise3D(p * 1.1 + 2.2 * r);
  }

  float crispStep(float x, float edge, float aa) {
    return smoothstep(edge - aa, edge + aa, x);
  }

  float pinstripe(float x, float iso, float halfWidth, float aa) {
    return 1.0 - crispStep(abs(x - iso), halfWidth, aa);
  }

  void main() {
    vec3 N = normalize(vViewNormal);
    vec3 V = normalize(vViewDir);
    vec3 R = reflect(-V, N);

    // Marbled texture shifts organically with perturbed normals inside the circular bubble zone
    vec3 sampleCoord = vObjPos * 1.25 + R * 0.85 + vec3(uPointer.x * 0.18, uPointer.y * 0.18, 0.0);
    float warp = domainWarp3D(sampleCoord, uTime);

    float field = 0.5 + 0.5 * sin((warp * 2.6 + R.y * 0.95 + R.x * 0.55) * 3.14159);
    float aa = max(fwidth(field) * 1.35, 0.014);

    vec3 cJetBlack = vec3(0.025, 0.028, 0.038);
    vec3 cSilver   = mix(vec3(0.74, 0.78, 0.85), vec3(0.84, 0.88, 0.94), uDarkMode);
    vec3 cWhite    = vec3(1.0);
    vec3 cAccent   = clamp(uAccentColor * mix(1.06, 1.18, uDarkMode), 0.0, 1.0);

    vec3 col = cJetBlack;
    col = mix(col, cSilver, crispStep(field, 0.32, aa));
    col = mix(col, cAccent, crispStep(field, 0.56, aa));
    col = mix(col, cWhite,  crispStep(field, 0.72, aa));

    col = mix(col, cJetBlack, pinstripe(field, 0.56, 0.024, aa));
    col = mix(col, cJetBlack, pinstripe(field, 0.72, 0.018, aa));
    col = mix(col, cWhite,    pinstripe(field, 0.24, 0.016, aa) * 0.9);
    col = mix(col, cAccent,   pinstripe(field, 0.86, 0.022, aa));

    vec3 keyLightDir  = normalize(vec3(-0.42 + uPointer.x * 0.3, 0.82 + uPointer.y * 0.25, 0.65));
    vec3 rimLightDir  = normalize(vec3(0.68, -0.52, 0.55));
    vec3 halfKey      = normalize(keyLightDir + V);
    vec3 halfRim      = normalize(rimLightDir + V);

    float specPrimary   = pow(max(0.0, dot(N, halfKey)), 72.0);
    float specSecondary = pow(max(0.0, dot(N, halfRim)), 48.0);
    float crispSpecLine = smoothstep(0.45, 0.62, specPrimary);
    float softSpecCoat  = smoothstep(0.18, 0.75, specSecondary);

    float ndotv = clamp(dot(N, V), 0.0, 1.0);
    float fresnelAA = max(fwidth(ndotv) * 1.4, 0.018);
    float fresnelPow = pow(1.0 - ndotv, 2.8);

    float whiteRimLine = crispStep(ndotv, 0.27, fresnelAA) * (1.0 - crispStep(ndotv, 0.16, fresnelAA));

    if (uDarkMode > 0.5) {
      float outerGlow = 1.0 - crispStep(ndotv, 0.22, fresnelAA);
      col = mix(col, mix(cAccent, cWhite, 0.55), fresnelPow * 0.48);
      col = mix(col, cWhite, max(whiteRimLine * 0.92, outerGlow * 0.75));
    } else {
      float darkEdge = 1.0 - crispStep(ndotv, 0.17, fresnelAA);
      float lightRimBand = crispStep(ndotv, 0.30, fresnelAA) * (1.0 - crispStep(ndotv, 0.19, fresnelAA));
      col = mix(col, cAccent, fresnelPow * 0.25);
      col = mix(col, cWhite, lightRimBand * 0.92);
      col = mix(col, cJetBlack, darkEdge * 0.96);
    }

    // Subtle lens dome glint boost strictly inside active circular lens
    float domeGloss = pow(max(0.0, dot(N, halfKey)), 28.0) * vLensFalloff;
    col += cWhite * (crispSpecLine * 0.92 + specPrimary * 0.35 + domeGloss * 0.38);
    col += mix(cAccent, cWhite, 0.65) * softSpecCoat * 0.55;

    // Restrained Ambient sky tint & rain wetness reflection when Ambient Mode is active
    if (uWetness > 0.005) {
      float wetSheen = pow(max(0.0, dot(N, halfKey)), 110.0) * uWetness;
      float wetRim = pow(1.0 - ndotv, 3.2) * uWetness;
      float trickleBand = smoothstep(0.58, 0.94, sin(vObjPos.y * 9.0 + uTime * 3.4 + noise3D(vObjPos * 5.0) * 3.0)) * uWetness;
      col = mix(col, mix(col, uAmbientSkyTint, 0.16), uWetness * 0.45);
      col += cWhite * (wetSheen * 0.55 + trickleBand * 0.14);
      col += uAmbientSkyTint * wetRim * 0.24;
    }

    gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
  }
`;

function evaluateSculptedMobiusPoint(u: number, v: number, target: THREE.Vector3): THREE.Vector3 {
  const majorR = 0.85 + 0.055 * Math.sin(2.0 * u + 0.55) + 0.03 * Math.cos(3.0 * u - 0.8);
  const pinchPhase = 2.0 * v - u;
  const pinchMod = 1.0 + 0.22 * Math.cos(pinchPhase);
  const ringSwell = 1.0 + 0.075 * Math.sin(2.0 * u - 0.4);

  const minorRadial = 0.38 * pinchMod * ringSwell;
  const minorDepth = 0.44 * pinchMod * ringSwell;

  const cosU = Math.cos(u);
  const sinU = Math.sin(u);
  const cosV = Math.cos(v);
  const sinV = Math.sin(v);

  const radial = majorR + minorRadial * cosV;
  return target.set(radial * cosU, radial * sinU, minorDepth * sinV);
}

function createMobiusPinchedTorusGeometry(uSegs = 192, vSegs = 96): THREE.BufferGeometry {
  const rowStride = vSegs + 1;
  const vertexCount = (uSegs + 1) * rowStride;

  const positions = new Float32Array(vertexCount * 3);
  const normals = new Float32Array(vertexCount * 3);
  const uvs = new Float32Array(vertexCount * 2);
  const indices: number[] = [];

  const pCenter = new THREE.Vector3();
  const pUPlus = new THREE.Vector3();
  const pUMinus = new THREE.Vector3();
  const pVPlus = new THREE.Vector3();
  const pVMinus = new THREE.Vector3();
  const dU = new THREE.Vector3();
  const dV = new THREE.Vector3();
  const nVec = new THREE.Vector3();

  const eps = 1e-4;

  for (let iu = 0; iu <= uSegs; iu += 1) {
    const u = iu === uSegs ? 0 : (iu / uSegs) * Math.PI * 2;
    for (let iv = 0; iv <= vSegs; iv += 1) {
      const v = iv === vSegs ? 0 : (iv / vSegs) * Math.PI * 2;
      const idx = iu * rowStride + iv;

      evaluateSculptedMobiusPoint(u, v, pCenter);
      positions[idx * 3] = pCenter.x;
      positions[idx * 3 + 1] = pCenter.y;
      positions[idx * 3 + 2] = pCenter.z;

      evaluateSculptedMobiusPoint(u + eps, v, pUPlus);
      evaluateSculptedMobiusPoint(u - eps, v, pUMinus);
      evaluateSculptedMobiusPoint(u, v + eps, pVPlus);
      evaluateSculptedMobiusPoint(u, v - eps, pVMinus);

      dU.subVectors(pUPlus, pUMinus);
      dV.subVectors(pVPlus, pVMinus);
      nVec.crossVectors(dU, dV).normalize();

      normals[idx * 3] = nVec.x;
      normals[idx * 3 + 1] = nVec.y;
      normals[idx * 3 + 2] = nVec.z;

      uvs[idx * 2] = iu / uSegs;
      uvs[idx * 2 + 1] = iv / vSegs;
    }
  }

  for (let iu = 0; iu < uSegs; iu += 1) {
    for (let iv = 0; iv < vSegs; iv += 1) {
      const a = iu * rowStride + iv;
      const b = (iu + 1) * rowStride + iv;
      const c = (iu + 1) * rowStride + (iv + 1);
      const d = iu * rowStride + (iv + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}

export function initLiquidChromeTorus({
  canvas,
  heroSection = null,
  fallbackEl = null,
}: LiquidChromeTorusOptions): LiquidChromeTorusHandle {
  const noopHandle: LiquidChromeTorusHandle = {
    updateLens: () => {},
    setParallax: () => {},
    dispose: () => {},
  };

  const showFallback = () => {
    canvas.style.display = 'none';
    if (fallbackEl) {
      fallbackEl.classList.remove('hidden');
      fallbackEl.style.display = 'inline-block';
    }
  };

  let renderer: THREE.WebGLRenderer;
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      alpha: true,
      antialias: true,
      powerPreference: 'high-performance',
    });
  } catch {
    showFallback();
    return noopHandle;
  }

  const gl = renderer.getContext();
  if (!gl) {
    renderer.dispose();
    showFallback();
    return noopHandle;
  }

  const getMaxDpr = () => (window.innerWidth < 768 ? 1.5 : 2);
  const isCompactGpu = window.innerWidth < 768;

  renderer.setClearColor(0x000000, 0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, getMaxDpr()));

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(34, 1, 0.1, 20);
  camera.position.set(0, 0, 5.45);

  const geometry = createMobiusPinchedTorusGeometry(isCompactGpu ? 104 : 192, isCompactGpu ? 52 : 96);

  const accentColor = new THREE.Color('#38bdf8');
  const ambientSkyTint = new THREE.Color('#38bdf8');
  const uniforms = {
    uTime: { value: 0 },
    uDarkMode: { value: 1 },
    uAccentColor: { value: accentColor },
    uPointer: { value: new THREE.Vector2(0, 0) },
    uMouseNDC: { value: new THREE.Vector2(0, 0) },
    uCanvasSizePx: { value: 144 },
    uRadiusPx: { value: 74 },
    uHover: { value: 0 },
    uVelocity: { value: new THREE.Vector2(0, 0) },
    uWetness: { value: 0 },
    uAmbientSkyTint: { value: ambientSkyTint },
  };

  const material = new THREE.ShaderMaterial({
    vertexShader: VERTEX_SHADER,
    fragmentShader: FRAGMENT_SHADER,
    uniforms,
    transparent: true,
  });

  const pivotGroup = new THREE.Group();
  pivotGroup.rotation.set(0.45, -0.25, 0);
  scene.add(pivotGroup);

  const mesh = new THREE.Mesh(geometry, material);
  pivotGroup.add(mesh);

  let disposed = false;
  let rafId = 0;
  let inView = true;
  let lastTime = 0;
  let elapsed = 0;
  let parallaxTargetX = 0;
  let parallaxTargetY = 0;
  let parallaxCurX = 0;
  let parallaxCurY = 0;
  let canvasRect = canvas.getBoundingClientRect();
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const colorSchemeMedia = window.matchMedia('(prefers-color-scheme: dark)');

  const resolveDarkMode = (): boolean => {
    const html = document.documentElement;
    const body = document.body;
    if (html.classList.contains('dark') || body?.classList.contains('dark')) return true;
    const themeAttr = html.getAttribute('data-theme') || body?.getAttribute('data-theme');
    if (themeAttr === 'dark') return true;
    if (themeAttr === 'light') return false;
    if (html.classList.contains('light') || body?.classList.contains('light')) return false;
    try {
      const stored = localStorage.getItem('theme');
      if (stored === 'light') return false;
      if (stored === 'dark') return true;
    } catch {
      // Ignore storage restriction.
    }
    return colorSchemeMedia.matches;
  };

  const syncThemeUniforms = () => {
    if (disposed) return;
    const isDark = resolveDarkMode();
    uniforms.uDarkMode.value = isDark ? 1.0 : 0.0;

    const rawAccent =
      getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() ||
      (isDark ? '#38bdf8' : '#2563eb');
    try {
      uniforms.uAccentColor.value.set(rawAccent);
    } catch {
      uniforms.uAccentColor.value.set(isDark ? '#38bdf8' : '#2563eb');
    }

    const html = document.documentElement;
    const ambientOn = html.classList.contains('ambient-active');
    const ambWeather = html.getAttribute('data-ambient-weather');
    const ambPhase = html.getAttribute('data-ambient-phase');
    uniforms.uWetness.value = ambientOn && ambWeather === 'rain' ? 0.85 : ambientOn ? 0.22 : 0.0;
    const tintHex =
      ambPhase === 'sunrise'
        ? '#fdba74'
        : ambPhase === 'sunset'
          ? '#f59e0b'
          : ambPhase === 'night'
            ? '#7dd3fc'
            : '#93c5fd';
    try {
      uniforms.uAmbientSkyTint.value.set(tintHex);
    } catch {
      uniforms.uAmbientSkyTint.value.set('#93c5fd');
    }

    if (prefersReducedMotion || !rafId) {
      renderer.render(scene, camera);
    }
  };

  const syncCanvasSize = () => {
    if (disposed) return;
    canvasRect = canvas.getBoundingClientRect();
    const size = Math.max(24, Math.round(Math.max(canvasRect.width, canvasRect.height) || 64));
    uniforms.uCanvasSizePx.value = size;
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, getMaxDpr()));
    renderer.setSize(size, size, false);
    camera.aspect = 1;
    camera.updateProjectionMatrix();
    if (prefersReducedMotion || !rafId) {
      renderer.render(scene, camera);
    }
  };

  syncThemeUniforms();
  syncCanvasSize();
  renderer.render(scene, camera);

  const SPEED_RAD_PER_SEC = 0.56;

  const stopLoop = () => {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
    lastTime = 0;
  };

  const tick = (now: number) => {
    if (disposed || prefersReducedMotion || !inView || document.hidden) {
      stopLoop();
      return;
    }
    if (!lastTime) lastTime = now;
    const delta = Math.min(0.05, (now - lastTime) / 1000);
    lastTime = now;
    elapsed += delta;

    uniforms.uTime.value = elapsed;
    mesh.rotation.z += delta * SPEED_RAD_PER_SEC;

    if (!prefersReducedMotion) {
      const pLerp = 1 - Math.exp(-7.5 * delta);
      parallaxCurX += (parallaxTargetX - parallaxCurX) * pLerp;
      parallaxCurY += (parallaxTargetY - parallaxCurY) * pLerp;
      pivotGroup.rotation.x = 0.45 + parallaxCurY * 0.1;
      pivotGroup.rotation.y = -0.25 + parallaxCurX * 0.12;
      pivotGroup.position.x = parallaxCurX * 0.045;
      pivotGroup.position.y = -parallaxCurY * 0.035;
    }

    renderer.render(scene, camera);
    rafId = window.requestAnimationFrame(tick);
  };

  const startLoop = () => {
    if (disposed || prefersReducedMotion || !inView || document.hidden || rafId) return;
    lastTime = 0;
    rafId = window.requestAnimationFrame(tick);
  };

  const updateLens = (state: LensInputState) => {
    if (disposed) return;
    if (canvasRect.width <= 0 || canvasRect.height <= 0 || state.hover > 0.002) {
      canvasRect = canvas.getBoundingClientRect();
    }
    const w = Math.max(1, canvasRect.width);
    const h = Math.max(1, canvasRect.height);
    const ndcX = ((state.clientX - canvasRect.left) / w) * 2 - 1;
    const ndcY = 1 - ((state.clientY - canvasRect.top) / h) * 2;

    uniforms.uMouseNDC.value.set(ndcX, ndcY);
    uniforms.uPointer.value.set(
      Math.max(-1, Math.min(1, ndcX)),
      Math.max(-1, Math.min(1, ndcY))
    );
    uniforms.uVelocity.value.set(state.velX, -state.velY);
    uniforms.uHover.value = prefersReducedMotion ? 0 : state.hover;
    uniforms.uRadiusPx.value = state.radiusPx;
  };

  const setParallax = (nx: number, ny: number) => {
    if (disposed || prefersReducedMotion) return;
    parallaxTargetX = Math.max(-1, Math.min(1, nx));
    parallaxTargetY = Math.max(-1, Math.min(1, ny));
  };

  let io: IntersectionObserver | null = null;
  if ('IntersectionObserver' in window) {
    io = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        inView = entry.isIntersecting;
        if (inView) startLoop();
        else stopLoop();
      },
      { threshold: 0.02 }
    );
    io.observe(heroSection ?? canvas);
  }

  let ro: ResizeObserver | null = null;
  if ('ResizeObserver' in window) {
    ro = new ResizeObserver(syncCanvasSize);
    ro.observe(canvas);
  }
  const refreshRectOnScroll = () => {
    canvasRect = canvas.getBoundingClientRect();
  };
  window.addEventListener('resize', syncCanvasSize, { passive: true });
  window.addEventListener('scroll', refreshRectOnScroll, { passive: true });

  const mo = new MutationObserver(syncThemeUniforms);
  mo.observe(document.documentElement, {
    attributes: true,
    attributeFilter: [
      'class',
      'data-theme',
      'data-theme-mode',
      'data-ambient-phase',
      'data-ambient-weather',
      'style',
    ],
  });
  if (document.body) {
    mo.observe(document.body, {
      attributes: true,
      attributeFilter: ['class', 'data-theme'],
    });
  }
  colorSchemeMedia.addEventListener('change', syncThemeUniforms);
  window.addEventListener('portfolio-theme-change', syncThemeUniforms);

  const onVisibilityChange = () => {
    if (document.hidden) stopLoop();
    else startLoop();
  };
  document.addEventListener('visibilitychange', onVisibilityChange);

  const onContextLost = (e: Event) => {
    e.preventDefault();
    stopLoop();
    showFallback();
  };
  canvas.addEventListener('webglcontextlost', onContextLost);

  startLoop();

  return {
    updateLens,
    setParallax,
    dispose: () => {
      if (disposed) return;
      disposed = true;
      stopLoop();
      io?.disconnect();
      ro?.disconnect();
      mo.disconnect();
      colorSchemeMedia.removeEventListener('change', syncThemeUniforms);
      window.removeEventListener('portfolio-theme-change', syncThemeUniforms);
      window.removeEventListener('resize', syncCanvasSize);
      window.removeEventListener('scroll', refreshRectOnScroll);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      canvas.removeEventListener('webglcontextlost', onContextLost);
      geometry.dispose();
      material.dispose();
      renderer.dispose();
    },
  };
}
