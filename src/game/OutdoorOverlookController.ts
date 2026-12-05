import * as THREE from 'three';
import type { SceneryId } from './sceneryData';

export type OutdoorVantageKey = 'porch' | 'overlook' | 'lookback' | 'market';

export interface OutdoorVantageSpec {
  key: OutdoorVantageKey;
  label: string;
  pos: [number, number, number];
  baseYaw: number;
  basePitch: number;
}

/**
 * Calibrated directly to Klasik Cafe's actual world coordinates:
 * - Front glass entrance door is at x = -1.15, z = -6.2 facing -Z
 * - Near sidewalk: z = -7.2..-9.2; Road: z = -9.3..-15.8; Far promenade: z = -15.8..-17.5
 * - Outdoor scenery spans z = -17.5..-140 (down -Z, which is baseYaw = 0 in Three.js!)
 * - Look Back stands across the front walkway facing +Z (baseYaw ≈ Math.PI) toward the cafe facade & Miata!
 * - Market Stall frames the east sidewalk vendor stall at (7.65, 0.08, -7.85) cleanly above the cart bar.
 */
export const OUTDOOR_VANTAGES: Record<OutdoorVantageKey, OutdoorVantageSpec> = {
  porch: {
    key: 'porch',
    label: 'Cafe Porch',
    pos: [-1.15, 1.82, -7.35],
    baseYaw: 0,
    basePitch: 0.04,
  },
  overlook: {
    key: 'overlook',
    label: 'Scenic Overlook',
    pos: [-1.45, 1.88, -16.85],
    baseYaw: 0,
    basePitch: 0.04,
  },
  lookback: {
    key: 'lookback',
    label: 'Look Back',
    pos: [-2.35, 2.08, -16.85],
    baseYaw: Math.PI + 0.16,
    basePitch: -0.04,
  },
  market: {
    key: 'market',
    label: 'Market Stall',
    pos: [7.55, 1.66, -7.95],
    baseYaw: -Math.PI * 0.5,
    basePitch: -0.09,
  },
};

export const OUTDOOR_VANTAGE_LIST: readonly OutdoorVantageSpec[] = [
  OUTDOOR_VANTAGES.porch,
  OUTDOOR_VANTAGES.overlook,
  OUTDOOR_VANTAGES.lookback,
  OUTDOOR_VANTAGES.market,
];

/**
 * Returns the scenery-adjusted vantage spec so elevated cliffside vistas
 * (Hilltop City Lights, Switzerland Hilltop, Eiffel Tower terrace) stand cleanly
 * at the unobstructed viewing rail pitched gently downward into the valley/park below.
 */
export function resolveOutdoorVantageForScenery(
  key: OutdoorVantageKey,
  sceneryId: SceneryId
): OutdoorVantageSpec {
  const base = OUTDOOR_VANTAGES[key] || OUTDOOR_VANTAGES.porch;

  if (key === 'market') {
    // 1. Enterable Indoor Grocery / Machiya / Neo-Mart Counter Room (isolated underground bay at 0, -18, 0)
    if (
      sceneryId === 'busy_street' ||
      sceneryId === 'japanese_tranquility' ||
      sceneryId === 'cyberpunk_neon'
    ) {
      return {
        ...base,
        label:
          sceneryId === 'japanese_tranquility'
            ? 'Machiya Store'
            : sceneryId === 'cyberpunk_neon'
            ? 'Neo-Mart 2099'
            : 'Grocery Counter',
        pos: [0.0, -16.42, 1.95],
        baseYaw: 0,
        basePitch: -0.06,
      };
    }
    // 2. Mayon Volcano: dedicated far-corner souvenir plaza stall (well off the street passerby lane!)
    if (sceneryId === 'mayon_volcano') {
      return {
        ...base,
        label: 'Souvenir Corner',
        pos: [15.45, 1.66, -17.35],
        baseYaw: -0.34,
        basePitch: -0.09,
      };
    }
    // 3. Brazilian Favela: rare roadside open-back market van parked in recessed bay off traffic lanes
    if (sceneryId === 'brazilian_favela') {
      return {
        ...base,
        label: 'Market Van',
        pos: [8.05, 1.62, -7.15],
        baseYaw: -Math.PI * 0.5,
        basePitch: -0.04,
      };
    }
    // 4. Online-Only destinations (Hilltop, Eiffel, Switzerland, Mt. Everest): no physical stall
    return OUTDOOR_VANTAGES.porch;
  }

  if (key !== 'overlook') return base;

  if (sceneryId === 'hilltop_city_lights') {
    return {
      ...base,
      pos: [-0.6, 2.55, -17.68],
      baseYaw: 0,
      basePitch: -0.32,
    };
  }
  if (sceneryId === 'switzerland_hilltop') {
    return {
      ...base,
      pos: [-0.6, 2.55, -17.68],
      baseYaw: 0,
      basePitch: -0.3,
    };
  }
  if (sceneryId === 'eiffel_tower') {
    return {
      ...base,
      pos: [-0.4, 2.28, -17.68],
      baseYaw: 0,
      basePitch: -0.1,
    };
  }
  return base;
}

/**
 * Mobile-First Panoramic Camera Controller for "Go Outside" Scenic Overlook Mode.
 * Uses smooth THREE.MathUtils.damp yaw/pitch panoramic look, pinch-to-zoom / wheel FOV (30°–68°),
 * and scenery-calibrated one-tap preset vantage spot lerps.
 */
export class OutdoorOverlookController {
  private readonly camera: THREE.PerspectiveCamera;
  public active = false;
  public vantageKey: OutdoorVantageKey = 'porch';
  private activeScenery: SceneryId = 'busy_street';
  private readonly targetPos = new THREE.Vector3();
  private yawOffset = 0;
  private pitchOffset = 0;
  private targetYawOffset = 0;
  private targetPitchOffset = 0;
  private targetFov = 58;
  private savedFov = 50;

  constructor(camera: THREE.PerspectiveCamera) {
    this.camera = camera;
  }

  public setSceneryId(sceneryId: SceneryId): void {
    if (this.activeScenery === sceneryId) return;
    this.activeScenery = sceneryId;
    if (this.active) {
      const v = resolveOutdoorVantageForScenery(this.vantageKey, this.activeScenery);
      this.targetPos.set(v.pos[0], v.pos[1], v.pos[2]);
    }
  }

  public enter(vantageKey: OutdoorVantageKey = 'porch'): void {
    if (!this.active) {
      this.savedFov = this.camera.fov || 50;
    }
    this.active = true;
    this.targetFov = 58;
    this.setVantage(vantageKey, true);
    this.camera.fov = this.targetFov;
    this.camera.updateProjectionMatrix();
  }

  public exit(): void {
    this.active = false;
    this.camera.fov = this.savedFov;
    this.camera.updateProjectionMatrix();
  }

  public setVantage(key: OutdoorVantageKey, immediate = false): void {
    const prevKey = this.vantageKey;
    const v = resolveOutdoorVantageForScenery(key, this.activeScenery);
    this.vantageKey = v.key;
    this.targetPos.set(v.pos[0], v.pos[1], v.pos[2]);
    this.targetYawOffset = 0;
    this.targetPitchOffset = 0;
    // Cut cleanly when stepping to/from the east Market Stall so the camera never clips through the boulevard tree
    const shouldSnap = immediate || v.key === 'market' || prevKey === 'market';
    if (shouldSnap) {
      this.camera.position.copy(this.targetPos);
      this.yawOffset = 0;
      this.pitchOffset = 0;
      this.camera.rotation.order = 'YXZ';
      this.camera.rotation.y = v.baseYaw;
      this.camera.rotation.x = v.basePitch;
      this.camera.rotation.z = 0;
    }
  }

  public isFull360IndoorRoom(): boolean {
    return (
      this.active &&
      this.vantageKey === 'market' &&
      (this.activeScenery === 'busy_street' ||
        this.activeScenery === 'japanese_tranquility' ||
        this.activeScenery === 'cyberpunk_neon')
    );
  }

  public onDrag(dx: number, dy: number): void {
    if (!this.active) return;
    // Smooth continuous 360° free look/pan across ALL outdoor vantages & enclosed indoor market stores
    this.targetYawOffset = this.targetYawOffset - dx * 0.0056;
    if (this.isFull360IndoorRoom()) {
      this.targetPitchOffset = THREE.MathUtils.clamp(this.targetPitchOffset - dy * 0.0042, -0.58, 0.72);
    } else {
      this.targetPitchOffset = THREE.MathUtils.clamp(this.targetPitchOffset - dy * 0.0044, -0.61, 0.78);
    }
  }

  public onZoom(deltaFov: number): void {
    if (!this.active) return;
    this.targetFov = THREE.MathUtils.clamp(this.targetFov + deltaFov, 30, 68);
  }

  public getYawOffset(): number {
    return this.yawOffset;
  }

  public getTargetYawOffset(): number {
    return this.targetYawOffset;
  }

  public getPitchOffset(): number {
    return this.pitchOffset;
  }

  public getFov(): number {
    return this.camera.fov;
  }

  public update(dt: number): void {
    if (!this.active) return;
    const v = resolveOutdoorVantageForScenery(this.vantageKey, this.activeScenery);
    this.camera.position.lerp(this.targetPos, Math.min(1, dt * 8.5));
    this.yawOffset = THREE.MathUtils.damp(this.yawOffset, this.targetYawOffset, 8, dt);
    this.pitchOffset = THREE.MathUtils.damp(this.pitchOffset, this.targetPitchOffset, 8, dt);

    this.camera.rotation.order = 'YXZ';
    this.camera.rotation.y = v.baseYaw + this.yawOffset;
    this.camera.rotation.x = v.basePitch + this.pitchOffset;
    this.camera.rotation.z = 0;

    if (Math.abs(this.camera.fov - this.targetFov) > 0.05) {
      this.camera.fov = THREE.MathUtils.damp(this.camera.fov, this.targetFov, 10, dt);
      this.camera.updateProjectionMatrix();
    }
  }
}

export type OutdoorTouchGestureResult =
  | { kind: 'none' }
  | { kind: 'drag'; dx: number; dy: number }
  | { kind: 'zoom'; deltaFov: number };

/**
 * Pure, leak-free multi-touch gesture tracker for mobile outdoor camera navigation.
 * Solves Safari / Android `pointercancel` leaks (which previously trapped single-finger drags in
 * permanent 2-finger pinch mode), handles portrait-rotated coordinate transforms, and re-anchors
 * cleanly when transitioning from a 2-finger pinch back to a 1-finger 360° pan.
 */
export class OutdoorTouchGestureTracker {
  private readonly pointers = new Map<number, { x: number; y: number }>();
  private primaryPointerId: number | null = null;
  private lastPrimaryX = 0;
  private lastPrimaryY = 0;
  private lastPinchDist = 0;

  public get activeCount(): number {
    return this.pointers.size;
  }

  public get isDraggingSingle(): boolean {
    return this.pointers.size === 1 && this.primaryPointerId !== null;
  }

  public onPointerDown(pointerId: number, x: number, y: number): void {
    this.pointers.set(pointerId, { x, y });
    if (this.pointers.size === 1) {
      this.primaryPointerId = pointerId;
      this.lastPrimaryX = x;
      this.lastPrimaryY = y;
      this.lastPinchDist = 0;
    } else if (this.pointers.size >= 2) {
      const pts = Array.from(this.pointers.values());
      this.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
    }
  }

  public onPointerMove(
    pointerId: number,
    x: number,
    y: number,
    isPortraitRotated = false
  ): OutdoorTouchGestureResult {
    if (!this.pointers.has(pointerId)) {
      return { kind: 'none' };
    }
    this.pointers.set(pointerId, { x, y });

    if (this.pointers.size >= 2) {
      const pts = Array.from(this.pointers.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const deltaFov = this.lastPinchDist > 0 ? (this.lastPinchDist - dist) * 0.08 : 0;
      this.lastPinchDist = dist;
      return deltaFov !== 0 ? { kind: 'zoom', deltaFov } : { kind: 'none' };
    }

    if (this.primaryPointerId === null || !this.pointers.has(this.primaryPointerId)) {
      this.primaryPointerId = pointerId;
      this.lastPrimaryX = x;
      this.lastPrimaryY = y;
      return { kind: 'none' };
    }

    if (pointerId !== this.primaryPointerId) {
      return { kind: 'none' };
    }

    const rawDx = x - this.lastPrimaryX;
    const rawDy = y - this.lastPrimaryY;
    this.lastPrimaryX = x;
    this.lastPrimaryY = y;

    if (rawDx === 0 && rawDy === 0) {
      return { kind: 'none' };
    }

    const dx = isPortraitRotated ? rawDy : rawDx;
    const dy = isPortraitRotated ? -rawDx : rawDy;
    return { kind: 'drag', dx, dy };
  }

  public onPointerEnd(pointerId: number): void {
    this.pointers.delete(pointerId);
    if (this.pointers.size >= 2) {
      const pts = Array.from(this.pointers.values());
      this.lastPinchDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      return;
    }
    this.lastPinchDist = 0;
    if (this.pointers.size === 1) {
      // Seamlessly promote remaining finger to primary drag anchor with zero camera jump
      const [remainingId, pos] = this.pointers.entries().next().value as [
        number,
        { x: number; y: number }
      ];
      this.primaryPointerId = remainingId;
      this.lastPrimaryX = pos.x;
      this.lastPrimaryY = pos.y;
    } else {
      this.primaryPointerId = null;
    }
  }

  public reset(): void {
    this.pointers.clear();
    this.primaryPointerId = null;
    this.lastPrimaryX = 0;
    this.lastPrimaryY = 0;
    this.lastPinchDist = 0;
  }
}

