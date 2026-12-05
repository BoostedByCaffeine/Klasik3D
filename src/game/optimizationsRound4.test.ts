import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  PASTRY_CASE_VARIANT_ORDER,
  PASTRY_VARIANT_SLOT_CAPS,
  consumeCounterPastryVariant,
  createInitialBetaInventoryState,
  enableBetaMarketMode,
  getCounterPastryVariantCount,
  getCounterPastryVariants,
  getCounterVesselLevel,
  getCounterVesselsNeedingRefill,
  getPastryVariantAvailabilityMap,
  isPastryVariantAvailableInCase,
  migrateBetaInventoryRecord,
  redeemFreeFullRestockVoucher,
  refillCounterVesselFromStock,
  restoreCounterPastryVariant,
} from './marketInventory';
import { resolvePinnedOrderGuideMeta } from './hudLayout';
import { RECIPES, PASTRY_CATALOG } from './rules';
import {
  computeSafariScrollBodyMaxHeight,
  isSafariOrIosWebKit,
  mapTouchDeltaToScrollDelta,
} from './safariScrollAssist';
import {
  advanceCourierVisualProgress,
  createCourierDepartureEpilogueState,
  resolveDeliveryArrivalState,
  shouldRetainDepartingRiderActor,
} from './marketDeliveryChoreography';
import {
  OutdoorOverlookController,
  OutdoorTouchGestureTracker,
} from './OutdoorOverlookController';

// ---------------------------------------------------------------------------
// 1. Per-Variant Pastry Case Depletion & Lockout (Bug #1)
// ---------------------------------------------------------------------------

test('Round 4 #1: Inventory Mode tracks each pastry variant separately and locks out depleted variants 1:1 with display', () => {
  let inv = enableBetaMarketMode(createInitialBetaInventoryState());

  // Initial counter case matches full slot capacities (4 daisy-donut, 3 miata-cake, 3 croissant = 10)
  const initial = getCounterPastryVariants(inv);
  assert.deepEqual(initial, {
    'daisy-donut': 4,
    'miata-cake': 3,
    croissant: 3,
  });
  assert.equal(getCounterVesselLevel(inv, 'pastries'), 10);
  assert.equal(isPastryVariantAvailableInCase(inv, 'croissant'), true);

  // Serve all 3 croissants — croissant hits 0 and becomes unavailable while donut & cake stay available
  for (let i = 0; i < 3; i++) {
    const res = consumeCounterPastryVariant(inv, 'croissant', 'champy', 0.99);
    assert.equal(res.allowed, true);
    inv = res.nextState;
  }

  assert.equal(getCounterPastryVariantCount(inv, 'croissant'), 0);
  assert.equal(isPastryVariantAvailableInCase(inv, 'croissant'), false);
  assert.equal(isPastryVariantAvailableInCase(inv, 'daisy-donut'), true);
  assert.equal(isPastryVariantAvailableInCase(inv, 'miata-cake'), true);

  // Attempting to grab a depleted croissant MUST fail (cannot serve visually absent pastry!)
  const blocked = consumeCounterPastryVariant(inv, 'croissant', 'champy', 0.99);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.variantEmpty, true);
  assert.equal(getCounterPastryVariantCount(blocked.nextState, 'croissant'), 0);

  // 3D display availability map matches 1:1
  const availMap = getPastryVariantAvailabilityMap(inv);
  assert.deepEqual(availMap, {
    'daisy-donut': true,
    'miata-cake': true,
    croissant: false,
  });

  // Counter vessel needing refill flags 'pastries' on Station 1 as soon as ANY variant is empty
  assert.ok(getCounterVesselsNeedingRefill(inv, 1).includes('pastries'));

  // Returning a prepared croissant restores 1 slot back to the display case
  inv = restoreCounterPastryVariant(inv, 'croissant');
  assert.equal(getCounterPastryVariantCount(inv, 'croissant'), 1);
  assert.equal(isPastryVariantAvailableInCase(inv, 'croissant'), true);

  // Refilling from stock prioritizes empty variant slots first
  inv = consumeCounterPastryVariant(inv, 'croissant', 'champy', 0.99).nextState;
  assert.equal(getCounterPastryVariantCount(inv, 'croissant'), 0);
  const partialRefill = refillCounterVesselFromStock(inv, 'pastries');
  assert.equal(partialRefill.refilled, true);
  assert.ok(
    getCounterPastryVariantCount(partialRefill.nextState, 'croissant') >= 1,
    'pastry case refill from stock must restore empty variant slots'
  );

  // Free full restock voucher restores every pastry variant to full slot cap
  const fullRestocked = redeemFreeFullRestockVoucher(inv);
  for (const pid of PASTRY_CASE_VARIANT_ORDER) {
    assert.equal(
      getCounterPastryVariantCount(fullRestocked, pid),
      PASTRY_VARIANT_SLOT_CAPS[pid]
    );
  }
});

test('Round 4 #1: Legacy save migration distributes counterPastries across variants cleanly', () => {
  const migrated = migrateBetaInventoryRecord({
    enabled: true,
    counterPastries: 2,
  });
  const variants = getCounterPastryVariants(migrated);
  const sum = variants['daisy-donut'] + variants['miata-cake'] + variants.croissant;
  assert.equal(sum, 2);
  assert.equal(getCounterVesselLevel(migrated, 'pastries'), 2);
});

// ---------------------------------------------------------------------------
// 2. Pinned Customer Order Guide: Hot/Iced Badge + Pastry Row (Feature #2)
// ---------------------------------------------------------------------------

test('Round 4 #2: Pinned order guide exposes Hot vs Iced temperature and requested pastry state', () => {
  const hotLatte = RECIPES.find((r) => !r.needsIce);
  const icedMatcha = RECIPES.find((r) => r.needsIce);
  const croissant = PASTRY_CATALOG.find((p) => p.id === 'croissant');
  assert.ok(hotLatte && icedMatcha && croissant);

  const hotNoPastry = resolvePinnedOrderGuideMeta({
    recipeNeedsIce: hotLatte.needsIce,
    requestedPastryId: null,
    preparedPastryId: null,
  });
  assert.equal(hotNoPastry.temperature, 'hot');
  assert.equal(hotNoPastry.temperatureLabel, 'HOT');
  assert.equal(hotNoPastry.requestedPastryId, null);
  assert.equal(hotNoPastry.isPastryPlated, false);

  const icedWithPendingPastry = resolvePinnedOrderGuideMeta({
    recipeNeedsIce: icedMatcha.needsIce,
    requestedPastryId: croissant.id,
    requestedPastryName: croissant.name,
    requestedPastryPrice: croissant.price,
    preparedPastryId: null,
  });
  assert.equal(icedWithPendingPastry.temperature, 'iced');
  assert.equal(icedWithPendingPastry.temperatureLabel, 'ICED');
  assert.equal(icedWithPendingPastry.requestedPastryId, 'croissant');
  assert.equal(icedWithPendingPastry.requestedPastryName, croissant.name);
  assert.equal(icedWithPendingPastry.requestedPastryPrice, croissant.price);
  assert.equal(icedWithPendingPastry.isPastryPlated, false);

  const icedWithPlatedPastry = resolvePinnedOrderGuideMeta({
    recipeNeedsIce: icedMatcha.needsIce,
    requestedPastryId: croissant.id,
    requestedPastryName: croissant.name,
    requestedPastryPrice: croissant.price,
    preparedPastryId: croissant.id,
  });
  assert.equal(icedWithPlatedPastry.isPastryPlated, true);
});

// ---------------------------------------------------------------------------
// 3. Safari Scroll Assist & Viewport Clamping (Feature #3)
// ---------------------------------------------------------------------------

test('Round 4 #3: Safari/iOS WebKit detection, touch axis rotation mapping, and scroll body height clamping', () => {
  assert.equal(
    isSafariOrIosWebKit(
      'Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1',
      5
    ),
    true
  );
  assert.equal(
    isSafariOrIosWebKit(
      'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_4) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Safari/605.1.15',
      0
    ),
    true
  );
  assert.equal(
    isSafariOrIosWebKit(
      'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Mobile Safari/537.36',
      5
    ),
    false
  );

  // Standard landscape: swiping finger UP (rawDy = -30) scrolls DOWN (+30)
  const landscape = mapTouchDeltaToScrollDelta({ rawDx: 0, rawDy: -30, isPortraitRotated: false });
  assert.equal(landscape.scrollDeltaX, 0);
  assert.equal(landscape.scrollDeltaY, 30);

  // Portrait-rotated +90deg stage: swiping visually UP corresponds to rawDx = +30 -> scrollDeltaY = +30
  const rotated = mapTouchDeltaToScrollDelta({ rawDx: 30, rawDy: 0, isPortraitRotated: true });
  assert.equal(rotated.scrollDeltaX, 0);
  assert.equal(rotated.scrollDeltaY, 30);

  // Short iPhone Safari landscape viewport (340px) keeps scroll body positive & bounded
  assert.equal(computeSafariScrollBodyMaxHeight(340, 112), 228);
  assert.equal(computeSafariScrollBodyMaxHeight(180, 112), 140);
});

// ---------------------------------------------------------------------------
// 4. Delivery Riders Never Disappear When Riding Away (Bug #4)
// ---------------------------------------------------------------------------

test('Round 4 #4a: Customer Delivery Rider actor stays retained until scooter completes off-screen departure', () => {
  const activeCustomers = new Set<string>(['cust-2']);
  const scooters = [{ customerId: 'rider-1', phase: 'departing' }];

  // Rider-1's customer timer already expired from state.customers, but scooter is still riding away!
  assert.equal(shouldRetainDepartingRiderActor('rider-1', activeCustomers, scooters), true);
  // Regular expired customer with no scooter is cleaned up immediately
  assert.equal(shouldRetainDepartingRiderActor('cust-expired', activeCustomers, scooters), false);
  // Once scooter disposes off-screen, rider-1 is cleanly released
  assert.equal(shouldRetainDepartingRiderActor('rider-1', activeCustomers, []), false);
});

test('Round 4 #4b: Market supply courier continues smooth departure epilogue past EXIT_X after pendingDelivery clears', () => {
  let epilogue = createCourierDepartureEpilogueState();

  // Courier is actively departing at progress 0.91 when pendingDelivery clears to null
  let step = advanceCourierVisualProgress(epilogue, 0.91, 0.016, 22);
  epilogue = step.nextEpilogue;
  assert.equal(step.visualProgress, 0.91);

  // Next frame: React cleared pendingDelivery (liveProgress = null). Courier MUST stay visible and keep riding!
  step = advanceCourierVisualProgress(epilogue, null, 0.1, 22);
  epilogue = step.nextEpilogue;
  assert.equal(epilogue.active, true);
  assert.ok(step.visualProgress !== null && step.visualProgress > 0.91);

  // Advance until epilogue finishes off-screen
  let lastX = 0;
  let frames = 0;
  while (step.visualProgress !== null && frames < 200) {
    const state = resolveDeliveryArrivalState(step.visualProgress, 'standard_scooter', frames * 0.05);
    assert.ok(state.vehicleX >= lastX - 1e-6, 'departing courier must smoothly ride away without jumping back');
    lastX = state.vehicleX;
    step = advanceCourierVisualProgress(epilogue, null, 0.05, 22);
    epilogue = step.nextEpilogue;
    frames += 1;
  }

  assert.equal(step.visualProgress, null, 'courier hides cleanly only AFTER riding off-screen');
  assert.ok(lastX > 20, `departing courier should clear x > 20 before hiding (got ${lastX.toFixed(2)})`);
});

// ---------------------------------------------------------------------------
// 5. Mobile Outdoor 360° Camera Pan & PointerCancel Recovery (Bug #5)
// ---------------------------------------------------------------------------

test('Round 4 #5: Mobile outdoor touch tracker pans 360°, recovers from pointercancel, and re-anchors after pinch', () => {
  const tracker = new OutdoorTouchGestureTracker();
  const camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 200);
  const ctrl = new OutdoorOverlookController(camera);
  ctrl.enter('porch');

  // Simulate a cancelled touch (iOS Safari edge swipe / system interruption)
  tracker.onPointerDown(101, 200, 150);
  tracker.onPointerEnd(101); // pointercancel / lostpointercapture
  assert.equal(tracker.activeCount, 0);

  // Next single-finger drag MUST pan (NOT get trapped in 2-finger pinch zoom!)
  tracker.onPointerDown(102, 200, 150);
  const move1 = tracker.onPointerMove(102, 320, 130, false);
  assert.equal(move1.kind, 'drag');
  if (move1.kind === 'drag') {
    assert.equal(move1.dx, 120);
    assert.equal(move1.dy, -20);
    ctrl.onDrag(move1.dx, move1.dy);
  }
  assert.ok(Math.abs(ctrl.getTargetYawOffset()) > 0.5, 'single-finger drag should pan outdoor camera yaw');

  // Verify full unclamped 360° rotation works on outdoor Porch vantage (beyond old ±2.6 rad clamp!)
  for (let i = 0; i < 12; i++) {
    ctrl.onDrag(-150, 0);
  }
  assert.ok(
    ctrl.getTargetYawOffset() > Math.PI * 2,
    `outdoor camera should spin past full 360° (got ${ctrl.getTargetYawOffset().toFixed(2)} rad)`
  );

  // Add second finger -> enters pinch zoom
  tracker.onPointerDown(103, 420, 130);
  const pinch = tracker.onPointerMove(103, 520, 130, false);
  assert.equal(pinch.kind, 'zoom');
  if (pinch.kind === 'zoom') {
    assert.ok(pinch.deltaFov < 0, 'spreading fingers zooms in (lower FOV)');
  }

  // Lift second finger -> remaining finger seamlessly resumes single-finger pan with zero jump
  tracker.onPointerEnd(103);
  assert.equal(tracker.isDraggingSingle, true);
  const resumeMove = tracker.onPointerMove(102, 345, 135, false);
  assert.equal(resumeMove.kind, 'drag');
  if (resumeMove.kind === 'drag') {
    assert.equal(resumeMove.dx, 25);
    assert.equal(resumeMove.dy, 5);
  }

  tracker.onPointerEnd(102);
  assert.equal(tracker.activeCount, 0);
});
