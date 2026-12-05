import type { MarketCourierStyle } from './marketInventory';

export type DeliveryArrivalPhase = 'approaching' | 'dismount_carry' | 'returning' | 'departing';

/** World position of the Side Bar Counter Hand-Off Shelf mounted off the east end of the barista counter (zero customer obstruction). */
export const SIDE_SHELF_WORLD_POS = { x: 3.29, y: 0.99, z: 0.20 } as const;

/** Front glass cafe entrance doorway center (x = -1.15, z = -6.20). */
export const CAFE_DOORWAY_POS = { x: -1.15, z: -6.20 } as const;

export interface WaypointXZ {
  x: number;
  z: number;
}

export interface ObstacleBoxXZ {
  id: string;
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/**
 * Fix #7 + Courier Collision Steering: Solid cafe walls (excluding the front doorway gap at x in [-1.80, -0.50]),
 * interior cedar planters, Miata showcase bay, main espresso counter, and ALL 5 lounge tables + chair footprints
 * so the market courier never clips through furniture or gets pushed into obstacles while dodging customers.
 */
export const CAFE_WALL_AND_FURNITURE_OBSTACLES: readonly ObstacleBoxXZ[] = [
  // Front wall west of doorway
  { id: 'front_wall_west', minX: -6.4, maxX: -1.85, minZ: -6.38, maxZ: -6.02 },
  // Front wall east of doorway (large picture windows)
  { id: 'front_wall_east', minX: -0.45, maxX: 6.4, minZ: -6.38, maxZ: -6.02 },
  // East exterior wall
  { id: 'east_wall', minX: 5.95, maxX: 6.45, minZ: -6.38, maxZ: 5.0 },
  // West exterior wall
  { id: 'west_wall', minX: -6.45, maxX: -5.95, minZ: -6.38, maxZ: 5.0 },
  // Interior cedar planters along front glass facade
  { id: 'planter_e1', minX: 0.48, maxX: 1.42, minZ: -6.22, maxZ: -5.32 },
  { id: 'planter_e2', minX: 3.18, maxX: 4.12, minZ: -6.22, maxZ: -5.32 },
  // Miata showcase bay (west-front lounge)
  { id: 'miata_bay', minX: -5.6, maxX: -2.05, minZ: -5.2, maxZ: -1.6 },
  // All 5 interior guest lounge tables + left/right chair footprints
  { id: 'table_sw', minX: -0.74, maxX: 1.04, minZ: -3.34, maxZ: -2.16 },
  { id: 'table_se', minX: 1.52, maxX: 3.38, minZ: -3.20, maxZ: -1.90 },
  { id: 'table_nw', minX: -0.38, maxX: 1.48, minZ: -5.28, maxZ: -4.02 },
  { id: 'table_ne', minX: 1.84, maxX: 3.64, minZ: -5.14, maxZ: -3.96 },
  { id: 'table_far_ne', minX: 4.02, maxX: 5.68, minZ: -5.12, maxZ: -3.98 },
  // Main espresso counter body (barista counter)
  { id: 'main_counter', minX: -2.55, maxX: 2.35, minZ: -0.35, maxZ: 1.15 },
];

export interface NpcPositionXZ {
  x: number;
  z: number;
  radius?: number;
}

export interface CourierNpcAvoidanceResult {
  offsetX: number;
  offsetZ: number;
  avoidedCount: number;
}

function isPointInsideObstacle(
  x: number,
  z: number,
  obstacles: readonly ObstacleBoxXZ[],
  margin: number
): boolean {
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (
      x >= o.minX - margin &&
      x <= o.maxX + margin &&
      z >= o.minZ - margin &&
      z <= o.maxZ + margin
    ) {
      return true;
    }
  }
  return false;
}

/**
 * Computes a smooth, obstacle-safe lateral avoidance offset so the walking delivery courier
 * steps politely around active customer NPCs instead of ghosting through them — while guaranteeing
 * the sidestep never pushes the courier into any table, chair, planter, counter, or wall.
 */
export function computeCourierNpcAvoidanceOffset(
  courierX: number,
  courierZ: number,
  courierYaw: number,
  npcs: readonly NpcPositionXZ[],
  obstacles: readonly ObstacleBoxXZ[] = CAFE_WALL_AND_FURNITURE_OBSTACLES,
  courierRadius = 0.34
): CourierNpcAvoidanceResult {
  if (npcs.length === 0) {
    return { offsetX: 0, offsetZ: 0, avoidedCount: 0 };
  }

  const fwdX = Math.sin(courierYaw);
  const fwdZ = Math.cos(courierYaw);
  // Right-hand perpendicular vector relative to courier facing
  const rightX = fwdZ;
  const rightZ = -fwdX;

  let pushX = 0;
  let pushZ = 0;
  let avoidedCount = 0;

  for (let i = 0; i < npcs.length; i++) {
    const npc = npcs[i];
    const npcRadius = npc.radius ?? 0.34;
    const clearance = courierRadius + npcRadius + 0.28; // ~0.96m personal space bubble
    const dx = courierX - npc.x;
    const dz = courierZ - npc.z;
    const dist = Math.hypot(dx, dz);
    if (dist >= clearance) continue;

    avoidedCount += 1;
    const strength = (clearance - dist) / clearance; // 0..1 smooth ramp

    if (dist > 1e-4) {
      // Blend radial push with lateral sidestep so head-on encounters glide smoothly around the NPC
      const nx = dx / dist;
      const nz = dz / dist;
      const sideSign = nx * rightX + nz * rightZ >= 0 ? 1 : -1;
      const radialWeight = 0.58;
      const lateralWeight = 0.62;
      pushX += (nx * radialWeight + rightX * sideSign * lateralWeight) * strength * 0.78;
      pushZ += (nz * radialWeight + rightZ * sideSign * lateralWeight) * strength * 0.78;
    } else {
      // Exact overlap: step cleanly to the right perpendicular
      pushX += rightX * 0.72;
      pushZ += rightZ * 0.72;
    }
  }

  if (avoidedCount === 0) {
    return { offsetX: 0, offsetZ: 0, avoidedCount: 0 };
  }

  const maxSidestep = 0.85;
  const mag = Math.hypot(pushX, pushZ);
  if (mag > maxSidestep) {
    const s = maxSidestep / mag;
    pushX *= s;
    pushZ *= s;
  }

  const obstacleMargin = 0.14;
  // Verify candidate position clears all cafe furniture & walls; if blocked, try opposite side or scale back
  if (!isPointInsideObstacle(courierX + pushX, courierZ + pushZ, obstacles, obstacleMargin)) {
    return { offsetX: pushX, offsetZ: pushZ, avoidedCount };
  }
  if (!isPointInsideObstacle(courierX - pushX, courierZ - pushZ, obstacles, obstacleMargin)) {
    return { offsetX: -pushX, offsetZ: -pushZ, avoidedCount };
  }
  // Try progressive damped fallback along preferred push direction
  for (const scale of [0.65, 0.4, 0.2]) {
    const sx = pushX * scale;
    const sz = pushZ * scale;
    if (!isPointInsideObstacle(courierX + sx, courierZ + sz, obstacles, obstacleMargin)) {
      return { offsetX: sx, offsetZ: sz, avoidedCount };
    }
  }
  return { offsetX: 0, offsetZ: 0, avoidedCount };
}

export interface DeliveryArrivalState {
  phase: DeliveryArrivalPhase;
  /** World X position of the delivery vehicle along the front cafe curb. */
  vehicleX: number;
  /** World Z position of the delivery vehicle (strictly on road/curb z <= -7.65!). */
  vehicleZ: number;
  /** Vertical hover/suspension bob offset for the vehicle. */
  vehicleBobY: number;
  /** Normalized 0..1 wheel angular speed multiplier (0 once parked outside window). */
  wheelSpinFactor: number;
  /** Normalized 0..1 rotor angular speed multiplier (for hover drone). */
  rotorSpinFactor: number;
  /** True when the vehicle is parked on its side kickstand during courier dismount & return. */
  kickstandDown: boolean;
  /** True when the courier has stepped off the vehicle to carry the supply crate to the side counter hand-off shelf. */
  courierDismounted: boolean;
  /** Local offset of the courier relative to vehicle origin during dismount/carry/return. */
  courierOffsetX: number;
  courierOffsetY: number;
  courierOffsetZ: number;
  /** Courier yaw rotation (radians) in world/vehicle space. */
  courierYaw: number;
  /** Articulated pose mode for the courier NPC. */
  courierPoseMode: 'idle_browse' | 'walk' | 'seated_rider' | 'seated_cycling';
  /** Walk speed multiplier when courier is walking on foot with/without crate. */
  courierWalkSpeed: number;
  /** Whether the supply crate should be rendered in the courier's hands (carrying to side shelf). */
  carryCrateInHands: boolean;
  /** Whether the rear cargo crate on the vehicle itself is still loaded (hidden while carried/delivered). */
  crateOnVehicle: boolean;
  /** Hover drone underside claw drop offset (0 = tucked, >0 = extended downward during drop-off). */
  droneDropOffset: number;
  /** Subtle 0..1 forward torso & crate set-down dip during the deliberate counter hand-off pause. */
  crateHandOffDip: number;
  /** Fix #7: True whenever the courier/drone is passing through the front entrance doorway so the glass door swings open! */
  doorwayTransitActive: boolean;
}

const START_X = -15.8;
const PARK_X = 1.65;
const EXIT_X = 24.0;
const CURB_Z = -8.65;

/**
 * Fix #7 + Table/NPC-Safe Corridor: World-space polyline from parked curbside vehicle -> sidewalk ->
 * front glass cafe doorway (-1.15, -6.20) -> wide west entry apron (-1.45) -> Center Lounge Promenade (z = -3.65)
 * -> East Boulevard (x = 4.35) -> Side Bar Counter Hand-Off Shelf.
 * Strictly avoids ALL 5 lounge tables & chairs, front planters, Miata bay, ordering queue, and main counter!
 */
export const DELIVERY_COURIER_WAYPOINTS: readonly WaypointXZ[] = [
  { x: PARK_X, z: -7.85 },      // P0: Curb dismount beside parked vehicle
  { x: -1.15, z: -7.75 },       // P1: Walk west along exterior sidewalk to entrance apron
  { x: -1.15, z: -6.20 },       // P2: Pass squarely through front glass doorway (triggers door open!)
  { x: -1.45, z: -5.25 },       // P3: Step cleanly inside front entrance apron (west of ordering queue)
  { x: -1.45, z: -3.65 },       // P4: Walk south along open west lane between Miata bay & queue
  { x: 4.35, z: -3.65 },        // P5: Walk east down unobstructed Center Lounge Promenade (clears all 5 tables!)
  { x: 4.35, z: -1.25 },        // P6: Walk south down wide East Boulevard toward barista bar
  { x: 3.60, z: -0.20 },        // P7: Arrive right beside Side Bar Counter Hand-Off Shelf (x = 3.29, z = 0.20)
];

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/**
 * Natural human walking cruise profile: smooth 12% acceleration, steady constant walking pace
 * (peak slope ~1.13x instead of smoothstep's 1.5x sprint spike), and smooth 12% deceleration.
 */
function easeWalkCruise(t: number, ramp = 0.12): number {
  const x = clamp01(t);
  const v = 1 / (1 - ramp);
  if (x < ramp) {
    return 0.5 * (v / ramp) * x * x;
  }
  if (x > 1 - ramp) {
    const u = 1 - x;
    return 1 - 0.5 * (v / ramp) * u * u;
  }
  return 0.5 * v * ramp + v * (x - ramp);
}

/** Shortest signed angular difference from a to b in [-PI, PI]. */
export function shortestAngleDelta(from: number, to: number): number {
  let d = (to - from) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

function lerpAngle(a: number, b: number, t: number): number {
  return a + shortestAngleDelta(a, b) * clamp01(t);
}

interface PolylineSample {
  x: number;
  z: number;
  yaw: number;
}

function samplePolylineArcLength(
  points: readonly WaypointXZ[],
  tNorm: number,
  reverse = false
): PolylineSample {
  const pts = reverse ? [...points].reverse() : points;
  if (pts.length === 0) return { x: 0, z: 0, yaw: 0 };
  if (pts.length === 1) return { x: pts[0].x, z: pts[0].z, yaw: 0 };

  const segLengths: number[] = [];
  const segYaws: number[] = [];
  let totalLen = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const dx = pts[i + 1].x - pts[i].x;
    const dz = pts[i + 1].z - pts[i].z;
    const len = Math.hypot(dx, dz);
    segLengths.push(len);
    segYaws.push(Math.atan2(dx, dz));
    totalLen += len;
  }

  const targetDist = clamp01(tNorm) * totalLen;
  const cornerBlendRadius = 0.65; // meters before/after corner for smooth human turning
  let accum = 0;
  for (let i = 0; i < segLengths.length; i++) {
    const segLen = segLengths[i];
    if (accum + segLen >= targetDist || i === segLengths.length - 1) {
      const distInSeg = Math.max(0, targetDist - accum);
      const localT = segLen > 1e-6 ? clamp01(distInSeg / segLen) : 0;
      const a = pts[i];
      const b = pts[i + 1];
      const x = a.x + (b.x - a.x) * localT;
      const z = a.z + (b.z - a.z) * localT;

      // Smoothly blend yaw across corners instead of snapping instantaneously at vertices
      let yaw = segYaws[i];
      const halfBlend = Math.min(cornerBlendRadius, segLen * 0.45);
      if (i > 0 && distInSeg < halfBlend && halfBlend > 1e-4) {
        const blendT = smoothstep(0.5 + (distInSeg / halfBlend) * 0.5);
        yaw = lerpAngle(segYaws[i - 1], segYaws[i], blendT);
      } else if (i < segLengths.length - 1 && segLen - distInSeg < halfBlend && halfBlend > 1e-4) {
        const distToEnd = segLen - distInSeg;
        const blendT = smoothstep(0.5 - (distToEnd / halfBlend) * 0.5);
        yaw = lerpAngle(segYaws[i], segYaws[i + 1], blendT);
      }

      return { x, z, yaw };
    }
    accum += segLen;
  }

  const last = pts[pts.length - 1];
  return {
    x: last.x,
    z: last.z,
    yaw: segYaws[segYaws.length - 1] ?? 0,
  };
}

function isNearCafeDoorway(worldX: number, worldZ: number): boolean {
  return Math.hypot(worldX - CAFE_DOORWAY_POS.x, worldZ - CAFE_DOORWAY_POS.z) <= 1.35;
}

/**
 * Pure deterministic choreographer for online supply delivery arrivals (paced for ~22s total ETA — ~40% slower overall).
 * Splits normalized deliveryProgress (0..1) into 4 natural, relaxed phases:
 *  - 0.00..0.22: Vehicle glides in smoothly along the curb (z = -8.65, rider properly seated!) and brakes outside the showcase window.
 *  - 0.22..0.64 (0.66 for hover_drone): Kickstand deploys; courier dismounts carrying crate at a calm realistic walk via
 *    sidewalk -> front cafe doorway (-1.15, -6.20) -> open interior aisle -> Side Bar Counter Hand-Off Shelf, pausing briefly to set the crate down.
 *  - 0.64..0.90 (0.66..0.90 for hover_drone): Crate rests on the Side Bar Counter Hand-Off Shelf; courier walks back unhurriedly and remounts seated.
 *  - 0.90..1.00: Kickstand retracts; courier rides smoothly away along the street out of frame.
 */
export function resolveDeliveryArrivalState(
  deliveryProgress: number,
  courierStyle: MarketCourierStyle,
  elapsed = 0
): DeliveryArrivalState {
  const p = clamp01(deliveryProgress);

  // Hover drone routes cleanly through the open front doorway corridor (NEVER piercing glass walls!)
  if (courierStyle === 'hover_drone') {
    if (p < 0.22) {
      const t = p / 0.22;
      const eased = 1 - Math.pow(1 - t, 3);
      return {
        phase: 'approaching',
        vehicleX: START_X + (PARK_X - START_X) * eased,
        vehicleZ: CURB_Z + eased * 0.8,
        vehicleBobY: Math.sin(elapsed * 3.8) * 0.1,
        wheelSpinFactor: 0,
        rotorSpinFactor: 0.9,
        kickstandDown: false,
        courierDismounted: false,
        courierOffsetX: 0,
        courierOffsetY: 0,
        courierOffsetZ: 0,
        courierYaw: 0,
        courierPoseMode: 'idle_browse',
        courierWalkSpeed: 0,
        carryCrateInHands: false,
        crateOnVehicle: true,
        droneDropOffset: 0,
        crateHandOffDip: 0,
        doorwayTransitActive: false,
      };
    }
    if (p < 0.66) {
      const raw = (p - 0.22) / 0.44;
      const flyT = smoothstep(Math.min(1, raw / 0.82));
      const dropT = smoothstep((raw - 0.80) / 0.20);
      const pos = samplePolylineArcLength(DELIVERY_COURIER_WAYPOINTS, flyT, false);
      return {
        phase: 'dismount_carry',
        vehicleX: pos.x,
        vehicleZ: pos.z,
        vehicleBobY: Math.sin(elapsed * 4.4) * 0.055 - dropT * 0.55,
        wheelSpinFactor: 0,
        rotorSpinFactor: 1.05,
        kickstandDown: false,
        courierDismounted: true,
        courierOffsetX: 0,
        courierOffsetY: 0,
        courierOffsetZ: 0,
        courierYaw: pos.yaw,
        courierPoseMode: 'idle_browse',
        courierWalkSpeed: 0,
        carryCrateInHands: false,
        crateOnVehicle: raw < 0.90,
        droneDropOffset: dropT * 0.58,
        crateHandOffDip: 0,
        doorwayTransitActive: isNearCafeDoorway(pos.x, pos.z),
      };
    }
    if (p < 0.90) {
      const t = smoothstep((p - 0.66) / 0.24);
      const pos = samplePolylineArcLength(DELIVERY_COURIER_WAYPOINTS, t, true);
      return {
        phase: 'returning',
        vehicleX: pos.x,
        vehicleZ: pos.z,
        vehicleBobY: Math.sin(elapsed * 4.0) * 0.09 - (1 - t) * 0.55,
        wheelSpinFactor: 0,
        rotorSpinFactor: 0.95,
        kickstandDown: false,
        courierDismounted: false,
        courierOffsetX: 0,
        courierOffsetY: 0,
        courierOffsetZ: 0,
        courierYaw: pos.yaw,
        courierPoseMode: 'idle_browse',
        courierWalkSpeed: 0,
        carryCrateInHands: false,
        crateOnVehicle: false,
        droneDropOffset: (1 - t) * 0.4,
        crateHandOffDip: 0,
        doorwayTransitActive: isNearCafeDoorway(pos.x, pos.z),
      };
    }
    const t = smoothstep((p - 0.90) / 0.10);
    const accel = t * t;
    return {
      phase: 'departing',
      vehicleX: PARK_X + (EXIT_X - PARK_X) * accel,
      vehicleZ: CURB_Z + 0.8 - accel * 0.6,
      vehicleBobY: Math.sin(elapsed * 4.4) * 0.1 + accel * 0.45,
      wheelSpinFactor: 0,
      rotorSpinFactor: 1.12,
      kickstandDown: false,
      courierDismounted: false,
      courierOffsetX: 0,
      courierOffsetY: 0,
      courierOffsetZ: 0,
      courierYaw: 0,
      courierPoseMode: 'idle_browse',
      courierWalkSpeed: 0,
      carryCrateInHands: false,
      crateOnVehicle: false,
      droneDropOffset: 0,
      crateHandOffDip: 0,
      doorwayTransitActive: false,
    };
  }

  // On-foot Mt. Everest Sherpa expedition runner hikes to curb, walks calmly through front entrance doorway -> side shelf -> returns & hikes out
  if (courierStyle === 'expedition_runner') {
    if (p < 0.22) {
      const t = p / 0.22;
      const eased = 1 - Math.pow(1 - t, 2.2);
      return {
        phase: 'approaching',
        vehicleX: START_X + (PARK_X - START_X) * eased,
        vehicleZ: CURB_Z,
        vehicleBobY: 0,
        wheelSpinFactor: 0,
        rotorSpinFactor: 0,
        kickstandDown: false,
        courierDismounted: false,
        courierOffsetX: 0,
        courierOffsetY: 0,
        courierOffsetZ: 0,
        courierYaw: Math.PI * 0.5,
        courierPoseMode: 'walk',
        courierWalkSpeed: 0.72 * (1 - t * 0.22),
        carryCrateInHands: false,
        crateOnVehicle: true,
        droneDropOffset: 0,
        crateHandOffDip: 0,
        doorwayTransitActive: false,
      };
    }
    if (p < 0.64) {
      const raw = (p - 0.22) / 0.42;
      const walkT = easeWalkCruise(Math.min(1, raw / 0.85));
      const pos = samplePolylineArcLength(DELIVERY_COURIER_WAYPOINTS, walkT, false);
      const placeTurnT = smoothstep((raw - 0.82) / 0.12);
      const yaw = lerpAngle(pos.yaw, -Math.PI * 0.5, placeTurnT);
      // Deliberate brief hand-off lean as crate sets onto the Side Bar Shelf (raw 0.84..1.00)
      const dipIn = smoothstep((raw - 0.84) / 0.08);
      const dipOut = smoothstep((raw - 0.93) / 0.07);
      const crateHandOffDip = Math.max(0, dipIn * (1 - dipOut * 0.85));
      const strideEase = raw < 0.81 ? 1 : 1 - smoothstep((raw - 0.81) / 0.06);
      return {
        phase: 'dismount_carry',
        vehicleX: PARK_X,
        vehicleZ: CURB_Z,
        vehicleBobY: 0,
        wheelSpinFactor: 0,
        rotorSpinFactor: 0,
        kickstandDown: false,
        courierDismounted: true,
        courierOffsetX: pos.x - PARK_X,
        courierOffsetY: 0,
        courierOffsetZ: pos.z - CURB_Z,
        courierYaw: yaw,
        courierPoseMode: 'walk',
        courierWalkSpeed: 0.62 * strideEase,
        carryCrateInHands: raw < 0.93,
        crateOnVehicle: false,
        droneDropOffset: 0,
        crateHandOffDip,
        doorwayTransitActive: isNearCafeDoorway(pos.x, pos.z),
      };
    }
    if (p < 0.90) {
      const t = easeWalkCruise((p - 0.64) / 0.26);
      const pos = samplePolylineArcLength(DELIVERY_COURIER_WAYPOINTS, t, true);
      return {
        phase: 'returning',
        vehicleX: PARK_X,
        vehicleZ: CURB_Z,
        vehicleBobY: 0,
        wheelSpinFactor: 0,
        rotorSpinFactor: 0,
        kickstandDown: false,
        courierDismounted: true,
        courierOffsetX: pos.x - PARK_X,
        courierOffsetY: 0,
        courierOffsetZ: pos.z - CURB_Z,
        courierYaw: pos.yaw,
        courierPoseMode: 'walk',
        courierWalkSpeed: 0.68,
        carryCrateInHands: false,
        crateOnVehicle: false,
        droneDropOffset: 0,
        crateHandOffDip: 0,
        doorwayTransitActive: isNearCafeDoorway(pos.x, pos.z),
      };
    }
    const t = smoothstep((p - 0.90) / 0.10);
    return {
      phase: 'departing',
      vehicleX: PARK_X + (EXIT_X - PARK_X) * t,
      vehicleZ: CURB_Z,
      vehicleBobY: 0,
      wheelSpinFactor: 0,
      rotorSpinFactor: 0,
      kickstandDown: false,
      courierDismounted: false,
      courierOffsetX: 0,
      courierOffsetY: 0,
      courierOffsetZ: 0,
      courierYaw: Math.PI * 0.5,
      courierPoseMode: 'walk',
      courierWalkSpeed: 0.72,
      carryCrateInHands: false,
      crateOnVehicle: false,
      droneDropOffset: 0,
      crateHandOffDip: 0,
      doorwayTransitActive: false,
    };
  }

  // All wheeled & tracked vehicles (scooter, trike, café-racer, kei canopy, street moto, Parisian bike, Alpine sled)
  // Vehicle stays strictly parked at the curb (z = -8.65 <= -7.65); courier dismounts and walks calmly via doorway!
  const mountedPose: 'seated_cycling' | 'seated_rider' =
    courierStyle === 'parisian_bicycle' ? 'seated_cycling' : 'seated_rider';

  if (p < 0.22) {
    const t = p / 0.22;
    const eased = 1 - Math.pow(1 - t, 3);
    const speedFactor = Math.max(0, 0.68 * (1 - t * 0.92));
    return {
      phase: 'approaching',
      vehicleX: START_X + (PARK_X - START_X) * eased,
      vehicleZ: CURB_Z,
      vehicleBobY: Math.sin(elapsed * 7.2) * 0.014 * speedFactor,
      wheelSpinFactor: speedFactor,
      rotorSpinFactor: 0,
      kickstandDown: false,
      courierDismounted: false,
      courierOffsetX: 0,
      courierOffsetY: 0,
      courierOffsetZ: 0,
      courierYaw: Math.PI * 0.5,
      courierPoseMode: mountedPose,
      courierWalkSpeed: 0,
      carryCrateInHands: false,
      crateOnVehicle: true,
      droneDropOffset: 0,
      crateHandOffDip: 0,
      doorwayTransitActive: false,
    };
  }

  if (p < 0.64) {
    const raw = (p - 0.22) / 0.42;
    const stepOffT = smoothstep(raw / 0.07);
    const walkT = easeWalkCruise((raw - 0.07) / 0.79);
    const p0 = DELIVERY_COURIER_WAYPOINTS[0];
    let worldX: number;
    let worldZ: number;
    let yaw: number;
    if (raw < 0.07) {
      worldX = PARK_X + (p0.x - PARK_X) * stepOffT;
      worldZ = CURB_Z + (p0.z - CURB_Z) * stepOffT;
      yaw = lerpAngle(Math.PI * 0.5, -Math.PI * 0.5, stepOffT);
    } else {
      const sample = samplePolylineArcLength(DELIVERY_COURIER_WAYPOINTS, walkT, false);
      worldX = sample.x;
      worldZ = sample.z;
      const placeTurnT = smoothstep((raw - 0.84) / 0.10);
      yaw = lerpAngle(sample.yaw, -Math.PI * 0.5, placeTurnT);
    }
    // Brief deliberate hand-off lean as crate rests onto the Side Bar Shelf (raw 0.86..1.00)
    const dipIn = smoothstep((raw - 0.86) / 0.07);
    const dipOut = smoothstep((raw - 0.94) / 0.06);
    const crateHandOffDip = Math.max(0, dipIn * (1 - dipOut * 0.85));
    const strideEase = raw < 0.82 ? 1 : 1 - smoothstep((raw - 0.82) / 0.06);
    return {
      phase: 'dismount_carry',
      vehicleX: PARK_X,
      vehicleZ: CURB_Z,
      vehicleBobY: 0,
      wheelSpinFactor: 0,
      rotorSpinFactor: 0,
      kickstandDown: true,
      courierDismounted: true,
      courierOffsetX: worldX - PARK_X,
      courierOffsetY: 0,
      courierOffsetZ: worldZ - CURB_Z,
      courierYaw: yaw,
      courierPoseMode: 'walk',
      courierWalkSpeed: 0.62 * strideEase,
      carryCrateInHands: raw >= 0.06 && raw < 0.94,
      crateOnVehicle: raw < 0.06,
      droneDropOffset: 0,
      crateHandOffDip,
      doorwayTransitActive: isNearCafeDoorway(worldX, worldZ),
    };
  }

  if (p < 0.90) {
    const t = easeWalkCruise((p - 0.64) / 0.26);
    const isWalkingBack = t < 0.92;
    const sample = samplePolylineArcLength(DELIVERY_COURIER_WAYPOINTS, t / 0.92, true);
    const worldX = isWalkingBack ? sample.x : PARK_X;
    const worldZ = isWalkingBack ? sample.z : CURB_Z;
    return {
      phase: 'returning',
      vehicleX: PARK_X,
      vehicleZ: CURB_Z,
      vehicleBobY: 0,
      wheelSpinFactor: 0,
      rotorSpinFactor: 0,
      kickstandDown: isWalkingBack,
      courierDismounted: isWalkingBack,
      courierOffsetX: isWalkingBack ? worldX - PARK_X : 0,
      courierOffsetY: 0,
      courierOffsetZ: isWalkingBack ? worldZ - CURB_Z : 0,
      courierYaw: isWalkingBack ? sample.yaw : Math.PI * 0.5,
      courierPoseMode: isWalkingBack ? 'walk' : mountedPose,
      courierWalkSpeed: isWalkingBack ? 0.68 : 0,
      carryCrateInHands: false,
      crateOnVehicle: false,
      droneDropOffset: 0,
      crateHandOffDip: 0,
      doorwayTransitActive: isWalkingBack && isNearCafeDoorway(worldX, worldZ),
    };
  }

  // Smooth seated departure ride-away out of frame!
  const t = clamp01((p - 0.90) / 0.10);
  const accel = t * t * (2 - t);
  const speedFactor = Math.min(0.85, 0.16 + t * 0.69);
  return {
    phase: 'departing',
    vehicleX: PARK_X + (EXIT_X - PARK_X) * accel,
    vehicleZ: CURB_Z,
    vehicleBobY: Math.sin(elapsed * 7.8) * 0.014 * speedFactor,
    wheelSpinFactor: speedFactor,
    rotorSpinFactor: 0,
    kickstandDown: false,
    courierDismounted: false,
    courierOffsetX: 0,
    courierOffsetY: 0,
    courierOffsetZ: 0,
    courierYaw: Math.PI * 0.5,
    courierPoseMode: mountedPose,
    courierWalkSpeed: 0,
    carryCrateInHands: false,
    crateOnVehicle: false,
    droneDropOffset: 0,
    crateHandOffDip: 0,
    doorwayTransitActive: false,
  };
}

/**
 * Pure velocity probe for unit tests: computes the average and peak walking speed (m/s)
 * of the courier during the `dismount_carry` phase given a total delivery ETA in seconds.
 */
export function estimateCourierWalkSpeedMps(
  courierStyle: MarketCourierStyle,
  totalEtaSec: number,
  samples = 160
): { averageMps: number; peakMps: number } {
  let prevX: number | null = null;
  let prevZ: number | null = null;
  let totalDist = 0;
  let activeTime = 0;
  let peakMps = 0;
  const dt = totalEtaSec / samples;
  for (let i = 0; i <= samples; i++) {
    const p = i / samples;
    const s = resolveDeliveryArrivalState(p, courierStyle, i * dt);
    if (s.phase !== 'dismount_carry') {
      prevX = null;
      prevZ = null;
      continue;
    }
    const wx = s.vehicleX + (s.courierDismounted ? s.courierOffsetX : 0);
    const wz = s.vehicleZ + (s.courierDismounted ? s.courierOffsetZ : 0);
    if (prevX !== null && prevZ !== null && dt > 0) {
      const dist = Math.hypot(wx - prevX, wz - prevZ);
      const speed = dist / dt;
      if (speed > peakMps) peakMps = speed;
      totalDist += dist;
      activeTime += dt;
    }
    prevX = wx;
    prevZ = wz;
  }
  return {
    averageMps: activeTime > 0 ? totalDist / activeTime : 0,
    peakMps,
  };
}

/**
 * Pure trajectory sampler for unit tests: returns world (x, z) points along the entire
 * dismount & return phases, along with doorwayTransitActive flags.
 */
export function sampleCourierWorldTrajectory(
  courierStyle: MarketCourierStyle,
  samples = 80
): Array<{ progress: number; x: number; z: number; vehicleZ: number; doorwayTransitActive: boolean }> {
  const result: Array<{
    progress: number;
    x: number;
    z: number;
    vehicleZ: number;
    doorwayTransitActive: boolean;
  }> = [];
  for (let i = 0; i <= samples; i++) {
    const progress = i / samples;
    const s = resolveDeliveryArrivalState(progress, courierStyle, 0);
    result.push({
      progress,
      x: s.vehicleX + (s.courierDismounted ? s.courierOffsetX : 0),
      z: s.vehicleZ + (s.courierDismounted ? s.courierOffsetZ : 0),
      vehicleZ: s.vehicleZ,
      doorwayTransitActive: s.doorwayTransitActive,
    });
  }
  return result;
}

export interface CourierDepartureEpilogueState {
  active: boolean;
  progress: number;
  lastActiveProgress: number | null;
  totalEtaSec: number;
}

export function createCourierDepartureEpilogueState(): CourierDepartureEpilogueState {
  return {
    active: false,
    progress: 0,
    lastActiveProgress: null,
    totalEtaSec: 22,
  };
}

/**
 * Pure departure epilogue controller for online supply couriers.
 * Prevents the courier + vehicle from abruptly vanishing when `pendingDelivery` flips to null
 * at the moment `etaSec` hits 0 (e.g., while still walking back, remounting, or riding away).
 * Continues advancing visualProgress smoothly from its last active value to 1.0 (well past EXIT_X)
 * before hiding the courier group.
 */
export function advanceCourierVisualProgress(
  epilogue: CourierDepartureEpilogueState,
  liveProgress: number | null,
  dt: number,
  liveTotalEtaSec?: number | null
): {
  nextEpilogue: CourierDepartureEpilogueState;
  visualProgress: number | null;
} {
  const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(0.25, dt) : 0;

  if (liveProgress !== null) {
    const clamped = clamp01(liveProgress);
    const eta =
      typeof liveTotalEtaSec === 'number' && liveTotalEtaSec > 0
        ? liveTotalEtaSec
        : epilogue.totalEtaSec > 0
        ? epilogue.totalEtaSec
        : 22;
    return {
      nextEpilogue: {
        active: false,
        progress: clamped,
        lastActiveProgress: clamped,
        totalEtaSec: eta,
      },
      visualProgress: clamped,
    };
  }

  // Live delivery just cleared: if the courier was still mid-return or mid-departure, run epilogue to 1.0!
  if (!epilogue.active && epilogue.lastActiveProgress !== null) {
    if (epilogue.lastActiveProgress >= 0.45 && epilogue.lastActiveProgress < 0.998) {
      const rate = 1 / Math.max(10, epilogue.totalEtaSec || 22);
      const nextP = clamp01(epilogue.lastActiveProgress + safeDt * rate);
      if (nextP < 0.998) {
        return {
          nextEpilogue: {
            active: true,
            progress: nextP,
            lastActiveProgress: null,
            totalEtaSec: epilogue.totalEtaSec || 22,
          },
          visualProgress: nextP,
        };
      }
    }
    return {
      nextEpilogue: {
        active: false,
        progress: 0,
        lastActiveProgress: null,
        totalEtaSec: epilogue.totalEtaSec || 22,
      },
      visualProgress: null,
    };
  }

  if (epilogue.active) {
    const rate = 1 / Math.max(10, epilogue.totalEtaSec || 22);
    const nextP = clamp01(epilogue.progress + safeDt * rate);
    if (nextP >= 0.998) {
      return {
        nextEpilogue: {
          active: false,
          progress: 0,
          lastActiveProgress: null,
          totalEtaSec: epilogue.totalEtaSec || 22,
        },
        visualProgress: null,
      };
    }
    return {
      nextEpilogue: {
        active: true,
        progress: nextP,
        lastActiveProgress: null,
        totalEtaSec: epilogue.totalEtaSec || 22,
      },
      visualProgress: nextP,
    };
  }

  return {
    nextEpilogue: epilogue,
    visualProgress: null,
  };
}

/**
 * Pure retention guard for customer Delivery Riders: keeps a rider's 3D actor alive
 * even if their game-state `seatedTimer` expires slightly early, so they stay visibly
 * mounted on their scooter/bicycle/hoverbike all the way off-screen until the vehicle disposes.
 */
export function shouldRetainDepartingRiderActor(
  actorId: string,
  activeCustomerIds: ReadonlySet<string>,
  deliveryScooters: ReadonlyArray<{ customerId: string; phase: string }>
): boolean {
  if (activeCustomerIds.has(actorId)) return true;
  return deliveryScooters.some((sc) => sc.customerId === actorId);
}

