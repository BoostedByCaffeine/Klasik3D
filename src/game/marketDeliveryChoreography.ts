import type { MarketCourierStyle } from './marketInventory';

export type DeliveryArrivalPhase = 'approaching' | 'dismount_carry' | 'returning';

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
  /** True when the courier has stepped off the vehicle to carry the supply crate to the entrance. */
  courierDismounted: boolean;
  /** Local offset of the courier relative to vehicle origin during dismount/carry/return. */
  courierOffsetX: number;
  courierOffsetY: number;
  courierOffsetZ: number;
  /** Courier yaw rotation (radians) in world/vehicle space. */
  courierYaw: number;
  /** Articulated pose mode for the courier NPC. */
  courierPoseMode: 'idle_browse' | 'walk' | 'cycling';
  /** Walk speed multiplier when courier is walking on foot with/without crate. */
  courierWalkSpeed: number;
  /** Whether the supply crate should be rendered in the courier's hands (carrying to door). */
  carryCrateInHands: boolean;
  /** Whether the rear cargo crate on the vehicle itself is still loaded (hidden while carried/delivered). */
  crateOnVehicle: boolean;
  /** Hover drone underside claw drop offset (0 = tucked, >0 = extended downward during drop-off). */
  droneDropOffset: number;
}

const START_X = -15.8;
const PARK_X = -1.25;
const CURB_Z = -8.65;
const DOOR_OFFSET_X = -0.45;
const DOOR_OFFSET_Z = 1.65; // walks from curbside apron z = -8.65 toward front cafe entrance door at z ≈ -7.0

function clamp01(v: number): number {
  return Math.max(0, Math.min(1, v));
}

function smoothstep(t: number): number {
  const x = clamp01(t);
  return x * x * (3 - 2 * x);
}

/**
 * Pure deterministic choreographer for online supply delivery arrivals.
 * Splits normalized deliveryProgress (0..1) into 3 crisp visible phases:
 *  - 0.00..0.58: Vehicle glides in along the curb right outside the front cafe windows and brakes cleanly.
 *  - 0.58..0.88: Vehicle stays parked; courier steps off carrying the wooden supply crate toward the cafe entrance.
 *  - 0.88..1.00: Courier sets the crate down and walks back to the parked vehicle as the entrance crate appears.
 */
export function resolveDeliveryArrivalState(
  deliveryProgress: number,
  courierStyle: MarketCourierStyle,
  elapsed = 0
): DeliveryArrivalState {
  const p = clamp01(deliveryProgress);

  // Hover drone stays airborne, glides to entrance curb, lowers supply pod via magnetic claws, then ascends
  if (courierStyle === 'hover_drone') {
    if (p < 0.6) {
      const t = p / 0.6;
      const eased = 1 - Math.pow(1 - t, 3);
      return {
        phase: 'approaching',
        vehicleX: START_X + (PARK_X - START_X) * eased,
        vehicleZ: CURB_Z + eased * 0.6,
        vehicleBobY: Math.sin(elapsed * 4.5) * 0.12,
        wheelSpinFactor: 0,
        rotorSpinFactor: 1.0,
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
    if (p < 0.88) {
      const t = smoothstep((p - 0.6) / 0.28);
      return {
        phase: 'dismount_carry',
        vehicleX: PARK_X + DOOR_OFFSET_X * t,
        vehicleZ: CURB_Z + 0.6 + 0.9 * t,
        vehicleBobY: Math.sin(elapsed * 5.2) * 0.06 - t * 0.65,
        wheelSpinFactor: 0,
        rotorSpinFactor: 1.25,
        courierDismounted: true,
        courierOffsetX: 0,
        courierOffsetY: 0,
        courierOffsetZ: 0,
        courierYaw: 0,
        courierPoseMode: 'idle_browse',
        courierWalkSpeed: 0,
        carryCrateInHands: false,
        crateOnVehicle: t < 0.92,
        droneDropOffset: t * 0.62,
      };
    }
    const t = smoothstep((p - 0.88) / 0.12);
    return {
      phase: 'returning',
      vehicleX: PARK_X + DOOR_OFFSET_X * (1 - t),
      vehicleZ: CURB_Z + 1.5 - 0.9 * t,
      vehicleBobY: Math.sin(elapsed * 4.5) * 0.1 - (1 - t) * 0.65,
      wheelSpinFactor: 0,
      rotorSpinFactor: 1.05,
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

  // On-foot Mt. Everest Sherpa expedition runner hikes up to curb then turns toward the front cafe entrance
  if (courierStyle === 'expedition_runner') {
    if (p < 0.62) {
      const t = p / 0.62;
      const eased = 1 - Math.pow(1 - t, 2.2);
      return {
        phase: 'approaching',
        vehicleX: START_X + (PARK_X - START_X) * eased,
        vehicleZ: CURB_Z,
        vehicleBobY: 0,
        wheelSpinFactor: 0,
        rotorSpinFactor: 0,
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
    if (p < 0.9) {
      const t = smoothstep((p - 0.62) / 0.28);
      return {
        phase: 'dismount_carry',
        vehicleX: PARK_X,
        vehicleZ: CURB_Z,
        vehicleBobY: 0,
        wheelSpinFactor: 0,
        rotorSpinFactor: 0,
        courierDismounted: true,
        courierOffsetX: DOOR_OFFSET_X * t,
        courierOffsetY: 0,
        courierOffsetZ: DOOR_OFFSET_Z * t,
        courierYaw: Math.atan2(DOOR_OFFSET_X, DOOR_OFFSET_Z),
        courierPoseMode: 'walk',
        courierWalkSpeed: t < 0.9 ? 1.1 : 0.15,
        carryCrateInHands: t < 0.94,
        crateOnVehicle: false,
        droneDropOffset: 0,
      };
    }
    const t = smoothstep((p - 0.9) / 0.1);
    return {
      phase: 'returning',
      vehicleX: PARK_X,
      vehicleZ: CURB_Z,
      vehicleBobY: 0,
      wheelSpinFactor: 0,
      rotorSpinFactor: 0,
      courierDismounted: true,
      courierOffsetX: DOOR_OFFSET_X * (1 - t),
      courierOffsetY: 0,
      courierOffsetZ: DOOR_OFFSET_Z * (1 - t),
      courierYaw: Math.atan2(-DOOR_OFFSET_X, -DOOR_OFFSET_Z),
      courierPoseMode: 'walk',
      courierWalkSpeed: 1.0,
      carryCrateInHands: false,
      crateOnVehicle: false,
      droneDropOffset: 0,
    };
  }

  // All wheeled & tracked vehicles (scooter, trike, café-racer, kei canopy, street moto, Parisian bike, Alpine sled)
  const mountedPose: 'cycling' | 'idle_browse' =
    courierStyle === 'parisian_bicycle' ? 'cycling' : 'idle_browse';

  if (p < 0.58) {
    const t = p / 0.58;
    const eased = 1 - Math.pow(1 - t, 3);
    const speedFactor = Math.max(0, 1 - t * 0.92);
    return {
      phase: 'approaching',
      vehicleX: START_X + (PARK_X - START_X) * eased,
      vehicleZ: CURB_Z,
      vehicleBobY: Math.sin(elapsed * 9.5) * 0.022 * speedFactor,
      wheelSpinFactor: speedFactor,
      rotorSpinFactor: 0,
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

  if (p < 0.88) {
    // Sub-phase 1 (0..0.2): step off bike to curb side (z = +0.58); Sub-phase 2 (0.2..1.0): walk to cafe door carrying crate
    const raw = (p - 0.58) / 0.3;
    const stepOffT = smoothstep(raw / 0.22);
    const walkT = smoothstep((raw - 0.22) / 0.78);
    const sideZ = 0.62 * stepOffT;
    const curX = -0.15 * stepOffT + (DOOR_OFFSET_X + 0.15) * walkT;
    const curZ = sideZ + (DOOR_OFFSET_Z - 0.62) * walkT;
    const facingDoorYaw = Math.atan2(DOOR_OFFSET_X, DOOR_OFFSET_Z);
    return {
      phase: 'dismount_carry',
      vehicleX: PARK_X,
      vehicleZ: CURB_Z,
      vehicleBobY: 0,
      wheelSpinFactor: 0,
      rotorSpinFactor: 0,
      courierDismounted: true,
      courierOffsetX: curX,
      courierOffsetY: 0,
      courierOffsetZ: curZ,
      courierYaw: facingDoorYaw,
      courierPoseMode: 'walk',
      courierWalkSpeed: raw < 0.92 ? 1.15 : 0.15,
      carryCrateInHands: raw >= 0.14 && raw < 0.95,
      crateOnVehicle: raw < 0.14,
      droneDropOffset: 0,
    };
  }

  // Returning smoothly from front cafe entrance back to parked vehicle
  const t = smoothstep((p - 0.88) / 0.12);
  const curX = DOOR_OFFSET_X * (1 - t);
  const curZ = 0.62 + (DOOR_OFFSET_Z - 0.62) * (1 - t);
  const backYaw = Math.atan2(-DOOR_OFFSET_X, -(DOOR_OFFSET_Z - 0.62));
  return {
    phase: 'returning',
    vehicleX: PARK_X,
    vehicleZ: CURB_Z,
    vehicleBobY: 0,
    wheelSpinFactor: 0,
    rotorSpinFactor: 0,
    courierDismounted: t < 0.9,
    courierOffsetX: t < 0.9 ? curX : 0,
    courierOffsetY: 0,
    courierOffsetZ: t < 0.9 ? curZ : 0,
    courierYaw: t < 0.9 ? backYaw : Math.PI * 0.5,
    courierPoseMode: t < 0.9 ? 'walk' : mountedPose,
    courierWalkSpeed: t < 0.9 ? 1.1 : 0,
    carryCrateInHands: false,
    crateOnVehicle: false,
    droneDropOffset: 0,
  };
}
