/**
 * Modular 3D World Chapter Milestones for `#about` Journey:
 *   - Chapter 02: Floating Technology Brand Logo Cluster (CanvasTexture 3D cards)
 *   - Chapter 03: Restrained Architectural Blueprint Wireframe Academic Building
 *   - Chapter 04: Floating Real Certification Badges (CCNA, MD-102, AZ-104) + floor reflections
 *   - Chapter 05: Connected Particle Network Topology with Active Signal Pulses
 *
 * All assets reside inside the single shared WebGL `scene` so depth, camera movement,
 * pointer parallax, and fog react natively in 3D space.
 */

import * as THREE from 'three';

export interface TechLogoSpec {
  id: string;
  label: string;
  sub: string;
  color: string;
  drawMark: (ctx: CanvasRenderingContext2D, cx: number, cy: number, r: number, isDark: boolean) => void;
}

export interface ChapterMilestonesHandle {
  skillsGroup: THREE.Group;
  educationGroup: THREE.Group;
  certsGroup: THREE.Group;
  workshopsGroup: THREE.Group;
  setTheme: (isDark: boolean, accentHex: number, wireHex: number) => void;
  update: (opts: {
    time: number;
    pacedProg: number;
    compactLayout: boolean;
    cameraQuat: THREE.Quaternion;
    isDark: boolean;
  }) => void;
  dispose: () => void;
}

const TECH_LOGOS: TechLogoSpec[] = [
  {
    id: 'fortigate',
    label: 'FortiGate',
    sub: 'NGFW / SD-WAN',
    color: '#EE3124',
    drawMark: (ctx, cx, cy, r) => {
      // Classic Fortinet segmented grid emblem
      ctx.fillStyle = '#EE3124';
      const w = r * 0.42;
      const h = r * 0.28;
      const g = r * 0.1;
      const blocks: Array<[number, number]> = [
        [-1, -1], [0, -1], [1, -1],
        [-1, 0],           [1, 0],
        [-1, 1],  [0, 1],  [1, 1],
      ];
      blocks.forEach(([bx, by]) => {
        const rx = cx + bx * (w + g) - w * 0.5;
        const ry = cy + by * (h + g) - h * 0.5;
        ctx.beginPath();
        ctx.roundRect(rx, ry, w, h, 3);
        ctx.fill();
      });
    },
  },
  {
    id: 'sophos',
    label: 'Sophos',
    sub: 'XGS Firewall',
    color: '#005BC5',
    drawMark: (ctx, cx, cy, r, isDark) => {
      // Sophos shield & wave S
      ctx.strokeStyle = isDark ? '#38BDF8' : '#005BC5';
      ctx.lineWidth = 4.5;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx + r * 0.55, cy - r * 0.45);
      ctx.bezierCurveTo(cx - r * 0.7, cy - r * 0.65, cx - r * 0.6, cy - r * 0.05, cx, cy);
      ctx.bezierCurveTo(cx + r * 0.65, cy + r * 0.08, cx + r * 0.7, cy + r * 0.65, cx - r * 0.55, cy + r * 0.45);
      ctx.stroke();
    },
  },
  {
    id: 'azure',
    label: 'Azure',
    sub: 'VNets / AVD',
    color: '#0078D4',
    drawMark: (ctx, cx, cy, r) => {
      // Microsoft Azure stylized folded ribbon 'A'
      ctx.fillStyle = '#0078D4';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.12, cy - r * 0.72);
      ctx.lineTo(cx - r * 0.76, cy + r * 0.58);
      ctx.lineTo(cx - r * 0.25, cy + r * 0.58);
      ctx.lineTo(cx + r * 0.08, cy - r * 0.22);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = '#50E6FF';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.04, cy - r * 0.72);
      ctx.lineTo(cx + r * 0.76, cy + r * 0.58);
      ctx.lineTo(cx + r * 0.18, cy + r * 0.58);
      ctx.lineTo(cx - r * 0.34, cy + r * 0.24);
      ctx.lineTo(cx + r * 0.18, cy + r * 0.24);
      ctx.closePath();
      ctx.fill();
    },
  },
  {
    id: 'aws',
    label: 'AWS',
    sub: 'VPC / EC2',
    color: '#FF9900',
    drawMark: (ctx, cx, cy, r, isDark) => {
      ctx.fillStyle = isDark ? '#F8FAFC' : '#232F3E';
      ctx.font = `800 ${Math.round(r * 0.78)}px Inter, system-ui, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('aws', cx, cy - r * 0.16);

      // Iconic AWS smile arrow
      ctx.strokeStyle = '#FF9900';
      ctx.lineWidth = 4;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.58, cy + r * 0.32);
      ctx.quadraticCurveTo(cx, cy + r * 0.72, cx + r * 0.56, cy + r * 0.3);
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx + r * 0.42, cy + r * 0.22);
      ctx.lineTo(cx + r * 0.62, cy + r * 0.29);
      ctx.lineTo(cx + r * 0.5, cy + r * 0.48);
      ctx.stroke();
    },
  },
  {
    id: 'm365',
    label: 'M365',
    sub: 'Entra & Identity',
    color: '#4F6BED',
    drawMark: (ctx, cx, cy, r) => {
      const grad = ctx.createLinearGradient(cx - r, cy - r, cx + r, cy + r);
      grad.addColorStop(0, '#38BDF8');
      grad.addColorStop(1, '#4F46E5');
      ctx.strokeStyle = grad;
      ctx.lineWidth = 4.5;
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.68);
      ctx.lineTo(cx + r * 0.62, cy - r * 0.32);
      ctx.lineTo(cx + r * 0.62, cy + r * 0.36);
      ctx.lineTo(cx, cy + r * 0.68);
      ctx.lineTo(cx - r * 0.62, cy + r * 0.36);
      ctx.lineTo(cx - r * 0.62, cy - r * 0.32);
      ctx.closePath();
      ctx.stroke();

      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.68);
      ctx.lineTo(cx, cy + r * 0.12);
      ctx.lineTo(cx + r * 0.62, cy - r * 0.32);
      ctx.stroke();
    },
  },
  {
    id: 'intune',
    label: 'Intune',
    sub: 'MDM & Autopilot',
    color: '#0EA5E9',
    drawMark: (ctx, cx, cy, r) => {
      ctx.fillStyle = 'rgba(14, 165, 233, 0.22)';
      ctx.strokeStyle = '#0EA5E9';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx, cy - r * 0.68);
      ctx.lineTo(cx + r * 0.56, cy - r * 0.44);
      ctx.lineTo(cx + r * 0.52, cy + r * 0.18);
      ctx.quadraticCurveTo(cx, cy + r * 0.72, cx, cy + r * 0.72);
      ctx.quadraticCurveTo(cx, cy + r * 0.72, cx - r * 0.52, cy + r * 0.18);
      ctx.lineTo(cx - r * 0.56, cy - r * 0.44);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();

      ctx.strokeRect(cx - r * 0.24, cy - r * 0.22, r * 0.48, r * 0.34);
    },
  },
  {
    id: 'cisco',
    label: 'Cisco',
    sub: 'Switching / Routing',
    color: '#049FD9',
    drawMark: (ctx, cx, cy, r) => {
      const bars = [-3, -2, -1, 0, 1, 2, 3];
      const heights = [0.28, 0.46, 0.74, 0.42, 0.74, 0.46, 0.28];
      ctx.strokeStyle = '#049FD9';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      bars.forEach((b, i) => {
        const x = cx + b * (r * 0.21);
        const h = heights[i] * r * 0.76;
        ctx.beginPath();
        ctx.moveTo(x, cy - h * 0.5);
        ctx.lineTo(x, cy + h * 0.5);
        ctx.stroke();
      });
    },
  },
  {
    id: 'powershell',
    label: 'PowerShell',
    sub: 'Automation & Syslog',
    color: '#2563EB',
    drawMark: (ctx, cx, cy, r, isDark) => {
      ctx.fillStyle = '#1D4ED8';
      ctx.strokeStyle = isDark ? '#93C5FD' : '#60A5FA';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.roundRect(cx - r * 0.68, cy - r * 0.48, r * 1.36, r * 0.96, 8);
      ctx.fill();
      ctx.stroke();

      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 4.2;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.34, cy - r * 0.2);
      ctx.lineTo(cx - r * 0.04, cy);
      ctx.lineTo(cx - r * 0.34, cy + r * 0.2);
      ctx.moveTo(cx + r * 0.06, cy + r * 0.22);
      ctx.lineTo(cx + r * 0.4, cy + r * 0.22);
      ctx.stroke();
    },
  },
];

function paintLogoBadgeTexture(spec: TechLogoSpec, isDark: boolean): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;

  ctx.clearRect(0, 0, 256, 256);

  // Soft translucent card panel matching site theme
  const pad = 16;
  const size = 256 - pad * 2;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(pad, pad, size, size, 40);
  ctx.fillStyle = isDark ? 'rgba(13, 20, 34, 0.88)' : 'rgba(255, 255, 255, 0.92)';
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = isDark ? 'rgba(56, 189, 248, 0.38)' : 'rgba(37, 99, 235, 0.28)';
  ctx.stroke();
  ctx.restore();

  // Official brand mark centered in upper half
  spec.drawMark(ctx, 128, 102, 54, isDark);

  // Clean wordmark & specialty label
  ctx.fillStyle = isDark ? '#F8FAFC' : '#0F172A';
  ctx.font = '700 28px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(spec.label, 128, 178);

  ctx.fillStyle = isDark ? '#7DD3FC' : '#2563EB';
  ctx.font = '600 17px JetBrains Mono, monospace';
  ctx.fillText(spec.sub, 128, 210);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createChapterMilestones(opts: {
  scene: THREE.Scene;
  curve: THREE.CatmullRomCurve3;
  terrainHeight: (x: number, z: number) => number;
  basePath: string;
  isDark: boolean;
  isCompact: boolean;
  certUrls: string[];
  haloTexture: THREE.Texture;
}): ChapterMilestonesHandle {
  const { scene, curve, terrainHeight, basePath, isCompact, certUrls, haloTexture } = opts;

  const disposables: Array<{ dispose: () => void }> = [];
  const skillsGroup = new THREE.Group();
  const educationGroup = new THREE.Group();
  const certsGroup = new THREE.Group();
  const workshopsGroup = new THREE.Group();
  scene.add(skillsGroup, educationGroup, certsGroup, workshopsGroup);

  /* ========================================================================
     CHAPTER 02 — FLOATING 3D TECH LOGOS CLUSTER (LEFT SIDE OPPOSITE SKILLS TEXT)
     ======================================================================== */
  const skillsAnchor = curve.getPointAt(0.28);
  const logoNodes: Array<{
    mesh: THREE.Mesh;
    mat: THREE.MeshBasicMaterial;
    spec: TechLogoSpec;
    baseLocal: THREE.Vector3;
    phase: number;
  }> = [];

  const cardGeo = new THREE.PlaneGeometry(1.75, 1.75);
  disposables.push(cardGeo);

  // Staggered cloud cluster across X/Y/Z depths so camera movement reveals genuine parallax
  const offsets: Array<[number, number, number]> = [
    [-4.9, 2.95, 2.6],
    [-2.5, 3.65, 0.8],
    [-6.6, 1.65, -0.4],
    [-3.7, 1.75, -1.9],
    [-5.8, 3.25, -3.4],
    [-1.9, 2.25, -3.1],
    [-4.4, 0.85, 1.1],
    [-2.9, 2.85, -5.2],
  ];

  TECH_LOGOS.forEach((spec, idx) => {
    const tex = paintLogoBadgeTexture(spec, opts.isDark);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const mesh = new THREE.Mesh(cardGeo, mat);
    const [ox, oy, oz] = offsets[idx % offsets.length];
    const baseLocal = new THREE.Vector3(ox, oy, oz);
    mesh.position.copy(baseLocal);
    skillsGroup.add(mesh);
    disposables.push(tex, mat);
    logoNodes.push({ mesh, mat, spec, baseLocal, phase: idx * 0.9 });
  });

  /* ========================================================================
     CHAPTER 03 — ARCHITECTURAL WIREFRAME ACADEMIC BUILDING (RIGHT SIDE)
     ======================================================================== */
  const eduAnchor = curve.getPointAt(0.50);
  const buildingLines: number[] = [];
  const addEdge = (x1: number, y1: number, z1: number, x2: number, y2: number, z2: number) => {
    buildingLines.push(x1, y1, z1, x2, y2, z2);
  };
  const addBox = (cx: number, by: number, cz: number, w: number, h: number, d: number) => {
    const hw = w * 0.5;
    const hd = d * 0.5;
    const ty = by + h;
    // Bottom & top loops
    addEdge(cx - hw, by, cz - hd, cx + hw, by, cz - hd);
    addEdge(cx + hw, by, cz - hd, cx + hw, by, cz + hd);
    addEdge(cx + hw, by, cz + hd, cx - hw, by, cz + hd);
    addEdge(cx - hw, by, cz + hd, cx - hw, by, cz - hd);
    addEdge(cx - hw, ty, cz - hd, cx + hw, ty, cz - hd);
    addEdge(cx + hw, ty, cz - hd, cx + hw, ty, cz + hd);
    addEdge(cx + hw, ty, cz + hd, cx - hw, ty, cz + hd);
    addEdge(cx - hw, ty, cz + hd, cx - hw, ty, cz - hd);
    // Verticals
    addEdge(cx - hw, by, cz - hd, cx - hw, ty, cz - hd);
    addEdge(cx + hw, by, cz - hd, cx + hw, ty, cz - hd);
    addEdge(cx + hw, by, cz + hd, cx + hw, ty, cz + hd);
    addEdge(cx - hw, by, cz + hd, cx - hw, ty, cz + hd);
  };

  // Three-tier stepped academic plinth
  addBox(0, 0, 0, 8.8, 0.25, 5.2);
  addBox(0, 0.25, 0.15, 7.6, 0.25, 4.4);
  addBox(0, 0.5, 0.25, 6.2, 0.25, 3.6);

  // Main academic hall wings & central pavilion
  addBox(-2.9, 0.75, -0.3, 2.2, 2.75, 2.4);
  addBox(2.9, 0.75, -0.3, 2.2, 2.75, 2.4);
  addBox(0, 0.75, -0.1, 3.6, 3.35, 2.8);

  // Classical pediment roof ridge over central portico
  addEdge(-2.0, 4.1, 1.35, 0, 5.25, 1.35);
  addEdge(2.0, 4.1, 1.35, 0, 5.25, 1.35);
  addEdge(-2.0, 4.1, -1.5, 0, 5.25, -1.5);
  addEdge(2.0, 4.1, -1.5, 0, 5.25, -1.5);
  addEdge(0, 5.25, 1.35, 0, 5.25, -1.5);
  addEdge(-2.0, 4.1, 1.35, -2.0, 4.1, -1.5);
  addEdge(2.0, 4.1, 1.35, 2.0, 4.1, -1.5);

  // Six slender facade colonnade pillars
  for (let i = 0; i < 6; i++) {
    const px = -1.6 + i * 0.64;
    addEdge(px, 0.75, 1.25, px, 4.1, 1.25);
    addEdge(px - 0.11, 0.85, 1.25, px + 0.11, 0.85, 1.25);
    addEdge(px - 0.11, 3.98, 1.25, px + 0.11, 3.98, 1.25);
  }

  // Wing architectural mullion grids (subtle blueprint bays)
  for (const wx of [-3.4, -2.9, -2.4, 2.4, 2.9, 3.4]) {
    addEdge(wx, 1.1, 0.9, wx, 3.15, 0.9);
  }
  for (const wy of [1.75, 2.55]) {
    addEdge(-3.95, wy, 0.9, -1.85, wy, 0.9);
    addEdge(1.85, wy, 0.9, 3.95, wy, 0.9);
  }

  const eduLineGeo = new THREE.BufferGeometry();
  eduLineGeo.setAttribute('position', new THREE.Float32BufferAttribute(buildingLines, 3));
  const eduLineMat = new THREE.LineBasicMaterial({
    color: opts.isDark ? 0x38bdf8 : 0x2563eb,
    transparent: true,
    opacity: 0,
    depthWrite: false,
  });
  const eduLines = new THREE.LineSegments(eduLineGeo, eduLineMat);

  // Fine particle vertices along building corners for soft emerging glow
  const uniqueVerts: number[] = [];
  for (let i = 0; i < buildingLines.length; i += 3) {
    if (i % 6 === 0) uniqueVerts.push(buildingLines[i], buildingLines[i + 1], buildingLines[i + 2]);
  }
  const eduPtsGeo = new THREE.BufferGeometry();
  eduPtsGeo.setAttribute('position', new THREE.Float32BufferAttribute(uniqueVerts, 3));
  const eduPtsMat = new THREE.PointsMaterial({
    size: 0.14,
    map: haloTexture,
    color: opts.isDark ? 0x67e8f9 : 0x60a5fa,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const eduPts = new THREE.Points(eduPtsGeo, eduPtsMat);
  educationGroup.add(eduLines, eduPts);
  disposables.push(eduLineGeo, eduLineMat, eduPtsGeo, eduPtsMat);

  /* ========================================================================
     CHAPTER 04 — FLOATING REAL CERTIFICATION BADGES (LEFT SIDE OPPOSITE TEXT)
     ======================================================================== */
  const certsAnchor = curve.getPointAt(0.73);
  const certCards: Array<{
    group: THREE.Group;
    cardMat: THREE.MeshBasicMaterial;
    frameMat: THREE.LineBasicMaterial;
    reflMat: THREE.MeshBasicMaterial;
    baseLocal: THREE.Vector3;
    phase: number;
  }> = [];

  const certPlaneGeo = new THREE.PlaneGeometry(2.15, 2.15);
  const certFrameGeo = new THREE.EdgesGeometry(new THREE.BoxGeometry(2.36, 2.36, 0.04));
  const certReflGeo = new THREE.PlaneGeometry(2.15, 0.9);
  disposables.push(certPlaneGeo, certFrameGeo, certReflGeo);

  const texLoader = new THREE.TextureLoader();
  const certOffsets: Array<[number, number, number]> = [
    [-5.8, 2.55, 1.4],
    [-3.1, 3.05, -0.8],
    [-4.8, 1.85, -3.4],
  ];

  certUrls.slice(0, 3).forEach((relUrl, idx) => {
    const tex = texLoader.load(`${basePath}${relUrl}`);
    tex.colorSpace = THREE.SRGBColorSpace;
    const cardMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const frameMat = new THREE.LineBasicMaterial({
      color: opts.isDark ? 0x38bdf8 : 0x2563eb,
      transparent: true,
      opacity: 0,
    });
    const reflMat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });

    const card = new THREE.Mesh(certPlaneGeo, cardMat);
    const frame = new THREE.LineSegments(certFrameGeo, frameMat);
    const refl = new THREE.Mesh(certReflGeo, reflMat);
    refl.scale.y = -1;
    refl.position.y = -1.72;

    const holder = new THREE.Group();
    const [ox, oy, oz] = certOffsets[idx % certOffsets.length];
    const baseLocal = new THREE.Vector3(ox, oy, oz);
    holder.position.copy(baseLocal);
    holder.rotation.y = 0.24 - idx * 0.09;
    holder.add(card, frame, refl);

    certsGroup.add(holder);
    disposables.push(tex, cardMat, frameMat, reflMat);
    certCards.push({ group: holder, cardMat, frameMat, reflMat, baseLocal, phase: idx * 1.4 });
  });

  /* ========================================================================
     CHAPTER 05 — CONNECTED PARTICLE NETWORK TOPOLOGY & SIGNAL PULSES (RIGHT)
     ======================================================================== */
  const workAnchor = curve.getPointAt(0.91);
  const netNodeCount = isCompact ? 11 : 15;
  const nodePositions: THREE.Vector3[] = [];
  for (let i = 0; i < netNodeCount; i++) {
    const a = (i / netNodeCount) * Math.PI * 2;
    const r = 1.4 + ((i * 37) % 10) * 0.26;
    nodePositions.push(
      new THREE.Vector3(
        Math.cos(a) * r,
        1.95 + Math.sin(i * 1.9) * 1.05,
        Math.sin(a) * r * 0.85
      )
    );
  }

  const edgePairs: Array<[number, number]> = [];
  const edgePosArr: number[] = [];
  for (let i = 0; i < netNodeCount; i++) {
    for (let j = i + 1; j < netNodeCount; j++) {
      if (nodePositions[i].distanceTo(nodePositions[j]) < 3.05 && edgePairs.length < 28) {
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
  const topoLines = new THREE.LineSegments(topoLineGeo, topoLineMat);

  const topoNodesGeo = new THREE.BufferGeometry();
  topoNodesGeo.setAttribute('position', new THREE.BufferAttribute(topoNodeArr, 3));
  const topoNodesMat = new THREE.PointsMaterial({
    size: 0.42,
    map: haloTexture,
    color: opts.isDark ? 0x38bdf8 : 0x2563eb,
    transparent: true,
    opacity: 0,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const topoNodes = new THREE.Points(topoNodesGeo, topoNodesMat);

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
  const topoPulses = new THREE.Points(topoPulsesGeo, topoPulsesMat);
  workshopsGroup.add(topoLines, topoNodes, topoPulses);
  disposables.push(
    topoLineGeo,
    topoLineMat,
    topoNodesGeo,
    topoNodesMat,
    topoPulsesGeo,
    topoPulsesMat
  );

  const setTheme = (isDark: boolean, accentHex: number, wireHex: number) => {
    logoNodes.forEach((n) => {
      const prev = n.mat.map;
      const next = paintLogoBadgeTexture(n.spec, isDark);
      n.mat.map = next;
      n.mat.needsUpdate = true;
      prev?.dispose();
    });
    eduLineMat.color.setHex(accentHex);
    eduPtsMat.color.setHex(isDark ? 0x67e8f9 : 0x60a5fa);
    certCards.forEach((c) => c.frameMat.color.setHex(accentHex));
    topoLineMat.color.setHex(wireHex);
    topoNodesMat.color.setHex(accentHex);
    topoPulsesMat.color.setHex(isDark ? 0x67e8f9 : 0x60a5fa);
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
    compactLayout,
    cameraQuat,
    isDark,
  }) => {
    const isTiny = window.innerWidth < 640;

    // Chapter 02 — Floating Tech Logos (t ≈ 0.25)
    const wSkills = smoothBand(0.25, 0.24, pacedProg);
    skillsGroup.visible = wSkills > 0.01;
    if (skillsGroup.visible) {
      skillsGroup.position.set(
        compactLayout ? skillsAnchor.x : skillsAnchor.x,
        terrainHeight(skillsAnchor.x, skillsAnchor.z) + (compactLayout ? -1.45 : -0.15),
        skillsAnchor.z - 5.5
      );
      logoNodes.forEach((item, idx) => {
        const floatY = Math.sin(time * 1.15 + item.phase) * 0.18;
        const compactSpreadX = compactLayout ? 0.56 : 1.0;
        const compactShiftX = compactLayout ? 3.55 : 0;
        item.mesh.position.set(
          item.baseLocal.x * compactSpreadX + compactShiftX,
          item.baseLocal.y * (isTiny ? 0.68 : 1.0) + floatY,
          item.baseLocal.z
        );
        item.mesh.quaternion.copy(cameraQuat);
        const s = (isTiny ? 0.78 : 1.0) * (0.82 + 0.18 * wSkills);
        item.mesh.scale.setScalar(s);
        item.mat.opacity = wSkills * (idx > 5 && isTiny ? 0.65 : 0.94);
      });
    }

    // Chapter 03 — Architectural Academic Building (t ≈ 0.50)
    const wEdu = smoothBand(0.5, 0.24, pacedProg);
    educationGroup.visible = wEdu > 0.01;
    if (educationGroup.visible) {
      const gx = eduAnchor.x + (compactLayout ? -1.1 : 3.9);
      const gz = eduAnchor.z - 6.8;
      const gy = terrainHeight(gx, gz) - 0.15;
      educationGroup.position.set(gx, gy, gz);
      const rise = 0.28 + 0.72 * wEdu;
      const scaleXZ = compactLayout ? 0.74 : 0.96;
      educationGroup.scale.set(scaleXZ, scaleXZ * rise, scaleXZ);
      educationGroup.rotation.y = -0.34 + Math.sin(time * 0.25) * 0.03;
      eduLineMat.opacity = wEdu * (isDark ? 0.54 : 0.48);
      eduPtsMat.opacity = wEdu * (isDark ? 0.75 : 0.62);
    }

    // Chapter 04 — Three Authentic Floating Certification Badges (t ≈ 0.75)
    const wCerts = smoothBand(0.75, 0.24, pacedProg);
    certsGroup.visible = wCerts > 0.01;
    if (certsGroup.visible) {
      certsGroup.position.set(
        certsAnchor.x,
        terrainHeight(certsAnchor.x, certsAnchor.z) + (compactLayout ? -1.15 : 0.1),
        certsAnchor.z - 6.2
      );
      certCards.forEach((c) => {
        const floatY = Math.sin(time * 1.1 + c.phase) * 0.16;
        c.group.position.set(
          compactLayout ? c.baseLocal.x * 0.55 + 2.3 : c.baseLocal.x,
          c.baseLocal.y * (isTiny ? 0.7 : 1.0) + floatY,
          c.baseLocal.z
        );
        const s = (isTiny ? 0.74 : 1.0) * (0.85 + 0.15 * wCerts);
        c.group.scale.setScalar(s);
        c.cardMat.opacity = wCerts * 0.96;
        c.frameMat.opacity = wCerts * (isDark ? 0.42 : 0.35);
        c.reflMat.opacity = wCerts * (isDark ? 0.12 : 0.08);
      });
    }

    // Chapter 05 — Connected Digital Network Topology & Signal Pulses (t ≈ 1.0)
    const wWork = smoothBand(0.96, 0.26, pacedProg);
    workshopsGroup.visible = wWork > 0.01;
    if (workshopsGroup.visible) {
      const wx = workAnchor.x + (compactLayout ? -0.4 : 4.2);
      const wz = workAnchor.z - 6.5;
      const wy = terrainHeight(wx, wz) + (compactLayout ? -0.8 : 0.15);
      workshopsGroup.position.set(wx, wy, wz);
      workshopsGroup.scale.setScalar(compactLayout ? 0.78 : 1.04);
      workshopsGroup.rotation.y = time * 0.08;

      // Softly dissolve network near final exit into Experience
      const endFade = pacedProg > 0.95 ? 1 - ((pacedProg - 0.95) / 0.05) * 0.35 : 1;
      topoLineMat.opacity = wWork * endFade * (isDark ? 0.62 : 0.54);
      topoNodesMat.opacity = wWork * endFade * 0.92;
      topoPulsesMat.opacity = wWork * endFade * 0.96;

      if (edgePairs.length > 0) {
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
    }
  };

  return {
    skillsGroup,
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
