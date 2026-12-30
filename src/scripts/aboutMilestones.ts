/**
 * Modular 3D Chapter Milestones for `#about` Journey:
 *   - Chapter 03: Architectural Blueprint Wireframe Academic Building
 *   - Chapter 04: Authentic Certification Badges (CCNA, MD-102, AZ-104) with transparent
 *                 cutout processing, tight cropping, and silhouette-following Dark Mode
 *                 contour illumination for CCNA without boxes or plates
 *   - Chapter 05: Interconnected Particle Network Topology with Active Signal Pulses
 *
 * (Chapter 02 Skills logos are rendered as synchronized 3D-projected vector SVG layers
 * directly over the digital network canvas in `aboutCanvases.ts` for razor-sharp,
 * box-free transparency at every display DPI.)
 */

import * as THREE from 'three';
import { screenRectToCameraPlane, type ResponsiveProfile } from './aboutResponsive';

export interface ChapterMilestonesHandle {
  educationGroup: THREE.Group;
  certsGroup: THREE.Group;
  workshopsGroup: THREE.Group;
  setTheme: (isDark: boolean, accentHex: number, wireHex: number) => void;
  update: (opts: {
    time: number;
    pacedProg: number;
    profile: ResponsiveProfile;
    fgCam: THREE.PerspectiveCamera;
    tiltX: number;
    tiltY: number;
    isDark: boolean;
  }) => void;
  dispose: () => void;
}

function applySharpTextureConfig(tex: THREE.Texture, maxAnisotropy: number) {
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.generateMipmaps = true;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.anisotropy = Math.min(8, Math.max(1, maxAnisotropy));
  tex.needsUpdate = true;
}

/**
 * Strips outer white corners on JPEG badges (`az-104.jpg`), tightly crops `ccna.png`,
 * preserves `md-102.png` and `az-104.jpg` untouched in Light & Dark modes, and applies
 * a subtle silhouette-following neutral edge mist ONLY to `ccna.png` in Dark mode so its
 * black original lettering stays crisp against `#080B10` with zero circles/boxes/plates.
 */
function buildCleanBadgeTexture(
  img: HTMLImageElement,
  relUrl: string,
  isDark: boolean,
  maxAniso: number
): THREE.CanvasTexture {
  const size = 512;
  const pad = 28;
  const inner = size - pad * 2;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d', { willReadFrequently: true })!;
  ctx.clearRect(0, 0, size, size);

  const isCcna = relUrl.toLowerCase().includes('ccna');
  const isJpg = /\.jpe?g$/i.test(relUrl);

  const natW = Math.max(1, img.naturalWidth);
  const natH = Math.max(1, img.naturalHeight);

  const off = document.createElement('canvas');
  off.width = size;
  off.height = size;
  const offCtx = off.getContext('2d', { willReadFrequently: true })!;

  if (isCcna) {
    // Tight-crop transparent CCNA margins so its badge size matches MD-102 & AZ-104 optically
    const scanC = document.createElement('canvas');
    scanC.width = natW;
    scanC.height = natH;
    const sCtx = scanC.getContext('2d', { willReadFrequently: true })!;
    sCtx.drawImage(img, 0, 0);
    const sData = sCtx.getImageData(0, 0, natW, natH).data;
    let minX = natW;
    let minY = natH;
    let maxX = 0;
    let maxY = 0;
    for (let y = 0; y < natH; y++) {
      for (let x = 0; x < natW; x++) {
        if (sData[(y * natW + x) * 4 + 3] > 10) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          if (y < minY) minY = y;
          if (y > maxY) maxY = y;
        }
      }
    }
    const cw = Math.max(1, maxX - minX + 1);
    const ch = Math.max(1, maxY - minY + 1);
    const fit = Math.min((inner - 16) / cw, (inner - 16) / ch);
    const dw = cw * fit;
    const dh = ch * fit;
    const dx = (size - dw) * 0.5;
    const dy = (size - dh) * 0.5;
    offCtx.drawImage(img, minX, minY, cw, ch, dx, dy, dw, dh);
  } else {
    const fit = Math.min(inner / natW, inner / natH);
    const dw = natW * fit;
    const dh = natH * fit;
    const dx = (size - dw) * 0.5;
    const dy = (size - dh) * 0.5;
    offCtx.drawImage(img, dx, dy, dw, dh);
  }

  // Strip opaque white corner pixels on az-104.jpg via outer edge flood-fill (MD-102/AZ-104 shield colors untouched)
  if (isJpg) {
    const imgData = offCtx.getImageData(0, 0, size, size);
    const data = imgData.data;
    const total = size * size;
    const visited = new Uint8Array(total);
    const queue = new Int32Array(total);
    let qH = 0;
    let qT = 0;

    const isOuterWhite = (idx: number) => {
      const p = idx * 4;
      const a = data[p + 3];
      if (a < 18) return true;
      const r = data[p];
      const g = data[p + 1];
      const b = data[p + 2];
      const chroma = Math.max(r, g, b) - Math.min(r, g, b);
      const lum = 0.299 * r + 0.587 * g + 0.114 * b;
      return lum > 236 && chroma < 24;
    };

    const seed = (x: number, y: number) => {
      const idx = y * size + x;
      if (!visited[idx] && isOuterWhite(idx)) {
        visited[idx] = 1;
        queue[qT++] = idx;
      }
    };

    for (let x = 0; x < size; x++) {
      seed(x, 0);
      seed(x, size - 1);
    }
    for (let y = 0; y < size; y++) {
      seed(0, y);
      seed(size - 1, y);
    }

    while (qH < qT) {
      const cur = queue[qH++];
      data[cur * 4 + 3] = 0;
      const cx = cur % size;
      const cy = (cur - cx) / size;
      if (cx > 0) seed(cx - 1, cy);
      if (cx + 1 < size) seed(cx + 1, cy);
      if (cy > 0) seed(cx, cy - 1);
      if (cy + 1 < size) seed(cx, cy + 1);
    }

    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const idx = y * size + x;
        if (visited[idx]) continue;
        const adjCleared =
          visited[idx - 1] + visited[idx + 1] + visited[idx - size] + visited[idx + size];
        if (adjCleared > 0) {
          const p = idx * 4;
          const lum = (0.299 * data[p] + 0.587 * data[p + 1] + 0.114 * data[p + 2]) / 255;
          if (lum > 0.78) {
            data[p + 3] = Math.round(data[p + 3] * (1 - (lum - 0.72) * 2.2));
          }
        }
      }
    }

    offCtx.putImageData(imgData, 0, 0);
  }

  // Subtle alpha-aware silhouette illumination strictly hugging CCNA strokes/wings in Dark mode
  if (isCcna && isDark) {
    const sil = document.createElement('canvas');
    sil.width = size;
    sil.height = size;
    const silCtx = sil.getContext('2d')!;
    silCtx.drawImage(off, 0, 0);
    silCtx.globalCompositeOperation = 'source-in';
    silCtx.fillStyle = '#E6EFF8';
    silCtx.fillRect(0, 0, size, size);

    ctx.save();
    // Neutral silhouette-following shadow glow tightly surrounding characters & brackets (cross-browser WebKit + Chromium)
    ctx.shadowColor = 'rgba(232, 240, 248, 0.94)';
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 0;
    ctx.shadowBlur = 14;
    ctx.globalAlpha = 0.82;
    const ring = 4.0;
    for (let a = 0; a < 8; a++) {
      const ang = (a / 8) * Math.PI * 2;
      ctx.drawImage(sil, Math.cos(ang) * ring, Math.sin(ang) * ring);
    }

    ctx.shadowBlur = 6;
    ctx.globalAlpha = 0.90;
    ctx.drawImage(sil, 0, 0);
    ctx.restore();
  }

  ctx.drawImage(off, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  applySharpTextureConfig(tex, maxAniso);
  return tex;
}

export function createChapterMilestones(opts: {
  worldScene: THREE.Scene;
  fgScene: THREE.Scene;
  curve: THREE.CatmullRomCurve3;
  terrainHeight: (x: number, z: number) => number;
  basePath: string;
  isDark: boolean;
  isCompact: boolean;
  maxAnisotropy: number;
  certUrls: string[];
  haloTexture: THREE.Texture;
}): ChapterMilestonesHandle {
  const {
    worldScene,
    fgScene,
    curve,
    terrainHeight,
    basePath,
    isCompact,
    maxAnisotropy,
    certUrls,
    haloTexture,
  } = opts;

  const disposables: Array<{ dispose: () => void }> = [];

  const educationGroup = new THREE.Group();
  const certsGroup = new THREE.Group();
  const workshopsGroup = new THREE.Group();
  worldScene.add(educationGroup, certsGroup, workshopsGroup);

  const fgEducationGroup = new THREE.Group();
  const fgCertsGroup = new THREE.Group();
  const fgWorkshopsGroup = new THREE.Group();
  fgScene.add(fgEducationGroup, fgCertsGroup, fgWorkshopsGroup);

  /* ========================================================================
     CHAPTER 03 — ARCHITECTURAL WIREFRAME ACADEMIC BUILDING (Desktop & FG)
     ======================================================================== */
  const eduAnchor = curve.getPointAt(0.50);
  const buildBuildingGeometry = () => {
    const lines: number[] = [];
    const addEdge = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) => {
      lines.push(x1, y1, z1, x2, y2, z2);
    };
    const addBox = (cx: number, by: number, cz: number, w: number, h: number, d: number) => {
      const hw = w * 0.5;
      const hd = d * 0.5;
      const ty = by + h;
      addEdge(cx - hw, by, cz - hd, cx + hw, by, cz - hd);
      addEdge(cx + hw, by, cz - hd, cx + hw, by, cz + hd);
      addEdge(cx + hw, by, cz + hd, cx - hw, by, cz + hd);
      addEdge(cx - hw, by, cz + hd, cx - hw, by, cz - hd);
      addEdge(cx - hw, ty, cz - hd, cx + hw, ty, cz - hd);
      addEdge(cx + hw, ty, cz - hd, cx + hw, ty, cz + hd);
      addEdge(cx + hw, ty, cz + hd, cx - hw, ty, cz + hd);
      addEdge(cx - hw, ty, cz + hd, cx - hw, ty, cz - hd);
      addEdge(cx - hw, by, cz - hd, cx - hw, ty, cz - hd);
      addEdge(cx + hw, by, cz - hd, cx + hw, ty, cz - hd);
      addEdge(cx + hw, by, cz + hd, cx + hw, ty, cz + hd);
      addEdge(cx - hw, by, cz + hd, cx - hw, ty, cz + hd);
    };

    addBox(0, 0, 0, 8.8, 0.25, 5.2);
    addBox(0, 0.25, 0.15, 7.6, 0.25, 4.4);
    addBox(0, 0.5, 0.25, 6.2, 0.25, 3.6);
    addBox(-2.9, 0.75, -0.3, 2.2, 2.75, 2.4);
    addBox(2.9, 0.75, -0.3, 2.2, 2.75, 2.4);
    addBox(0, 0.75, -0.1, 3.6, 3.35, 2.8);

    addEdge(-2.0, 4.1, 1.35, 0, 5.25, 1.35);
    addEdge(2.0, 4.1, 1.35, 0, 5.25, 1.35);
    addEdge(-2.0, 4.1, -1.5, 0, 5.25, -1.5);
    addEdge(2.0, 4.1, -1.5, 0, 5.25, -1.5);
    addEdge(0, 5.25, 1.35, 0, 5.25, -1.5);
    addEdge(-2.0, 4.1, 1.35, -2.0, 4.1, -1.5);
    addEdge(2.0, 4.1, 1.35, 2.0, 4.1, -1.5);

    for (let i = 0; i < 6; i++) {
      const px = -1.6 + i * 0.64;
      addEdge(px, 0.75, 1.25, px, 4.1, 1.25);
      addEdge(px - 0.11, 0.85, 1.25, px + 0.11, 0.85, 1.25);
      addEdge(px - 0.11, 3.98, 1.25, px + 0.11, 3.98, 1.25);
    }
    for (const wx of [-3.4, -2.9, -2.4, 2.4, 2.9, 3.4]) {
      addEdge(wx, 1.1, 0.9, wx, 3.15, 0.9);
    }
    for (const wy of [1.75, 2.55]) {
      addEdge(-3.95, wy, 0.9, -1.85, wy, 0.9);
      addEdge(1.85, wy, 0.9, 3.95, wy, 0.9);
    }

    const lineGeo = new THREE.BufferGeometry();
    lineGeo.setAttribute('position', new THREE.Float32BufferAttribute(lines, 3));

    const uniqueVerts: number[] = [];
    for (let i = 0; i < lines.length; i += 3) {
      if (i % 6 === 0) uniqueVerts.push(lines[i], lines[i + 1], lines[i + 2]);
    }
    const ptsGeo = new THREE.BufferGeometry();
    ptsGeo.setAttribute('position', new THREE.Float32BufferAttribute(uniqueVerts, 3));

    return { lineGeo, ptsGeo };
  };

  const eduGeoSet = buildBuildingGeometry();
  const eduLineMat = new THREE.LineBasicMaterial({
    color: opts.isDark ? 0x38bdf8 : 0x2563eb,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const eduPtsMat = new THREE.PointsMaterial({
    size: 0.14,
    map: haloTexture,
    color: opts.isDark ? 0x67e8f9 : 0x60a5fa,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    sizeAttenuation: true,
  });
  educationGroup.add(new THREE.LineSegments(eduGeoSet.lineGeo, eduLineMat), new THREE.Points(eduGeoSet.ptsGeo, eduPtsMat));

  const fgEduInner = new THREE.Group();
  const fgEduLineMat = new THREE.LineBasicMaterial({
    color: opts.isDark ? 0x38bdf8 : 0x2563eb,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const fgEduPtsMat = new THREE.PointsMaterial({
    size: 0.045,
    map: haloTexture,
    color: opts.isDark ? 0x7dd3fc : 0x3b82f6,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    sizeAttenuation: true,
  });
  const fgEduLines = new THREE.LineSegments(eduGeoSet.lineGeo, fgEduLineMat);
  const fgEduPts = new THREE.Points(eduGeoSet.ptsGeo, fgEduPtsMat);
  fgEduLines.position.y = -2.45;
  fgEduPts.position.y = -2.45;
  fgEduInner.add(fgEduLines, fgEduPts);
  fgEducationGroup.add(fgEduInner);

  disposables.push(eduGeoSet.lineGeo, eduGeoSet.ptsGeo, eduLineMat, eduPtsMat, fgEduLineMat, fgEduPtsMat);

  /* ========================================================================
     CHAPTER 04 — AUTHENTIC CERTIFICATION BADGES (CCNA, MD-102, AZ-104)
     ======================================================================== */
  const certsAnchor = curve.getPointAt(0.73);
  const badgePlaneGeo = new THREE.PlaneGeometry(2.15, 2.15);
  const fgBadgePlaneGeo = new THREE.PlaneGeometry(1, 1);
  const certReflGeo = new THREE.PlaneGeometry(2.15, 0.85);
  disposables.push(badgePlaneGeo, fgBadgePlaneGeo, certReflGeo);

  const loadedBadges: Array<{
    img: HTMLImageElement;
    relUrl: string;
    desktopMat: THREE.MeshBasicMaterial;
    desktopReflMat: THREE.MeshBasicMaterial;
    fgMat: THREE.MeshBasicMaterial;
    tex: THREE.Texture | null;
  }> = [];

  const certCardsDesktop: Array<{
    group: THREE.Group;
    cardMat: THREE.MeshBasicMaterial;
    reflMat: THREE.MeshBasicMaterial;
    baseLocal: THREE.Vector3;
    phase: number;
  }> = [];

  const fgBadgeNodes: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    phase: number;
  }> = [];

  const desktopCertOffsets: Array<[number, number, number]> = [
    [-5.8, 2.55, 1.4],
    [-3.1, 3.05, -0.8],
    [-4.8, 1.85, -3.4],
  ];

  const fallbackCanvas = document.createElement('canvas');
  fallbackCanvas.width = 4;
  fallbackCanvas.height = 4;
  const placeholderTex = new THREE.CanvasTexture(fallbackCanvas);
  disposables.push(placeholderTex);

  certUrls.slice(0, 3).forEach((relUrl, idx) => {
    const desktopMat = new THREE.MeshBasicMaterial({
      map: placeholderTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const desktopReflMat = new THREE.MeshBasicMaterial({
      map: placeholderTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });
    const fgMat = new THREE.MeshBasicMaterial({
      map: placeholderTex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
      fog: false,
      toneMapped: false,
    });

    const card = new THREE.Mesh(badgePlaneGeo, desktopMat);
    const refl = new THREE.Mesh(certReflGeo, desktopReflMat);
    refl.scale.y = -1;
    refl.position.y = -1.62;

    const holder = new THREE.Group();
    const [ox, oy, oz] = desktopCertOffsets[idx % desktopCertOffsets.length];
    const baseLocal = new THREE.Vector3(ox, oy, oz);
    holder.position.copy(baseLocal);
    holder.rotation.y = 0.16 - idx * 0.06;
    holder.add(card, refl);
    certsGroup.add(holder);

    const fgMesh = new THREE.Mesh(fgBadgePlaneGeo, fgMat);
    fgCertsGroup.add(fgMesh);

    disposables.push(desktopMat, desktopReflMat, fgMat);
    certCardsDesktop.push({
      group: holder,
      cardMat: desktopMat,
      reflMat: desktopReflMat,
      baseLocal,
      phase: idx * 1.4,
    });
    fgBadgeNodes.push({ mesh: fgMesh, mat: fgMat, phase: idx * 1.25 });

    const badgeImg = new Image();
    badgeImg.crossOrigin = 'anonymous';
    const badgeRecord = {
      img: badgeImg,
      relUrl,
      desktopMat,
      desktopReflMat,
      fgMat,
      tex: null as THREE.Texture | null,
    };
    loadedBadges.push(badgeRecord);

    badgeImg.onload = () => {
      const cleanTex = buildCleanBadgeTexture(badgeImg, relUrl, opts.isDark, maxAnisotropy);
      badgeRecord.tex = cleanTex;
      desktopMat.map = cleanTex;
      desktopReflMat.map = cleanTex;
      fgMat.map = cleanTex;
      desktopMat.needsUpdate = true;
      desktopReflMat.needsUpdate = true;
      fgMat.needsUpdate = true;
      disposables.push(cleanTex);
    };
    badgeImg.src = `${basePath}${relUrl}`;
  });

  /* ========================================================================
     CHAPTER 05 — CONNECTED PARTICLE NETWORK TOPOLOGY & PULSES
     ======================================================================== */
  const workAnchor = curve.getPointAt(0.91);
  const netNodeCount = isCompact ? 13 : 16;
  const nodePositions: THREE.Vector3[] = [];
  for (let i = 0; i < netNodeCount; i++) {
    const a = (i / netNodeCount) * Math.PI * 2;
    const r = 1.3 + ((i * 37) % 10) * 0.24;
    nodePositions.push(
      new THREE.Vector3(
        Math.cos(a) * r,
        Math.sin(i * 1.85) * 0.95,
        Math.sin(a) * r * 0.8
      )
    );
  }

  const edgePairs: Array<[number, number]> = [];
  const edgePosArr: number[] = [];
  for (let i = 0; i < netNodeCount; i++) {
    for (let j = i + 1; j < netNodeCount; j++) {
      if (nodePositions[i].distanceTo(nodePositions[j]) < 2.95 && edgePairs.length < 28) {
        edgePairs.push([i, j]);
        const p1 = nodePositions[i];
        const p2 = nodePositions[j];
        edgePosArr.push(p1.x, p1.y, p1.z, p2.x, p2.y, p2.z);
      }
    }
  }

  const topoNodeArr = new Float32Array(netNodeCount * 3);
  nodePositions.forEach((p, idx) => {
    topoNodeArr[idx * 3] = p.x;
    topoNodeArr[idx * 3 + 1] = p.y;
    topoNodeArr[idx * 3 + 2] = p.z;
  });

  const topoLineGeo = new THREE.BufferGeometry();
  topoLineGeo.setAttribute('position', new THREE.Float32BufferAttribute(edgePosArr, 3));
  const topoLineMat = new THREE.LineBasicMaterial({
    color: opts.isDark ? 0x1e3a5f : 0x94a3b8,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const fgTopoLineMat = new THREE.LineBasicMaterial({
    color: opts.isDark ? 0x38bdf8 : 0x2563eb,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });

  const topoNodesGeo = new THREE.BufferGeometry();
  topoNodesGeo.setAttribute('position', new THREE.BufferAttribute(topoNodeArr, 3));
  const topoNodesMat = new THREE.PointsMaterial({
    size: 0.44,
    map: haloTexture,
    color: opts.isDark ? 0x38bdf8 : 0x2563eb,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const fgTopoNodesMat = new THREE.PointsMaterial({
    size: 0.085,
    map: haloTexture,
    color: opts.isDark ? 0x38bdf8 : 0x2563eb,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    sizeAttenuation: true,
  });

  const pulseCount = Math.min(10, Math.max(4, edgePairs.length));
  const pulsePosArr = new Float32Array(pulseCount * 3);
  const topoPulsesGeo = new THREE.BufferGeometry();
  const topoPulseAttr = new THREE.BufferAttribute(pulsePosArr, 3);
  topoPulseAttr.setUsage(THREE.DynamicDrawUsage);
  topoPulsesGeo.setAttribute('position', topoPulseAttr);

  const topoPulsesMat = new THREE.PointsMaterial({
    size: 0.56,
    map: haloTexture,
    color: opts.isDark ? 0x67e8f9 : 0x60a5fa,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const fgTopoPulsesMat = new THREE.PointsMaterial({
    size: 0.11,
    map: haloTexture,
    color: opts.isDark ? 0xa5f3fc : 0x60a5fa,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    fog: false,
    toneMapped: false,
    sizeAttenuation: true,
  });

  workshopsGroup.add(
    new THREE.LineSegments(topoLineGeo, topoLineMat),
    new THREE.Points(topoNodesGeo, topoNodesMat),
    new THREE.Points(topoPulsesGeo, topoPulsesMat)
  );
  workshopsGroup.children.forEach((ch) => (ch.position.y = 1.95));

  const fgWorkInner = new THREE.Group();
  fgWorkInner.add(
    new THREE.LineSegments(topoLineGeo, fgTopoLineMat),
    new THREE.Points(topoNodesGeo, fgTopoNodesMat),
    new THREE.Points(topoPulsesGeo, fgTopoPulsesMat)
  );
  fgWorkshopsGroup.add(fgWorkInner);

  disposables.push(
    topoLineGeo,
    topoLineMat,
    fgTopoLineMat,
    topoNodesGeo,
    topoNodesMat,
    fgTopoNodesMat,
    topoPulsesGeo,
    topoPulsesMat,
    fgTopoPulsesMat
  );

  const setTheme = (isDark: boolean, accentHex: number, wireHex: number) => {
    loadedBadges.forEach((b) => {
      if (!b.img.complete || b.img.naturalWidth === 0) return;
      const prev = b.tex;
      const next = buildCleanBadgeTexture(b.img, b.relUrl, isDark, maxAnisotropy);
      b.tex = next;
      b.desktopMat.map = next;
      b.desktopReflMat.map = next;
      b.fgMat.map = next;
      b.desktopMat.needsUpdate = true;
      b.desktopReflMat.needsUpdate = true;
      b.fgMat.needsUpdate = true;
      prev?.dispose();
    });

    eduLineMat.color.setHex(accentHex);
    eduPtsMat.color.setHex(isDark ? 0x67e8f9 : 0x60a5fa);
    fgEduLineMat.color.setHex(accentHex);
    fgEduPtsMat.color.setHex(isDark ? 0x7dd3fc : 0x3b82f6);

    topoLineMat.color.setHex(wireHex);
    topoNodesMat.color.setHex(accentHex);
    topoPulsesMat.color.setHex(isDark ? 0x67e8f9 : 0x60a5fa);
    fgTopoLineMat.color.setHex(isDark ? 0x38bdf8 : 0x2563eb);
    fgTopoNodesMat.color.setHex(accentHex);
    fgTopoPulsesMat.color.setHex(isDark ? 0xa5f3fc : 0x60a5fa);
  };

  const smoothBand = (center: number, halfSpan: number, prog: number) => {
    const d = Math.abs(prog - center);
    if (d >= halfSpan) return 0;
    const t = 1 - d / halfSpan;
    return t * t * (3 - 2 * t);
  };

  const update: ChapterMilestonesHandle['update'] = ({
    time,
    pacedProg,
    profile,
    fgCam,
    tiltX,
    tiltY,
    isDark,
  }) => {
    const wEdu = smoothBand(0.5, 0.16, pacedProg);
    const wCerts = smoothBand(0.75, 0.16, pacedProg);
    const wWork = smoothBand(1.0, 0.18, pacedProg);

    const box = screenRectToCameraPlane(fgCam, profile.showcaseRect, 0);
    const swayX = tiltX * 0.045;
    const swayY = tiltY * 0.03;

    if (wWork > 0.01 && edgePairs.length > 0) {
      const arr = topoPulseAttr.array as Float32Array;
      for (let p = 0; p < pulseCount; p++) {
        const [aIdx, bIdx] = edgePairs[(p * 3) % edgePairs.length];
        const pA = nodePositions[aIdx];
        const pB = nodePositions[bIdx];
        const u = ((time * (0.45 + (p % 3) * 0.14) + p * 0.19) % 1 + 1) % 1;
        arr[p * 3] = pA.x + (pB.x - pA.x) * u;
        arr[p * 3 + 1] = pA.y + (pB.y - pA.y) * u;
        arr[p * 3 + 2] = pA.z + (pB.z - pA.z) * u;
      }
      topoPulseAttr.needsUpdate = true;
    }

    if (profile.isDesktop) {
      fgEducationGroup.visible = false;
      fgCertsGroup.visible = false;
      fgWorkshopsGroup.visible = false;

      const tightW = profile.viewW < 1380;

      educationGroup.visible = wEdu > 0.01;
      if (educationGroup.visible) {
        const gx = eduAnchor.x + (tightW ? 3.45 : 3.9);
        const gz = eduAnchor.z - 6.8;
        const gy = terrainHeight(gx, gz) - 0.15;
        educationGroup.position.set(gx, gy, gz);
        const rise = 0.28 + 0.72 * wEdu;
        const sXZ = tightW ? 0.88 : 0.96;
        educationGroup.scale.set(sXZ, sXZ * rise, sXZ);
        educationGroup.rotation.y = -0.34 + Math.sin(time * 0.25) * 0.03;
        eduLineMat.opacity = wEdu * (isDark ? 0.58 : 0.52);
        eduPtsMat.opacity = wEdu * (isDark ? 0.78 : 0.66);
      }

      certsGroup.visible = wCerts > 0.01;
      if (certsGroup.visible) {
        certsGroup.position.set(
          certsAnchor.x - (tightW ? 0.35 : 0),
          terrainHeight(certsAnchor.x, certsAnchor.z) + 0.1,
          certsAnchor.z - 6.2
        );
        certCardsDesktop.forEach((c) => {
          const floatY = Math.sin(time * 1.1 + c.phase) * 0.16;
          c.group.position.set(c.baseLocal.x, c.baseLocal.y + floatY, c.baseLocal.z);
          c.group.scale.setScalar(0.88 + 0.12 * wCerts);
          c.cardMat.opacity = wCerts * 0.98;
          c.reflMat.opacity = wCerts * (isDark ? 0.14 : 0.09);
        });
      }

      workshopsGroup.visible = wWork > 0.01;
      if (workshopsGroup.visible) {
        const wx = workAnchor.x + (tightW ? 3.55 : 4.2);
        const wz = workAnchor.z - 6.5;
        const wy = terrainHeight(wx, wz) + 0.15;
        workshopsGroup.position.set(wx, wy, wz);
        workshopsGroup.scale.setScalar(tightW ? 0.92 : 1.04);
        workshopsGroup.rotation.y = time * 0.08;
        const endFade = pacedProg > 0.95 ? 1 - ((pacedProg - 0.95) / 0.05) * 0.32 : 1;
        topoLineMat.opacity = wWork * endFade * (isDark ? 0.66 : 0.58);
        topoNodesMat.opacity = wWork * endFade * 0.95;
        topoPulsesMat.opacity = wWork * endFade * 0.98;
      }
      return;
    }

    // MOBILE & TABLET PATH: Crisp fog-free foreground showcase inside `box`
    educationGroup.visible = false;
    certsGroup.visible = false;
    workshopsGroup.visible = false;

    fgEducationGroup.visible = wEdu > 0.01;
    if (fgEducationGroup.visible) {
      const zPull = (1 - wEdu) * -0.7;
      fgEducationGroup.position.set(box.cx + swayX, box.cy + swayY, zPull);

      const sFit =
        Math.min((box.width * 0.86) / 8.8, (box.height * 0.86) / 5.25) * (0.86 + 0.14 * wEdu);
      const riseY = 0.45 + 0.55 * wEdu;
      fgEduInner.scale.set(sFit, sFit * riseY, sFit);
      fgEduInner.rotation.x = 0.14 + swayY * 0.4;
      fgEduInner.rotation.y = -0.32 + Math.sin(time * 0.35) * 0.08 + swayX * 0.5;
      fgEduLineMat.opacity = wEdu * (isDark ? 0.82 : 0.76);
      fgEduPtsMat.opacity = wEdu * (isDark ? 0.92 : 0.82);
    }

    fgCertsGroup.visible = wCerts > 0.01;
    if (fgCertsGroup.visible && fgBadgeNodes.length >= 3) {
      const zPull = (1 - wCerts) * -0.6;
      fgCertsGroup.position.set(box.cx + swayX, box.cy + swayY, zPull);

      const useSingleRow =
        (profile.tier === 'tablet-portrait' || profile.tier === 'large-mobile') &&
        box.width / Math.max(0.1, box.height) > 1.75;

      const [bCcna, bMd102, bAz104] = fgBadgeNodes;
      const revealScale = 0.86 + 0.14 * wCerts;

      if (useSingleRow) {
        const badgeSz = Math.min(box.height * 0.8, box.width * 0.28) * revealScale;
        const spreadX = Math.min(box.width * 0.33, badgeSz * 1.18);
        bCcna.mesh.scale.setScalar(badgeSz);
        bCcna.mesh.position.set(-spreadX, Math.sin(time * 1.1 + bCcna.phase) * 0.02, 0.02);
        bMd102.mesh.scale.setScalar(badgeSz);
        bMd102.mesh.position.set(0, Math.sin(time * 1.1 + bMd102.phase) * 0.02, 0.05);
        bAz104.mesh.scale.setScalar(badgeSz);
        bAz104.mesh.position.set(spreadX, Math.sin(time * 1.1 + bAz104.phase) * 0.02, 0.02);
      } else {
        const badgeSz = Math.min(box.height * 0.5, box.width * 0.38) * revealScale;
        const rowTopY = box.height * 0.22;
        const rowBotY = -box.height * 0.22;
        const halfSpreadX = Math.min(box.width * 0.27, badgeSz * 0.72);

        bCcna.mesh.scale.setScalar(badgeSz * 1.02);
        bCcna.mesh.position.set(0, rowTopY + Math.sin(time * 1.1 + bCcna.phase) * 0.016, 0.04);

        bMd102.mesh.scale.setScalar(badgeSz * 0.98);
        bMd102.mesh.position.set(
          -halfSpreadX,
          rowBotY + Math.sin(time * 1.1 + bMd102.phase) * 0.016,
          0.02
        );

        bAz104.mesh.scale.setScalar(badgeSz * 0.98);
        bAz104.mesh.position.set(
          halfSpreadX,
          rowBotY + Math.sin(time * 1.1 + bAz104.phase) * 0.016,
          0.02
        );
      }

      fgBadgeNodes.forEach((b, i) => {
        b.mesh.rotation.y = Math.sin(time * 0.75 + i * 1.3) * 0.06 + swayX * 0.45;
        b.mat.opacity = wCerts;
      });
    }

    fgWorkshopsGroup.visible = wWork > 0.01;
    if (fgWorkshopsGroup.visible) {
      const zPull = (1 - wWork) * -0.65;
      fgWorkshopsGroup.position.set(box.cx + swayX, box.cy + swayY, zPull);

      const sFit =
        Math.min((box.width * 0.88) / 7.2, (box.height * 0.88) / 2.6) * (0.86 + 0.14 * wWork);
      fgWorkInner.scale.setScalar(sFit);
      fgWorkInner.rotation.x = 0.18 + swayY * 0.3;
      fgWorkInner.rotation.y = time * 0.14 + swayX * 0.5;

      const endFade = pacedProg > 0.95 ? 1 - ((pacedProg - 0.95) / 0.05) * 0.35 : 1;
      fgTopoLineMat.opacity = wWork * endFade * (isDark ? 0.78 : 0.72);
      fgTopoNodesMat.opacity = wWork * endFade * 0.96;
      fgTopoPulsesMat.opacity = wWork * endFade;
    }
  };

  return {
    educationGroup,
    certsGroup,
    workshopsGroup,
    setTheme,
    update,
    dispose: () => {
      disposables.forEach((d) => d.dispose());
    },
  };
}
