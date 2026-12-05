import * as THREE from 'three';
import type { SceneryId } from './sceneryData';
import type { WeatherMode } from './rules';
import type { InventoryCategoryId, MarketCourierStyle } from './marketInventory';
import { ArticulatedOutdoorNpcRig, createArticulatedOutdoorNpc } from './outdoorNpcRig';

export type TrackTextureFn = (tex: THREE.Texture) => THREE.Texture;

function makeCanvas(w: number, h: number): HTMLCanvasElement | null {
  if (typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

function finalizeTexture(
  canvas: HTMLCanvasElement | null,
  track: TrackTextureFn,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture | null {
  if (!canvas) return null;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  if (repeatX !== 1 || repeatY !== 1) {
    tex.wrapS = THREE.RepeatWrapping;
    tex.wrapT = THREE.RepeatWrapping;
    tex.repeat.set(repeatX, repeatY);
  }
  track(tex);
  return tex;
}

// ============================================================================
// 1. PROCEDURAL SURFACE & LABEL TEXTURES (ZERO EXTERNAL ASSETS / SRGB)
// ============================================================================

export function createStoreFloorTexture(
  kind: 'bodega' | 'machiya' | 'neomart',
  track: TrackTextureFn
): THREE.CanvasTexture | null {
  const c = makeCanvas(256, 256);
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  if (kind === 'bodega') {
    // Classic warm cream & terracotta checkered bodega linoleum tiles with fine grout seams
    const tile = 64;
    for (let y = 0; y < 4; y++) {
      for (let x = 0; x < 4; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? '#ede0cd' : '#a64d3b';
        ctx.fillRect(x * tile, y * tile, tile, tile);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fillRect(x * tile + 3, y * tile + 3, tile - 6, 8);
        ctx.strokeStyle = 'rgba(55,40,30,0.35)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x * tile + 1, y * tile + 1, tile - 2, tile - 2);
      }
    }
    return finalizeTexture(c, track, 5, 5);
  }

  if (kind === 'machiya') {
    // Warm Kyoto cedar planks + tatami weave accents
    ctx.fillStyle = '#9c744c';
    ctx.fillRect(0, 0, 256, 256);
    const plankH = 32;
    for (let r = 0; r < 8; r++) {
      ctx.fillStyle = r % 2 === 0 ? '#a47b52' : '#946b44';
      ctx.fillRect(0, r * plankH, 256, plankH - 1);
      ctx.strokeStyle = 'rgba(65,38,18,0.45)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(0, r * plankH);
      ctx.lineTo(256, r * plankH);
      ctx.stroke();
      // Subtle cedar wood grain striations
      ctx.strokeStyle = 'rgba(72,44,20,0.16)';
      for (let g = 0; g < 3; g++) {
        ctx.beginPath();
        ctx.moveTo(0, r * plankH + 7 + g * 8);
        ctx.lineTo(256, r * plankH + 9 + g * 8);
        ctx.stroke();
      }
      // Plank butt joint
      const jx = ((r * 83) % 210) + 20;
      ctx.strokeStyle = 'rgba(55,32,14,0.45)';
      ctx.beginPath();
      ctx.moveTo(jx, r * plankH);
      ctx.lineTo(jx, (r + 1) * plankH);
      ctx.stroke();
    }
    return finalizeTexture(c, track, 4, 4);
  }

  // Neo-Mart 2099: dark metallic floor grate with glowing cyan sub-channel grid
  ctx.fillStyle = '#0d1320';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(34,211,238,0.34)';
  ctx.lineWidth = 1.5;
  ctx.strokeRect(10, 10, 236, 236);
  // Anti-slip diamond tread dots
  ctx.fillStyle = 'rgba(148,163,184,0.22)';
  for (let y = 16; y < 256; y += 32) {
    for (let x = 16; x < 256; x += 32) {
      ctx.fillRect(x - 3, y - 1, 6, 2);
      ctx.fillRect(x - 1, y - 3, 2, 6);
    }
  }
  return finalizeTexture(c, track, 5, 5);
}

export function createStoreWallTexture(
  kind: 'bodega' | 'machiya' | 'neomart',
  track: TrackTextureFn
): THREE.CanvasTexture | null {
  const c = makeCanvas(256, 256);
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  if (kind === 'bodega') {
    // Upper warm painted cream plaster + wood chair rail + lower white subway tiles!
    ctx.fillStyle = '#e8dcc8';
    ctx.fillRect(0, 0, 256, 132);
    // Subtle plaster texture speckle
    ctx.fillStyle = 'rgba(120,90,60,0.06)';
    for (let i = 0; i < 90; i++) {
      ctx.fillRect((i * 37) % 256, (i * 23) % 130, 3, 2);
    }
    // Warm walnut chair-rail molding
    ctx.fillStyle = '#6c472c';
    ctx.fillRect(0, 128, 256, 12);
    ctx.fillStyle = '#8b5e3c';
    ctx.fillRect(0, 130, 256, 4);
    // Lower glazed ceramic subway tiles
    ctx.fillStyle = '#f5f0e6';
    ctx.fillRect(0, 140, 256, 116);
    ctx.strokeStyle = 'rgba(148,136,122,0.45)';
    ctx.lineWidth = 1.5;
    for (let row = 0; row < 6; row++) {
      const y = 140 + row * 20;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(256, y);
      ctx.stroke();
      const offset = row % 2 === 0 ? 0 : 22;
      for (let x = offset; x < 256; x += 44) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + 20);
        ctx.stroke();
      }
    }
    return finalizeTexture(c, track, 3, 1);
  }

  if (kind === 'machiya') {
    // Traditional Kyoto plaster + vertical dark timber wainscot slats (koshido)
    ctx.fillStyle = '#ded2be';
    ctx.fillRect(0, 0, 256, 146);
    ctx.fillStyle = '#472c1b';
    ctx.fillRect(0, 140, 256, 12);
    ctx.fillStyle = '#5c3a23';
    ctx.fillRect(0, 152, 256, 104);
    for (let x = 0; x < 256; x += 16) {
      ctx.fillStyle = x % 32 === 0 ? '#4d2f1c' : '#654026';
      ctx.fillRect(x, 152, 13, 104);
    }
    // Vertical timber structural posts
    ctx.fillStyle = '#382114';
    ctx.fillRect(0, 0, 14, 256);
    ctx.fillRect(242, 0, 14, 256);
    return finalizeTexture(c, track, 3, 1);
  }

  // Neo-Mart 2099: beveled carbon armor wall panels + rivet dots + subtle cyan seam
  ctx.fillStyle = '#111827';
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = '#273549';
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 240, 116);
  ctx.strokeRect(8, 132, 240, 116);
  ctx.fillStyle = '#06b6d4';
  ctx.fillRect(14, 124, 228, 3);
  ctx.fillStyle = '#64748b';
  [18, 234].forEach((rx) => {
    [18, 114, 142, 238].forEach((ry) => {
      ctx.fillRect(rx, ry, 4, 4);
    });
  });
  return finalizeTexture(c, track, 3, 1);
}

export function createStreetWindowBackdropTexture(
  kind: 'bodega' | 'machiya' | 'neomart',
  track: TrackTextureFn
): THREE.CanvasTexture | null {
  const c = makeCanvas(512, 256);
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;

  if (kind === 'bodega') {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#60a5fa');
    grad.addColorStop(0.55, '#bfdbfe');
    grad.addColorStop(0.56, '#64748b');
    grad.addColorStop(1, '#334155');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
    // Distant Klasik Cafe silhouette across the road!
    ctx.fillStyle = '#7c4a32';
    ctx.fillRect(160, 82, 190, 96);
    ctx.fillStyle = '#fef3c7';
    ctx.fillRect(178, 108, 154, 54);
    ctx.fillStyle = '#18181b';
    ctx.fillRect(195, 86, 120, 18);
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 12px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('KLASIK CAFE', 255, 99);
    // Street trees & crosswalk stripes
    ctx.fillStyle = '#16a34a';
    ctx.beginPath();
    ctx.arc(82, 112, 34, 0, Math.PI * 2);
    ctx.arc(432, 112, 34, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    for (let i = 0; i < 6; i++) {
      ctx.fillRect(160 + i * 32, 210, 18, 22);
    }
    return finalizeTexture(c, track);
  }

  if (kind === 'machiya') {
    const grad = ctx.createLinearGradient(0, 0, 0, 256);
    grad.addColorStop(0, '#fb923c');
    grad.addColorStop(0.55, '#fde68a');
    grad.addColorStop(0.56, '#78716c');
    grad.addColorStop(1, '#44403c');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 512, 256);
    // Distant pagoda silhouette & cherry blossom trees
    ctx.fillStyle = '#451a03';
    ctx.fillRect(236, 48, 40, 110);
    [68, 96, 124].forEach((y, idx) => {
      ctx.fillRect(216 - idx * 8, y, 80 + idx * 16, 10);
    });
    ctx.fillStyle = '#f9a8d4';
    ctx.beginPath();
    ctx.arc(96, 110, 42, 0, Math.PI * 2);
    ctx.arc(418, 115, 38, 0, Math.PI * 2);
    ctx.fill();
    return finalizeTexture(c, track);
  }

  // Neo-Mart 2099: rain-slicked cyberpunk night alley backdrop with glowing neon kanji towers
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, '#090d1a');
  grad.addColorStop(0.58, '#1e1b4b');
  grad.addColorStop(0.6, '#0f172a');
  grad.addColorStop(1, '#020617');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 256);
  [40, 145, 290, 395].forEach((bx, i) => {
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(bx, 30 + (i % 2) * 26, 78, 140);
    ctx.fillStyle = i % 2 === 0 ? '#06b6d4' : '#e879f9';
    ctx.fillRect(bx + 10, 54 + (i % 2) * 20, 58, 16);
    ctx.fillStyle = 'rgba(56,189,248,0.35)';
    ctx.fillRect(bx + 12, 185, 54, 48); // wet neon street reflection
  });
  return finalizeTexture(c, track);
}

export function createLabelTexture(
  title: string,
  subtitle: string,
  bgHex: string,
  accentHex: string,
  textHex: string,
  track: TrackTextureFn
): THREE.CanvasTexture | null {
  const c = makeCanvas(256, 128);
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = bgHex;
  ctx.fillRect(0, 0, 256, 128);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 256, 22);
  ctx.fillRect(0, 112, 256, 16);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 4;
  ctx.strokeRect(6, 6, 244, 116);
  ctx.fillStyle = textHex;
  ctx.font = 'bold 28px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(title, 128, 66);
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText(subtitle, 128, 96);
  return finalizeTexture(c, track);
}

export function createPosScreenTexture(
  storeTitle: string,
  accentHex: string,
  track: TrackTextureFn
): THREE.CanvasTexture | null {
  const c = makeCanvas(256, 192);
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#09090b';
  ctx.fillRect(0, 0, 256, 192);
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 256, 28);
  ctx.fillStyle = '#09090b';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText(storeTitle.toUpperCase(), 10, 19);
  ctx.fillStyle = '#e4e4e7';
  ctx.font = '13px monospace';
  const rows = [
    '1x ROAST BEANS    $22',
    '1x FRESH MILK     $18',
    '1x SYRUP PACK     $16',
    '1x CUP SLEEVES    $14',
    '0% WALK-IN FEE    $00',
  ];
  rows.forEach((r, idx) => {
    ctx.fillText(r, 12, 54 + idx * 22);
  });
  ctx.fillStyle = '#10b981';
  ctx.fillRect(10, 162, 236, 22);
  ctx.fillStyle = '#052e16';
  ctx.font = 'bold 13px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('TAP GOODS TO CHECKOUT', 128, 178);
  return finalizeTexture(c, track);
}

export function createChalkboardTexture(
  header: string,
  lines: string[],
  accentHex: string,
  track: TrackTextureFn
): THREE.CanvasTexture | null {
  const c = makeCanvas(256, 320);
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#1c2420';
  ctx.fillRect(0, 0, 256, 320);
  ctx.strokeStyle = accentHex;
  ctx.lineWidth = 6;
  ctx.strokeRect(10, 10, 236, 300);
  ctx.fillStyle = accentHex;
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(header, 128, 52);
  ctx.strokeStyle = 'rgba(255,255,255,0.28)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(28, 68);
  ctx.lineTo(228, 68);
  ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 18px sans-serif';
  lines.forEach((l, i) => {
    ctx.fillText(l, 128, 108 + i * 38);
  });
  return finalizeTexture(c, track);
}

// ============================================================================
// 2. MICROSCOPIC-PRECISION 5-CATEGORY INTERACTIVE COUNTER MERCHANDISE
// ============================================================================

export function buildPrecisionCounterGoods(
  parent: THREE.Group,
  counterTopY: number,
  counterZ: number,
  spreadScale: number,
  clickableMap: Map<InventoryCategoryId, THREE.Group>,
  track: TrackTextureFn
): void {
  clickableMap.clear();

  const beanLabelTex = createLabelTexture('KLASIK', 'WHOLE BEAN', '#f5e6cc', '#7c2d12', '#29170d', track);
  const milkLabelTex = createLabelTexture('DAIRY', 'FRESH MILK', '#f8fafc', '#2563eb', '#1e3a8a', track);
  const vanillaTex = createLabelTexture('VANILLA', 'SYRUP 750ML', '#fef3c7', '#b45309', '#451a03', track);
  const caramelTex = createLabelTexture('CARAMEL', 'SYRUP 750ML', '#ffedd5', '#c2410c', '#431407', track);
  const matchaTex = createLabelTexture('UJI', 'CEREMONIAL', '#dcfce7', '#15803d', '#052e16', track);
  const cupSleeveTex = createLabelTexture('KLASIK', 'CAFE CUPS', '#d6b588', '#451a03', '#29170d', track);

  const register = (
    category: InventoryCategoryId,
    xOffset: number,
    builder: (g: THREE.Group) => void
  ) => {
    const g = new THREE.Group();
    g.name = `market_goods_${category}`;
    g.position.set(xOffset * spreadScale, counterTopY, counterZ);
    g.userData.marketCategory = category;
    builder(g);

    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.46 * spreadScale, 0.46, 0.46),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.set(0, 0.21, 0);
    hitBox.userData.marketCategory = category;
    g.add(hitBox);

    g.traverse((obj) => {
      obj.userData.marketCategory = category;
    });
    parent.add(g);
    clickableMap.set(category, g);
  };

  // 1. COFFEE BEANS: Sculpted Lathe burlap sack + twine tie + individual bean mound + wooden scoop + gusseted foil bags
  register('beans', -0.96, (g) => {
    const burlapMat = new THREE.MeshStandardMaterial({ color: 0xc29a6b, roughness: 0.94 });
    const collarMat = new THREE.MeshStandardMaterial({ color: 0xd8b88c, roughness: 0.92 });
    const twineMat = new THREE.MeshStandardMaterial({ color: 0x78350f, roughness: 0.88 });
    const beanMat = new THREE.MeshStandardMaterial({ color: 0x3a1e11, roughness: 0.48, metalness: 0.08 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x9a6434, roughness: 0.72 });

    // Sculpted burlap sack profile using LatheGeometry
    const sackPts = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.145, 0.0),
      new THREE.Vector2(0.168, 0.09),
      new THREE.Vector2(0.156, 0.21),
      new THREE.Vector2(0.132, 0.27),
      new THREE.Vector2(0.146, 0.305),
      new THREE.Vector2(0.125, 0.305),
    ];
    const sack = new THREE.Mesh(new THREE.LatheGeometry(sackPts, 18), burlapMat);
    sack.position.set(-0.06, 0, 0);
    g.add(sack);

    // Rolled burlap cuff + twine drawstring ring
    const cuff = new THREE.Mesh(new THREE.TorusGeometry(0.135, 0.022, 8, 18), collarMat);
    cuff.rotation.x = Math.PI / 2;
    cuff.position.set(-0.06, 0.295, 0);
    const twine = new THREE.Mesh(new THREE.TorusGeometry(0.145, 0.008, 6, 18), twineMat);
    twine.rotation.x = Math.PI / 2;
    twine.position.set(-0.06, 0.245, 0);
    g.add(cuff, twine);

    // Printed curved medallion wrap on front of burlap sack (cleanly proud of Lathe belly)
    if (beanLabelTex) {
      const medallion = new THREE.Mesh(
        new THREE.CylinderGeometry(0.169, 0.176, 0.095, 16, 1, true, -0.44, 0.88),
        new THREE.MeshStandardMaterial({ map: beanLabelTex, roughness: 0.85, side: THREE.DoubleSide })
      );
      medallion.position.set(-0.06, 0.135, 0);
      g.add(medallion);
    }

    // Mound of roasted beans + 14 individually sculpted coffee bean kernels
    const mound = new THREE.Mesh(new THREE.SphereGeometry(0.124, 12, 8), beanMat);
    mound.scale.set(1, 0.36, 1);
    mound.position.set(-0.06, 0.285, 0);
    g.add(mound);
    const beanGeo = new THREE.CapsuleGeometry(0.012, 0.014, 4, 6);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const r = i % 3 === 0 ? 0.04 : 0.082;
      const kernel = new THREE.Mesh(beanGeo, beanMat);
      kernel.position.set(-0.06 + Math.cos(a) * r, 0.315 + (i % 2) * 0.012, Math.sin(a) * r);
      kernel.rotation.set(0.4 * i, a, 0.7);
      g.add(kernel);
    }

    // Wooden coffee scoop tucked into the beans
    const scoopHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.01, 0.11, 8), woodMat);
    scoopHandle.position.set(-0.01, 0.355, 0.02);
    scoopHandle.rotation.z = -0.52;
    g.add(scoopHandle);

    // Specialty foil roast bag with crimped seal, degassing valve & printed label
    const foilMat = new THREE.MeshStandardMaterial({ color: 0x5c1d10, roughness: 0.36, metalness: 0.28 });
    const bagBody = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.23, 0.082), foilMat);
    bagBody.position.set(0.13, 0.115, 0.04);
    bagBody.rotation.y = -0.26;
    const bagCrimp = new THREE.Mesh(new THREE.BoxGeometry(0.134, 0.022, 0.018), foilMat);
    bagCrimp.position.set(0.13, 0.24, 0.04);
    bagCrimp.rotation.y = -0.26;
    const valve = new THREE.Mesh(
      new THREE.CylinderGeometry(0.011, 0.011, 0.008, 8),
      new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.3, metalness: 0.7 })
    );
    valve.rotation.x = Math.PI / 2;
    valve.position.set(0.12, 0.185, 0.084);
    g.add(bagBody, bagCrimp, valve);
    if (beanLabelTex) {
      const frontLabel = new THREE.Mesh(
        new THREE.PlaneGeometry(0.105, 0.095),
        new THREE.MeshStandardMaterial({ map: beanLabelTex, roughness: 0.5 })
      );
      frontLabel.position.set(0.118, 0.115, 0.083);
      frontLabel.rotation.y = -0.26;
      g.add(frontLabel);
    }
  });

  // 2. MILK & DAIRY: Ribbed slatted industrial dairy crate + sculpted gable-top cartons + glass cream bottles
  register('milk', -0.48, (g) => {
    const crateMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.52, metalness: 0.08 });
    const cartonMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.36 });
    const capMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.32 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0xfef9c3,
      roughness: 0.14,
      metalness: 0.12,
    });
    const foilCapMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.25, metalness: 0.85 });

    // Open-framed ribbed dairy crate (floor + 4 corner posts + top/bottom perimeter rails!)
    const floor = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.02, 0.3), crateMat);
    floor.position.set(0, 0.01, 0);
    g.add(floor);
    [
      [-0.18, -0.14],
      [0.18, -0.14],
      [-0.18, 0.14],
      [0.18, 0.14],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.14, 0.025), crateMat);
      post.position.set(px, 0.075, pz);
      g.add(post);
    });
    [0.045, 0.125].forEach((ry) => {
      [-0.14, 0.14].forEach((rz) => {
        const railF = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.024, 0.016), crateMat);
        railF.position.set(0, ry, rz);
        g.add(railF);
      });
      [-0.18, 0.18].forEach((rx) => {
        const railS = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.024, 0.3), crateMat);
        railS.position.set(rx, ry, 0);
        g.add(railS);
      });
    });

    // 3 Gable-Top Milk Cartons (rectangular body + triangular pitched gable roof + top fin + screw spout cap + label)
    const gableShape = new THREE.Shape();
    gableShape.moveTo(-0.048, 0);
    gableShape.lineTo(0.048, 0);
    gableShape.lineTo(0, 0.048);
    gableShape.closePath();
    const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 0.096, bevelEnabled: false });
    gableGeo.translate(0, 0, -0.048);

    [
      [-0.1, -0.06],
      [0.02, -0.06],
      [-0.1, 0.06],
    ].forEach(([cx, cz]) => {
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.19, 0.096), cartonMat);
      body.position.set(cx, 0.115, cz);
      const roof = new THREE.Mesh(gableGeo, cartonMat);
      roof.rotation.y = Math.PI / 2;
      roof.position.set(cx, 0.21, cz);
      const fin = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.022, 0.012), cartonMat);
      fin.position.set(cx, 0.265, cz);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.015, 0.016, 10), capMat);
      cap.position.set(cx, 0.242, cz + 0.024);
      cap.rotation.x = 0.52;
      g.add(body, roof, fin, cap);

      if (milkLabelTex) {
        const lbl = new THREE.Mesh(
          new THREE.PlaneGeometry(0.084, 0.11),
          new THREE.MeshStandardMaterial({ map: milkLabelTex, roughness: 0.45 })
        );
        lbl.position.set(cx, 0.145, cz + 0.049);
        g.add(lbl);
      }
    });

    // Chilled Glass Cream Bottle (LatheGeometry) in front-right slot of crate
    const bottlePts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.042, 0),
      new THREE.Vector2(0.045, 0.12),
      new THREE.Vector2(0.024, 0.19),
      new THREE.Vector2(0.022, 0.245),
      new THREE.Vector2(0.026, 0.252),
    ];
    const bottle = new THREE.Mesh(new THREE.LatheGeometry(bottlePts, 14), glassMat);
    bottle.position.set(0.09, 0.02, 0.06);
    const foilCap = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.02, 12), foilCapMat);
    foilCap.position.set(0.09, 0.275, 0.06);
    g.add(bottle, foilCap);
  });

  // 3. SYRUPS & MATCHA: Brass-bracketed walnut caddy + Lathe glass bottles with pump spouts + Uji Matcha tin & bamboo whisk
  register('syrup', 0.0, (g) => {
    const walnutMat = new THREE.MeshStandardMaterial({ color: 0x54341e, roughness: 0.72 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a13b, roughness: 0.25, metalness: 0.85 });
    const pumpMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.3 });

    const caddyBase = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.055, 0.22), walnutMat);
    caddyBase.position.set(0, 0.028, 0);
    g.add(caddyBase);
    // Brass corner brackets
    [
      [-0.205, 0.105],
      [0.205, 0.105],
      [-0.205, -0.105],
      [0.205, -0.105],
    ].forEach(([bx, bz]) => {
      const brk = new THREE.Mesh(new THREE.BoxGeometry(0.024, 0.06, 0.024), brassMat);
      brk.position.set(bx, 0.03, bz);
      g.add(brk);
    });

    // Sculpted tall glass syrup bottle profile (LatheGeometry)
    const syrupPts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.038, 0),
      new THREE.Vector2(0.04, 0.15),
      new THREE.Vector2(0.022, 0.21),
      new THREE.Vector2(0.018, 0.255),
    ];
    const syrupGeo = new THREE.LatheGeometry(syrupPts, 14);
    const bottles: Array<{ x: number; hex: number; tex: THREE.CanvasTexture | null }> = [
      { x: -0.14, hex: 0xf59e0b, tex: vanillaTex },
      { x: -0.02, hex: 0xc2410c, tex: caramelTex },
    ];
    bottles.forEach(({ x, hex, tex }) => {
      const bMesh = new THREE.Mesh(
        syrupGeo,
        new THREE.MeshStandardMaterial({ color: hex, roughness: 0.16, metalness: 0.1 })
      );
      bMesh.position.set(x, 0.055, 0);
      const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.022, 10), pumpMat);
      collar.position.set(x, 0.312, 0);
      const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.042, 8), pumpMat);
      stem.position.set(x, 0.34, 0);
      const spout = new THREE.Mesh(new THREE.BoxGeometry(0.016, 0.014, 0.055), pumpMat);
      spout.position.set(x, 0.358, 0.02);
      g.add(bMesh, collar, stem, spout);
      if (tex) {
        const lbl = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0415, 0.0415, 0.095, 14, 1, true, -0.9, 1.8),
          new THREE.MeshStandardMaterial({ map: tex, roughness: 0.42 })
        );
        lbl.position.set(x, 0.145, 0);
        g.add(lbl);
      }
    });

    // Ceremonial Uji Matcha Tin with gold lid + bamboo Chasen whisk
    const tin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.14, 16),
      new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.34, metalness: 0.35 })
    );
    tin.position.set(0.115, 0.125, -0.01);
    const tinLid = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.024, 16), brassMat);
    tinLid.position.set(0.115, 0.205, -0.01);
    g.add(tin, tinLid);
    if (matchaTex) {
      const mLbl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.0512, 0.0512, 0.088, 14, 1, true, -1.0, 2.0),
        new THREE.MeshStandardMaterial({ map: matchaTex, roughness: 0.45 })
      );
      mLbl.position.set(0.115, 0.125, -0.01);
      g.add(mLbl);
    }
    const bambooMat = new THREE.MeshStandardMaterial({ color: 0xd6b072, roughness: 0.75 });
    const whiskHandle = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.05, 10), bambooMat);
    whiskHandle.position.set(0.175, 0.08, 0.065);
    const whiskTines = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.014, 0.068, 12, 1, true), bambooMat);
    whiskTines.position.set(0.175, 0.138, 0.065);
    g.add(whiskHandle, whiskTines);
  });

  // 4. CUPS & LIDS: Stainless steel counter dispenser + stacked kraft cups with ribbed collars + sip lids + stirrers
  register('cups', 0.48, (g) => {
    const steelMat = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.3, metalness: 0.78 });
    const kraftMat = new THREE.MeshStandardMaterial({ color: 0xd6b285, roughness: 0.78 });
    const sleeveMat = new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: cupSleeveTex ?? undefined,
      roughness: 0.8,
    });
    const lidMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.42 });

    // Brushed steel dispenser cradle
    const stand = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.075, 0.24), steelMat);
    stand.position.set(0, 0.038, 0);
    g.add(stand);

    // Two visible multi-cup nested stacks (each showing distinct stacked lip rims!)
    [-0.085, 0.075].forEach((cx, sIdx) => {
      const count = sIdx === 0 ? 5 : 6;
      const baseCup = new THREE.Mesh(new THREE.CylinderGeometry(0.054, 0.04, 0.14, 14), kraftMat);
      baseCup.position.set(cx, 0.145, -0.025);
      const sleeve = new THREE.Mesh(new THREE.CylinderGeometry(0.051, 0.045, 0.072, 14, 1, true), sleeveMat);
      sleeve.position.set(cx, 0.145, -0.025);
      g.add(baseCup, sleeve);
      for (let i = 0; i < count; i++) {
        const rim = new THREE.Mesh(new THREE.TorusGeometry(0.054, 0.006, 6, 16), kraftMat);
        rim.rotation.x = Math.PI / 2;
        rim.position.set(cx, 0.215 + i * 0.017, -0.025);
        g.add(rim);
      }
    });

    // Nested stack of sip-through black coffee lids with raised dome edge
    for (let i = 0; i < 4; i++) {
      const lid = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.06, 0.018, 16), lidMat);
      lid.position.set(-0.02, 0.084 + i * 0.022, 0.08);
      g.add(lid);
    }
    const sipBump = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.012, 0.014), lidMat);
    sipBump.position.set(-0.02, 0.165, 0.12);
    g.add(sipBump);

    // Mini wooden stirrer caddy
    const cupHolder = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.024, 0.08, 10), steelMat);
    cupHolder.position.set(0.14, 0.115, 0.07);
    g.add(cupHolder);
    const stickMat = new THREE.MeshStandardMaterial({ color: 0xdec094, roughness: 0.8 });
    for (let i = 0; i < 6; i++) {
      const stick = new THREE.Mesh(new THREE.BoxGeometry(0.005, 0.12, 0.003), stickMat);
      stick.position.set(0.13 + (i % 3) * 0.01, 0.16, 0.065 + Math.floor(i / 3) * 0.01);
      stick.rotation.z = (i - 2.5) * 0.07;
      g.add(stick);
    }
  });

  // 5. PASTRIES: Slatted oak baker's tray + parchment doily + segmented croissants + sprinkled donuts + acrylic sneeze guard!
  register('pastries', 0.96, (g) => {
    const oakMat = new THREE.MeshStandardMaterial({ color: 0x854d1e, roughness: 0.72 });
    const doilyMat = new THREE.MeshStandardMaterial({ color: 0xfef9f0, roughness: 0.92 });
    const pastryMat = new THREE.MeshStandardMaterial({ color: 0xd9822b, roughness: 0.52 });
    const doughMat = new THREE.MeshStandardMaterial({ color: 0xeba955, roughness: 0.62 });
    const pinkGlaze = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.24 });
    const chocoGlaze = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.26 });
    const glassDomeMat = new THREE.MeshStandardMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.22,
      roughness: 0.08,
      metalness: 0.15,
      depthWrite: false,
    });

    // Rim-framed bakery tray + parchment sheet
    const tray = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.036, 0.32), oakMat);
    tray.position.set(0, 0.018, 0);
    const paper = new THREE.Mesh(new THREE.BoxGeometry(0.39, 0.004, 0.27), doilyMat);
    paper.position.set(0, 0.038, 0);
    g.add(tray, paper);

    // 2 Multi-segment flaky crescent croissants (5 graduated curved pastry segments each!)
    [-0.1, 0.1].forEach((cx) => {
      const crGroup = new THREE.Group();
      crGroup.position.set(cx, 0.062, -0.06);
      const segs: Array<[number, number, number]> = [
        [-0.052, 0.018, 0.016],
        [-0.028, 0.006, 0.024],
        [0, 0, 0.03],
        [0.028, 0.006, 0.024],
        [0.052, 0.018, 0.016],
      ];
      segs.forEach(([sx, sz, r]) => {
        const seg = new THREE.Mesh(new THREE.SphereGeometry(r, 9, 7), pastryMat);
        seg.scale.set(0.85, 0.85, 1.05);
        seg.position.set(sx, 0, sz);
        crGroup.add(seg);
      });
      g.add(crGroup);
    });

    // 2 Frosted Donuts with colorful micro sprinkles
    const sprinkleColors = [0xfef08a, 0x38bdf8, 0xf8fafc, 0x4ade80];
    [
      [-0.095, pinkGlaze],
      [0.095, chocoGlaze],
    ].forEach(([dx, glaze]) => {
      const x = dx as number;
      const base = new THREE.Mesh(new THREE.TorusGeometry(0.044, 0.02, 8, 16), doughMat);
      base.rotation.x = Math.PI / 2;
      base.position.set(x, 0.058, 0.068);
      const icing = new THREE.Mesh(
        new THREE.TorusGeometry(0.044, 0.018, 8, 16),
        glaze as THREE.Material
      );
      icing.rotation.x = Math.PI / 2;
      icing.position.set(x, 0.068, 0.068);
      g.add(base, icing);
      for (let s = 0; s < 6; s++) {
        const ang = (s / 6) * Math.PI * 2;
        const spr = new THREE.Mesh(
          new THREE.BoxGeometry(0.012, 0.005, 0.005),
          new THREE.MeshStandardMaterial({ color: sprinkleColors[s % sprinkleColors.length], roughness: 0.4 })
        );
        spr.position.set(x + Math.cos(ang) * 0.042, 0.086, 0.068 + Math.sin(ang) * 0.042);
        spr.rotation.y = ang + 0.5;
        g.add(spr);
      }
    });

    // Clear curved acrylic bakery sneeze-guard cover with brass hinge pins
    const guard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.16, 0.16, 0.42, 14, 1, true, 0, Math.PI),
      glassDomeMat
    );
    guard.rotation.z = Math.PI / 2;
    guard.position.set(0, 0.036, 0);
    g.add(guard);
  });
}

// ============================================================================
// 3. DETAILED CHECKOUT COUNTER HARDWARE (POS REGISTER, SCANNER, BELL, PLACARD)
// ============================================================================

export function buildCheckoutCounterHardware(
  parent: THREE.Group,
  counterTopY: number,
  counterZ: number,
  storeName: string,
  accentHex: string,
  isCyber: boolean,
  track: TrackTextureFn
): void {
  const posGroup = new THREE.Group();
  posGroup.name = 'checkout_pos_hardware';
  posGroup.position.set(1.64, counterTopY, counterZ + 0.06);
  posGroup.rotation.y = -0.26;

  const casingMat = new THREE.MeshStandardMaterial({
    color: isCyber ? 0x0f172a : 0x27272a,
    roughness: 0.34,
    metalness: 0.62,
  });
  const metalMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.25, metalness: 0.85 });
  const screenTex = createPosScreenTexture(storeName, accentHex, track);

  // Cash drawer base with metallic key cylinder
  const drawer = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.095, 0.34), casingMat);
  drawer.position.set(0, 0.048, 0);
  const keyLock = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.01, 10), metalMat);
  keyLock.rotation.x = Math.PI / 2;
  keyLock.position.set(0, 0.052, 0.174);
  posGroup.add(drawer, keyLock);

  // Articulated POS Touchscreen Monitor facing the vendor + customer price pole facing player
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 0.14, 10), casingMat);
  neck.position.set(0, 0.15, -0.02);
  const screenHousing = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, 0.028), casingMat);
  screenHousing.position.set(0, 0.25, 0.0);
  screenHousing.rotation.x = -0.28;
  const screenFace = new THREE.Mesh(
    new THREE.PlaneGeometry(0.29, 0.19),
    new THREE.MeshStandardMaterial({
      map: screenTex ?? undefined,
      emissiveMap: screenTex ?? undefined,
      emissive: 0xffffff,
      emissiveIntensity: 0.75,
      roughness: 0.18,
    })
  );
  screenFace.position.set(0, 0.25, 0.016);
  screenFace.rotation.x = -0.28;
  posGroup.add(neck, screenHousing, screenFace);

  // Thermal receipt printer with crisp white paper receipt curled out of slot
  const printer = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.09, 0.13), casingMat);
  printer.position.set(-0.26, 0.045, 0.02);
  const receipt = new THREE.Mesh(
    new THREE.PlaneGeometry(0.068, 0.09),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.85, side: THREE.DoubleSide })
  );
  receipt.position.set(-0.26, 0.125, 0.045);
  receipt.rotation.x = 0.25;
  posGroup.add(printer, receipt);

  // Card reader tap pad on left flank
  const cardPad = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.035, 0.13), casingMat);
  cardPad.position.set(-0.26, 0.02, 0.16);
  cardPad.rotation.x = 0.22;
  const cardScreen = new THREE.Mesh(
    new THREE.PlaneGeometry(0.064, 0.042),
    new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      emissive: 0x0284c7,
      emissiveIntensity: 0.85,
    })
  );
  cardScreen.position.set(-0.26, 0.043, 0.145);
  cardScreen.rotation.x = -Math.PI / 2 + 0.22;
  posGroup.add(cardPad, cardScreen);

  parent.add(posGroup);

  // Countertop brass service bell + laminated price placard on far-left flank
  const bellGroup = new THREE.Group();
  bellGroup.position.set(-1.52, counterTopY, counterZ + 0.16);
  const bellBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.056, 0.062, 0.016, 14),
    new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.5 })
  );
  bellBase.position.y = 0.008;
  const bellDome = new THREE.Mesh(
    new THREE.SphereGeometry(0.048, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
    new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.2, metalness: 0.88 })
  );
  bellDome.position.y = 0.016;
  const bellPin = new THREE.Mesh(
    new THREE.CylinderGeometry(0.01, 0.01, 0.016, 8),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.22, metalness: 0.88 })
  );
  bellPin.position.y = 0.068;
  bellGroup.add(bellBase, bellDome, bellPin);
  parent.add(bellGroup);
}

// ============================================================================
// 4. MICROSCOPIC-PRECISION ARTICULATED VENDOR MODELS (ZERO STICKMEN!)
// ============================================================================

export function buildPrecisionVendorNpc(sceneryId: SceneryId): ArticulatedOutdoorNpcRig {
  const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.26, metalness: 0.82 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x451a03, roughness: 0.75 });
  const paperMat = new THREE.MeshStandardMaterial({ color: 0xfefce8, roughness: 0.9 });

  if (sceneryId === 'japanese_tranquility') {
    const rig = createArticulatedOutdoorNpc({
      shirtHex: 0x1e3a5f,
      pantsHex: 0x1e293b,
      skinHex: 0xebc6a8,
      hairHex: 0x374151,
      hairStyle: 'short',
      isKimono: true,
      obiHex: 0x991b1b,
      seed: 41,
    });
    // Knotted white hachimaki headband with twin cloth tie tails at back (headwear slot sits at y=0.24 crown)
    const clothMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.78 });
    const headband = new THREE.Mesh(new THREE.TorusGeometry(0.146, 0.019, 8, 18), clothMat);
    headband.rotation.x = Math.PI / 2;
    headband.position.set(0, -0.048, 0);
    const knot = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), clothMat);
    knot.position.set(0, -0.048, -0.155);
    [-0.024, 0.024].forEach((tx, idx) => {
      const tail = new THREE.Mesh(new THREE.BoxGeometry(0.026, 0.11, 0.008), clothMat);
      tail.position.set(tx, -0.105, -0.165);
      tail.rotation.z = idx === 0 ? 0.2 : -0.2;
      rig.slots.headwear.add(tail);
    });
    // Dignified neat grey mustache/goatee
    const goatee = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.014, 0.024, 4, 6),
      new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.88 })
    );
    goatee.position.set(0, -0.188, 0.13);
    rig.slots.headwear.add(headband, knot, goatee);

    // Traditional wooden Japanese Soroban Abacus held in left hand
    const abacusFrame = new THREE.Mesh(
      new THREE.BoxGeometry(0.16, 0.095, 0.018),
      new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.72 })
    );
    abacusFrame.position.set(0, 0.01, 0.04);
    for (let c = -2; c <= 2; c++) {
      const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.003, 0.082, 6), brassMat);
      rod.position.set(c * 0.026, 0.01, 0.042);
      const bead = new THREE.Mesh(
        new THREE.SphereGeometry(0.01, 6, 5),
        new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.5 })
      );
      bead.position.set(c * 0.026, 0.01 + (c % 2) * 0.018, 0.045);
      abacusFrame.add(rod, bead);
    }
    rig.slots.leftHandProp.add(abacusFrame);
    return rig;
  }

  if (sceneryId === 'cyberpunk_neon') {
    const rig = createArticulatedOutdoorNpc({
      shirtHex: 0x0f172a,
      pantsHex: 0x18181b,
      skinHex: 0xe6be9e,
      hairHex: 0x7c3aed,
      hairStyle: 'bob',
      collarNeonHex: 0x22d3ee,
      seed: 77,
    });
    const cyanHolo = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 1.6,
      roughness: 0.12,
      metalness: 0.72,
    });
    const magHolo = new THREE.MeshStandardMaterial({
      color: 0xf5d0fe,
      emissive: 0xd946ef,
      emissiveIntensity: 1.5,
      roughness: 0.16,
    });
    const darkAlloy = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.28, metalness: 0.8 });

    // Wrap-around holographic cyber visor + side optical lens + micro comms earpiece antenna
    const visor = new THREE.Mesh(new THREE.BoxGeometry(0.225, 0.052, 0.085), cyanHolo);
    visor.position.set(0, -0.105, 0.125);
    const visorBridge = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.014, 0.095), darkAlloy);
    visorBridge.position.set(0, -0.078, 0.12);
    const earPod = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.02, 10), darkAlloy);
    earPod.rotation.z = Math.PI / 2;
    earPod.position.set(0.145, -0.108, 0.01);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.003, 0.004, 0.11, 6), magHolo);
    antenna.position.set(0.155, -0.04, -0.01);
    rig.slots.headwear.add(visor, visorBridge, earPod, antenna);

    // Armored techwear shoulder pauldrons with neon trim strips
    [-0.22, 0.22].forEach((sx) => {
      const pad = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.055, 0.14), darkAlloy);
      pad.position.set(sx, 0.48, 0);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.012, 0.146), magHolo);
      trim.position.set(sx, 0.505, 0);
      rig.torsoGroup.add(pad, trim);
    });

    // Floating holographic wrist datapad in left hand
    const padFrame = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.16, 0.012), darkAlloy);
    padFrame.position.set(0, 0.03, 0.04);
    padFrame.rotation.x = -0.35;
    const padGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.14), cyanHolo);
    padGlow.position.set(0, 0.03, 0.048);
    padGlow.rotation.x = -0.35;
    rig.slots.leftHandProp.add(padFrame, padGlow);
    return rig;
  }

  if (sceneryId === 'mayon_volcano') {
    const rig = createArticulatedOutdoorNpc({
      shirtHex: 0xf97316,
      pantsHex: 0x334155,
      skinHex: 0xd69f7e,
      hairHex: 0x1c1917,
      hairStyle: 'bun',
      apronHex: 0xfef3c7,
      seed: 22,
    });
    // Multi-layered woven Bicol salakot hat with decorative rattan weave band & crimson crown finial
    const salakot = new THREE.Mesh(
      new THREE.ConeGeometry(0.3, 0.17, 16),
      new THREE.MeshStandardMaterial({ color: 0xc99a5b, roughness: 0.86 })
    );
    salakot.position.set(0, 0.065, 0);
    const outerRim = new THREE.Mesh(
      new THREE.TorusGeometry(0.295, 0.012, 6, 18),
      new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.82 })
    );
    outerRim.rotation.x = Math.PI / 2;
    outerRim.position.set(0, -0.018, 0);
    const brimBand = new THREE.Mesh(
      new THREE.TorusGeometry(0.152, 0.015, 6, 14),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.7 })
    );
    brimBand.rotation.x = Math.PI / 2;
    brimBand.position.set(0, -0.012, 0);
    const crownCap = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.036, 10), brassMat);
    crownCap.position.set(0, 0.155, 0);
    rig.slots.headwear.add(salakot, outerRim, brimBand, crownCap);

    // Apron leather coin pouch on front waist
    const pouch = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.095, 0.045), leatherMat);
    pouch.position.set(0.06, 0.06, 0.195);
    rig.torsoGroup.add(pouch);

    // Traditional woven bamboo Abaniko hand fan in left hand
    const fanMat = new THREE.MeshStandardMaterial({ color: 0xe6c48c, roughness: 0.85, side: THREE.DoubleSide });
    const fanBlade = new THREE.Mesh(new THREE.CircleGeometry(0.095, 10), fanMat);
    fanBlade.position.set(0, 0.09, 0.04);
    const fanStick = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.08, 6), leatherMat);
    fanStick.position.set(0, 0.01, 0.04);
    rig.slots.leftHandProp.add(fanBlade, fanStick);
    return rig;
  }

  if (sceneryId === 'brazilian_favela') {
    const rig = createArticulatedOutdoorNpc({
      shirtHex: 0xf8fafc,
      pantsHex: 0x1e3a5f,
      skinHex: 0xb97c58,
      hairHex: 0x1c1917,
      hairStyle: 'short',
      apronHex: 0x15803d,
      seed: 55,
    });
    // Detailed Panama roaster hat with green ribbon + side bow + sculpted mustache/beard
    const strawMat = new THREE.MeshStandardMaterial({ color: 0xead4a7, roughness: 0.86 });
    const ribbonMat = new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.62 });
    const hatBrim = new THREE.Mesh(new THREE.CylinderGeometry(0.255, 0.255, 0.018, 18), strawMat);
    hatBrim.position.set(0, -0.008, 0);
    const hatCrown = new THREE.Mesh(new THREE.CylinderGeometry(0.135, 0.155, 0.115, 16), strawMat);
    hatCrown.position.set(0, 0.052, 0);
    const hatRibbon = new THREE.Mesh(new THREE.CylinderGeometry(0.153, 0.157, 0.03, 16), ribbonMat);
    hatRibbon.position.set(0, 0.016, 0);
    const mustache = new THREE.Mesh(
      new THREE.CapsuleGeometry(0.012, 0.052, 4, 6),
      new THREE.MeshStandardMaterial({ color: 0x1c1917, roughness: 0.85 })
    );
    mustache.rotation.z = Math.PI / 2;
    mustache.position.set(0, -0.144, 0.136);
    rig.slots.headwear.add(hatBrim, hatCrown, hatRibbon, mustache);

    // Golden coffee emblem patch on apron chest
    const emblem = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.01, 10), brassMat);
    emblem.rotation.x = Math.PI / 2;
    emblem.position.set(0.06, 0.24, 0.185);
    rig.torsoGroup.add(emblem);

    // Silver coffee cupping spoon in left hand
    const silverMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.2, metalness: 0.9 });
    const spoonStem = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.14, 6), silverMat);
    spoonStem.position.set(0, 0.05, 0.04);
    const spoonBowl = new THREE.Mesh(new THREE.SphereGeometry(0.018, 8, 6), silverMat);
    spoonBowl.scale.set(1, 0.45, 1.3);
    spoonBowl.position.set(0, 0.125, 0.045);
    rig.slots.leftHandProp.add(spoonStem, spoonBowl);
    return rig;
  }

  // Busy Street: Neighborhood Grocer Tito Marco (newsboy cap, reading glasses, mustache, suspenders, name badge, clipboard!)
  const rig = createArticulatedOutdoorNpc({
    shirtHex: 0x991b1b,
    pantsHex: 0x27272a,
    skinHex: 0xdca785,
    hairHex: 0x3b2618,
    hairStyle: 'short',
    apronHex: 0x166534,
    seed: 12,
  });
  const capCrown = new THREE.Mesh(
    new THREE.SphereGeometry(0.168, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.48),
    new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.78 })
  );
  capCrown.position.set(0, -0.068, -0.006);
  const capButton = new THREE.Mesh(
    new THREE.SphereGeometry(0.016, 6, 5),
    new THREE.MeshStandardMaterial({ color: 0x2b1e15, roughness: 0.72 })
  );
  capButton.position.set(0, 0.098, -0.006);
  const capVisor = new THREE.Mesh(
    new THREE.BoxGeometry(0.195, 0.018, 0.115),
    new THREE.MeshStandardMaterial({ color: 0x2b1e15, roughness: 0.72 })
  );
  capVisor.position.set(0, -0.036, 0.132);
  capVisor.rotation.x = 0.12;
  // Wire-frame grocer spectacles + warm mustache
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xd9a13b, roughness: 0.25, metalness: 0.85 });
  [-0.048, 0.048].forEach((gx) => {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.004, 6, 14), frameMat);
    rim.position.set(gx, -0.108, 0.146);
    rig.slots.headwear.add(rim);
  });
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.005, 0.005), frameMat);
  bridge.position.set(0, -0.108, 0.148);
  const mustache = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.013, 0.056, 4, 6),
    new THREE.MeshStandardMaterial({ color: 0x3b2618, roughness: 0.85 })
  );
  mustache.rotation.z = Math.PI / 2;
  mustache.position.set(0, -0.146, 0.138);
  rig.slots.headwear.add(capCrown, capButton, capVisor, bridge, mustache);

  // Apron pocket + brass grocer name badge
  const badge = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.032, 0.012), brassMat);
  badge.position.set(0.07, 0.31, 0.184);
  const apronPocket = new THREE.Mesh(
    new THREE.BoxGeometry(0.18, 0.11, 0.025),
    new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.85 })
  );
  apronPocket.position.set(0, 0.08, 0.192);
  rig.torsoGroup.add(badge, apronPocket);

  // Wooden inventory clipboard + paper sheet in left hand
  const board = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.17, 0.012), leatherMat);
  board.position.set(0, 0.04, 0.045);
  board.rotation.x = -0.35;
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(0.11, 0.14), paperMat);
  sheet.position.set(0, 0.04, 0.053);
  sheet.rotation.x = -0.35;
  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.018, 0.016), brassMat);
  clip.position.set(0, 0.115, 0.028);
  rig.slots.leftHandProp.add(board, sheet, clip);

  return rig;
}

// ============================================================================
// 5. MICROSCOPIC-PRECISION 9 DELIVERY VEHICLES & DISMOUNTABLE ARTICULATED COURIERS
// ============================================================================

export interface PrecisionDeliveryRigResult {
  vehicleRoot: THREE.Group;
  courierRoot: THREE.Group;
  courierNpcRig: ArticulatedOutdoorNpcRig | null;
  courierMountedPos: THREE.Vector3;
  wheels: THREE.Object3D[];
  rotors: THREE.Object3D[];
  vehicleCrateGroup: THREE.Group;
  carryCrateGroup: THREE.Group;
  droneDropPodGroup: THREE.Group | null;
  kickstandGroup: THREE.Group | null;
}

function buildMiniDeliveryCrate(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'precision_delivery_crate';
  const wood = new THREE.MeshStandardMaterial({ color: 0xb6844b, roughness: 0.78 });
  const slat = new THREE.MeshStandardMaterial({ color: 0x8d6233, roughness: 0.84 });
  const cornerSteel = new THREE.MeshStandardMaterial({ color: 0x475569, roughness: 0.34, metalness: 0.76 });
  const tape = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.38 });
  const invoiceMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.6 });
  const inkMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.5 });

  const box = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.32, 0.36), wood);
  g.add(box);
  // Horizontal reinforcement slats on all 4 sides
  [-0.1, 0.1].forEach((sy) => {
    const fSlat = new THREE.Mesh(new THREE.BoxGeometry(0.436, 0.052, 0.02), slat);
    fSlat.position.set(0, sy, 0.18);
    const bSlat = fSlat.clone();
    bSlat.position.z = -0.18;
    const lSlat = new THREE.Mesh(new THREE.BoxGeometry(0.02, 0.052, 0.376), slat);
    lSlat.position.set(-0.21, sy, 0);
    const rSlat = lSlat.clone();
    rSlat.position.x = 0.21;
    g.add(fSlat, bSlat, lSlat, rSlat);
  });
  // Brushed metal corner brackets (4 vertical edge guards + recessed side carry handles)
  [
    [-0.212, -0.182],
    [0.212, -0.182],
    [-0.212, 0.182],
    [0.212, 0.182],
  ].forEach(([cx, cz]) => {
    const guard = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.33, 0.028), cornerSteel);
    guard.position.set(cx, 0, cz);
    g.add(guard);
  });
  [-0.218, 0.218].forEach((hx) => {
    const handle = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.036, 0.14), cornerSteel);
    handle.position.set(hx, 0.05, 0);
    g.add(handle);
  });
  // Dual amber security straps + top packing invoice slip with barcode stripe + recessed thermal lid collar & cargo handle
  const strap = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.336, 0.058), tape);
  const crossStrap = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.338, 0.38), tape);
  const lidRim = new THREE.Mesh(
    new THREE.BoxGeometry(0.45, 0.036, 0.39),
    new THREE.MeshStandardMaterial({ color: 0x3b2314, roughness: 0.65 })
  );
  lidRim.position.set(0, 0.155, 0);
  const brandStripe = new THREE.Mesh(
    new THREE.BoxGeometry(0.446, 0.052, 0.386),
    new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.42, metalness: 0.2 })
  );
  brandStripe.position.set(0, -0.02, 0);
  const topSealHandle = new THREE.Mesh(
    new THREE.TorusGeometry(0.052, 0.011, 6, 12, Math.PI),
    cornerSteel
  );
  topSealHandle.position.set(-0.08, 0.172, 0);
  const invoice = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.008, 0.11), invoiceMat);
  invoice.position.set(0.09, 0.174, 0.07);
  invoice.rotation.y = 0.12;
  const barcode = new THREE.Mesh(new THREE.BoxGeometry(0.095, 0.01, 0.024), inkMat);
  barcode.position.set(0.09, 0.176, 0.09);
  barcode.rotation.y = 0.12;
  g.add(strap, crossStrap, lidRim, brandStripe, topSealHandle, invoice, barcode);
  return g;
}

interface CourierDetailOptions {
  accentHex: number;
  vestHex: number;
  includeThermalPack?: boolean;
  includeFullHelmet?: boolean;
  helmetShellHex?: number;
  visorGlowHex?: number;
  darkMetal: THREE.Material;
  chromeMat: THREE.Material;
  rubberMat: THREE.Material;
}

/**
 * Adds rich multi-part delivery courier uniform & gear detail to any articulated courier rig:
 * layered collared jacket, epaulets, dual high-vis reflective straps, utility belt with handheld
 * barcode scanner & glowing status LED, shoulder radio + headset, armored cuffs/gloves, kneepads,
 * chunky two-tone treaded boots, optional insulated courier pack, and sculpted dual-shell helmet.
 */
function applyUpgradedCourierDetails(
  rider: ArticulatedOutdoorNpcRig,
  opts: CourierDetailOptions
): void {
  const { darkMetal, chromeMat, rubberMat } = opts;
  const accentMat = new THREE.MeshStandardMaterial({
    color: opts.accentHex,
    roughness: 0.42,
    metalness: 0.18,
  });
  const vestMat = new THREE.MeshStandardMaterial({
    color: opts.vestHex,
    roughness: 0.52,
  });
  const reflectMat = new THREE.MeshStandardMaterial({
    color: 0xfef08a,
    emissive: 0xfde047,
    emissiveIntensity: 0.36,
    roughness: 0.22,
  });
  const leatherBeltMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.72 });
  const scannerLedMat = new THREE.MeshStandardMaterial({
    color: 0x4ade80,
    emissive: 0x22c55e,
    emissiveIntensity: 1.4,
  });

  // 1. Layered collared jacket / high-vis courier vest, lapels, shoulder epaulets, chest ID badge & reflective stripes
  const gearGroup = new THREE.Group();
  gearGroup.name = 'courier_uniform_details';

  const vestBody = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.35, 0.255), vestMat);
  vestBody.position.set(0, 0.23, 0);
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.132, 0.068, 12), darkMetal);
  collar.position.set(0, 0.435, 0);
  const centerZip = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.36, 0.02), chromeMat);
  centerZip.position.set(0, 0.23, 0.128);
  // Dual horizontal reflective safety strips (front & back wrap)
  const reflectLower = new THREE.Mesh(new THREE.BoxGeometry(0.372, 0.036, 0.266), reflectMat);
  reflectLower.position.set(0, 0.13, 0);
  const reflectUpper = new THREE.Mesh(new THREE.BoxGeometry(0.372, 0.028, 0.266), reflectMat);
  reflectUpper.position.set(0, 0.22, 0);
  // Vertical reflective shoulder braces + shoulder epaulets
  [-0.12, 0.12].forEach((sx) => {
    const strap = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.24, 0.268), reflectMat);
    strap.position.set(sx, 0.31, 0);
    const epaulet = new THREE.Mesh(new THREE.BoxGeometry(0.082, 0.024, 0.135), accentMat);
    epaulet.position.set(sx * 1.35, 0.415, 0);
    gearGroup.add(strap, epaulet);
  });
  // Chest name-tag badge + laminated lanyard + clip-on radio with coiled mic wire
  const idBadge = new THREE.Mesh(
    new THREE.BoxGeometry(0.072, 0.046, 0.014),
    new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
  );
  idBadge.position.set(0.095, 0.325, 0.135);
  const idStripe = new THREE.Mesh(new THREE.BoxGeometry(0.074, 0.014, 0.016), accentMat);
  idStripe.position.set(0.095, 0.34, 0.136);
  const chestBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.058, 0.042, 0.028), darkMetal);
  chestBuckle.position.set(0, 0.27, 0.136);
  const radioClip = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.082, 0.034), darkMetal);
  radioClip.position.set(-0.125, 0.355, 0.126);
  const radioAnt = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, 0.12, 5), darkMetal);
  radioAnt.position.set(-0.125, 0.445, 0.126);

  // 2. Utility Belt + Metallic Buckle + Hip Pouch + Handheld Parcel Barcode Scanner with glowing LED!
  const utilityBelt = new THREE.Mesh(new THREE.BoxGeometry(0.37, 0.056, 0.27), leatherBeltMat);
  utilityBelt.position.set(0, 0.055, 0);
  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.072, 0.064, 0.024), chromeMat);
  beltBuckle.position.set(0, 0.055, 0.138);
  const hipPouch = new THREE.Mesh(new THREE.BoxGeometry(0.056, 0.11, 0.09), leatherBeltMat);
  hipPouch.position.set(-0.205, 0.035, 0.02);
  const scannerHolster = new THREE.Mesh(new THREE.BoxGeometry(0.052, 0.12, 0.068), darkMetal);
  scannerHolster.position.set(0.205, 0.035, 0.04);
  scannerHolster.rotation.x = 0.22;
  const scannerLed = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.024, 0.018), scannerLedMat);
  scannerLed.position.set(0.205, 0.088, 0.068);

  // 2b. Diagonal Crossbody Courier Satchel Strap + Metallic Quick-Release Clasp + Neck Gaiter
  const crossbodyStrap = new THREE.Mesh(new THREE.BoxGeometry(0.048, 0.44, 0.278), leatherBeltMat);
  crossbodyStrap.position.set(0, 0.24, 0);
  crossbodyStrap.rotation.z = -0.62;
  const strapClasp = new THREE.Mesh(new THREE.BoxGeometry(0.064, 0.048, 0.032), chromeMat);
  strapClasp.position.set(0.04, 0.21, 0.142);
  strapClasp.rotation.z = -0.62;
  const neckGaiter = new THREE.Mesh(
    new THREE.TorusGeometry(0.105, 0.022, 6, 14),
    accentMat
  );
  neckGaiter.rotation.x = Math.PI / 2;
  neckGaiter.position.set(0, 0.455, 0);

  gearGroup.add(
    vestBody,
    collar,
    centerZip,
    reflectLower,
    reflectUpper,
    idBadge,
    idStripe,
    chestBuckle,
    radioClip,
    radioAnt,
    utilityBelt,
    beltBuckle,
    hipPouch,
    scannerHolster,
    scannerLed,
    crossbodyStrap,
    strapClasp,
    neckGaiter
  );
  rider.torsoGroup.add(gearGroup);

  // 3. Branded Insulated Delivery Satchel / Thermal Courier Backpack (when not already carrying a Sherpa frame pack)
  if (opts.includeThermalPack) {
    const packGroup = new THREE.Group();
    packGroup.name = 'courier_thermal_pack';
    const packBody = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.34, 0.145), accentMat);
    packBody.position.set(0, 0.24, -0.195);
    const packLid = new THREE.Mesh(new THREE.BoxGeometry(0.312, 0.062, 0.155), darkMetal);
    packLid.position.set(0, 0.405, -0.195);
    const packReflect = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.042, 0.016), reflectMat);
    packReflect.position.set(0, 0.22, -0.27);
    const packPocket = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.11, 0.03), darkMetal);
    packPocket.position.set(0, 0.12, -0.272);
    const packHandle = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.01, 6, 12, Math.PI), darkMetal);
    packHandle.position.set(0, 0.44, -0.195);
    packGroup.add(packBody, packLid, packReflect, packPocket, packHandle);
    rider.slots.backProp.add(packGroup);
  }

  // 4. Tailored Jacket Shoulder Sleeves, Reflective Armbands, Elbow Guards, Armored Gloves & Boots
  const shoulderCapGeo = new THREE.SphereGeometry(0.068, 10, 8);
  const armBandGeo = new THREE.CylinderGeometry(0.056, 0.054, 0.042, 10);
  const elbowGuardGeo = new THREE.BoxGeometry(0.074, 0.078, 0.058);
  [rider.leftShoulderPivot, rider.rightShoulderPivot].forEach((shoulder) => {
    const cap = new THREE.Mesh(shoulderCapGeo, accentMat);
    cap.position.set(0, -0.015, 0);
    const armBand = new THREE.Mesh(armBandGeo, reflectMat);
    armBand.position.set(0, -0.135, 0);
    shoulder.add(cap, armBand);
  });
  [rider.leftElbowPivot, rider.rightElbowPivot].forEach((elbow) => {
    const guard = new THREE.Mesh(elbowGuardGeo, darkMetal);
    guard.position.set(0, -0.015, -0.025);
    elbow.add(guard);
  });

  const gloveGeo = new THREE.SphereGeometry(0.054, 10, 8);
  const cuffGeo = new THREE.CylinderGeometry(0.046, 0.048, 0.055, 8);
  const lGlove = new THREE.Mesh(gloveGeo, darkMetal);
  const lCuff = new THREE.Mesh(cuffGeo, accentMat);
  lCuff.position.set(0, 0.048, 0);
  const rGlove = new THREE.Mesh(gloveGeo, darkMetal);
  const rCuff = new THREE.Mesh(cuffGeo, accentMat);
  rCuff.position.set(0, 0.048, 0);
  rider.slots.leftHandProp.add(lGlove, lCuff);
  rider.slots.rightHandProp.add(rGlove, rCuff);

  const kneePadGeo = new THREE.BoxGeometry(0.096, 0.11, 0.052);
  const kneeCapGeo = new THREE.BoxGeometry(0.072, 0.065, 0.022);
  const bootUpperGeo = new THREE.BoxGeometry(0.112, 0.125, 0.205);
  const bootSoleGeo = new THREE.BoxGeometry(0.118, 0.036, 0.218);
  const bootCollarGeo = new THREE.CylinderGeometry(0.058, 0.062, 0.045, 8);
  [rider.leftKneePivot, rider.rightKneePivot].forEach((knee) => {
    const pad = new THREE.Mesh(kneePadGeo, darkMetal);
    pad.position.set(0, -0.02, 0.065);
    const cap = new THREE.Mesh(kneeCapGeo, chromeMat);
    cap.position.set(0, -0.02, 0.088);
    const bootUpper = new THREE.Mesh(bootUpperGeo, rubberMat);
    bootUpper.position.set(0, -0.315, 0.034);
    const bootSole = new THREE.Mesh(bootSoleGeo, leatherBeltMat);
    bootSole.position.set(0, -0.375, 0.036);
    const bootCollar = new THREE.Mesh(bootCollarGeo, accentMat);
    bootCollar.position.set(0, -0.245, 0.01);
    knee.add(pad, cap, bootUpper, bootSole, bootCollar);
  });

  // 5. Sculpted Dual-Shell Aerodynamic Courier Helmet (curved smoked visor, chin vent, ear pods & boom mic!)
  if (opts.includeFullHelmet) {
    const helmetGroup = new THREE.Group();
    helmetGroup.name = 'courier_precision_helmet';

    const shellMat = new THREE.MeshStandardMaterial({
      color: opts.helmetShellHex ?? 0xf8fafc,
      roughness: 0.16,
      metalness: 0.48,
    });
    const shell = new THREE.Mesh(new THREE.SphereGeometry(0.178, 18, 14), shellMat);
    shell.position.set(0, -0.108, -0.004);
    const topVent = new THREE.Mesh(new THREE.BoxGeometry(0.062, 0.032, 0.145), darkMetal);
    topVent.position.set(0, 0.066, -0.01);
    const rearSpoiler = new THREE.Mesh(new THREE.BoxGeometry(0.19, 0.042, 0.075), accentMat);
    rearSpoiler.position.set(0, -0.065, -0.168);
    rearSpoiler.rotation.x = 0.28;
    const helmetStripe = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.23, 0.35), accentMat);
    helmetStripe.position.set(0, -0.045, -0.005);
    const chinGuard = new THREE.Mesh(new THREE.BoxGeometry(0.215, 0.074, 0.135), darkMetal);
    chinGuard.position.set(0, -0.186, 0.106);
    const chinVent = new THREE.Mesh(new THREE.BoxGeometry(0.088, 0.028, 0.022), chromeMat);
    chinVent.position.set(0, -0.188, 0.174);
    // Curved wrap-around smoked visor (cylinder arc)
    const visor = new THREE.Mesh(
      new THREE.CylinderGeometry(0.184, 0.186, 0.095, 16, 1, true, -Math.PI * 0.36, Math.PI * 0.72),
      new THREE.MeshStandardMaterial({
        color: opts.visorGlowHex ?? 0x0f172a,
        emissive: opts.visorGlowHex ?? 0x000000,
        emissiveIntensity: opts.visorGlowHex ? 0.55 : 0,
        roughness: 0.08,
        metalness: 0.9,
        side: THREE.DoubleSide,
      })
    );
    visor.position.set(0, -0.105, 0.01);
    // Side intercom ear pods + curved boom microphone
    [-0.175, 0.175].forEach((ex) => {
      const earPod = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.038, 0.028, 10), darkMetal);
      earPod.rotation.z = Math.PI / 2;
      earPod.position.set(ex, -0.125, -0.01);
      const earRing = new THREE.Mesh(new THREE.TorusGeometry(0.032, 0.006, 6, 12), accentMat);
      earRing.rotation.y = Math.PI / 2;
      earRing.position.set(ex + (ex > 0 ? 0.014 : -0.014), -0.125, -0.01);
      helmetGroup.add(earPod, earRing);
    });
    const boomMicArm = new THREE.Mesh(new THREE.BoxGeometry(0.014, 0.014, 0.145), darkMetal);
    boomMicArm.position.set(-0.145, -0.17, 0.075);
    boomMicArm.rotation.y = 0.42;
    const micTip = new THREE.Mesh(new THREE.SphereGeometry(0.016, 8, 6), rubberMat);
    micTip.position.set(-0.085, -0.175, 0.158);

    helmetGroup.add(
      shell,
      topVent,
      rearSpoiler,
      helmetStripe,
      chinGuard,
      chinVent,
      visor,
      boomMicArm,
      micTip
    );
    rider.slots.headwear.add(helmetGroup);
  }
}

function buildSpokedWheel(
  radius: number,
  tireWidth: number,
  spokeCount: number,
  rubberMat: THREE.Material,
  chromeMat: THREE.Material,
  isSlimBike = false
): THREE.Group {
  const wg = new THREE.Group();
  if (isSlimBike) {
    const tire = new THREE.Mesh(new THREE.TorusGeometry(radius, tireWidth * 0.5, 8, 22), rubberMat);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(radius - tireWidth * 0.45, 0.012, 6, 22), chromeMat);
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.075, 10), chromeMat);
    hub.rotation.x = Math.PI / 2;
    wg.add(tire, rim, hub);
  } else {
    const tire = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius, tireWidth, 18), rubberMat);
    tire.rotation.x = Math.PI / 2;
    const rim = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.58, radius * 0.58, tireWidth + 0.015, 14),
      chromeMat
    );
    rim.rotation.x = Math.PI / 2;
    const brakeDisc = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.42, radius * 0.42, tireWidth + 0.026, 12),
      new THREE.MeshStandardMaterial({ color: 0x94a3b8, roughness: 0.25, metalness: 0.85 })
    );
    brakeDisc.rotation.x = Math.PI / 2;
    wg.add(tire, rim, brakeDisc);
  }
  const spokeLen = radius * (isSlimBike ? 1.85 : 1.12);
  for (let i = 0; i < spokeCount; i++) {
    const spoke = new THREE.Mesh(new THREE.CylinderGeometry(0.007, 0.007, spokeLen, 5), chromeMat);
    spoke.rotation.z = (i / spokeCount) * Math.PI;
    wg.add(spoke);
  }
  return wg;
}

export function buildPrecisionDeliveryRig(style: MarketCourierStyle): PrecisionDeliveryRigResult {
  const vehicleRoot = new THREE.Group();
  vehicleRoot.name = `delivery_vehicle_${style}`;
  const courierRoot = new THREE.Group();
  courierRoot.name = `delivery_courier_${style}`;
  const wheels: THREE.Object3D[] = [];
  const rotors: THREE.Object3D[] = [];
  const vehicleCrateGroup = new THREE.Group();
  const carryCrateGroup = buildMiniDeliveryCrate();
  carryCrateGroup.visible = false;
  let courierNpcRig: ArticulatedOutdoorNpcRig | null = null;
  let droneDropPodGroup: THREE.Group | null = null;
  let kickstandGroup: THREE.Group | null = null;
  const courierMountedPos = new THREE.Vector3(-0.08, 0.34, 0);

  const darkMetal = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.34, metalness: 0.72 });
  const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.16, metalness: 0.92 });
  const rubberMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
  const leatherMat = new THREE.MeshStandardMaterial({ color: 0x5c341e, roughness: 0.65 });
  const headlightMat = new THREE.MeshStandardMaterial({
    color: 0xfffbeb,
    emissive: 0xfde68a,
    emissiveIntensity: 1.9,
  });
  const tailLightMat = new THREE.MeshStandardMaterial({
    color: 0xfca5a5,
    emissive: 0xef4444,
    emissiveIntensity: 1.6,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xbae6fd,
    transparent: true,
    opacity: 0.45,
    roughness: 0.1,
    metalness: 0.35,
  });

  // -------------------------------------------------------------------------
  // A. CYBERPUNK NEON: Autonomous Quad-Gimbal Carbon Hover-Drone + Underside Claw Pod
  // -------------------------------------------------------------------------
  if (style === 'hover_drone') {
    const carbonMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.28, metalness: 0.82 });
    const cyanGlow = new THREE.MeshStandardMaterial({
      color: 0x67e8f9,
      emissive: 0x06b6d4,
      emissiveIntensity: 2.0,
    });
    const magGlow = new THREE.MeshStandardMaterial({
      color: 0xf5d0fe,
      emissive: 0xd946ef,
      emissiveIntensity: 1.7,
    });

    const coreHull = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.64, 0.26, 6), carbonMat);
    coreHull.position.set(0, 2.32, 0);
    const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.52, 0.1, 6), darkMetal);
    topCap.position.set(0, 2.48, 0);
    const neonTrim = new THREE.Mesh(new THREE.TorusGeometry(0.61, 0.025, 6, 6), cyanGlow);
    neonTrim.rotation.x = Math.PI / 2;
    neonTrim.position.set(0, 2.32, 0);
    const scannerEye = new THREE.Mesh(new THREE.SphereGeometry(0.085, 10, 8), magGlow);
    scannerEye.position.set(0.54, 2.3, 0);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.32, 6), chromeMat);
    antenna.position.set(-0.22, 2.66, 0);
    vehicleRoot.add(coreHull, topCap, neonTrim, scannerEye, antenna);

    // 4 Angled Thruster Arms + Gimbal Shrouds + Dual Spinning Holographic Rotors
    [
      [-0.64, -0.5],
      [0.64, -0.5],
      [-0.64, 0.5],
      [0.64, 0.5],
    ].forEach(([rx, rz], idx) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.52, 0.055, 0.07), darkMetal);
      arm.position.set(rx * 0.56, 2.34, rz * 0.56);
      arm.rotation.y = Math.atan2(-rz, rx);
      const shroud = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.032, 8, 18), carbonMat);
      shroud.rotation.x = Math.PI / 2;
      shroud.position.set(rx, 2.38, rz);
      const rotorHub = new THREE.Group();
      rotorHub.position.set(rx, 2.4, rz);
      const blade1 = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.012, 0.045), cyanGlow);
      const blade2 = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.012, 0.48), cyanGlow);
      rotorHub.add(blade1, blade2);
      const navLight = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), idx % 2 === 0 ? cyanGlow : magGlow);
      navLight.position.set(rx, 2.28, rz);
      rotors.push(rotorHub);
      vehicleRoot.add(arm, shroud, rotorHub, navLight);
    });

    // Articulated Underside Magnetic Claw Arms + Lowerable Supply Pod
    droneDropPodGroup = new THREE.Group();
    droneDropPodGroup.position.set(0, 1.88, 0);
    [-0.24, 0.24].forEach((cx) => {
      const claw = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.34, 0.06), chromeMat);
      claw.position.set(cx, 0.14, 0);
      droneDropPodGroup!.add(claw);
    });
    const crate = buildMiniDeliveryCrate();
    crate.scale.setScalar(1.1);
    vehicleCrateGroup.add(crate);
    droneDropPodGroup.add(vehicleCrateGroup);
    vehicleRoot.add(droneDropPodGroup);

    return {
      vehicleRoot,
      courierRoot,
      courierNpcRig: null,
      courierMountedPos,
      wheels,
      rotors,
      vehicleCrateGroup,
      carryCrateGroup,
      droneDropPodGroup,
      kickstandGroup: null,
    };
  }

  // -------------------------------------------------------------------------
  // B. MT. EVEREST: Detailed High-Altitude Sherpa Expedition Runner
  // -------------------------------------------------------------------------
  if (style === 'expedition_runner') {
    const sherpa = createArticulatedOutdoorNpc({
      shirtHex: 0xea580c,
      pantsHex: 0x1e293b,
      skinHex: 0xc98f6b,
      hairHex: 0x18181b,
      shoeHex: 0x451a03,
      seed: 91,
    });
    // Snug knitted Sherpa beanie + reflective amber glacier snow goggles + scarf
    const beanie = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
      new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.9 })
    );
    beanie.position.set(0, -0.095, 0);
    const beaniePom = new THREE.Mesh(
      new THREE.SphereGeometry(0.042, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.92 })
    );
    beaniePom.position.set(0, 0.072, 0);
    const goggles = new THREE.Mesh(
      new THREE.BoxGeometry(0.21, 0.064, 0.076),
      new THREE.MeshStandardMaterial({
        color: 0xfacc15,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.5,
        roughness: 0.14,
        metalness: 0.78,
      })
    );
    goggles.position.set(0, -0.105, 0.125);
    sherpa.slots.headwear.add(beanie, beaniePom, goggles);

    // Climbing harness webbing + coiled rope on torso
    const harness = new THREE.Mesh(
      new THREE.TorusGeometry(0.18, 0.018, 6, 16),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.7 })
    );
    harness.rotation.x = Math.PI / 2;
    harness.position.set(0, 0.06, 0);
    sherpa.torsoGroup.add(harness);

    // External aluminum frame expedition pack + strapped supply crate + yellow oxygen cylinder + whip radio antenna + prayer flags
    const frameL = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.78, 8), chromeMat);
    frameL.position.set(-0.2, 0.16, -0.16);
    const frameR = frameL.clone();
    frameR.position.x = 0.2;
    const canister = new THREE.Mesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.44, 12),
      new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.35, metalness: 0.3 })
    );
    canister.position.set(0.24, 0.24, -0.28);
    const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.008, 0.68, 6), chromeMat);
    antenna.position.set(-0.2, 0.72, -0.24);
    const flagColors = [0x2563eb, 0xf8fafc, 0xdc2626, 0x16a34a, 0xfacc15];
    flagColors.forEach((hex, i) => {
      const fl = new THREE.Mesh(
        new THREE.PlaneGeometry(0.06, 0.075),
        new THREE.MeshStandardMaterial({ color: hex, roughness: 0.85, side: THREE.DoubleSide })
      );
      fl.position.set(-0.18 + i * 0.09, 0.62, -0.28);
      sherpa.slots.backProp.add(fl);
    });
    const packCrate = buildMiniDeliveryCrate();
    packCrate.position.set(0, 0.18, -0.28);
    vehicleCrateGroup.add(packCrate);
    sherpa.slots.backProp.add(frameL, frameR, canister, antenna, vehicleCrateGroup);

    // Dual trekking poles with baskets
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.01, 1.08, 8), chromeMat);
    pole.position.set(0, -0.28, 0.06);
    const poleBasket = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 0.012, 10), rubberMat);
    poleBasket.position.set(0, -0.74, 0.06);
    sherpa.slots.rightHandProp.add(pole, poleBasket);

    applyUpgradedCourierDetails(sherpa, {
      accentHex: 0xea580c,
      vestHex: 0x1e293b,
      includeThermalPack: false,
      includeFullHelmet: false,
      darkMetal,
      chromeMat,
      rubberMat,
    });

    courierNpcRig = sherpa;
    courierMountedPos.set(0, 0, 0);
    courierRoot.add(sherpa.root);
    carryCrateGroup.position.set(0, 0.96, 0.42);
    courierRoot.add(carryCrateGroup);

    return {
      vehicleRoot,
      courierRoot,
      courierNpcRig,
      courierMountedPos,
      wheels,
      rotors,
      vehicleCrateGroup,
      carryCrateGroup,
      droneDropPodGroup,
      kickstandGroup,
    };
  }

  // -------------------------------------------------------------------------
  // C. SWITZERLAND HILLTOP: Alpine Tracked Utility Snow-Sled + Parka Courier Lukas
  // -------------------------------------------------------------------------
  if (style === 'alpine_sled') {
    const sledRed = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.32, metalness: 0.34 });
    const whiteTrim = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });

    // Sculpted snow-sled chassis, sloped nose hood, Swiss white cross accent, tinted windscreen & twin snow-lamps
    const hull = new THREE.Mesh(new THREE.BoxGeometry(1.58, 0.52, 0.82), sledRed);
    hull.position.set(0.08, 0.54, 0);
    const nose = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.4, 0.72), sledRed);
    nose.position.set(0.98, 0.48, 0);
    nose.rotation.z = -0.26;
    const stripe = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.08, 0.84), whiteTrim);
    stripe.position.set(0.08, 0.64, 0);
    const windscreen = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.42, 0.68), glassMat);
    windscreen.position.set(0.7, 0.96, 0);
    windscreen.rotation.z = 0.46;
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.68, 8), chromeMat);
    handlebar.rotation.x = Math.PI / 2;
    handlebar.position.set(0.56, 1.02, 0);
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.14, 0.48), leatherMat);
    seat.position.set(0.05, 0.86, 0);
    vehicleRoot.add(hull, nose, stripe, windscreen, handlebar, seat);

    // Twin front curved skis with suspension struts
    [-0.4, 0.4].forEach((sz) => {
      const ski = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.05, 0.16), darkMetal);
      ski.position.set(0.8, 0.04, sz);
      const skiTip = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.05, 0.16), darkMetal);
      skiTip.position.set(1.4, 0.12, sz);
      skiTip.rotation.z = 0.52;
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.028, 0.028, 0.42, 8), chromeMat);
      strut.position.set(0.84, 0.26, sz * 0.85);
      strut.rotation.z = -0.24;
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.075, 0.08, 12), headlightMat);
      lamp.rotation.z = Math.PI / 2;
      lamp.position.set(1.26, 0.6, sz * 0.55);
      vehicleRoot.add(ski, skiTip, strut, lamp);
    });

    // Rear ribbed rubber caterpillar track + 3 bogie rollers
    const track = new THREE.Mesh(new THREE.BoxGeometry(1.12, 0.26, 0.58), rubberMat);
    track.position.set(-0.42, 0.15, 0);
    vehicleRoot.add(track);
    [-0.82, -0.42, -0.02].forEach((bx) => {
      const bogie = buildSpokedWheel(0.13, 0.6, 4, rubberMat, chromeMat, false);
      bogie.position.set(bx, 0.15, 0);
      wheels.push(bogie);
      vehicleRoot.add(bogie);
    });

    // Rear slatted timber cargo bed + tubular roll bar + detachable delivery crate
    const rackBar = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.06, 0.78), darkMetal);
    rackBar.position.set(-0.56, 0.82, 0);
    const crate = buildMiniDeliveryCrate();
    crate.position.set(-0.56, 1.02, 0);
    vehicleCrateGroup.add(crate);
    vehicleRoot.add(rackBar, vehicleCrateGroup);

    // Alpine Courier Lukas
    const rider = createArticulatedOutdoorNpc({
      shirtHex: 0x991b1b,
      pantsHex: 0x1e293b,
      skinHex: 0xf1ccb0,
      hairHex: 0x6b4423,
      seed: 84,
    });
    const beanie = new THREE.Mesh(
      new THREE.SphereGeometry(0.158, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 })
    );
    beanie.position.set(0, -0.095, 0);
    const pom = new THREE.Mesh(
      new THREE.SphereGeometry(0.045, 8, 6),
      new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.9 })
    );
    pom.position.set(0, 0.072, 0);
    rider.slots.headwear.add(beanie, pom);

    applyUpgradedCourierDetails(rider, {
      accentHex: 0xdc2626,
      vestHex: 0x7f1d1d,
      includeThermalPack: true,
      includeFullHelmet: false,
      darkMetal,
      chromeMat,
      rubberMat,
    });

    courierNpcRig = rider;
    // Seated cleanly on the Alpine sled seat (seat top = 0.93, seated_rider pelvis = 0.50 -> y = 0.42)
    courierMountedPos.set(0.04, 0.42, 0);
    courierRoot.add(rider.root);
    carryCrateGroup.position.set(0, 0.96, 0.42);
    courierRoot.add(carryCrateGroup);

    return {
      vehicleRoot,
      courierRoot,
      courierNpcRig,
      courierMountedPos,
      wheels,
      rotors,
      vehicleCrateGroup,
      carryCrateGroup,
      droneDropPodGroup,
      kickstandGroup: null,
    };
  }

  // -------------------------------------------------------------------------
  // D. EIFFEL TOWER: Precision Parisian Porteur Cargo Bicycle + Beret Courier Henri
  // -------------------------------------------------------------------------
  if (style === 'parisian_bicycle') {
    const frameBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.28, metalness: 0.62 });
    const wickerMat = new THREE.MeshStandardMaterial({ color: 0xc29252, roughness: 0.9 });
    const breadMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 });
    const brassMat = new THREE.MeshStandardMaterial({ color: 0xfbbf24, roughness: 0.24, metalness: 0.88 });

    // Spoked front & rear wheels + curved chrome mudguards
    [-0.66, 0.66].forEach((wx) => {
      const w = buildSpokedWheel(0.35, 0.075, 8, rubberMat, chromeMat, true);
      w.position.set(wx, 0.36, 0);
      wheels.push(w);
      const fender = new THREE.Mesh(
        new THREE.TorusGeometry(0.385, 0.022, 6, 16, Math.PI * 0.85),
        chromeMat
      );
      fender.rotation.z = Math.PI * 0.08;
      fender.position.set(wx, 0.36, 0);
      vehicleRoot.add(w, fender);
    });

    // Complete brazed diamond frame (top tube, down tube, seat tube, chain stays, fork, chainring & leather saddle)
    const addTube = (p1: [number, number, number], p2: [number, number, number], r: number, mat: THREE.Material) => {
      const v1 = new THREE.Vector3(...p1);
      const v2 = new THREE.Vector3(...p2);
      const len = v1.distanceTo(v2);
      const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
      m.position.copy(v1).add(v2).multiplyScalar(0.5);
      m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), v2.clone().sub(v1).normalize());
      vehicleRoot.add(m);
    };
    addTube([-0.66, 0.36, 0], [-0.08, 0.36, 0], 0.016, frameBlue); // chainstay
    addTube([-0.66, 0.36, 0], [-0.24, 0.84, 0], 0.015, frameBlue); // seatstay
    addTube([-0.08, 0.36, 0], [-0.24, 0.94, 0], 0.022, frameBlue); // seat tube
    addTube([-0.08, 0.36, 0], [0.46, 0.88, 0], 0.024, frameBlue); // down tube
    addTube([-0.22, 0.84, 0], [0.45, 0.88, 0], 0.02, frameBlue); // top tube
    addTube([0.66, 0.36, 0.04], [0.45, 0.98, 0.02], 0.018, frameBlue); // fork R
    addTube([0.66, 0.36, -0.04], [0.45, 0.98, -0.02], 0.018, frameBlue); // fork L

    const chainring = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.02, 16), chromeMat);
    chainring.rotation.x = Math.PI / 2;
    chainring.position.set(-0.08, 0.36, 0.045);
    const saddle = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.06, 0.15), leatherMat);
    saddle.position.set(-0.26, 0.98, 0);
    const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.56, 8), chromeMat);
    handlebar.rotation.x = Math.PI / 2;
    handlebar.position.set(0.42, 1.08, 0);
    const bell = new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), brassMat);
    bell.position.set(0.42, 1.11, 0.18);
    const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.042, 0.09, 12), headlightMat);
    lamp.rotation.z = Math.PI / 2;
    lamp.position.set(0.62, 0.88, 0);
    vehicleRoot.add(chainring, saddle, handlebar, bell, lamp);

    // Front Porteur Tubular Rack + Woven Wicker Basket + Baguettes + Detachable Pastry Crate
    const basket = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.24, 0.46), wickerMat);
    basket.position.set(0.74, 0.94, 0);
    const baguette1 = new THREE.Mesh(new THREE.CapsuleGeometry(0.036, 0.36, 5, 8), breadMat);
    baguette1.rotation.z = -0.32;
    baguette1.position.set(0.84, 1.18, 0.12);
    const baguette2 = baguette1.clone();
    baguette2.position.z = -0.1;
    baguette2.rotation.z = -0.22;
    const crate = buildMiniDeliveryCrate();
    crate.scale.setScalar(0.82);
    crate.position.set(0.7, 1.12, 0);
    vehicleCrateGroup.add(crate);
    vehicleRoot.add(basket, baguette1, baguette2, vehicleCrateGroup);

    // Parisian Cyclist Henri (striped sweater + red scarf + French beret)
    const cyclist = createArticulatedOutdoorNpc({
      shirtHex: 0x1e3a8a,
      pantsHex: 0x334155,
      skinHex: 0xefd0b8,
      hairHex: 0x3f2718,
      seed: 71,
    });
    const beret = new THREE.Mesh(
      new THREE.CylinderGeometry(0.165, 0.12, 0.055, 16),
      new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.88 })
    );
    beret.position.set(-0.02, -0.01, 0);
    beret.rotation.z = 0.22;
    const beretStem = new THREE.Mesh(
      new THREE.CylinderGeometry(0.008, 0.008, 0.028, 6),
      new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.88 })
    );
    beretStem.position.set(-0.02, 0.025, 0);
    cyclist.slots.headwear.add(beret, beretStem);
    const scarf = new THREE.Mesh(
      new THREE.TorusGeometry(0.115, 0.026, 6, 16),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.82 })
    );
    scarf.rotation.x = Math.PI / 2;
    scarf.position.set(0, 0.5, 0);
    cyclist.torsoGroup.add(scarf);

    applyUpgradedCourierDetails(cyclist, {
      accentHex: 0x1d4ed8,
      vestHex: 0x0f172a,
      includeThermalPack: true,
      includeFullHelmet: false,
      darkMetal,
      chromeMat,
      rubberMat,
    });

    courierNpcRig = cyclist;
    // Seated cleanly on Parisian bicycle leather saddle (saddle top = 1.01, seated_cycling pelvis = 0.55 -> y = 0.46)
    courierMountedPos.set(-0.24, 0.46, 0);
    courierRoot.add(cyclist.root);
    carryCrateGroup.position.set(0, 0.96, 0.42);
    courierRoot.add(carryCrateGroup);

    return {
      vehicleRoot,
      courierRoot,
      courierNpcRig,
      courierMountedPos,
      wheels,
      rotors,
      vehicleCrateGroup,
      carryCrateGroup,
      droneDropPodGroup,
      kickstandGroup: null,
    };
  }

  // -------------------------------------------------------------------------
  // E. MOTORIZED COURIERS (Ridge Café-Racer, Busy Street Scooter, Mayon Bicol Trike,
  //    Japanese Kei Canopy Scooter, Brazilian Favela Street Moto)
  // -------------------------------------------------------------------------
  const paintMap: Record<string, number> = {
    ridge_moto: 0x0284c7,
    standard_scooter: 0xdc2626,
    local_trike: 0xea580c,
    kei_scooter: 0xf8fafc,
    street_moto: 0x15803d,
  };
  const bodyMat = new THREE.MeshStandardMaterial({
    color: paintMap[style] ?? 0xdc2626,
    roughness: 0.28,
    metalness: 0.46,
  });

  const isCafeRacer = style === 'ridge_moto';
  const isKeiCanopy = style === 'kei_scooter';
  const isTrike = style === 'local_trike';
  const isStreetMoto = style === 'street_moto';

  // Spoked Front & Rear Wheels
  const wheelR = isCafeRacer || isStreetMoto ? 0.31 : 0.26;
  const frontW = buildSpokedWheel(wheelR, 0.16, 6, rubberMat, chromeMat, false);
  frontW.position.set(0.68, wheelR, 0);
  const rearW = buildSpokedWheel(wheelR, 0.18, 6, rubberMat, chromeMat, false);
  rearW.position.set(-0.6, wheelR, isKeiCanopy ? 0.22 : 0);
  wheels.push(frontW, rearW);
  vehicleRoot.add(frontW, rearW);
  if (isKeiCanopy) {
    const rearW2 = buildSpokedWheel(wheelR, 0.18, 6, rubberMat, chromeMat, false);
    rearW2.position.set(-0.6, wheelR, -0.22);
    wheels.push(rearW2);
    vehicleRoot.add(rearW2);
  }

  // Twin telescopic front fork legs + front mudguard + handlebars + wing mirrors
  [-0.1, 0.1].forEach((fz) => {
    const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.72, 8), chromeMat);
    fork.position.set(0.58, 0.62, fz);
    fork.rotation.z = 0.28;
    vehicleRoot.add(fork);
    const mirrorStem = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.16, 6), chromeMat);
    mirrorStem.position.set(0.48, 1.14, fz * 2.5);
    const mirrorHead = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.06, 0.095), darkMetal);
    mirrorHead.position.set(0.48, 1.22, fz * 2.7);
    vehicleRoot.add(mirrorStem, mirrorHead);
  });
  const frontFender = new THREE.Mesh(
    new THREE.TorusGeometry(wheelR + 0.04, 0.032, 6, 12, Math.PI * 0.7),
    bodyMat
  );
  frontFender.rotation.z = Math.PI * 0.15;
  frontFender.position.set(0.68, wheelR, 0);
  const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.62, 8), chromeMat);
  handlebar.rotation.x = Math.PI / 2;
  handlebar.position.set(0.46, 1.04, 0);
  [-0.27, 0.27].forEach((gz) => {
    const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.12, 8), rubberMat);
    grip.rotation.x = Math.PI / 2;
    grip.position.set(0.46, 1.04, gz);
    vehicleRoot.add(grip);
  });
  vehicleRoot.add(frontFender, handlebar);

  // Chassis, Engine Block, Exhaust, Twin Rear Shocks, Chain Guard, Speedometer, Kickstand & Lighting
  const engineBlock = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.32, 0.34), darkMetal);
  engineBlock.position.set(-0.02, 0.42, 0);
  // Cooling fins + crank cover on engine block
  const crankCover = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.38, 12), chromeMat);
  crankCover.rotation.x = Math.PI / 2;
  crankCover.position.set(-0.04, 0.38, 0);
  const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.052, 0.88, 10), chromeMat);
  exhaust.rotation.z = Math.PI / 2;
  exhaust.position.set(-0.42, 0.34, 0.26);
  const exhaustGuard = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.02), darkMetal);
  exhaustGuard.position.set(-0.44, 0.36, 0.31);
  // Chain guard & front brake caliper
  const chainGuard = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.075, 0.04), darkMetal);
  chainGuard.position.set(-0.34, 0.34, -0.15);
  const brakeCaliper = new THREE.Mesh(
    new THREE.BoxGeometry(0.09, 0.11, 0.12),
    new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.55 })
  );
  brakeCaliper.position.set(0.62, wheelR + 0.08, 0.09);

  // Twin angled rear coil shock absorbers + footpegs
  const shockSpringMat = new THREE.MeshStandardMaterial({
    color: isStreetMoto ? 0xfacc15 : isCafeRacer ? 0x38bdf8 : 0xdc2626,
    roughness: 0.3,
    metalness: 0.65,
  });
  [-0.17, 0.17].forEach((sz) => {
    const shockRod = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.44, 8), chromeMat);
    shockRod.position.set(-0.48, 0.52, sz);
    shockRod.rotation.z = -0.34;
    const shockCoil = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 0.24, 10), shockSpringMat);
    shockCoil.position.set(-0.48, 0.54, sz);
    shockCoil.rotation.z = -0.34;
    const footpeg = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.14, 8), rubberMat);
    footpeg.rotation.x = Math.PI / 2;
    footpeg.position.set(0.02, 0.36, sz * 1.45);
    vehicleRoot.add(shockRod, shockCoil, footpeg);
  });

  // Sculpted two-tone stitched saddle + rear passenger grab rail
  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.12, 0.38), leatherMat);
  seat.position.set(-0.1, 0.78, 0);
  const seatStitchTrim = new THREE.Mesh(
    new THREE.BoxGeometry(0.58, 0.03, 0.395),
    new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.75 })
  );
  seatStitchTrim.position.set(-0.1, 0.74, 0);
  const grabRail = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.014, 6, 12, Math.PI), chromeMat);
  grabRail.rotation.x = Math.PI / 2;
  grabRail.rotation.z = Math.PI / 2;
  grabRail.position.set(-0.36, 0.84, 0);

  // Speedometer dial pod + amber turn signals
  const speedoPod = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.07, 12), darkMetal);
  speedoPod.rotation.z = -0.55;
  speedoPod.position.set(0.54, 1.07, 0);
  const speedoFace = new THREE.Mesh(
    new THREE.CircleGeometry(0.044, 12),
    new THREE.MeshStandardMaterial({ color: 0xe2e8f0, emissive: 0x38bdf8, emissiveIntensity: 0.35 })
  );
  speedoFace.position.set(0.51, 1.095, 0);
  speedoFace.rotation.y = -Math.PI / 2;
  const amberSignalMat = new THREE.MeshStandardMaterial({
    color: 0xf59e0b,
    emissive: 0xf59e0b,
    emissiveIntensity: 0.9,
    roughness: 0.2,
  });
  [-0.2, 0.2].forEach((tz) => {
    const fTurn = new THREE.Mesh(new THREE.SphereGeometry(0.026, 8, 6), amberSignalMat);
    fTurn.position.set(0.7, 0.9, tz);
    const rTurn = new THREE.Mesh(new THREE.SphereGeometry(0.024, 8, 6), amberSignalMat);
    rTurn.position.set(-0.86, 0.68, tz * 0.85);
    vehicleRoot.add(fTurn, rTurn);
  });

  // Deployable Side Kickstand (rotates cleanly down when parked!)
  kickstandGroup = new THREE.Group();
  kickstandGroup.position.set(-0.18, 0.32, 0.16);
  const standLeg = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 0.36, 8), darkMetal);
  standLeg.position.set(-0.08, -0.15, 0.05);
  standLeg.rotation.z = -0.45;
  standLeg.rotation.x = 0.25;
  const standFoot = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.015, 0.05), darkMetal);
  standFoot.position.set(-0.16, -0.3, 0.1);
  kickstandGroup.add(standLeg, standFoot);
  kickstandGroup.rotation.z = 1.15; // retracted horizontally while riding
  vehicleRoot.add(kickstandGroup);

  const headlightBezel = new THREE.Mesh(new THREE.CylinderGeometry(0.105, 0.095, 0.11, 14), chromeMat);
  headlightBezel.rotation.z = Math.PI / 2;
  headlightBezel.position.set(0.76, 0.88, 0);
  const headlightLens = new THREE.Mesh(new THREE.CylinderGeometry(0.088, 0.088, 0.04, 14), headlightMat);
  headlightLens.rotation.z = Math.PI / 2;
  headlightLens.position.set(0.81, 0.88, 0);
  const tailLight = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.075, 0.16), tailLightMat);
  tailLight.position.set(-0.88, 0.68, 0);
  const licensePlate = new THREE.Mesh(
    new THREE.BoxGeometry(0.02, 0.12, 0.2),
    new THREE.MeshStandardMaterial({ color: 0xfef08a, roughness: 0.4 })
  );
  licensePlate.position.set(-0.9, 0.52, 0);
  vehicleRoot.add(
    engineBlock,
    crankCover,
    exhaust,
    exhaustGuard,
    chainGuard,
    brakeCaliper,
    seat,
    seatStitchTrim,
    grabRail,
    speedoPod,
    speedoFace,
    headlightBezel,
    headlightLens,
    tailLight,
    licensePlate
  );

  if (isCafeRacer || isStreetMoto) {
    // Sculpted teardrop fuel tank + knee grip pads + racing stripe + tubular frame
    const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.34, 6, 12), bodyMat);
    tank.rotation.z = Math.PI / 2;
    tank.position.set(0.24, 0.84, 0);
    const fuelCap = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.02, 10), chromeMat);
    fuelCap.position.set(0.28, 0.99, 0);
    const tankStripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.04, 0.32),
      new THREE.MeshStandardMaterial({ color: isStreetMoto ? 0xfacc15 : 0xf8fafc, roughness: 0.3 })
    );
    tankStripe.position.set(0.24, 0.86, 0);
    const frameBeam = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.14, 0.24), darkMetal);
    frameBeam.position.set(0.02, 0.62, 0);
    vehicleRoot.add(tank, fuelCap, tankStripe, frameBeam);
  } else {
    // Classic step-through scooter leg shield + floorboard + rear cowling + front mudflap
    const floorboard = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.12, 0.52), darkMetal);
    floorboard.position.set(0.0, 0.34, 0);
    const shield = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.56), bodyMat);
    shield.position.set(0.54, 0.72, 0);
    shield.rotation.z = 0.14;
    const rearCowl = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.38, 0.54), bodyMat);
    rearCowl.position.set(-0.46, 0.6, 0);
    vehicleRoot.add(floorboard, shield, rearCowl);
  }

  // Japanese Kei Gyro-Canopy: Curved transparent weather roof + wiper + red stripe!
  if (isKeiCanopy) {
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.96, 0.62), glassMat);
    windshield.position.set(0.56, 1.38, 0);
    windshield.rotation.z = 0.26;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.08, 0.68), bodyMat);
    roof.position.set(-0.08, 1.84, 0);
    const stripe = new THREE.Mesh(
      new THREE.BoxGeometry(0.74, 0.08, 0.58),
      new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 })
    );
    stripe.position.set(-0.46, 0.64, 0);
    [-0.28, 0.28].forEach((pz) => {
      const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.94, 8), darkMetal);
      pillar.position.set(-0.62, 1.34, pz);
      vehicleRoot.add(pillar);
    });
    vehicleRoot.add(windshield, roof, stripe);
  }

  // Mayon Volcano Bicol Tricycle: Detailed passenger/cargo sidecar with third wheel, tubular canopy & front visor!
  if (isTrike) {
    const sideWheel = buildSpokedWheel(0.24, 0.14, 6, rubberMat, chromeMat, false);
    sideWheel.position.set(0.02, 0.24, 1.06);
    wheels.push(sideWheel);
    const cabBody = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.54, 0.68), bodyMat);
    cabBody.position.set(0.04, 0.56, 0.72);
    const cabWindshield = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.44, 0.62), glassMat);
    cabWindshield.position.set(0.64, 1.04, 0.72);
    cabWindshield.rotation.z = 0.16;
    const cabRoof = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.08, 0.78), chromeMat);
    cabRoof.position.set(0.04, 1.56, 0.72);
    const cabBumper = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 0.72), chromeMat);
    cabBumper.position.set(0.72, 0.42, 0.72);
    [
      [-0.56, 0.4],
      [-0.56, 1.04],
      [0.58, 0.4],
      [0.58, 1.04],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.96, 8), chromeMat);
      post.position.set(px, 1.06, pz);
      vehicleRoot.add(post);
    });
    vehicleRoot.add(sideWheel, cabBody, cabWindshield, cabRoof, cabBumper);
  }

  // Rear Tubular Cargo Rack + Insulated Thermal Box Frame & Detachable Wooden Delivery Crate
  const rack = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.05, 0.5), darkMetal);
  rack.position.set(-0.62, 0.82, 0);
  const rackRailL = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.06, 0.03), chromeMat);
  rackRailL.position.set(-0.62, 0.87, -0.23);
  const rackRailR = rackRailL.clone();
  rackRailR.position.z = 0.23;
  const crate = buildMiniDeliveryCrate();
  crate.position.set(-0.62, 1.01, 0);
  // Reflective safety chevron band + latch clasps on delivery crate
  const hiVisBand = new THREE.Mesh(
    new THREE.BoxGeometry(0.445, 0.04, 0.38),
    new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      emissive: 0xeab308,
      emissiveIntensity: 0.28,
      roughness: 0.35,
    })
  );
  hiVisBand.position.set(-0.62, 0.96, 0);
  vehicleCrateGroup.add(crate, hiVisBand);
  vehicleRoot.add(rack, rackRailL, rackRailR, vehicleCrateGroup);

  // Detailed Articulated Rider NPC (full-face visored helmet + chin guard, high-vis utility vest, chest buckle, shoulder radio, gloves, kneepads, boots)
  const rider = createArticulatedOutdoorNpc({
    shirtHex: isCafeRacer ? 0x18181b : isStreetMoto ? 0x14532d : paintMap[style] ?? 0x334155,
    pantsHex: 0x1e293b,
    skinHex: 0xdba786,
    hairHex: 0x1c1917,
    shoeHex: 0x18181b,
    collarNeonHex: isCafeRacer ? 0x38bdf8 : undefined,
    seed: 63,
  });

  applyUpgradedCourierDetails(rider, {
    accentHex: paintMap[style] ?? 0xdc2626,
    vestHex: isCafeRacer ? 0x0f172a : isStreetMoto ? 0x14532d : 0xf97316,
    includeThermalPack: true,
    includeFullHelmet: true,
    helmetShellHex: isCafeRacer ? 0x0f172a : 0xf8fafc,
    visorGlowHex: isCafeRacer ? 0x38bdf8 : undefined,
    darkMetal,
    chromeMat,
    rubberMat,
  });

  courierNpcRig = rider;
  // Exact seated saddle anchor: seat top = 0.84, seated_rider pelvis = 0.50 -> y = 0.34, x = -0.08!
  courierMountedPos.set(-0.08, 0.34, 0);
  courierRoot.add(rider.root);
  carryCrateGroup.position.set(0, 0.96, 0.42);
  courierRoot.add(carryCrateGroup);

  return {
    vehicleRoot,
    courierRoot,
    courierNpcRig,
    courierMountedPos,
    wheels,
    rotors,
    vehicleCrateGroup,
    carryCrateGroup,
    droneDropPodGroup,
    kickstandGroup,
  };
}

// ============================================================================
// 5. TRUE 3D HIGH-ACCURACY EXTERIOR STREET DIORAMAS BEHIND INDOOR GLASS DOORS
//    Mirrors the actual Klasik 3D Garage Garden Cafe storefront & streetscape,
//    and synchronizes live with time-of-day (morning/golden/night) & rain!
// ============================================================================

export interface IndoorExteriorDioramaHandle {
  group: THREE.Group;
  updateAtmosphere: (
    elapsed: number,
    weatherMode: WeatherMode,
    isNight: boolean,
    rainIntensity: number
  ) => void;
}

function createKlasikNeonSignTexture(isCyber: boolean, track: TrackTextureFn): THREE.CanvasTexture | null {
  const c = makeCanvas(256, 96);
  if (!c) return null;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = isCyber ? '#050816' : '#0b1623';
  ctx.fillRect(0, 0, 256, 96);
  ctx.strokeStyle = isCyber ? '#22d3ee' : '#38bdf8';
  ctx.lineWidth = 6;
  ctx.strokeRect(8, 8, 240, 80);
  // Emblem circle on left matching Klasik 3D hanging cafe sign
  ctx.beginPath();
  ctx.arc(46, 48, 20, 0, Math.PI * 2);
  ctx.strokeStyle = '#7dd3fc';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#e0f2fe';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('KLASIK', 78, 50);
  ctx.fillStyle = isCyber ? '#e879f9' : '#38bdf8';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('3D CAFE', 78, 72);
  return finalizeTexture(c, track);
}

export function buildIndoorExteriorStreetDiorama(
  kind: 'bodega' | 'machiya' | 'neomart',
  track: TrackTextureFn
): IndoorExteriorDioramaHandle {
  const diorama = new THREE.Group();
  diorama.name = `indoor_exterior_street_diorama_${kind}`;

  const isCyber = kind === 'neomart';
  const isJapan = kind === 'machiya';

  // NOTE ON ORIENTATION: Inside the indoor market facing the rear glass doors (+Z),
  // screen-LEFT is +X and screen-RIGHT is -X. Every building/sign/tree is placed to
  // match the real street view looking back across the road at Klasik 3D Cafe!

  // 1. Live-Synced Sky Backplate (Upper Sky + Horizon Band + Night Starfield) at z = +18.2
  const skyUpperMat = new THREE.MeshBasicMaterial({ color: isCyber ? 0x050816 : 0x60a5fa });
  const skyHorizonMat = new THREE.MeshBasicMaterial({ color: isCyber ? 0x1e1b4b : 0xbae6fd });
  const skyUpperPlane = new THREE.Mesh(new THREE.PlaneGeometry(46, 13), skyUpperMat);
  skyUpperPlane.rotation.y = Math.PI;
  skyUpperPlane.position.set(0, 10.6, 18.2);
  const skyHorizonPlane = new THREE.Mesh(new THREE.PlaneGeometry(46, 8.5), skyHorizonMat);
  skyHorizonPlane.rotation.y = Math.PI;
  skyHorizonPlane.position.set(0, 3.6, 18.15);
  diorama.add(skyUpperPlane, skyHorizonPlane);

  // Subtle night starfield points visible at night / rainy-night / cyberpunk
  const starCount = 54;
  const starPositions = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const h1 = ((i * 0.6180339887) % 1) * 2 - 1;
    const h2 = ((i * 0.3819660113 + 0.17) % 1);
    starPositions[i * 3] = h1 * 18.5;
    starPositions[i * 3 + 1] = 4.6 + h2 * 7.8;
    starPositions[i * 3 + 2] = 17.7;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
  const starMat = new THREE.PointsMaterial({
    color: 0xe2e8f0,
    size: 0.14,
    transparent: true,
    opacity: isCyber ? 0.85 : 0.0,
    depthWrite: false,
  });
  const starfield = new THREE.Points(starGeo, starMat);
  starfield.name = 'exterior_sky_stars';
  diorama.add(starfield);

  // 2. Foreground Sidewalk, Granite Curbs, Asphalt Road, Yellow Dashed Lines & Zebra Crosswalk (z = 0.1..11.2)
  const sidewalkMat = new THREE.MeshStandardMaterial({
    color: isCyber ? 0x1e293b : isJapan ? 0x9c958c : 0x9ca3af,
    roughness: 0.88,
  });
  const roadMat = new THREE.MeshStandardMaterial({
    color: isCyber ? 0x090d16 : isJapan ? 0x3b3834 : 0x262930,
    roughness: isCyber ? 0.32 : 0.88,
    metalness: isCyber ? 0.42 : 0.08,
  });
  const curbMat = new THREE.MeshStandardMaterial({
    color: isCyber ? 0x334155 : 0x6b7280,
    roughness: 0.82,
  });

  const nearSidewalk = new THREE.Mesh(new THREE.BoxGeometry(24, 0.16, 2.5), sidewalkMat);
  nearSidewalk.position.set(0, -0.06, 1.35);
  const nearCurb = new THREE.Mesh(new THREE.BoxGeometry(24, 0.2, 0.24), curbMat);
  nearCurb.position.set(0, -0.04, 2.65);
  const roadSlab = new THREE.Mesh(new THREE.BoxGeometry(28, 0.1, 6.2), roadMat);
  roadSlab.position.set(0, -0.14, 5.85);
  const farCurb = new THREE.Mesh(new THREE.BoxGeometry(28, 0.2, 0.24), curbMat);
  farCurb.position.set(0, -0.04, 9.0);
  const farSidewalk = new THREE.Mesh(new THREE.BoxGeometry(28, 0.16, 3.6), sidewalkMat);
  farSidewalk.position.set(0, -0.06, 10.85);
  diorama.add(nearSidewalk, nearCurb, roadSlab, farCurb, farSidewalk);

  // Instanced White Zebra Crosswalk Stripes (offset slightly right at x = -3.6..-0.6 matching actual street layout!)
  const dummy = new THREE.Object3D();
  const crosswalkStripeGeo = new THREE.BoxGeometry(0.52, 0.014, 2.15);
  const crosswalkStripeMat = new THREE.MeshBasicMaterial({ color: isCyber ? 0x38bdf8 : 0xe5e7eb });
  const crosswalkMesh = new THREE.InstancedMesh(crosswalkStripeGeo, crosswalkStripeMat, 6);
  for (let i = 0; i < 6; i++) {
    dummy.position.set(-3.9 + i * 0.72, -0.082, 6.05);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    crosswalkMesh.setMatrixAt(i, dummy.matrix);
  }
  crosswalkMesh.instanceMatrix.needsUpdate = true;
  diorama.add(crosswalkMesh);

  // Instanced Amber-Yellow Dashed Road Center Lines
  const dashGeo = new THREE.BoxGeometry(1.75, 0.014, 0.16);
  const dashMat = new THREE.MeshBasicMaterial({ color: isCyber ? 0xe879f9 : 0xf59e0b });
  const roadDashMesh = new THREE.InstancedMesh(dashGeo, dashMat, 6);
  [-7.5, -4.4, -0.2, 3.2, 6.6, 10.0].forEach((dx, idx) => {
    dummy.position.set(dx, -0.082, 5.75);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    roadDashMesh.setMatrixAt(idx, dummy.matrix);
  });
  roadDashMesh.instanceMatrix.needsUpdate = true;
  diorama.add(roadDashMesh);

  // Shared live-atmosphere materials updated per frame by updateAtmosphere()
  const lampGlowMat = new THREE.MeshStandardMaterial({
    color: isCyber ? 0x67e8f9 : 0xfffbeb,
    emissive: isCyber ? 0x06b6d4 : 0xfef08a,
    emissiveIntensity: 1.5,
  });
  const warmWindowMat = new THREE.MeshStandardMaterial({
    color: isCyber ? 0x38bdf8 : 0xfde68a,
    emissive: isCyber ? 0x0284c7 : 0xf59e0b,
    emissiveIntensity: isCyber ? 1.15 : 0.85,
    roughness: 0.22,
  });
  const cafeInteriorWallMat = new THREE.MeshStandardMaterial({
    color: isJapan ? 0x9a6b44 : 0x8c3327,
    emissive: isCyber ? 0x0c4a6e : 0x451a03,
    emissiveIntensity: 0.35,
    roughness: 0.84,
  });
  const pendantGlowMat = new THREE.MeshStandardMaterial({
    color: 0xfef3c7,
    emissive: 0xfbbf24,
    emissiveIntensity: 1.8,
  });
  const lightPoolMat = new THREE.MeshBasicMaterial({
    color: isCyber ? 0x22d3ee : 0xfef3c7,
    transparent: true,
    opacity: isCyber ? 0.24 : 0.18,
    depthWrite: false,
  });
  const poleMat = new THREE.MeshStandardMaterial({
    color: isCyber ? 0x0f172a : isJapan ? 0x3b2a1e : 0x18181b,
    roughness: 0.42,
    metalness: isCyber ? 0.78 : 0.46,
  });

  // 3. Accurate Across-the-Street KLASIK 3D GARAGE GARDEN CAFE + Flanking Storefronts + Skyline Apartments
  const heroGroup = new THREE.Group();
  heroGroup.name = 'klasik_3d_hero_facade';
  heroGroup.position.set(0, 0, 11.4);

  const darkSteelMat = new THREE.MeshStandardMaterial({
    color: isCyber ? 0x0b1120 : 0x181412,
    roughness: 0.42,
    metalness: 0.52,
  });
  const soffitMat = new THREE.MeshStandardMaterial({
    color: isCyber ? 0x1e293b : isJapan ? 0xd9c2a3 : 0xd6cbb8,
    roughness: 0.72,
  });
  const woodSlatMat = new THREE.MeshStandardMaterial({ color: 0x8a562d, roughness: 0.78 });
  const storefrontGlassMat = new THREE.MeshStandardMaterial({
    color: isCyber ? 0x67e8f9 : 0xbae6fd,
    transparent: true,
    opacity: 0.16,
    roughness: 0.1,
    metalness: 0.3,
    depthWrite: false,
  });

  // A. Iconic Wide Flat Black-Steel Roof Fascia + Overhanging Cream Soffit + Dark Structural Piers
  const fasciaBeam = new THREE.Mesh(new THREE.BoxGeometry(10.8, 0.44, 3.45), darkSteelMat);
  fasciaBeam.position.set(0, 3.84, 0.05);
  const soffitSlab = new THREE.Mesh(new THREE.BoxGeometry(10.3, 0.14, 3.25), soffitMat);
  soffitSlab.position.set(0, 3.55, 0.05);
  [-5.12, 5.12].forEach((px) => {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.38, 3.68, 3.1), darkSteelMat);
    pier.position.set(px, 1.84, 0.15);
    heroGroup.add(pier);
  });
  heroGroup.add(fasciaBeam, soffitSlab);

  // Cyber/Kyoto fascia accents along Klasik's roofline
  if (isCyber) {
    const cyberTrim = new THREE.Mesh(
      new THREE.BoxGeometry(10.82, 0.08, 0.08),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee })
    );
    cyberTrim.position.set(0, 3.66, -1.68);
    heroGroup.add(cyberTrim);
  } else if (isJapan) {
    // Traditional dark indigo Kyoto noren banner valance along upper left/right glass bays
    const norenMat = new THREE.MeshStandardMaterial({ color: 0x1e3a5f, roughness: 0.85 });
    [-3.6, -1.6, 1.6, 3.6].forEach((nx) => {
      const cloth = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.46, 0.04), norenMat);
      cloth.position.set(nx, 3.25, -1.52);
      heroGroup.add(cloth);
    });
  }

  // B. Real 3D Recessed Warm Brick Cafe Interior (visible right through the full-height glass!)
  const interiorBackWall = new THREE.Mesh(new THREE.BoxGeometry(9.9, 3.52, 0.18), cafeInteriorWallMat);
  interiorBackWall.position.set(0, 1.76, 1.55);
  const interiorLeftWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.52, 3.0), cafeInteriorWallMat);
  interiorLeftWall.position.set(4.92, 1.76, 0.12);
  const interiorRightWall = new THREE.Mesh(new THREE.BoxGeometry(0.18, 3.52, 3.0), cafeInteriorWallMat);
  interiorRightWall.position.set(-4.92, 1.76, 0.12);
  const interiorFloor = new THREE.Mesh(
    new THREE.BoxGeometry(9.9, 0.1, 3.0),
    new THREE.MeshStandardMaterial({ color: 0x57534e, roughness: 0.78 })
  );
  interiorFloor.position.set(0, 0.04, 0.12);
  heroGroup.add(interiorBackWall, interiorLeftWall, interiorRightWall, interiorFloor);

  // Vertical wooden wall slats across rear brick wall (distinctive Klasik 3D interior backdrop)
  const slatGeo = new THREE.BoxGeometry(0.11, 3.38, 0.06);
  const slatInst = new THREE.InstancedMesh(slatGeo, woodSlatMat, 14);
  for (let i = 0; i < 14; i++) {
    dummy.position.set(-4.1 + i * 0.63, 1.72, 1.44);
    dummy.rotation.set(0, 0, 0);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    slatInst.setMatrixAt(i, dummy.matrix);
  }
  slatInst.instanceMatrix.needsUpdate = true;
  heroGroup.add(slatInst);

  // Interior Espresso Bar Counter + Chrome Espresso Machine + Hanging Industrial Pendant Lamps
  const barCounter = new THREE.Mesh(new THREE.BoxGeometry(5.1, 0.96, 0.75), woodSlatMat);
  barCounter.position.set(0.65, 0.52, 0.62);
  const barTop = new THREE.Mesh(
    new THREE.BoxGeometry(5.2, 0.08, 0.84),
    new THREE.MeshStandardMaterial({ color: 0xe7e5e4, roughness: 0.45 })
  );
  barTop.position.set(0.65, 1.02, 0.62);
  const espressoMachine = new THREE.Mesh(
    new THREE.BoxGeometry(0.76, 0.44, 0.42),
    new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.2, metalness: 0.85 })
  );
  espressoMachine.position.set(0.9, 1.28, 0.62);
  heroGroup.add(barCounter, barTop, espressoMachine);

  // 4 warm hanging pendant lamps inside the cafe ceiling
  [-2.6, -0.7, 1.1, 2.9].forEach((px) => {
    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.85, 5), darkSteelMat);
    cord.position.set(px, 3.06, 0.15);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(0.18, 0.16, 10), darkSteelMat);
    shade.position.set(px, 2.66, 0.15);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.075, 8, 6), pendantGlowMat);
    bulb.position.set(px, 2.57, 0.15);
    heroGroup.add(cord, shade, bulb);
  });

  // Indoor lounge tables on screen-left bay (+X) + potted indoor greenery
  const indoorLeafMat = new THREE.MeshStandardMaterial({ color: 0x166534, roughness: 0.75 });
  [2.1, 3.4].forEach((tx) => {
    const tbl = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.36, 0.05, 10), woodSlatMat);
    tbl.position.set(tx, 0.72, -0.45);
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.06, 0.7, 8), darkSteelMat);
    leg.position.set(tx, 0.36, -0.45);
    heroGroup.add(tbl, leg);
  });
  [-4.2, 4.1].forEach((px) => {
    const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.16, 0.38, 8), woodSlatMat);
    pot.position.set(px, 0.22, -0.65);
    const plant = new THREE.Mesh(new THREE.DodecahedronGeometry(0.36, 1), indoorLeafMat);
    plant.scale.set(0.9, 1.5, 0.9);
    plant.position.set(px, 0.78, -0.65);
    heroGroup.add(pot, plant);
  });

  // C. Iconic Crimson Red Convertible (Miata) parked inside screen-right showcase bay (-X)!
  const miataGroup = new THREE.Group();
  miataGroup.name = 'klasik_red_convertible';
  miataGroup.position.set(-2.35, 0.08, -0.35);
  miataGroup.rotation.y = 0.08;
  const miataRedMat = new THREE.MeshStandardMaterial({
    color: 0xb91c1c,
    roughness: 0.24,
    metalness: 0.42,
  });
  const miataChromeMat = new THREE.MeshStandardMaterial({
    color: 0xe2e8f0,
    roughness: 0.18,
    metalness: 0.88,
  });
  const miataSeatMat = new THREE.MeshStandardMaterial({ color: 0xd6b588, roughness: 0.76 });
  const miataBody = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.46, 0.92), miataRedMat);
  miataBody.position.set(0, 0.34, 0);
  const miataHood = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.14, 0.86), miataRedMat);
  miataHood.position.set(0, 0.58, -0.02);
  const miataBumper = new THREE.Mesh(new THREE.BoxGeometry(1.82, 0.12, 0.12), miataChromeMat);
  miataBumper.position.set(0, 0.24, -0.45);
  const miataWindshield = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.32, 0.05), miataChromeMat);
  miataWindshield.position.set(0, 0.74, -0.08);
  miataWindshield.rotation.x = 0.35;
  [-0.36, 0.36].forEach((sx) => {
    const seat = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.36, 0.24), miataSeatMat);
    seat.position.set(sx, 0.72, 0.18);
    const hl = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.06, 10), pendantGlowMat);
    hl.rotation.x = Math.PI / 2;
    hl.position.set(sx * 1.65, 0.42, -0.46);
    miataGroup.add(seat, hl);
  });
  [
    [-0.64, -0.46],
    [0.64, -0.46],
    [-0.64, 0.46],
    [0.64, 0.46],
  ].forEach(([wx, wz]) => {
    const wheel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.2, 0.2, 0.14, 10),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 })
    );
    wheel.rotation.x = Math.PI / 2;
    wheel.position.set(wx, 0.2, wz);
    miataGroup.add(wheel);
  });
  heroGroup.add(miataGroup);

  // D. Iconic Glowing Cyan-Bordered "KLASIK 3D" Hanging Sign inside right-center bay (-X)
  const klasikSignTex = createKlasikNeonSignTexture(isCyber, track);
  const klasikSign = new THREE.Mesh(
    new THREE.BoxGeometry(1.56, 0.56, 0.09),
    new THREE.MeshStandardMaterial({
      map: klasikSignTex ?? undefined,
      emissiveMap: klasikSignTex ?? undefined,
      emissive: 0xffffff,
      emissiveIntensity: 0.95,
      roughness: 0.25,
    })
  );
  klasikSign.rotation.y = Math.PI;
  klasikSign.position.set(-1.35, 2.52, -0.98);
  heroGroup.add(klasikSign);

  // E. Full-Height Industrial Black Steel Window Mullion Grid + Entrance Doorway
  const glassFacade = new THREE.Mesh(new THREE.PlaneGeometry(9.9, 3.45), storefrontGlassMat);
  glassFacade.rotation.y = Math.PI;
  glassFacade.position.set(0, 1.74, -1.36);
  heroGroup.add(glassFacade);

  // Vertical black steel mullions across full storefront width
  [-4.9, -3.72, -2.55, -0.58, 0.58, 1.95, 3.42, 4.9].forEach((mx) => {
    const isMajor = Math.abs(mx) < 0.7 || Math.abs(mx) > 4.5 || Math.abs(mx - -2.55) < 0.1;
    const mullV = new THREE.Mesh(
      new THREE.BoxGeometry(isMajor ? 0.11 : 0.055, 3.48, 0.09),
      darkSteelMat
    );
    mullV.position.set(mx, 1.74, -1.38);
    heroGroup.add(mullV);
  });
  // Horizontal black steel transoms
  [0.06, 1.04, 2.04, 3.04, 3.46].forEach((my) => {
    const mullH = new THREE.Mesh(new THREE.BoxGeometry(9.95, 0.055, 0.09), darkSteelMat);
    mullH.position.set(0, my, -1.38);
    heroGroup.add(mullH);
  });

  // F. Twin Low Wooden Planter Boxes with Manicured Green Hedges flanking the glass entrance!
  const planterWoodMat = new THREE.MeshStandardMaterial({ color: 0x6c4223, roughness: 0.82 });
  const hedgeMat = new THREE.MeshStandardMaterial({
    color: isJapan ? 0x15803d : 0x1e6b3a,
    roughness: 0.78,
  });
  [2.75, -2.55].forEach((px) => {
    const pWidth = px > 0 ? 3.55 : 3.2;
    const pBox = new THREE.Mesh(new THREE.BoxGeometry(pWidth, 0.44, 0.52), planterWoodMat);
    pBox.position.set(px, 0.22, -1.72);
    const hedge = new THREE.Mesh(new THREE.BoxGeometry(pWidth - 0.14, 0.34, 0.42), hedgeMat);
    hedge.position.set(px, 0.56, -1.72);
    heroGroup.add(pBox, hedge);
  });

  // G. Rising Background Multi-Story Apartments behind Klasik Cafe roofline (matching screenshot skyline!)
  const bgBuildings = isCyber
    ? [
        { x: 3.1, w: 4.4, h: 9.2, col: 0x0b1224 },
        { x: -2.6, w: 4.6, h: 10.4, col: 0x111827 },
      ]
    : isJapan
    ? [
        { x: 3.0, w: 4.4, h: 6.4, col: 0x4b382a },
        { x: -2.8, w: 4.4, h: 6.8, col: 0x3f2e22 },
      ]
    : [
        { x: 2.8, w: 4.4, h: 6.9, col: 0x6d6253 },
        { x: -2.7, w: 4.6, h: 7.4, col: 0x575d66 },
      ];
  bgBuildings.forEach((b) => {
    const mass = new THREE.Mesh(
      new THREE.BoxGeometry(b.w, b.h, 2.4),
      new THREE.MeshStandardMaterial({ color: b.col, roughness: 0.82 })
    );
    mass.position.set(b.x, b.h * 0.5, 3.1);
    heroGroup.add(mass);
    for (let row = 0; row < 2; row++) {
      for (let col = -1; col <= 1; col++) {
        const wPane = new THREE.Mesh(new THREE.BoxGeometry(0.76, 1.05, 0.1), warmWindowMat);
        wPane.position.set(b.x + col * 1.15, 4.75 + row * 1.55, 1.88);
        heroGroup.add(wPane);
      }
    }
  });

  // H. Flanking Ground-Floor Neighboring Storefronts & Upper Apartments (Left +X red awning, Right -X green awning!)
  const neighborSpecs = isCyber
    ? [
        { x: 7.65, w: 4.8, h: 8.8, upperCol: 0x0f172a, awningA: 0xe879f9, awningB: 0x0f172a },
        { x: -7.75, w: 4.9, h: 9.4, upperCol: 0x111827, awningA: 0x22d3ee, awningB: 0x0f172a },
      ]
    : isJapan
    ? [
        { x: 7.55, w: 4.7, h: 6.2, upperCol: 0x543c2a, awningA: 0x7f1d1d, awningB: 0xfef3c7 },
        { x: -7.65, w: 4.8, h: 6.6, upperCol: 0x453022, awningA: 0x1e3a5f, awningB: 0xfef3c7 },
      ]
    : [
        { x: 7.55, w: 4.7, h: 6.8, upperCol: 0x4a4d42, awningA: 0x991b1b, awningB: 0xf8fafc },
        { x: -7.65, w: 4.9, h: 7.6, upperCol: 0x6b2e26, awningA: 0x14532d, awningB: 0xf8fafc },
      ];

  neighborSpecs.forEach((n) => {
    const groundShop = new THREE.Mesh(new THREE.BoxGeometry(n.w, 2.7, 2.9), darkSteelMat);
    groundShop.position.set(n.x, 1.35, 0.15);
    const upperMass = new THREE.Mesh(
      new THREE.BoxGeometry(n.w, n.h - 2.7, 2.8),
      new THREE.MeshStandardMaterial({ color: n.upperCol, roughness: 0.8 })
    );
    upperMass.position.set(n.x, 2.7 + (n.h - 2.7) * 0.5, 0.25);
    heroGroup.add(groundShop, upperMass);

    // Striped awning projecting over neighbor storefront window
    const stripeCount = 6;
    const stripeW = (n.w * 0.92) / stripeCount;
    for (let s = 0; s < stripeCount; s++) {
      const st = new THREE.Mesh(
        new THREE.BoxGeometry(stripeW, 0.18, 0.88),
        new THREE.MeshStandardMaterial({
          color: s % 2 === 0 ? n.awningA : n.awningB,
          emissive: isCyber && s % 2 === 0 ? n.awningA : 0x000000,
          emissiveIntensity: isCyber ? 0.9 : 0,
          roughness: 0.65,
        })
      );
      st.position.set(
        n.x - n.w * 0.46 + stripeW * (s + 0.5),
        2.62,
        -1.56
      );
      st.rotation.x = 0.24;
      heroGroup.add(st);
    }

    // Ground-floor warm glowing shop window + timber door with glass pane
    const shopWin = new THREE.Mesh(new THREE.BoxGeometry(n.w * 0.54, 1.62, 0.12), warmWindowMat);
    shopWin.position.set(n.x + (n.x > 0 ? -0.65 : 0.65), 1.32, -1.32);
    const shopDoor = new THREE.Mesh(new THREE.BoxGeometry(1.05, 2.15, 0.12), planterWoodMat);
    shopDoor.position.set(n.x + (n.x > 0 ? 1.35 : -1.35), 1.08, -1.32);
    const doorLite = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.95, 0.14), soffitMat);
    doorLite.position.set(n.x + (n.x > 0 ? 1.35 : -1.35), 1.48, -1.33);
    heroGroup.add(shopWin, shopDoor, doorLite);

    // Upper-story glowing apartment windows with horizontal sills
    for (let r = 0; r < 2; r++) {
      for (let c = -1; c <= 1; c++) {
        const uw = new THREE.Mesh(new THREE.BoxGeometry(0.88, 1.24, 0.1), warmWindowMat);
        uw.position.set(n.x + c * 1.35, 3.85 + r * 1.9, -1.16);
        const sill = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.1, 0.22), darkSteelMat);
        sill.position.set(n.x + c * 1.35, 3.22 + r * 1.9, -1.2);
        heroGroup.add(uw, sill);
      }
    }
  });

  // I. Modern Dark-Charcoal Streetlamps with Rectangular Warm LED Heads + Nighttime Sidewalk Glow Pools
  [6.35, -5.55].forEach((lx) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.095, 4.35, 8), poleMat);
    post.position.set(lx, 2.17, -2.15);
    const armDir = lx > 0 ? 1 : -1;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.08, 0.08), poleMat);
    arm.position.set(lx + armDir * 0.56, 4.26, -2.15);
    arm.rotation.z = armDir * 0.18;
    const ledHousing = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.08, 0.26), poleMat);
    ledHousing.position.set(lx + armDir * 1.1, 4.38, -2.15);
    const ledFace = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.05, 0.2), lampGlowMat);
    ledFace.position.set(lx + armDir * 1.1, 4.33, -2.15);
    const pool = new THREE.Mesh(new THREE.CircleGeometry(1.55, 16), lightPoolMat);
    pool.rotation.x = -Math.PI / 2;
    pool.position.set(lx + armDir * 0.35, 0.035, -2.15);
    heroGroup.add(post, arm, ledHousing, ledFace, pool);
  });

  // Subtle threshold warm glow disc outside Klasik Cafe entrance door
  const doorPool = new THREE.Mesh(new THREE.CircleGeometry(1.85, 18), lightPoolMat);
  doorPool.rotation.x = -Math.PI / 2;
  doorPool.position.set(0, 0.035, -2.1);
  heroGroup.add(doorPool);

  // J. Scenery-Authentic Flanking Street Trees / Kyoto Sakura & Chochin Lanterns / Cyber Maglev & Holo Spires
  if (!isCyber) {
    const trunkMat = new THREE.MeshStandardMaterial({ color: 0x4f301e, roughness: 0.92 });
    const canopyMat = new THREE.MeshStandardMaterial({
      color: isJapan ? 0xf9a8d4 : 0x1f6e33,
      roughness: 0.78,
    });
    const canopyHiMat = new THREE.MeshStandardMaterial({
      color: isJapan ? 0xfbcfe8 : 0x2c8a44,
      roughness: 0.74,
    });
    [5.65, -5.05].forEach((tx) => {
      const trunk = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.2, 2.4, 8), trunkMat);
      trunk.position.set(tx, 1.2, -1.95);
      const lobe1 = new THREE.Mesh(new THREE.SphereGeometry(0.92, 12, 10), canopyMat);
      lobe1.scale.set(1.25, 0.86, 1.05);
      lobe1.position.set(tx, 2.82, -1.95);
      const lobe2 = new THREE.Mesh(new THREE.SphereGeometry(0.68, 10, 8), canopyHiMat);
      lobe2.position.set(tx + (tx > 0 ? -0.52 : 0.52), 2.75, -1.85);
      heroGroup.add(trunk, lobe1, lobe2);
    });

    if (isJapan) {
      // Glowing Kyoto red/cream chochin paper lanterns & roadside stone toro lamps
      const lanternRedMat = new THREE.MeshStandardMaterial({
        color: 0xfca5a5,
        emissive: 0xdc2626,
        emissiveIntensity: 1.2,
      });
      const stoneMat = new THREE.MeshStandardMaterial({ color: 0x78716c, roughness: 0.9 });
      [-4.6, -2.4, 2.4, 4.6].forEach((lx) => {
        const chochin = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), lanternRedMat);
        chochin.scale.set(0.85, 1.35, 0.85);
        chochin.position.set(lx, 3.18, -1.65);
        heroGroup.add(chochin);
      });
      [-2.1, 2.2].forEach((sx) => {
        const toroBase = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.95, 0.36), stoneMat);
        toroBase.position.set(sx, 0.48, 2.15);
        const toroLight = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.28, 0.24), lampGlowMat);
        toroLight.position.set(sx, 1.08, 2.15);
        const toroCap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.2, 4), stoneMat);
        toroCap.rotation.y = Math.PI / 4;
        toroCap.position.set(sx, 1.3, 2.15);
        diorama.add(toroBase, toroLight, toroCap);
      });
    }
  } else {
    // Cyberpunk Neo-Mart: elevated cyan maglev rail beam + near-curb holographic kiosk + neon vertical spires
    const railBeam = new THREE.Mesh(new THREE.BoxGeometry(26, 0.44, 0.85), poleMat);
    railBeam.position.set(0, 6.45, -2.35);
    const railGlow = new THREE.Mesh(
      new THREE.BoxGeometry(26, 0.08, 0.9),
      new THREE.MeshBasicMaterial({ color: 0x22d3ee })
    );
    railGlow.position.set(0, 6.24, -2.35);
    heroGroup.add(railBeam, railGlow);

    const kioskBody = new THREE.Mesh(new THREE.BoxGeometry(0.62, 1.78, 0.34), poleMat);
    kioskBody.position.set(-2.3, 0.9, 1.95);
    const holoScreen = new THREE.Mesh(
      new THREE.PlaneGeometry(0.48, 0.92),
      new THREE.MeshBasicMaterial({ color: 0xe879f9, side: THREE.DoubleSide })
    );
    holoScreen.position.set(-2.3, 1.18, 1.76);
    holoScreen.rotation.y = Math.PI;
    diorama.add(kioskBody, holoScreen);
  }

  diorama.add(heroGroup);

  // 4. Lightweight Animated Exterior Rain Curtain outside the glass doors/windows (visible only when raining!)
  const rainCount = 54;
  const rainGeo = new THREE.BoxGeometry(0.018, 0.46, 0.018);
  const rainMat = new THREE.MeshBasicMaterial({
    color: isCyber ? 0x67e8f9 : 0xcbd5e1,
    transparent: true,
    opacity: 0.46,
    depthWrite: false,
  });
  const rainMesh = new THREE.InstancedMesh(rainGeo, rainMat, rainCount);
  rainMesh.name = 'exterior_rain_curtain';
  rainMesh.visible = false;
  const rainSeeds = Array.from({ length: rainCount }, (_, i) => ({
    x: (((i * 0.6180339887) % 1) * 2 - 1) * 7.5,
    z: 1.4 + ((i * 0.3819660113) % 1) * 7.8,
    phase: (i * 0.291) % 1,
    speed: 1.55 + (i % 5) * 0.18,
  }));
  diorama.add(rainMesh);

  // Pre-allocated scratch objects for zero-GC per-frame atmosphere sync
  const _rainDummy = new THREE.Object3D();
  const _skyTopCol = new THREE.Color();
  const _skyHorCol = new THREE.Color();
  let lastAppliedSig = '';

  const updateAtmosphere = (
    elapsed: number,
    weatherMode: WeatherMode,
    isNight: boolean,
    rainIntensity: number
  ): void => {
    const isRaining = rainIntensity > 0.05 || weatherMode === 'rainy' || weatherMode === 'rainy-night';
    const sig = `${weatherMode}|${isNight ? 1 : 0}|${isRaining ? 1 : 0}`;
    if (sig !== lastAppliedSig) {
      lastAppliedSig = sig;
      if (isCyber) {
        _skyTopCol.setHex(isNight ? 0x030612 : 0x0e1630);
        _skyHorCol.setHex(isNight ? 0x1b1140 : 0x272052);
      } else if (weatherMode === 'night') {
        _skyTopCol.setHex(0x050811);
        _skyHorCol.setHex(0x11192b);
      } else if (weatherMode === 'rainy-night') {
        _skyTopCol.setHex(0x060914);
        _skyHorCol.setHex(0x162033);
      } else if (weatherMode === 'rainy') {
        _skyTopCol.setHex(0x475569);
        _skyHorCol.setHex(0x94a3b8);
      } else if (weatherMode === 'golden') {
        _skyTopCol.setHex(isJapan ? 0xf97316 : 0xea580c);
        _skyHorCol.setHex(isJapan ? 0xfde68a : 0xfdba74);
      } else {
        // crisp morning daytime
        _skyTopCol.setHex(isJapan ? 0x38bdf8 : 0x3b82f6);
        _skyHorCol.setHex(isJapan ? 0xfce7f3 : 0xbae6fd);
      }
      skyUpperMat.color.copy(_skyTopCol);
      skyHorizonMat.color.copy(_skyHorCol);
      starMat.opacity = isNight || isCyber ? (isRaining ? 0.25 : 0.82) : 0.0;

      // Sync warm window glow, streetlamp LEDs, cafe interior warmth & wet road specular reflection!
      const nightBoost = isNight || isCyber ? 1.0 : weatherMode === 'golden' ? 0.55 : isRaining ? 0.45 : 0.16;
      warmWindowMat.emissiveIntensity = isCyber ? 1.25 : 0.18 + nightBoost * 1.15;
      lampGlowMat.emissiveIntensity = isCyber ? 1.8 : 0.25 + nightBoost * 1.65;
      pendantGlowMat.emissiveIntensity = 0.75 + nightBoost * 1.35;
      cafeInteriorWallMat.emissiveIntensity = 0.14 + nightBoost * 0.42;
      lightPoolMat.opacity = isNight || isCyber ? 0.24 : weatherMode === 'golden' ? 0.1 : 0.0;
      roadMat.roughness = isRaining ? 0.26 : isCyber ? 0.34 : 0.88;
      roadMat.metalness = isRaining ? 0.38 : isCyber ? 0.42 : 0.08;
    }

    // Animate falling rain curtain when raining
    rainMesh.visible = isRaining;
    if (isRaining) {
      for (let i = 0; i < rainCount; i++) {
        const s = rainSeeds[i];
        const fallT = (s.phase + elapsed * s.speed) % 1;
        _rainDummy.position.set(s.x - fallT * 0.45, 5.4 - fallT * 5.6, s.z);
        _rainDummy.rotation.set(0, 0, -0.1);
        _rainDummy.scale.set(1, 1, 1);
        _rainDummy.updateMatrix();
        rainMesh.setMatrixAt(i, _rainDummy.matrix);
      }
      rainMesh.instanceMatrix.needsUpdate = true;
    }
  };

  return { group: diorama, updateAtmosphere };
}

