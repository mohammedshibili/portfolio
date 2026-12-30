/**
 * Single source of truth for responsive classification and foreground safe-zone
 * geometry across `#about` (`About.astro`, `aboutCanvases.ts`, `aboutMilestones.ts`).
 * Classifies by viewport width, height, and aspect ratio rather than width alone,
 * while preserving the Desktop (`>= 1200px` landscape) composition unchanged.
 */

import * as THREE from 'three';

export type AboutDeviceTier =
  | 'small-mobile'
  | 'standard-mobile'
  | 'large-mobile'
  | 'mobile-landscape'
  | 'tablet-portrait'
  | 'tablet-landscape'
  | 'desktop';

export interface ResponsiveProfile {
  tier: AboutDeviceTier;
  viewW: number;
  viewH: number;
  aspect: number;
  dpr: number;
  isDesktop: boolean;
  isSideSplit: boolean;
  isCompactStacked: boolean;
  isShortViewport: boolean;
  cameraFov: number;
  terrainPointSize: number;
  portraitGridCols: number;
  portraitSampleW: number;
  portraitDotCssPx: number;
  travelSpeedFactor: number;
  /** Safe normalized screen rectangle [0..1] (y = 0 top, y = 1 bottom) for foreground showcase on Ch 02..05 */
  showcaseRect: {
    left: number;
    right: number;
    top: number;
    bottom: number;
  };
  /** Portrait target center + scale in `portraitCam` (fov=36, z=3.3) */
  portrait: {
    x: number;
    y: number;
    scale: number;
  };
}

export function classifyAboutTier(viewW: number, viewH: number): AboutDeviceTier {
  // Use CSS viewport width (`window.innerWidth` when matching) so a 15px scrollbar never misclassifies 375px or 768px.
  const cssW =
    typeof window !== 'undefined' && Math.abs(window.innerWidth - viewW) <= 24
      ? Math.max(viewW, window.innerWidth)
      : viewW;
  const w = Math.max(1, cssW);
  const h = Math.max(1, viewH);
  const aspect = w / h;

  if (aspect >= 1.15 && h < 520 && w < 1024) {
    return 'mobile-landscape';
  }
  if (w >= 1200 && aspect >= 1.0) {
    return 'desktop';
  }
  if (w >= 900 && w < 1200 && aspect >= 1.02) {
    return 'tablet-landscape';
  }
  if (w >= 768 && (w < 1200 || aspect < 1.0)) {
    return 'tablet-portrait';
  }
  if (w >= 480) {
    return 'large-mobile';
  }
  if (w >= 375 && h >= 700) {
    return 'standard-mobile';
  }
  return 'small-mobile';
}

export function computeResponsiveProfile(
  viewW: number,
  viewH: number,
  nativeDpr = typeof window !== 'undefined' ? window.devicePixelRatio || 1 : 1
): ResponsiveProfile {
  const w = Math.max(1, viewW);
  const h = Math.max(1, viewH);
  const aspect = Math.max(0.35, w / h);
  const tier = classifyAboutTier(w, h);
  const isDesktop = tier === 'desktop';
  const isSideSplit =
    tier === 'desktop' || tier === 'tablet-landscape' || tier === 'mobile-landscape';
  const isCompactStacked = !isSideSplit;
  const isShortViewport = h < 700;

  // High-DPI clarity: preserve full retina detail up to 2x across mobile/tablet/desktop
  const isLowPower =
    typeof navigator !== 'undefined' && (navigator.hardwareConcurrency || 8) <= 4;
  const maxDpr = isLowPower && w < 640 ? 1.85 : 2.0;
  const dpr = Math.min(Math.max(1, nativeDpr), maxDpr);

  // Camera framing dimensions in portraitCam (fov=36 deg, dist=3.3)
  const halfH = Math.tan(THREE.MathUtils.degToRad(18)) * 3.3;
  const halfW = halfH * aspect;

  let cameraFov = 50;
  let terrainPointSize = 2.35;
  let portraitGridCols = 244;
  let portraitSampleW = 460;
  let portraitDotCssPx = 2.55;
  let travelSpeedFactor = 1.0;

  // Showcase zone in normalized screen coordinates [0..1] (0=top/left, 1=bottom/right)
  let showcaseRect = { left: 0.06, right: 0.48, top: 0.16, bottom: 0.84 };
  let portrait = { x: 0.62, y: -0.02, scale: 1.06 };

  switch (tier) {
    case 'desktop': {
      cameraFov = 50;
      terrainPointSize = 2.35;
      portraitGridCols = 244;
      portraitSampleW = 460;
      portraitDotCssPx = w >= 1280 ? 2.55 : 2.3;
      portrait = {
        x: w >= 1280 ? 0.62 : 0.56,
        y: -0.02,
        scale: w >= 1280 ? 1.06 : 0.92,
      };
      showcaseRect = { left: 0.05, right: 0.47, top: 0.16, bottom: 0.84 };
      break;
    }

    case 'tablet-landscape': {
      cameraFov = 51;
      terrainPointSize = 2.4;
      portraitGridCols = 204;
      portraitSampleW = 380;
      portraitDotCssPx = 2.4;
      const pScale = Math.min(0.92, Math.max(0.76, (halfW * 0.78) / 1.48));
      portrait = {
        x: halfW * 0.46,
        y: -0.03,
        scale: pScale,
      };
      showcaseRect = { left: 0.05, right: 0.45, top: 0.16, bottom: 0.84 };
      travelSpeedFactor = 0.94;
      break;
    }

    case 'tablet-portrait': {
      cameraFov = 52;
      terrainPointSize = 2.45;
      portraitGridCols = 196;
      portraitSampleW = 380;
      portraitDotCssPx = 2.55;
      // Portrait occupies dedicated upper showcase zone above centered-lower copy
      const pScale = Math.min(0.78, Math.max(0.62, (halfH * 0.56) / 1.48));
      portrait = {
        x: 0,
        y: halfH * 0.34,
        scale: pScale,
      };
      // Top showcase zone strictly between top nav (~82px) and copy zone
      const topNorm = Math.min(0.15, 84 / h);
      showcaseRect = { left: 0.09, right: 0.91, top: topNorm, bottom: 0.39 };
      travelSpeedFactor = 0.88;
      break;
    }

    case 'mobile-landscape': {
      cameraFov = 52;
      terrainPointSize = 2.35;
      portraitGridCols = 148;
      portraitSampleW = 320;
      portraitDotCssPx = 2.45;
      const pScale = Math.min(0.84, Math.max(0.62, (halfH * 1.18) / 1.48));
      portrait = {
        x: halfW * 0.48,
        y: 0.02,
        scale: pScale,
      };
      showcaseRect = { left: 0.04, right: 0.44, top: 0.20, bottom: 0.82 };
      travelSpeedFactor = 0.84;
      break;
    }

    case 'large-mobile': {
      cameraFov = 53;
      terrainPointSize = 2.5;
      portraitGridCols = 164;
      portraitSampleW = 340;
      portraitDotCssPx = 2.65;
      const pScale = Math.min(0.62, Math.max(0.46, (halfW * 0.94) / 1.48));
      portrait = {
        x: halfW * 0.42,
        y: halfH * 0.44,
        scale: pScale,
      };
      const topNorm = Math.min(0.17, 78 / h);
      showcaseRect = { left: 0.06, right: 0.94, top: topNorm, bottom: 0.38 };
      travelSpeedFactor = 0.82;
      break;
    }

    case 'standard-mobile': {
      cameraFov = 54;
      terrainPointSize = 2.55;
      portraitGridCols = 152;
      portraitSampleW = 320;
      portraitDotCssPx = 2.7;
      // Fit cleanly on top-right opposite "Hello! / About me." without touching text or edges
      const maxRightSpan = halfW * 0.94;
      const pScale = Math.min(0.54, Math.max(0.40, maxRightSpan / 1.48));
      portrait = {
        x: halfW * 0.43,
        y: halfH * 0.47,
        scale: pScale,
      };
      const topNorm = Math.min(0.12, 70 / h);
      showcaseRect = { left: 0.05, right: 0.95, top: topNorm, bottom: 0.32 };
      travelSpeedFactor = 0.80;
      break;
    }

    case 'small-mobile': {
      cameraFov = 54;
      terrainPointSize = 2.5;
      portraitGridCols = 136;
      portraitSampleW = 300;
      portraitDotCssPx = 2.6;
      const isUltraShort = h < 660;
      if (w < 360) {
        // 320x568: centered clean top showcase above heading/text so letters never crowd face
        const pScale = Math.min(0.42, Math.max(0.32, (halfH * (isUltraShort ? 0.50 : 0.60)) / 1.48));
        portrait = {
          x: 0,
          y: halfH * (isUltraShort ? 0.53 : 0.50),
          scale: pScale,
        };
      } else {
        // 360x740 or 375x667: top-right beside compact heading
        const pScale = Math.min(0.47, Math.max(0.35, (halfW * 0.90) / 1.48));
        portrait = {
          x: halfW * 0.43,
          y: halfH * 0.50,
          scale: pScale,
        };
      }
      const topNorm = Math.min(0.15, 76 / h);
      showcaseRect = {
        left: 0.05,
        right: 0.95,
        top: topNorm,
        bottom: isUltraShort ? 0.30 : 0.31,
      };
      travelSpeedFactor = 0.78;
      break;
    }
  }

  return {
    tier,
    viewW: w,
    viewH: h,
    aspect,
    dpr,
    isDesktop,
    isSideSplit,
    isCompactStacked,
    isShortViewport,
    cameraFov,
    terrainPointSize,
    portraitGridCols,
    portraitSampleW,
    portraitDotCssPx,
    travelSpeedFactor,
    showcaseRect,
    portrait,
  };
}

/**
 * Projects a normalized screen-space rectangle `[left..right, top..bottom]` (0..1)
 * into world X/Y extents on `z = planeZ` for any PerspectiveCamera.
 */
export function screenRectToCameraPlane(
  cam: THREE.PerspectiveCamera,
  rect: { left: number; right: number; top: number; bottom: number },
  planeZ = 0
): { cx: number; cy: number; width: number; height: number } {
  const dist = Math.max(0.5, cam.position.z - planeZ);
  const fullH = 2 * Math.tan(THREE.MathUtils.degToRad(cam.fov * 0.5)) * dist;
  const fullW = fullH * cam.aspect;

  const leftWorld = (rect.left - 0.5) * fullW;
  const rightWorld = (rect.right - 0.5) * fullW;
  const topWorld = (0.5 - rect.top) * fullH;
  const bottomWorld = (0.5 - rect.bottom) * fullH;

  return {
    cx: (leftWorld + rightWorld) * 0.5,
    cy: (topWorld + bottomWorld) * 0.5,
    width: Math.max(0.1, rightWorld - leftWorld),
    height: Math.max(0.1, topWorld - bottomWorld),
  };
}
