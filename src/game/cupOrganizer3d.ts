import * as THREE from 'three';
import type { CupVesselType } from './rules';
import { CUP_ORGANIZER_POS, CUP_ORGANIZER_ROTATION_Y } from './baristaChoreography';

export interface CupOrganizerSlotRig {
  vessel: CupVesselType;
  label: string;
  slotGroup: THREE.Group;
  beaconGroup: THREE.Group;
  /** Stacked rear cup units ordered bottom-to-top so depletion visibly drains the stack. */
  cupStackItems: THREE.Object3D[];
  /** Front lid/saucer units ordered bottom-to-top so lids drain proportionally with cups. */
  lidStackItems: THREE.Object3D[];
}

export interface CupOrganizer3DRig {
  root: THREE.Group;
  slots: CupOrganizerSlotRig[];
}

/**
 * Visually scales the stacked cups & lids inside all 4 organizer columns from 0 (empty) to 1 (full).
 */
export function setCupOrganizerFillRatio(
  slots: CupOrganizerSlotRig[],
  fillRatio: number
): void {
  const r = Math.max(0, Math.min(1, fillRatio));
  for (const slot of slots) {
    const cupCount = slot.cupStackItems.length;
    const visibleCups = r <= 0.001 ? 0 : Math.max(1, Math.ceil(r * cupCount));
    for (let i = 0; i < cupCount; i++) {
      slot.cupStackItems[i].visible = i < visibleCups;
    }
    const lidCount = slot.lidStackItems.length;
    const visibleLids = r <= 0.001 ? 0 : Math.max(1, Math.ceil(r * lidCount));
    for (let i = 0; i < lidCount; i++) {
      slot.lidStackItems[i].visible = i < visibleLids;
    }
  }
}

export const CUP_ORGANIZER_DIMS = {
  width: 0.42,
  depth: 0.22,
  rearWallHeight: 0.172,
  frontWallHeight: 0.096,
  slotCount: 4,
} as const;

function createSlotLabelTexture(text: string): THREE.CanvasTexture | null {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;

  ctx.fillStyle = '#181b20';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.strokeStyle = 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 3;
  ctx.strokeRect(4, 4, canvas.width - 8, canvas.height - 8);

  ctx.fillStyle = '#f4f4f5';
  ctx.font = '700 28px ui-monospace, SFMono-Regular, Menlo, monospace';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, canvas.width / 2, canvas.height / 2 + 1);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Builds the Matte-Black 4-Slot Tiered Cup & Lid Dispenser Organizer modeled after
 * commercial cafe countertop cup organizers:
 * - Stepped satin-black acrylic chassis with 5 vertical divider walls & U-shaped front access cutouts
 * - 4 rear vertical cup columns (Hot Mug, Iced Glass, Hot To-Go, Iced To-Go)
 * - 4 front lid/coaster/straw bays visible cleanly through each U-cutout
 * - Per-slot overhead chevron beacon for anti-stuck Station 3 guidance
 */
export function buildMatteBlackCupOrganizer3D(): CupOrganizer3DRig {
  const root = new THREE.Group();
  root.name = 'counter_cup_organizer';
  root.position.set(CUP_ORGANIZER_POS.x, CUP_ORGANIZER_POS.y, CUP_ORGANIZER_POS.z);
  root.rotation.y = CUP_ORGANIZER_ROTATION_Y;

  const W = CUP_ORGANIZER_DIMS.width;
  const D = CUP_ORGANIZER_DIMS.depth;
  const rearH = CUP_ORGANIZER_DIMS.rearWallHeight;
  const frontH = CUP_ORGANIZER_DIMS.frontWallHeight;
  const wallT = 0.009;

  const acrylicBlackMat = new THREE.MeshStandardMaterial({
    color: 0x15181d,
    roughness: 0.28,
    metalness: 0.22,
  });
  const acrylicTrimMat = new THREE.MeshStandardMaterial({
    color: 0x262b33,
    roughness: 0.34,
    metalness: 0.38,
  });
  const rubberFootMat = new THREE.MeshStandardMaterial({
    color: 0x0b0c0e,
    roughness: 0.9,
    metalness: 0.05,
  });

  // Grounded rubber feet + solid chassis base plate (flush on y = 0 local -> y = 1.0 world)
  const basePlate = new THREE.Mesh(new THREE.BoxGeometry(W, 0.012, D), acrylicBlackMat);
  basePlate.position.set(0, 0.008, 0);
  basePlate.castShadow = true;
  basePlate.receiveShadow = true;
  root.add(basePlate);

  [
    [-W * 0.44, -D * 0.42],
    [W * 0.44, -D * 0.42],
    [-W * 0.44, D * 0.42],
    [W * 0.44, D * 0.42],
  ].forEach(([fx, fz]) => {
    const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.013, 0.004, 10), rubberFootMat);
    foot.position.set(fx, 0.002, fz);
    root.add(foot);
  });

  // Tall rear wall (-Z side, facing customers so back looks sleek and finished)
  const rearWall = new THREE.Mesh(new THREE.BoxGeometry(W, rearH, wallT), acrylicBlackMat);
  rearWall.position.set(0, 0.012 + rearH * 0.5, -D * 0.5 + wallT * 0.5);
  rearWall.castShadow = true;
  rearWall.receiveShadow = true;
  root.add(rearWall);

  // Subtle brushed aluminum top cap edge along rear wall
  const rearCap = new THREE.Mesh(new THREE.BoxGeometry(W, 0.004, wallT + 0.002), acrylicTrimMat);
  rearCap.position.set(0, 0.012 + rearH + 0.002, -D * 0.5 + wallT * 0.5);
  root.add(rearCap);

  // Center separator wall between rear cup columns and front lid columns
  const midSeparator = new THREE.Mesh(new THREE.BoxGeometry(W - wallT * 1.5, frontH, wallT * 0.85), acrylicBlackMat);
  midSeparator.position.set(0, 0.012 + frontH * 0.5, 0.008);
  root.add(midSeparator);

  // 5 stepped vertical divider walls (2 outer + 3 interior)
  const slotPitch = (W - wallT) / 4;
  for (let i = 0; i <= 4; i++) {
    const xPos = -W * 0.5 + wallT * 0.5 + i * slotPitch;
    // Tall rear half of divider
    const rearDiv = new THREE.Mesh(
      new THREE.BoxGeometry(wallT, rearH, D * 0.52),
      acrylicBlackMat
    );
    rearDiv.position.set(xPos, 0.012 + rearH * 0.5, -D * 0.24);
    rearDiv.castShadow = true;
    root.add(rearDiv);

    // Lower front half of divider (for lid stacks)
    const frontDiv = new THREE.Mesh(
      new THREE.BoxGeometry(wallT, frontH, D * 0.48),
      acrylicBlackMat
    );
    frontDiv.position.set(xPos, 0.012 + frontH * 0.5, D * 0.26);
    frontDiv.castShadow = true;
    root.add(frontDiv);

    // Angled step wedge connecting rear divider height down to front divider height
    const stepWedge = new THREE.Mesh(
      new THREE.BoxGeometry(wallT * 0.96, 0.018, 0.056),
      acrylicTrimMat
    );
    stepWedge.position.set(xPos, 0.012 + (rearH + frontH) * 0.5 - 0.006, 0.014);
    stepWedge.rotation.x = 0.62;
    root.add(stepWedge);
  }

  // Front lip rail along the bottom (+Z barista-facing edge)
  const frontBottomLip = new THREE.Mesh(new THREE.BoxGeometry(W, 0.022, wallT), acrylicBlackMat);
  frontBottomLip.position.set(0, 0.012 + 0.011, D * 0.5 - wallT * 0.5);
  root.add(frontBottomLip);

  // Materials for the 4 distinct cafe cup & lid types
  const ceramicMat = new THREE.MeshStandardMaterial({
    color: 0xf7f2ea,
    roughness: 0.3,
    metalness: 0.04,
  });
  const ceramicRimMat = new THREE.MeshStandardMaterial({
    color: 0x451a03,
    roughness: 0.4,
  });
  const glassMat = new THREE.MeshStandardMaterial({
    color: 0xdbeafe,
    roughness: 0.1,
    metalness: 0.14,
    transparent: true,
    opacity: 0.72,
  });
  const paperCupMat = new THREE.MeshStandardMaterial({
    color: 0xfaf7f2,
    roughness: 0.52,
  });
  const kraftSleeveMat = new THREE.MeshStandardMaterial({
    color: 0x9a6b43,
    roughness: 0.84,
  });
  const blackLidMat = new THREE.MeshStandardMaterial({
    color: 0x1c1e22,
    roughness: 0.36,
    metalness: 0.12,
  });
  const whiteLidMat = new THREE.MeshStandardMaterial({
    color: 0xf4f4f5,
    roughness: 0.32,
  });
  const clearColdCupMat = new THREE.MeshStandardMaterial({
    color: 0xe0f2fe,
    roughness: 0.08,
    metalness: 0.12,
    transparent: true,
    opacity: 0.66,
  });
  const emeraldStrawMat = new THREE.MeshStandardMaterial({
    color: 0x10b981,
    roughness: 0.32,
  });
  const walnutCoasterMat = new THREE.MeshStandardMaterial({
    color: 0x5c3a21,
    roughness: 0.55,
  });

  const slotConfigs: Array<{
    vessel: CupVesselType;
    shortTag: string;
    label: string;
  }> = [
    {
      vessel: 'hot-mug',
      shortTag: 'HOT MUG',
      label: 'Ceramic Mug Slot — Pick Hot Dine-In Mug (Auto-Advances)',
    },
    {
      vessel: 'iced-glass',
      shortTag: 'ICE GLASS',
      label: 'Iced Glass Slot — Pick Cold Dine-In Glass (Auto-Advances)',
    },
    {
      vessel: 'hot-takeout',
      shortTag: 'HOT TO-GO',
      label: 'Hot Takeout Slot — Pick Paper To-Go Cup & Sip Lid (Auto-Advances)',
    },
    {
      vessel: 'iced-takeout',
      shortTag: 'ICE TO-GO',
      label: 'Iced Takeout Slot — Pick Clear Iced To-Go Cup & Dome Lid (Auto-Advances)',
    },
  ];

  const slots: CupOrganizerSlotRig[] = [];
  const cupRearZ = -0.048;
  const lidFrontZ = 0.056;

  slotConfigs.forEach((cfg, idx) => {
    const slotCenterX = -W * 0.5 + wallT * 0.5 + (idx + 0.5) * slotPitch;
    const slotGroup = new THREE.Group();
    slotGroup.name = `cup_organizer_slot_${cfg.vessel}`;
    slotGroup.position.set(slotCenterX, 0, 0);

    // Front U-shaped finger-access pillars flanking each slot's lid stack (matches reference image!)
    const pillarW = 0.017;
    const pillarH = frontH - 0.022;
    [-slotPitch * 0.5 + wallT * 0.5 + pillarW * 0.5, slotPitch * 0.5 - wallT * 0.5 - pillarW * 0.5].forEach(
      (px) => {
        const pillar = new THREE.Mesh(
          new THREE.BoxGeometry(pillarW, pillarH, wallT),
          acrylicBlackMat
        );
        pillar.position.set(px, 0.012 + 0.022 + pillarH * 0.5, D * 0.5 - wallT * 0.5);
        slotGroup.add(pillar);
      }
    );

    // Crisp front slot nameplate on the bottom lip
    const labelTex = createSlotLabelTexture(cfg.shortTag);
    if (labelTex) {
      const tagMesh = new THREE.Mesh(
        new THREE.PlaneGeometry(slotPitch - 0.016, 0.017),
        new THREE.MeshBasicMaterial({ map: labelTex })
      );
      tagMesh.position.set(0, 0.023, D * 0.5 + 0.0012);
      slotGroup.add(tagMesh);
    }

    const cupStackItems: THREE.Object3D[] = [];
    const lidStackItems: THREE.Object3D[] = [];

    // Rear vertical cup column + Front lid/accessory column per vessel type
    if (cfg.vessel === 'hot-mug') {
      // 3 stacked ceramic mugs with handles in rear bay
      for (let c = 0; c < 3; c++) {
        const mugUnit = new THREE.Group();
        const mugY = 0.016 + c * 0.056;
        const mugBody = new THREE.Mesh(
          new THREE.CylinderGeometry(0.036, 0.031, 0.058, 16),
          ceramicMat
        );
        mugBody.position.set(0, mugY + 0.029, cupRearZ);
        mugUnit.add(mugBody);

        const mugRim = new THREE.Mesh(
          new THREE.TorusGeometry(0.0355, 0.0022, 6, 16),
          ceramicRimMat
        );
        mugRim.rotation.x = Math.PI / 2;
        mugRim.position.set(0, mugY + 0.058, cupRearZ);
        mugUnit.add(mugRim);

        const handle = new THREE.Mesh(
          new THREE.TorusGeometry(0.014, 0.0036, 6, 12, Math.PI),
          ceramicMat
        );
        handle.rotation.z = -Math.PI / 2;
        handle.position.set(0.035, mugY + 0.03, cupRearZ);
        mugUnit.add(handle);
        slotGroup.add(mugUnit);
        cupStackItems.push(mugUnit);
      }
      // Front bay: 5 stacked ceramic saucers / espresso coasters visible through U-slot
      for (let s = 0; s < 5; s++) {
        const saucer = new THREE.Mesh(
          new THREE.CylinderGeometry(0.038, 0.032, 0.008, 16),
          s % 2 === 0 ? ceramicMat : walnutCoasterMat
        );
        saucer.position.set(0, 0.018 + s * 0.013, lidFrontZ);
        slotGroup.add(saucer);
        lidStackItems.push(saucer);
      }
    } else if (cfg.vessel === 'iced-glass') {
      // 4 nested crystal iced glasses in rear bay
      for (let c = 0; c < 4; c++) {
        const glassH = 0.088;
        const glassMesh = new THREE.Mesh(
          new THREE.CylinderGeometry(0.037, 0.029, glassH, 16),
          glassMat
        );
        glassMesh.position.set(0, 0.014 + glassH * 0.5 + c * 0.028, cupRearZ);
        slotGroup.add(glassMesh);
        cupStackItems.push(glassMesh);
      }
      // Front bay: neat coasters + metal cold drink stirrers peeking up
      for (let s = 0; s < 5; s++) {
        const coaster = new THREE.Mesh(
          new THREE.CylinderGeometry(0.036, 0.036, 0.007, 16),
          walnutCoasterMat
        );
        coaster.position.set(0, 0.017 + s * 0.011, lidFrontZ);
        slotGroup.add(coaster);
        lidStackItems.push(coaster);
      }
      for (let st = -1; st <= 1; st++) {
        const stirrer = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0022, 0.0022, 0.085, 8),
          acrylicTrimMat
        );
        stirrer.position.set(st * 0.012, 0.064, lidFrontZ - 0.012);
        stirrer.rotation.z = st * 0.08;
        slotGroup.add(stirrer);
      }
    } else if (cfg.vessel === 'hot-takeout') {
      // 5 nested inverted paper takeaway cups with kraft sleeves in rear bay
      for (let c = 0; c < 5; c++) {
        const cupUnit = new THREE.Group();
        const yBase = 0.014 + c * 0.024;
        const cup = new THREE.Mesh(
          new THREE.CylinderGeometry(0.029, 0.038, 0.086, 16),
          paperCupMat
        );
        cup.position.set(0, yBase + 0.043, cupRearZ);
        cupUnit.add(cup);
        if (c === 4) {
          const topSleeve = new THREE.Mesh(
            new THREE.CylinderGeometry(0.0345, 0.0372, 0.038, 16),
            kraftSleeveMat
          );
          topSleeve.position.set(0, yBase + 0.042, cupRearZ);
          cupUnit.add(topSleeve);
        }
        slotGroup.add(cupUnit);
        cupStackItems.push(cupUnit);
      }

      // Front bay: 7 stacked black & white hot travel sip lids visible through the U-slot!
      for (let l = 0; l < 7; l++) {
        const lid = new THREE.Mesh(
          new THREE.CylinderGeometry(0.037, 0.039, 0.009, 16),
          l % 2 === 0 ? whiteLidMat : blackLidMat
        );
        lid.position.set(0, 0.017 + l * 0.0105, lidFrontZ);
        slotGroup.add(lid);
        lidStackItems.push(lid);
      }
    } else {
      // iced-takeout: 5 nested inverted crystal-clear iced to-go cups
      for (let c = 0; c < 5; c++) {
        const yBase = 0.014 + c * 0.025;
        const cup = new THREE.Mesh(
          new THREE.CylinderGeometry(0.03, 0.039, 0.092, 16),
          clearColdCupMat
        );
        cup.position.set(0, yBase + 0.046, cupRearZ);
        slotGroup.add(cup);
        cupStackItems.push(cup);
      }
      // Front bay: 6 stacked clear dome lids + emerald green straws tucked cleanly behind them
      for (let l = 0; l < 6; l++) {
        const lidUnit = new THREE.Group();
        const domeRim = new THREE.Mesh(
          new THREE.CylinderGeometry(0.038, 0.039, 0.007, 16),
          clearColdCupMat
        );
        domeRim.position.set(0, 0.017 + l * 0.011, lidFrontZ);
        lidUnit.add(domeRim);
        if (l === 5) {
          const topDome = new THREE.Mesh(
            new THREE.SphereGeometry(0.036, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.5),
            clearColdCupMat
          );
          topDome.position.set(0, 0.017 + 5 * 0.011 + 0.003, lidFrontZ);
          lidUnit.add(topDome);
        }
        slotGroup.add(lidUnit);
        lidStackItems.push(lidUnit);
      }

      for (let st = -1; st <= 1; st++) {
        const straw = new THREE.Mesh(
          new THREE.CylinderGeometry(0.0026, 0.0026, 0.092, 8),
          emeraldStrawMat
        );
        straw.position.set(st * 0.011, 0.068, lidFrontZ - 0.022);
        straw.rotation.z = st * 0.07;
        slotGroup.add(straw);
      }
    }

    // Bobbing golden diamond chevron beacon overhead (visible when this slot is the active order's cup!)
    const beaconGroup = new THREE.Group();
    const diamond = new THREE.Mesh(
      new THREE.OctahedronGeometry(0.018, 0),
      new THREE.MeshBasicMaterial({ color: 0xfcd34d })
    );
    diamond.scale.set(0.85, 1.3, 0.85);
    beaconGroup.add(diamond);
    beaconGroup.position.set(0, 0.265, cupRearZ);
    beaconGroup.visible = false;
    slotGroup.add(beaconGroup);

    // Generous invisible click hitbox spanning the full slot (cup column + lid bay)
    const slotHitbox = new THREE.Mesh(
      new THREE.BoxGeometry(slotPitch - 0.006, 0.23, D - 0.008),
      new THREE.MeshBasicMaterial({ transparent: true, opacity: 0, depthWrite: false })
    );
    slotHitbox.position.set(0, 0.125, 0);
    slotHitbox.userData.isHitbox = true;
    slotGroup.add(slotHitbox);

    root.add(slotGroup);
    slots.push({
      vessel: cfg.vessel,
      label: cfg.label,
      slotGroup,
      beaconGroup,
      cupStackItems,
      lidStackItems,
    });
  });

  return { root, slots };
}
