import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import {
  KlasikGameState,
  VIRTUAL_SHIFT_DURATION_SEC,
  VIRTUAL_SHIFT_ORDER_QUOTA,
  WELCOME_TRACK_REWARDS,
  acceptCustomerOrder,
  advanceSimulationTick,
  canClaimWelcomeTrackToday,
  claimWelcomeTrackReward,
  consumeFreeRestockVoucher,
  continueCurrentShiftAfterQuota,
  createInitialGameState,
  exportSaveJson,
  formatVirtualShiftClock,
  getCupVesselMismatch,
  getNextRecommendedStep,
  getOrderVesselType,
  getRecipeById,
  getVirtualShiftRainIntensity,
  importSaveJson,
  performCupAction,
  selectCupVessel,
  serveCurrentCupToCustomer,
  setLockCustomVibe,
  startNextVirtualShift,
  swapCupVessel,
} from './rules';
import {
  GRINDER_HOPPER_MAX,
  INVENTORY_CATEGORY_ORDER,
  MARKET_THEMES,
  MAX_STORAGE_CAP,
  ONLINE_BASE_DELIVERY_SEC,
  STORAGE_TIER_CAPS,
  createInitialBetaInventoryState,
  enableBetaMarketMode,
  getMaxCapacity,
  migrateBetaInventoryRecord,
  redeemFreeFullRestockVoucher,
} from './marketInventory';
import {
  computeRecipeNormalizedLiquidFill,
  getIngredientLiquidColor,
} from './baristaChoreography';
import {
  MarketProps3DRig,
  auditIndoorMarketFixtureCollisions,
  shouldIsolateOutdoorWorldForMarket,
} from './marketStalls3d';
import {
  CAFE_DOORWAY_POS,
  CAFE_WALL_AND_FURNITURE_OBSTACLES,
  estimateCourierWalkSpeedMps,
  resolveDeliveryArrivalState,
  sampleCourierWorldTrajectory,
} from './marketDeliveryChoreography';
import {
  buildIndoorExteriorStreetDiorama,
  buildPrecisionDeliveryRig,
} from './marketDetailAssets3d';
import { resolveFavelaBoomboxAudioMix } from './brazilianLRLRLRLRDance';
import {
  DEFAULT_SECRET_NPC_HOOD_MESH_NAMES,
  partitionSecretNpcGroupToRig,
} from './secretNpc3d';

test('Virtual Shift Loop: 6m 00s clock (45s/hr, 9:00 AM–5:00 PM), modal pause freeze, 10-order early quota_prompt, and 5:00 PM soft-close -> summary', () => {
  assert.equal(VIRTUAL_SHIFT_DURATION_SEC, 360);
  assert.equal(VIRTUAL_SHIFT_ORDER_QUOTA, 10);
  assert.equal(formatVirtualShiftClock(0), '9:00 AM');
  assert.equal(formatVirtualShiftClock(45), '10:00 AM');
  assert.equal(formatVirtualShiftClock(180), '1:00 PM');
  assert.equal(formatVirtualShiftClock(360), '5:00 PM');

  let state: KlasikGameState = { ...createInitialGameState(), phase: 'playing' };
  assert.equal(state.virtualShift.shiftNumber, 1);
  assert.equal(state.virtualShift.phase, 'active');

  const tickForSeconds = (
    initial: typeof state,
    totalSeconds: number,
    opts?: Parameters<typeof advanceSimulationTick>[2]
  ) => {
    let cur = initial;
    let remaining = totalSeconds;
    while (remaining > 1e-6) {
      const step = Math.min(0.25, remaining);
      cur = advanceSimulationTick(cur, step, opts);
      remaining -= step;
    }
    return cur;
  };

  // Single large dt is safely clamped to 0.3s anti-jump cap, while steady 0.25s frames advance exact elapsedSec
  assert.equal(advanceSimulationTick(state, 10, { modalOpen: false }).virtualShift.elapsedSec, 0.3);
  const ticked = tickForSeconds(state, 10, { modalOpen: false });
  assert.equal(ticked.virtualShift.elapsedSec, 10);

  // Clock MUST freeze when any modal, recipe book, cat station, outdoor overlook, or tutorial is open
  assert.equal(
    advanceSimulationTick(ticked, 0.25, { modalOpen: true }).virtualShift.elapsedSec,
    10
  );
  assert.equal(
    advanceSimulationTick(ticked, 0.25, { isRecipeBookOpen: true }).virtualShift.elapsedSec,
    10
  );
  assert.equal(
    advanceSimulationTick(ticked, 0.25, { catStationOpen: true }).virtualShift.elapsedSec,
    10
  );
  assert.equal(
    advanceSimulationTick(ticked, 0.25, { outdoorOverlookOpen: true }).virtualShift.elapsedSec,
    10
  );
  assert.equal(
    advanceSimulationTick(ticked, 0.25, { tutorialActive: true }).virtualShift.elapsedSec,
    10
  );

  // Reaching 10/10 orders early triggers quota_prompt; player can Keep Playing or Start Next Shift
  state = acceptCustomerOrder(state, 'cust-initial-1');
  state = {
    ...state,
    virtualShift: { ...state.virtualShift, ordersCompleted: 9 },
    currentCup: {
      selectedVessel: 'hot-mug',
      hasGrounds: true,
      isTamped: true,
      hasEspresso: true,
      hasSteepedTea: false,
      hasSteamedMilk: true,
      hasIce: false,
      syrup: 'none',
      createdAt: Date.now() + 10,
    },
  };
  const hitQuota = serveCurrentCupToCustomer(state, 'cust-initial-1');
  assert.equal(hitQuota.virtualShift.ordersCompleted, 10);
  assert.equal(hitQuota.virtualShift.phase, 'quota_prompt');
  assert.equal(hitQuota.virtualShift.quotaBonusClaimed, true);

  // Simulation stays frozen during quota_prompt
  assert.equal(
    advanceSimulationTick(hitQuota, 0.25).virtualShift.elapsedSec,
    hitQuota.virtualShift.elapsedSec
  );

  // Continuing returns to active phase until 5:00 PM
  const continued = continueCurrentShiftAfterQuota(hitQuota);
  assert.equal(continued.virtualShift.phase, 'active');

  // Reaching 360s (5:00 PM) with a customer still inside enters soft-close ('closing')
  const nearClose = {
    ...continued,
    virtualShift: { ...continued.virtualShift, elapsedSec: 359 },
  };
  const closing = tickForSeconds(nearClose, 1.5);
  assert.equal(closing.virtualShift.elapsedSec, 360);
  assert.equal(closing.virtualShift.phase, 'closing');

  // Once all remaining patrons leave during 'closing', shift transitions cleanly to 'summary'
  const emptyClosing = { ...closing, customers: [] };
  const summary = advanceSimulationTick(emptyClosing, 0.25);
  assert.equal(summary.virtualShift.phase, 'summary');

  // Starting Shift #2 resets clock to 9:00 AM (0s) and increments shiftNumber
  const shift2 = startNextVirtualShift(summary, () => 0.1);
  assert.equal(shift2.virtualShift.shiftNumber, 2);
  assert.equal(shift2.virtualShift.elapsedSec, 0);
  assert.equal(shift2.virtualShift.phase, 'active');
  assert.equal(shift2.virtualShift.ordersCompleted, 0);
});

test('Dynamic Weather & Lock Custom Vibe: afternoon_shower ramps smoothly and Lock Custom Vibe preserves manual weather', () => {
  assert.equal(getVirtualShiftRainIntensity('afternoon_shower', 0.2), 0);
  assert.ok(getVirtualShiftRainIntensity('afternoon_shower', 0.6) > 0.9);
  assert.equal(getVirtualShiftRainIntensity('afternoon_shower', 0.9), 0);

  let state: KlasikGameState = { ...createInitialGameState(), phase: 'playing' };
  state = {
    ...state,
    weather: 'night',
    isRaining: false,
    virtualShift: {
      ...state.virtualShift,
      weatherProfile: 'rainy',
    },
  };
  state = setLockCustomVibe(state, true);
  const lockedTick = advanceSimulationTick(state, 5);
  assert.equal(lockedTick.weather, 'night');
  assert.equal(lockedTick.isRaining, false);

  // Unlocking restores dynamic shift weather sync
  const unlocked = setLockCustomVibe(lockedTick, false);
  const dynamicTick = advanceSimulationTick(unlocked, 5);
  assert.equal(dynamicTick.isRaining, true);
});

test('7-Day Cumulative Welcome Track: non-resetting missed days, duplicate protection, vouchers, Day 7 Cosmetic Set + $400, and transition to repeating Daily Login', () => {
  assert.equal(WELCOME_TRACK_REWARDS.length, 7);
  let state = createInitialGameState();

  // Claim across non-consecutive calendar dates (simulating missed days) — progress NEVER resets!
  const dates = [
    new Date(2026, 5, 1, 10, 0),
    new Date(2026, 5, 4, 11, 0), // skipped 2 days!
    new Date(2026, 5, 5, 12, 0),
    new Date(2026, 5, 9, 9, 0), // skipped 3 days!
    new Date(2026, 5, 10, 9, 0),
    new Date(2026, 5, 15, 9, 0),
    new Date(2026, 5, 20, 9, 0),
  ];

  // Day 1: +$120 Cash
  const cashStart = state.cash;
  assert.equal(canClaimWelcomeTrackToday(state, dates[0]), true);
  state = claimWelcomeTrackReward(state, dates[0], true);
  assert.equal(state.welcomeTrack.daysClaimed, 1);
  assert.equal(state.cash, cashStart + 120);
  // Same-day double claim blocked
  assert.equal(canClaimWelcomeTrackToday(state, dates[0]), false);

  // Day 2 (after missing 2 days!): 1x Free Full Market Restock Voucher
  state = claimWelcomeTrackReward(state, dates[1], true);
  assert.equal(state.welcomeTrack.daysClaimed, 2);
  assert.equal(state.welcomeTrack.freeRestockVouchers, 1);

  // Redeem Free Full Market Restock Voucher ($0) refills all bins + grinder hopper
  let inv = enableBetaMarketMode(createInitialBetaInventoryState(false));
  inv = { ...inv, stock: { beans: 1, milk: 0, syrup: 2, cups: 1, pastries: 0 }, hopperBeans: 2 };
  const refilled = redeemFreeFullRestockVoucher(inv);
  for (const cat of INVENTORY_CATEGORY_ORDER) {
    assert.equal(refilled.stock[cat], getMaxCapacity(cat, refilled.storageUpgrades));
  }
  assert.equal(refilled.hopperBeans, GRINDER_HOPPER_MAX);
  state = consumeFreeRestockVoucher(state);
  assert.equal(state.welcomeTrack.freeRestockVouchers, 0);

  // Day 3: Welcome Velvet Bowtie + $80
  state = claimWelcomeTrackReward(state, dates[2], true);
  assert.ok(state.unlockedCosmetics.includes('welcome_bowtie'));

  // Day 4: +$150 + 2-Shift Tip & Patience Booster
  state = claimWelcomeTrackReward(state, dates[3], true);
  assert.equal(state.activeShiftBoosters.tipAndPatienceShiftsRemaining, 2);

  // Day 5: Free Interior Decor Theme
  const themesBefore = state.unlockedInteriorThemes.length;
  state = claimWelcomeTrackReward(state, dates[4], true);
  assert.ok(state.unlockedInteriorThemes.length > themesBefore);

  // Day 6: Voucher + $180
  state = claimWelcomeTrackReward(state, dates[5], true);
  assert.equal(state.welcomeTrack.freeRestockVouchers, 1);

  // Day 7 Grand Prize: Exclusive Welcome Cat Cosmetic Set (welcome_crown + welcome_barista_apron) + $400 Cash!
  const cashBeforeDay7 = state.cash;
  state = claimWelcomeTrackReward(state, dates[6], true);
  assert.equal(state.welcomeTrack.completed, true);
  assert.equal(state.welcomeTrack.daysClaimed, 7);
  assert.ok(state.unlockedCosmetics.includes('welcome_crown'));
  assert.ok(state.unlockedCosmetics.includes('welcome_barista_apron'));
  assert.equal(state.cash, cashBeforeDay7 + 400);
  assert.equal(canClaimWelcomeTrackToday(state, new Date(2026, 5, 21, 9, 0)), false);

  // Duplicate Protection: if player already owned welcome_bowtie before Day 3, converts to Cash + 1x Voucher!
  let dupState = createInitialGameState();
  dupState = {
    ...dupState,
    unlockedCosmetics: [...dupState.unlockedCosmetics, 'welcome_bowtie'],
    welcomeTrack: { ...dupState.welcomeTrack, daysClaimed: 2, claimedDays: [1, 2] },
  };
  const dupCashBefore = dupState.cash;
  const dupClaimed = claimWelcomeTrackReward(dupState, dates[2], true);
  assert.ok(dupClaimed.cash > dupCashBefore + 80, 'Duplicate cosmetic should grant fallback cash');
  assert.equal(dupClaimed.welcomeTrack.freeRestockVouchers, 1, 'Duplicate cosmetic should grant 1x voucher');

  // Save/load round-trip preserves virtualShift, welcomeTrack & activeShiftBoosters
  const restored = importSaveJson(exportSaveJson(state));
  assert.ok(restored);
  assert.equal(restored.welcomeTrack.completed, true);
  assert.equal(restored.welcomeTrack.daysClaimed, 7);
});

test('Market Inventory Rescaling & Non-Destructive Legacy Save Migration preserve over-cap stock', () => {
  assert.deepEqual(STORAGE_TIER_CAPS, [10, 12, 15, 18, 20]);
  assert.equal(MAX_STORAGE_CAP, 20);
  assert.equal(GRINDER_HOPPER_MAX, 10);

  const migrated = migrateBetaInventoryRecord({
    enabled: true,
    initializedOnce: true,
    stock: { beans: 30, milk: 25, syrup: 18, cups: 35, pastries: 14 },
    hopperBeans: 9,
    storageUpgrades: {
      twin_bean_hopper: 0,
      commercial_mini_fridge: 0,
      artisan_syrup_cup_rack: 0,
      expanded_pastry_case: 0,
    },
  });
  // Legacy over-cap stock counts MUST be preserved verbatim (never truncated down to 10!)
  assert.equal(migrated.stock.beans, 30);
  assert.equal(migrated.stock.milk, 25);
  assert.equal(migrated.stock.cups, 35);
  assert.equal(migrated.hopperBeans, 9);
});

test('Fix #1: Strict World Isolation Guard activates ONLY for the 3 indoor_store sceneries, NEVER Mayon or Favela', () => {
  assert.equal(shouldIsolateOutdoorWorldForMarket('busy_street', true, true, 'market'), true);
  assert.equal(shouldIsolateOutdoorWorldForMarket('japanese_tranquility', true, true, 'market'), true);
  assert.equal(shouldIsolateOutdoorWorldForMarket('cyberpunk_neon', true, true, 'market'), true);

  // Mayon (corner_stall) & Favela (mobile_van) MUST NEVER hide the outdoor world!
  assert.equal(shouldIsolateOutdoorWorldForMarket('mayon_volcano', true, true, 'market'), false);
  assert.equal(shouldIsolateOutdoorWorldForMarket('brazilian_favela', true, true, 'market'), false);
  assert.equal(shouldIsolateOutdoorWorldForMarket('eiffel_tower', true, true, 'market'), false);
  assert.equal(shouldIsolateOutdoorWorldForMarket('busy_street', true, true, 'porch'), false);
  assert.equal(shouldIsolateOutdoorWorldForMarket('busy_street', false, true, 'market'), false);
});

test('Fix #2 & #5: Steep Tea full-cup fill calibration (0.92 pure, 0.70 -> 0.94 with milk) and Frame-0 tea stream/cup color sync', () => {
  const pureTeaRecipe = {
    needsEspresso: false,
    needsTeaSteep: true,
    needsSteamedMilk: false,
    needsIce: false,
  };
  const milkTeaRecipe = {
    needsEspresso: false,
    needsTeaSteep: true,
    needsSteamedMilk: true,
    needsIce: false,
  };

  assert.equal(
    computeRecipeNormalizedLiquidFill(
      { hasEspresso: false, hasSteepedTea: true, hasSteamedMilk: false, hasIce: false, syrup: 'none' },
      pureTeaRecipe
    ),
    0.92
  );
  assert.equal(
    computeRecipeNormalizedLiquidFill(
      { hasEspresso: false, hasSteepedTea: true, hasSteamedMilk: false, hasIce: false, syrup: 'none' },
      milkTeaRecipe
    ),
    0.7
  );
  assert.equal(
    computeRecipeNormalizedLiquidFill(
      { hasEspresso: false, hasSteepedTea: true, hasSteamedMilk: true, hasIce: false, syrup: 'none' },
      milkTeaRecipe
    ),
    0.94
  );

  // Single-source color mapping matches stream & cup base across tea varieties
  const matcha = getIngredientLiquidColor('tea', {
    id: 'matcha-tea',
    name: 'Matcha Tea',
    syrup: 'matcha',
    needsTeaSteep: true,
    colorHex: '#6e9f4a',
  });
  const blackTea = getIngredientLiquidColor('tea', {
    id: 'earl-grey',
    name: 'Earl Grey Black Tea',
    syrup: 'none',
    needsTeaSteep: true,
    colorHex: '#b56324',
  });
  const hibiscus = getIngredientLiquidColor('tea', {
    id: 'hibiscus-iced-tea',
    name: 'Hibiscus Berry Tea',
    syrup: 'none',
    needsTeaSteep: true,
    colorHex: '#be123c',
  });
  const yuzu = getIngredientLiquidColor('tea', {
    id: 'yuzu-citrus-tea',
    name: 'Yuzu Citrus Tea',
    syrup: 'none',
    needsTeaSteep: true,
    colorHex: '#eab308',
  });
  assert.equal(matcha.baseHex, matcha.streamHex);
  assert.equal(blackTea.baseHex, blackTea.streamHex);
  assert.equal(hibiscus.baseHex, hibiscus.streamHex);
  assert.equal(yuzu.baseHex, yuzu.streamHex);
  assert.notEqual(matcha.baseHex, blackTea.baseHex);
  assert.notEqual(hibiscus.baseHex, yuzu.baseHex);
});

test('Fix #3: Default Secret NPC strips pulled-up & folded hood meshes ONLY on default variant; hat/helmet/hike stay 100% untouched', async () => {
  const fakeThree = {
    ...THREE,
    TextureLoader: class {
      load() {
        return new THREE.Texture();
      }
    },
  };
  const loadAsset = async (file: string): Promise<THREE.Group> => {
    const mod = await import(`../../${file}`);
    return mod.default(fakeThree) as THREE.Group;
  };

  // Default variant: hood meshes MUST be stripped completely
  const defaultRig = partitionSecretNpcGroupToRig(await loadAsset('secretnpc.js'), 'default');
  const defaultNames = new Set<string>();
  defaultRig.root.traverse((obj) => {
    if ((obj as THREE.Mesh).isMesh) defaultNames.add(obj.name);
  });
  for (const hoodMesh of DEFAULT_SECRET_NPC_HOOD_MESH_NAMES) {
    assert.equal(
      defaultNames.has(hoodMesh),
      false,
      `Default Secret NPC must strip hood mesh ${hoodMesh}`
    );
  }
  assert.ok(defaultNames.size >= 70, 'Default Secret NPC should retain full body & clothing meshes');

  // Other 3 variants (hat, helmet, hike) MUST NOT strip any original mesh names!
  for (const [file, variant] of [
    ['secretnpchat.js', 'hat'],
    ['secretnpchelmet.js', 'helmet'],
    ['secretnpchike.js', 'hike'],
  ] as const) {
    const raw = await loadAsset(file);
    const rawNames: string[] = [];
    raw.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) rawNames.push(o.name);
    });
    const rig = partitionSecretNpcGroupToRig(raw, variant);
    const riggedNames = new Set<string>();
    rig.root.traverse((o) => {
      if ((o as THREE.Mesh).isMesh) riggedNames.add(o.name);
    });
    for (const name of rawNames) {
      assert.equal(
        riggedNames.has(name),
        true,
        `Secret NPC ${variant} variant must preserve original mesh ${name} untouched`
      );
    }
  }
});

test('Fix #4: Manual Step 0 Cup Selection is always required, allows free pre-pour Swap Cup, and applies -25% tip penalty on mismatch', () => {
  let state = createInitialGameState();
  state = acceptCustomerOrder(state, 'cust-initial-1'); // Maya -> hot-mug
  const mayaOrder = state.customers.find((c) => c.id === 'cust-initial-1')!;
  const mayaRecipe = getRecipeById(mayaOrder.recipeId);

  // Step 0 required even for quick_brew_step
  assert.equal(getNextRecommendedStep(state.currentCup, mayaRecipe, mayaOrder).toolKey, 'cup');
  const blockedQuick = performCupAction(state, 'quick_brew_step');
  assert.equal(blockedQuick.currentCup.selectedVessel, null);
  assert.equal(blockedQuick.currentCup.hasGrounds, false);

  // Pick wrong vessel (iced-takeout instead of hot-mug) -> non-blocking mismatch detected
  let wrongPicked = selectCupVessel(state, 'iced-takeout');
  const mismatch = getCupVesselMismatch(wrongPicked.currentCup, mayaOrder, mayaRecipe);
  assert.equal(mismatch.isMismatch, true);
  assert.equal(mismatch.expectedVessel, 'hot-mug');

  // Free Swap Cup before pouring switches cleanly to hot-mug
  const swapped = swapCupVessel(wrongPicked, 'hot-mug');
  assert.equal(swapped.currentCup.selectedVessel, 'hot-mug');
  assert.equal(getCupVesselMismatch(swapped.currentCup, mayaOrder, mayaRecipe).isMismatch, false);

  // Serving in a mismatched cup succeeds with a -25% presentation tip penalty compared to matching cup
  const buildFinished = (vessel: 'hot-mug' | 'iced-takeout') => ({
    ...state,
    currentCup: {
      selectedVessel: vessel,
      hasGrounds: true,
      isTamped: true,
      hasEspresso: true,
      hasSteepedTea: false,
      hasSteamedMilk: true,
      hasIce: false,
      syrup: 'none' as const,
      createdAt: Date.now() + 10,
    },
  });
  const servedRight = serveCurrentCupToCustomer(buildFinished('hot-mug'), 'cust-initial-1');
  const servedWrong = serveCurrentCupToCustomer(buildFinished('iced-takeout'), 'cust-initial-1');
  assert.equal(servedWrong.cupsServedToday, 1);
  assert.ok(servedWrong.cash < servedRight.cash, 'Wrong cup must deduct presentation tip');
  assert.ok(servedWrong.lastActionFeedback.includes('-25% presentation tip'));
});

test('Fix #6: 3 indoor stores have zero Box3 fixture/wall collisions, Mayon & Favela keep outdoor stalls, and 4 online-only stay online_only', () => {
  const accessCounts = { indoor_store: 0, corner_stall: 0, mobile_van: 0, online_only: 0 };
  for (const theme of Object.values(MARKET_THEMES)) {
    accessCounts[theme.accessType] += 1;
  }
  assert.equal(accessCounts.indoor_store, 3);
  assert.equal(accessCounts.corner_stall, 1);
  assert.equal(accessCounts.mobile_van, 1);
  assert.equal(accessCounts.online_only, 4);

  const rig = new MarketProps3DRig();
  for (const scenery of ['busy_street', 'japanese_tranquility', 'cyberpunk_neon'] as const) {
    const room = rig.buildSceneryForAudit(scenery);
    const audit = auditIndoorMarketFixtureCollisions(room, 0.05);
    assert.ok(audit.checkedFixtures.length >= 3, `${scenery} must audit fridge, aisle, and counter`);
    assert.deepEqual(
      audit.violations,
      [],
      `${scenery} indoor market must have zero fixture/wall collision violations`
    );
  }
  rig.dispose();
});

test('Fix #7: Courier & drone delivery trajectory routes cleanly through front doorway (-1.15, -6.20) with zero wall/furniture collisions', () => {
  const styles = Object.values(MARKET_THEMES).map((t) => t.courierStyle);
  for (const style of styles) {
    const samples = sampleCourierWorldTrajectory(style, 160);
    let sawDoorwayTrigger = false;

    for (const pt of samples) {
      if (pt.doorwayTransitActive) {
        sawDoorwayTrigger = true;
      }
      // Road vehicles (non-drone) MUST remain strictly parked at the street curb (z <= -7.65)!
      if (style !== 'hover_drone') {
        assert.ok(
          pt.vehicleZ <= -7.65,
          `${style} parked vehicle drifted off street curb (vehicleZ=${pt.vehicleZ})`
        );
      }

      // Check dismounted courier / airborne drone position against EVERY solid wall & cafe obstacle
      for (const obs of CAFE_WALL_AND_FURNITURE_OBSTACLES) {
        const inside =
          pt.x >= obs.minX &&
          pt.x <= obs.maxX &&
          pt.z >= obs.minZ &&
          pt.z <= obs.maxZ;
        assert.equal(
          inside,
          false,
          `${style} collided with ${obs.id} at progress=${pt.progress.toFixed(3)} (x=${pt.x.toFixed(2)}, z=${pt.z.toFixed(2)})`
        );
      }
    }

    assert.equal(
      sawDoorwayTrigger,
      true,
      `${style} must pass through front doorway (${CAFE_DOORWAY_POS.x}, ${CAFE_DOORWAY_POS.z}) and trigger doorwayTransitActive`
    );
  }
});

test('Optimization #1: Natural 12-14s delivery pacing with realistic walking speed, hand-off dip, and high-detail 3D courier rigs', () => {
  assert.ok(
    ONLINE_BASE_DELIVERY_SEC >= 12 && ONLINE_BASE_DELIVERY_SEC <= 14,
    `Expected natural 12-14s delivery ETA, got ${ONLINE_BASE_DELIVERY_SEC}s`
  );

  // Verify walking speed during dismount_carry is natural human walking pace (well below old ~9-12 m/s sprint!)
  const scooterSpeed = estimateCourierWalkSpeedMps('standard_scooter', ONLINE_BASE_DELIVERY_SEC);
  assert.ok(
    scooterSpeed.averageMps > 1.0 && scooterSpeed.averageMps < 3.6,
    `Expected natural average courier walk speed, got ${scooterSpeed.averageMps.toFixed(2)} m/s`
  );
  assert.ok(
    scooterSpeed.peakMps < 5.6,
    `Expected bounded peak courier walk speed (<5.6 m/s), got ${scooterSpeed.peakMps.toFixed(2)} m/s`
  );

  // Verify brief deliberate counter set-down dip occurs near end of dismount_carry
  const handOff = resolveDeliveryArrivalState(0.69, 'standard_scooter', 5.0);
  assert.equal(handOff.phase, 'dismount_carry');
  assert.ok(handOff.crateHandOffDip > 0.2, `Expected counter set-down dip > 0.2, got ${handOff.crateHandOffDip}`);

  // Verify upgraded 3D courier character detail (uniform gear, utility belt, scanner, thermal pack, precision helmet, upgraded crate)
  const countMeshes = (obj: THREE.Object3D): number => {
    let n = 0;
    obj.traverse((c) => {
      if ((c as THREE.Mesh).isMesh) n++;
    });
    return n;
  };
  for (const style of ['standard_scooter', 'ridge_moto', 'parisian_bicycle', 'alpine_sled', 'expedition_runner'] as const) {
    const rig = buildPrecisionDeliveryRig(style);
    assert.ok(
      rig.courierRoot.getObjectByName('courier_uniform_details'),
      `${style} courier must include upgraded courier_uniform_details group`
    );
    const courierMeshCount = countMeshes(rig.courierRoot);
    assert.ok(
      courierMeshCount >= 45,
      `${style} upgraded courier character + crate must have >= 45 meshes, got ${courierMeshCount}`
    );
  }
});

test('Optimization #2: Brazilian Favela dancing NPC boombox audio plays full volume outdoors and softly muffled indoors', () => {
  const outdoorMix = resolveFavelaBoomboxAudioMix(true, false, 0.8);
  const indoorMix = resolveFavelaBoomboxAudioMix(false, false, 0.8);
  const mutedMix = resolveFavelaBoomboxAudioMix(true, true, 0.8);

  assert.equal(outdoorMix.active, true);
  assert.ok(outdoorMix.filterCutoffHz >= 12000, 'Outdoor boombox filter must stay wide open');
  assert.ok(outdoorMix.targetGain >= 0.35, 'Outdoor boombox must play at full outdoor gain');

  assert.equal(indoorMix.active, true);
  assert.ok(indoorMix.filterCutoffHz <= 1000, 'Indoor boombox must apply low-pass muffling through cafe glass');
  assert.ok(
    indoorMix.targetGain > 0.08 && indoorMix.targetGain < outdoorMix.targetGain * 0.5,
    'Indoor boombox must be softly muffled yet clearly audible'
  );

  assert.equal(mutedMix.active, false);
  assert.equal(mutedMix.targetGain, 0);
});

test('Optimization #3: Indoor market reach-in fridge marquee sits flush facing +X with zero wall or aisle collision', () => {
  const rig = new MarketProps3DRig();
  for (const scenery of ['busy_street', 'cyberpunk_neon'] as const) {
    const room = rig.buildSceneryForAudit(scenery);
    room.updateMatrixWorld(true);
    const marquee = room.getObjectByName('indoor_fridge_marquee');
    assert.ok(marquee, `${scenery} must contain named indoor_fridge_marquee`);
    const box = new THREE.Box3().setFromObject(marquee!);
    const spanX = box.max.x - box.min.x;
    const spanZ = box.max.z - box.min.z;
    assert.ok(
      spanX < 0.12,
      `${scenery} fridge marquee must sit flush along fridge face (spanX=${spanX.toFixed(3)}m < 0.12m)`
    );
    assert.ok(
      spanZ > 2.0,
      `${scenery} fridge marquee must run lengthwise along Z (spanZ=${spanZ.toFixed(3)}m > 2.0m)`
    );

    const audit = auditIndoorMarketFixtureCollisions(room, 0.05);
    assert.deepEqual(audit.violations, [], `${scenery} fridge & marquee must have zero collision violations`);
  }
  rig.dispose();
});

test('Optimization #4: All 3 indoor market back views feature accurate 3D Klasik Cafe facade synced live to time and weather', () => {
  const track = (t: THREE.Texture) => t;
  for (const kind of ['bodega', 'machiya', 'neomart'] as const) {
    const handle = buildIndoorExteriorStreetDiorama(kind, track);
    assert.ok(
      handle.group.getObjectByName('klasik_3d_hero_facade'),
      `${kind} diorama must include accurate klasik_3d_hero_facade`
    );
    assert.ok(
      handle.group.getObjectByName('klasik_red_convertible'),
      `${kind} diorama must include Klasik Cafe's iconic red convertible visible through the glass`
    );
    const rainMesh = handle.group.getObjectByName('exterior_rain_curtain');
    assert.ok(rainMesh, `${kind} diorama must include exterior_rain_curtain`);

    // Sync morning (clear), night (stars visible), and rainy-night (rain curtain visible)
    handle.updateAtmosphere(1.0, 'morning', false, 0);
    assert.equal(rainMesh!.visible, false, `${kind} rain curtain must stay hidden in morning weather`);

    handle.updateAtmosphere(2.0, 'night', true, 0);
    const stars = handle.group.getObjectByName('exterior_sky_stars') as THREE.Points | undefined;
    assert.ok(stars && (stars.material as THREE.PointsMaterial).opacity > 0.5, `${kind} stars should glow at night`);

    handle.updateAtmosphere(3.0, 'rainy-night', true, 1);
    assert.equal(rainMesh!.visible, true, `${kind} rain curtain must activate during rainy-night weather`);
  }
});
