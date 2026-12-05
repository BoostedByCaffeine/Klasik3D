import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  isIosUserAgent,
  isIosNonStandaloneBrowser,
} from './iosViewport';
import {
  COUNTER_VESSEL_MAX,
  COUNTER_VESSEL_ORDER,
  MARKET_THEMES,
  ONLINE_BASE_DELIVERY_SEC,
  consumeCounterVessel,
  createInitialBetaInventoryState,
  getCounterVesselLevel,
  getCounterVesselRatio,
  getCounterVesselsNeedingRefill,
  redeemFreeFullRestockVoucher,
  refillCounterVesselFromStock,
} from './marketInventory';
import {
  CAFE_WALL_AND_FURNITURE_OBSTACLES,
  computeCourierNpcAvoidanceOffset,
  estimateCourierWalkSpeedMps,
  sampleCourierWorldTrajectory,
} from './marketDeliveryChoreography';
import { buildPrecisionDeliveryRig } from './marketDetailAssets3d';
import {
  CUSTOMER_DENSITY_MULTIPLIER,
  LOUNGE_SEAT_COORDS,
  LOUNGE_TABLE_LAYOUT,
  MAX_GARDEN_SEATS,
  MAX_QUEUE,
  createInitialGameState,
  startNextVirtualShift,
} from './rules';

test('Optimization #6: cafe shift and initial state always start on Station 2 (Orders), not Cups', () => {
  const initial = createInitialGameState();
  assert.equal(initial.activeStation, 2, 'Initial game state must start on Station 2 (Orders)');

  const nextShift = startNextVirtualShift(initial);
  assert.equal(nextShift.activeStation, 2, 'Next shift must also start on Station 2 (Orders)');
});

test('Optimization #7: iOS non-standalone browser detection distinguishes iOS Safari/Chrome from standalone PWA and desktop', () => {
  const iphoneSafariUa =
    'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1';
  const ipadDesktopUa =
    'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15';
  const androidChromeUa =
    'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36';

  assert.equal(isIosUserAgent(iphoneSafariUa, 5), true);
  assert.equal(isIosUserAgent(ipadDesktopUa, 5), true);
  assert.equal(isIosUserAgent(ipadDesktopUa, 0), false);
  assert.equal(isIosUserAgent(androidChromeUa, 5), false);

  // Non-standalone iOS browser triggers compact mode
  assert.equal(
    isIosNonStandaloneBrowser({
      userAgent: iphoneSafariUa,
      maxTouchPoints: 5,
      isStandalone: false,
      supportsNativeFullscreen: false,
    }),
    true
  );

  // Standalone iOS PWA (launched from Home Screen) does NOT need browser-bar compaction
  assert.equal(
    isIosNonStandaloneBrowser({
      userAgent: iphoneSafariUa,
      maxTouchPoints: 5,
      isStandalone: true,
      supportsNativeFullscreen: false,
    }),
    false
  );

  // Android browser does not trigger iOS compact mode
  assert.equal(
    isIosNonStandaloneBrowser({
      userAgent: androidChromeUa,
      maxTouchPoints: 5,
      isStandalone: false,
      supportsNativeFullscreen: true,
    }),
    false
  );
});

test('Optimization #5: realistic countertop depletion and tap-to-refill for cups, milk, tea, syrups, and pastries in Inventory Mode', () => {
  // Classic Mode (enabled: false) keeps all countertop vessels full & infinite
  const classic = createInitialBetaInventoryState(false);
  for (const vesselId of COUNTER_VESSEL_ORDER) {
    assert.equal(getCounterVesselLevel(classic, vesselId), COUNTER_VESSEL_MAX);
    assert.equal(getCounterVesselRatio(classic, vesselId), 1);
    const afterClassicUse = consumeCounterVessel(classic, vesselId, 'champy');
    assert.equal(afterClassicUse.allowed, true);
    assert.equal(afterClassicUse.vesselEmpty, false);
    assert.equal(getCounterVesselLevel(afterClassicUse.nextState, vesselId), COUNTER_VESSEL_MAX);
  }

  // Inventory Mode (enabled: true) depletes countertop vessels smoothly down to 0 and blocks when empty
  const invBase = createInitialBetaInventoryState(true);
  for (const vesselId of COUNTER_VESSEL_ORDER) {
    if (vesselId === 'beans') continue; // beans covered by existing hopper tests
    let cur = invBase;
    for (let i = 0; i < COUNTER_VESSEL_MAX; i++) {
      const res = consumeCounterVessel(cur, vesselId, 'champy', 0.99);
      assert.equal(res.allowed, true, `${vesselId} should allow use #${i + 1}`);
      cur = res.nextState;
    }
    assert.equal(getCounterVesselLevel(cur, vesselId), 0);
    assert.equal(getCounterVesselRatio(cur, vesselId), 0);

    // Next attempt while empty must fail with vesselEmpty = true
    const blocked = consumeCounterVessel(cur, vesselId, 'champy', 0.99);
    assert.equal(blocked.allowed, false);
    assert.equal(blocked.vesselEmpty, true);

    // Active refill indicator includes the depleted vessel
    const needing = getCounterVesselsNeedingRefill(cur, 2);
    assert.ok(needing.includes(vesselId), `${vesselId} should appear in needing-refill list`);

    // Tap-to-refill pulls from pantry stock back up to COUNTER_VESSEL_MAX
    const refilled = refillCounterVesselFromStock(cur, vesselId);
    assert.equal(refilled.refilled, true, `${vesselId} should refill from stocked pantry`);
    assert.equal(refilled.unitsTransferred, COUNTER_VESSEL_MAX);
    assert.equal(getCounterVesselLevel(refilled.nextState, vesselId), COUNTER_VESSEL_MAX);
    assert.equal(getCounterVesselRatio(refilled.nextState, vesselId), 1);
  }
  const inv = invBase;

  // Free Restock Voucher tops up all countertop vessels as well as pantry bins
  const drained = {
    ...inv,
    counterCups: 1,
    counterMilk: 0,
    counterTea: 2,
    counterSyrup: 0,
    counterPastries: 1,
  };
  const vouchered = redeemFreeFullRestockVoucher(drained);
  for (const vesselId of COUNTER_VESSEL_ORDER) {
    assert.equal(getCounterVesselLevel(vouchered, vesselId), COUNTER_VESSEL_MAX);
  }
});

test('Optimization #8a: market delivery courier clears ALL 5 lounge tables, planters, walls & smoothly steers around customer NPCs', () => {
  const styles = Object.values(MARKET_THEMES).map((t) => t.courierStyle);
  for (const style of styles) {
    const samples = sampleCourierWorldTrajectory(style, 200);
    for (const pt of samples) {
      for (const obs of CAFE_WALL_AND_FURNITURE_OBSTACLES) {
        const inside =
          pt.x >= obs.minX && pt.x <= obs.maxX && pt.z >= obs.minZ && pt.z <= obs.maxZ;
        assert.equal(
          inside,
          false,
          `${style} clipped ${obs.id} at progress=${pt.progress.toFixed(3)} (${pt.x.toFixed(2)}, ${pt.z.toFixed(2)})`
        );
      }
      // Verify clearance from every actual lounge table center in LOUNGE_TABLE_LAYOUT
      for (const tbl of LOUNGE_TABLE_LAYOUT) {
        const d = Math.hypot(pt.x - tbl.x, pt.z - tbl.z);
        assert.ok(
          d >= tbl.radius + 0.25,
          `${style} passed too close to lounge table ${tbl.id} (dist=${d.toFixed(2)}m)`
        );
      }
    }
  }

  // Verify calm walking speed still stays within realistic pacing budget
  const speed = estimateCourierWalkSpeedMps('standard_scooter', ONLINE_BASE_DELIVERY_SEC);
  assert.ok(speed.averageMps > 0.8 && speed.averageMps < 2.6, `Unexpected avg speed ${speed.averageMps}`);
  assert.ok(speed.peakMps < 3.6, `Unexpected peak speed ${speed.peakMps}`);

  // Verify dynamic NPC avoidance steps smoothly around a blocking customer in the East Boulevard
  const avoidEast = computeCourierNpcAvoidanceOffset(
    4.35,
    -2.4,
    0,
    [{ x: 4.35, z: -2.25, radius: 0.34 }]
  );
  assert.equal(avoidEast.avoidedCount, 1);
  const shiftMag = Math.hypot(avoidEast.offsetX, avoidEast.offsetZ);
  assert.ok(shiftMag > 0.25, `Courier should sidestep blocking customer (got shift=${shiftMag.toFixed(3)}m)`);
  const shiftedX = 4.35 + avoidEast.offsetX;
  const shiftedZ = -2.4 + avoidEast.offsetZ;
  for (const obs of CAFE_WALL_AND_FURNITURE_OBSTACLES) {
    const inside =
      shiftedX >= obs.minX && shiftedX <= obs.maxX && shiftedZ >= obs.minZ && shiftedZ <= obs.maxZ;
    assert.equal(inside, false, `NPC sidestep must never push courier into ${obs.id}`);
  }
});

test('Optimization #8b: upgraded 3D market delivery courier rigs include expanded jacket/crate detail & +40% customer density', () => {
  assert.equal(CUSTOMER_DENSITY_MULTIPLIER, 1.4);
  assert.equal(MAX_QUEUE, 4, 'Queue capacity boosted from 3 to 4 (+33%)');
  assert.equal(MAX_GARDEN_SEATS, 10, 'Lounge seating expanded from 8 to 10 across 5 tables');
  assert.equal(LOUNGE_TABLE_LAYOUT.length, 5);
  assert.equal(LOUNGE_SEAT_COORDS.length, 10);

  const countMeshes = (obj: THREE.Object3D): number => {
    let n = 0;
    obj.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) n++;
    });
    return n;
  };
  const rig = buildPrecisionDeliveryRig('standard_scooter');
  assert.ok(rig.courierRoot.getObjectByName('courier_uniform_details'));
  assert.ok(
    countMeshes(rig.courierRoot) >= 55,
    `Upgraded courier + crate should have rich multi-part detail (>= 55 meshes), got ${countMeshes(rig.courierRoot)}`
  );
});
