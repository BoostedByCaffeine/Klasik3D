import type { MarketCourierStyle } from './marketInventory';

export type DeliveryArrivalPhase = 'approaching' | 'dismount_carry' | 'returning' | 'departing';

/** World position of the Side Bar Counter Hand-Off Shelf mounted off the east end of the barista counter (zero customer obstruction). */
export const SIDE_SHELF_WORLD_POS = { x: 3.29, y: 0.99, z: 0.20 } as const;

export interface DeliveryArrivalState {
  phase: DeliveryArrivalPhase;
  /** World X position of the delivery vehicle along the front cafe curb. */
  vehicleX: number;
  /** World Z position of the delivery vehicle (clearly visible through front windows). */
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
}

const START_X = -15.8;
const PARK_X = 3.55;
const EXIT_X = 16.5;
const CURB_Z = -8.65;
// Courier steps off outside the east-front window and walks cleanly down the east side-bar apron
// straight to the Side Bar Counter Hand-Off Shelf (x = 3.29, z = 0.20), completely clear of customer tables & queue!
const SHELF_APPROACH_OFFSET_X = 0.35; // world x = 3.90 (beside the shelf at x = 3.29)
const SHELF_APPROACH_OFFSET_Z = 8.45; // world z = -0.20 (right in front of the side bar hand-off shelf)
const CURB_SIDE_Z = 0.65;

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/**
 * Pure deterministic choreographer for online supply delivery arrivals.
 * Splits normalized deliveryProgress (0..1) into 4 crisp visible phases:
 *  - 0.00..0.42: Vehicle glides in along the curb (rider properly seated!) and brakes outside the east-front showcase window.
 *  - 0.42..0.72: Kickstand deploys; courier dismounts carrying crate along the east side-bar aisle to the Side Bar Counter Hand-Off Shelf.
 *  - 0.72..0.86: Crate rests on the Side Bar Counter Hand-Off Shelf; courier walks back and remounts seated.
 *  - 0.86..1.00: Kickstand retracts; courier rides smoothly away along the street out of frame.
 */
export function resolveDeliveryArrivalState(
  deliveryProgress: number,
  courierStyle: MarketCourierStyle,
  elapsed = 0
): DeliveryArrivalState {
  const p = clamp01(deliveryProgress);

  // Hover drone stays airborne, glides to east curb/side pass, lowers supply pod via magnetic claws, ascends & flies away
  if (courierStyle === 'hover_drone') {
    if (p < 0.44) {
      const t = p / 0.44;
      const eased = 1 - Math.pow(1 - t, 3);
      return {
        phase: 'approaching',
        vehicleX: START_X + (PARK_X - START_X) * eased,
        vehicleZ: CURB_Z + eased * 0.8,
        vehicleBobY: Math.sin(elapsed * 4.5) * 0.12,
        wheelSpinFactor: 0,
        rotorSpinFactor: 1.0,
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
      };
    }
    if (p < 0.74) {
      const t = smoothstep((p - 0.44) / 0.30);
      return {
        phase: 'dismount_carry',
        vehicleX: PARK_X + (SIDE_SHELF_WORLD_POS.x - PARK_X) * t,
        vehicleZ: CURB_Z + 0.8 + (SIDE_SHELF_WORLD_POS.z - 0.8 - CURB_Z) * t,
        vehicleBobY: Math.sin(elapsed * 5.2) * 0.06 - t * 0.55,
        wheelSpinFactor: 0,
        rotorSpinFactor: 1.25,
        kickstandDown: false,
        courierDismounted: true,
        courierOffsetX: 0,
        courierOffsetY: 0,
        courierOffsetZ: 0,
        courierYaw: 0,
        courierPoseMode: 'idle_browse',
        courierWalkSpeed: 0,
        carryCrateInHands: false,
        crateOnVehicle: t < 0.90,
        droneDropOffset: t * 0.58,
      };
    }
    if (p < 0.86) {
      const t = smoothstep((p - 0.74) / 0.12);
      return {
        phase: 'returning',
        vehicleX: SIDE_SHELF_WORLD_POS.x + (PARK_X - SIDE_SHELF_WORLD_POS.x) * t,
        vehicleZ: SIDE_SHELF_WORLD_POS.z - 0.8 + (CURB_Z + 0.8 - (SIDE_SHELF_WORLD_POS.z - 0.8)) * t,
        vehicleBobY: Math.sin(elapsed * 4.5) * 0.1 - (1 - t) * 0.55,
        wheelSpinFactor: 0,
        rotorSpinFactor: 1.05,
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
        droneDropOffset: (1 - t) * 0.4,
      };
    }
    const t = smoothstep((p - 0.86) / 0.14);
    const accel = t * t;
    return {
      phase: 'departing',
      vehicleX: PARK_X + (EXIT_X - PARK_X) * accel,
      vehicleZ: CURB_Z + 0.8 - accel * 0.6,
      vehicleBobY: Math.sin(elapsed * 5.0) * 0.12 + accel * 0.45,
      wheelSpinFactor: 0,
      rotorSpinFactor: 1.35,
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
    };
  }

  // On-foot Mt. Everest Sherpa expedition runner hikes up to east curb, delivers to Side Bar Counter Hand-Off Shelf, returns & hikes out
  if (courierStyle === 'expedition_runner') {
    if (p < 0.44) {
      const t = p / 0.44;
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
        courierWalkSpeed: 1.35 * (1 - t * 0.25),
        carryCrateInHands: false,
        crateOnVehicle: true,
        droneDropOffset: 0,
      };
    }
    if (p < 0.74) {
      const t = smoothstep((p - 0.44) / 0.30);
      return {
        phase: 'dismount_carry',
        vehicleX: PARK_X,
        vehicleZ: CURB_Z,
        vehicleBobY: 0,
        wheelSpinFactor: 0,
        rotorSpinFactor: 0,
        kickstandDown: false,
        courierDismounted: true,
        courierOffsetX: SHELF_APPROACH_OFFSET_X * t,
        courierOffsetY: 0,
        courierOffsetZ: SHELF_APPROACH_OFFSET_Z * t,
        courierYaw: t > 0.88 ? -Math.PI * 0.5 : Math.atan2(SHELF_APPROACH_OFFSET_X, SHELF_APPROACH_OFFSET_Z),
        courierPoseMode: 'walk',
        courierWalkSpeed: t < 0.88 ? 1.15 : 0.15,
        carryCrateInHands: t < 0.92,
        crateOnVehicle: false,
        droneDropOffset: 0,
      };
    }
    if (p < 0.88) {
      const t = smoothstep((p - 0.74) / 0.14);
      return {
        phase: 'returning',
        vehicleX: PARK_X,
        vehicleZ: CURB_Z,
        vehicleBobY: 0,
        wheelSpinFactor: 0,
        rotorSpinFactor: 0,
        kickstandDown: false,
        courierDismounted: true,
        courierOffsetX: SHELF_APPROACH_OFFSET_X * (1 - t),
        courierOffsetY: 0,
        courierOffsetZ: SHELF_APPROACH_OFFSET_Z * (1 - t),
        courierYaw: Math.atan2(-SHELF_APPROACH_OFFSET_X, -SHELF_APPROACH_OFFSET_Z),
        courierPoseMode: 'walk',
        courierWalkSpeed: 1.1,
        carryCrateInHands: false,
        crateOnVehicle: false,
        droneDropOffset: 0,
      };
    }
    const t = smoothstep((p - 0.88) / 0.12);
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
      courierWalkSpeed: 1.25,
      carryCrateInHands: false,
      crateOnVehicle: false,
      droneDropOffset: 0,
    };
  }

  // All wheeled & tracked vehicles (scooter, trike, café-racer, kei canopy, street moto, Parisian bike, Alpine sled)
  // Rider is ALWAYS properly seated ('seated_rider' or 'seated_cycling') whenever mounted!
  const mountedPose: 'seated_cycling' | 'seated_rider' =
    courierStyle === 'parisian_bicycle' ? 'seated_cycling' : 'seated_rider';

  if (p < 0.42) {
    const t = p / 0.42;
    const eased = 1 - Math.pow(1 - t, 3);
    const speedFactor = Math.max(0, 1 - t * 0.92);
    return {
      phase: 'approaching',
      vehicleX: START_X + (PARK_X - START_X) * eased,
      vehicleZ: CURB_Z,
      vehicleBobY: Math.sin(elapsed * 9.5) * 0.018 * speedFactor,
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
    };
  }

  if (p < 0.72) {
    // Sub-phase 1 (0..0.18): step off bike to curb side; Sub-phase 2 (0.18..0.88): carry crate cleanly along east side-bar aisle to Side Bar Counter Hand-Off Shelf; Sub-phase 3 (0.88..1.0): turn left & place crate onto shelf
    const raw = (p - 0.42) / 0.30;
    const stepOffT = smoothstep(raw / 0.18);
    const walkT = smoothstep((raw - 0.18) / 0.72);
    const sideZ = CURB_SIDE_Z * stepOffT;
    const curX = 0.25 * stepOffT + (SHELF_APPROACH_OFFSET_X - 0.25) * walkT;
    const curZ = sideZ + (SHELF_APPROACH_OFFSET_Z - CURB_SIDE_Z) * walkT;
    const walkYaw = Math.atan2(SHELF_APPROACH_OFFSET_X - 0.25, SHELF_APPROACH_OFFSET_Z - CURB_SIDE_Z);
    const placeTurnT = smoothstep((raw - 0.86) / 0.12);
    const facingShelfYaw = walkYaw * (1 - placeTurnT) + (-Math.PI * 0.5) * placeTurnT;
    return {
      phase: 'dismount_carry',
      vehicleX: PARK_X,
      vehicleZ: CURB_Z,
      vehicleBobY: 0,
      wheelSpinFactor: 0,
      rotorSpinFactor: 0,
      kickstandDown: true,
      courierDismounted: true,
      courierOffsetX: curX,
      courierOffsetY: 0,
      courierOffsetZ: curZ,
      courierYaw: facingShelfYaw,
      courierPoseMode: 'walk',
      courierWalkSpeed: raw < 0.88 ? 1.2 : 0.12,
      carryCrateInHands: raw >= 0.12 && raw < 0.94,
      crateOnVehicle: raw < 0.12,
      droneDropOffset: 0,
    };
  }

  if (p < 0.86) {
    // Returning smoothly from the Side Bar Counter Hand-Off Shelf back to parked vehicle & remounting seated
    const t = smoothstep((p - 0.72) / 0.14);
    const curX = SHELF_APPROACH_OFFSET_X * (1 - t);
    const curZ = CURB_SIDE_Z + (SHELF_APPROACH_OFFSET_Z - CURB_SIDE_Z) * (1 - t);
    const backYaw = Math.atan2(-SHELF_APPROACH_OFFSET_X, -(SHELF_APPROACH_OFFSET_Z - CURB_SIDE_Z));
    const isWalkingBack = t < 0.86;
    return {
      phase: 'returning',
      vehicleX: PARK_X,
      vehicleZ: CURB_Z,
      vehicleBobY: 0,
      wheelSpinFactor: 0,
      rotorSpinFactor: 0,
      kickstandDown: isWalkingBack,
      courierDismounted: isWalkingBack,
      courierOffsetX: isWalkingBack ? curX : 0,
      courierOffsetY: 0,
      courierOffsetZ: isWalkingBack ? curZ : 0,
      courierYaw: isWalkingBack ? backYaw : Math.PI * 0.5,
      courierPoseMode: isWalkingBack ? 'walk' : mountedPose,
      courierWalkSpeed: isWalkingBack ? 1.15 : 0,
      carryCrateInHands: false,
      crateOnVehicle: false,
      droneDropOffset: 0,
    };
  }

  // Smooth seated departure ride-away out of frame!
  const t = clamp01((p - 0.86) / 0.14);
  const accel = t * t * (2 - t); // crisp smooth departure pull-out
  const speedFactor = Math.min(1.15, 0.2 + t * 0.95);
  return {
    phase: 'departing',
    vehicleX: PARK_X + (EXIT_X - PARK_X) * accel,
    vehicleZ: CURB_Z,
    vehicleBobY: Math.sin(elapsed * 10.5) * 0.018 * speedFactor,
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
  };
}

