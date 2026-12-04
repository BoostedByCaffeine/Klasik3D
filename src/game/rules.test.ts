import test from 'node:test';
import assert from 'node:assert/strict';
import {
  RECIPES,
  INITIAL_UPGRADES,
  INITIAL_EQUIPMENT_SKINS,
  INITIAL_CUSTOMER_SKIN_PACKS,
  INITIAL_LOGIN_REWARDS,
  GOLDEN_MACHINE_GROSS_THRESHOLD,
  createInitialGameState,
  createEmptyCup,
  getRecipeById,
  getDailyOrderQuota,
  evaluateDrinkMatch,
  validateDrinkForServe,
  getStepDurationMs,
  calculateDrinkPayout,
  performCupAction,
  selectCupVessel,
  serveCurrentCupToCustomer,
  purchaseUpgrade,
  claimLoginReward,
  reachGoldenMachineMilestone,
  unlockOrEquipEquipmentSkin,
  exportSaveJson,
  importSaveJson,
  spawnCustomerOrder,
  stripKeyboardShortcutsForApk,
  MIATA_BAY,
  LOUNGE_TABLE_LAYOUT,
  LOUNGE_SEAT_COORDS,
  isClearOfMiataBay,
  normalizeGraphicsQuality,
  STORAGE_GFX_KEY,
  isStepLockActive,
  createActiveStepLock,
  getOrderVesselType,
  isColdOrIcedOrder,
  isRainyWeather,
  isNightWeather,
  normalizeWeatherMode,
  MIN_ARRIVAL_GAP_SEC,
  rollOrderTimeLimitSec,
  rollMoodDurationSec,
  computeSpeedTipBonus,
  computeMoodTipBonus,
  getMoodTier,
  acceptCustomerOrder,
  markCustomerAtCounter,
  advanceSimulationTick,
  CAFE_CATS,
  LILO_REQUIRED_CAT_IDS,
  ALL_CAFE_CAT_IDS,
  getCafeCatSpec,
  purchaseOrEquipCafeCat,
  syncCatUnlocks,
  unlockAllEverythingCheat,
  DAILY_REALTIME_CUP_QUOTA,
  DAILY_QUOTA_COMPLETION_BONUS,
  DELIVERY_PARTNER_BONUS,
  DELIVERY_RIDER_MIN_REGULAR_COOLDOWN,
  MAX_ACTIVE_DELIVERY_RIDERS,
  computeDeliveryRiderProbability,
  PASTRY_CATALOG,
  cycleGraphicsQuality,
  resolveDeviceTimeOfDay,
  resolveCompositeWeather,
  applyWeatherPreferences,
  syncDailyQuotaForDate,
  canClaimLoginReward,
  getLocalDateKey,
  getTimeUntilMidnightLabel,
  formatLocalClock,
  preparePastry,
  returnPreparedPastry,
  isOrderReadyToServe,
  spawnDeliveryRiderOrder,
  getVisibleShopCats,
  SECRET_CAFE_CAT_IDS,
  purchaseCatCosmetic,
  equipCatCosmetic,
  SCENERY_CATALOG,
  PATRON_OUTFIT_CATALOG,
  SECRET_NPC_NAMES,
  SECRET_NPC_COOLDOWN_SEC,
  SECRET_NPC_PATIENCE_DRAIN_MULT,
  SECRET_NPC_TIP_MULTIPLIER,
  isSnowAllowedForScenery,
  isAlwaysWinterScenery,
  clampRainPreferenceForScenery,
  resolveClimateState,
  syncSceneryMilestones,
  purchaseOrEquipScenery,
  purchasePatronOutfit,
  setPatronOutfitAutoMatch,
  setPatronOutfitMode,
  equipManualPatronOutfit,
  toggleCustomPatronOutfit,
  resolvePatronOutfitForSpawn,
  resolveActivePatronOutfit,
  SCENERY_TO_OUTFIT_MAP,
  getSceneryDrinkTempBias,
  canStartOrderPrep,
  canServePreparedItem,
  resolveCustomerFaceExpression,
  resolveSecretNpcAppearance,
  resolveSecretNpcModelVariant,
  canSpawnSecretNpc,
  advanceSecretNpcNameIdx,
  ALL_SCENERY_IDS,
  ALL_PATRON_OUTFIT_IDS,
  getScenerySpec,
} from './rules';
import {
  FAVELA_DANCER_WALK_START_X,
  FAVELA_DANCER_WALK_END_X,
  FAVELA_DANCER_PHASE_DURATIONS,
} from './brazilianLRLRLRLRDance';
import {
  buildSecretNpcAssetRig,
  updateSecretNpcAssetPose,
} from './secretNpc3d';
import {
  CAT_COSMETICS_CATALOG,
  BASE_CAT_COSMETIC_IDS,
  CAT_FIT_PROFILES,
  CAT_COSMETIC_CLEARANCE,
  DEFAULT_CAT_RIG_DIMENSIONS,
  sampleCatTorsoOuterPoint,
  sampleCatDorsalSplinePoints,
  getCatFitProfile,
  checkDinoCostumeUnlock,
  getEffectiveVisibleLoadout,
  BERET_REVENUE_MILESTONE,
  MONOCLE_REVENUE_MILESTONE,
  isCatCosmeticVisibleInShop,
  getCatCosmeticSpec,
} from './catCosmeticsData';
import {
  CURATED_RADIO_STATIONS,
  filterVerifiedRadioStations,
  resolveStationMirrorUrls,
  cleanAudioFileName,
  isAllowedRadioCountry,
  parseCapturedTabTitle,
} from './audio/MusicPlayerController';
import {
  DEFAULT_SIDEWALK_BOUNDS,
  EVEREST_FAR_TRAIL_BOUNDS,
  getSidewalkObstacles,
  computeAvoidedSidewalkZ,
} from './sidewalkAvoidance';
import {
  PEDESTRIAN_CORNER_BOUND,
  ROAD_ELEVATION_LAYERS,
  TRAFFIC_MIN_LANE_SPACING,
  TRAFFIC_X_BOUND,
  T_JUNCTION_BUILDING_FRONT_X,
  T_JUNCTION_FAR_SIDEWALK_WIDTH,
  T_JUNCTION_OUTER_EDGE,
  computeLeashTransform,
  computeFavelaHouseFloorY,
  easeInOutCubic,
  evaluateAerialTurnPath,
  evaluateCornerTurnPath,
  getEiffelRoadPose,
  getFavelaHillHeight,
  getJunctionTurnOutZSign,
  getOutdoorLodBudgets,
  getSceneryOutdoorBehaviors,
  getSceneryRoadTopology,
  getSceneryStreetlightSpec,
  hasCornerTurnCurbClearance,
  hasStreetTrafficScenery,
  interpolateAlleyStepY,
  isUrbanStreetScenery,
  stepTwoLaneTraffic,
} from './outdoorLod';
import { resolveSecretNpcHairVisibility } from './secretNpc3d';
import { resolveOutdoorVantageForScenery } from './OutdoorOverlookController';
import {
  COASTAL_SIERRA,
  HIMALAYAN_HORN,
  MAYON_FOOTHILLS,
  SWISS_ALPINE,
  createMountainRangeRibbon,
  createMountainRibbonMesh,
  createRidgedPeakGeometry,
  createSharedMountainMaterial,
} from './sceneries/mountainRanges';
import * as THREE from 'three';
import { createArticulatedOutdoorNpc, createKyotoCyclist } from './outdoorNpcRig';
import {
  DOORWAY_CLOSED_RECYCLE_THRESHOLD,
  DOORWAY_OPEN_PASS_THRESHOLD,
  evaluateDoorwayEntryStep,
  evaluateDoorwayExitStep,
  isPedestrianOffscreenForDoorwayExit,
} from './doorwayTraffic';
import {
  createCleanCyberHighwayOverlay,
  createCyberHoverCar,
} from './sceneries/cyberpunkAssets';
import { batchStaticMeshesByMaterial } from './sceneries/sceneryTypes';

test('evaluateDrinkMatch scores perfect 100% for matching coffee and artisanal tea recipes', () => {
  const recipe = getRecipeById('vanilla-oat-latte');
  const cup = {
    hasGrounds: true,
    isTamped: true,
    hasEspresso: true,
    hasSteepedTea: false,
    hasSteamedMilk: true,
    hasIce: false,
    syrup: 'vanilla' as const,
  };
  const result = evaluateDrinkMatch(cup, recipe);
  assert.equal(result.accuracy, 100);
  assert.equal(result.isPerfect, true);
  assert.equal(result.notes.length, 0);

  // Test Artisanal Tea & Cold Drink evaluation
  const teaRecipe = getRecipeById('london-fog-tea-latte');
  const teaCup = {
    hasGrounds: false,
    isTamped: false,
    hasEspresso: false,
    hasSteepedTea: true,
    hasSteamedMilk: true,
    hasIce: false,
    syrup: 'vanilla' as const,
  };
  const teaResult = evaluateDrinkMatch(teaCup, teaRecipe);
  assert.equal(teaResult.accuracy, 100);
  assert.equal(teaResult.isPerfect, true);
});

test('getDailyOrderQuota returns the unified 35-cup daily real-time owner quota', () => {
  assert.equal(DAILY_REALTIME_CUP_QUOTA, 35);
  assert.equal(DAILY_QUOTA_COMPLETION_BONUS, 120);
  assert.equal(getDailyOrderQuota(1), 35);
  assert.equal(getDailyOrderQuota(2), 35);
  assert.equal(getDailyOrderQuota(5), 35);
});

test('performCupAction enforces strict sequential step order and blocks premature serve cash exploit', () => {
  let state = createInitialGameState();
  state = acceptCustomerOrder(state, 'cust-initial-1');
  const initialCash = state.cash;

  // 1. Attempting to serve without picking a cup MUST be blocked with $0 cash awarded and auto-jump to Station 3!
  state = serveCurrentCupToCustomer(state);
  assert.equal(state.cash, initialCash);
  assert.equal(state.cupsServedToday, 0);
  assert.equal(state.activeStation, 3);
  assert.ok(state.lastActionFeedback.includes('Pick a cup'));

  // Step 0: Pick matching Ceramic Mug; serving an empty mug is still blocked with Drink incomplete!
  state = selectCupVessel(state, 'hot-mug');
  assert.equal(state.activeStation, 4);
  state = serveCurrentCupToCustomer(state);
  assert.equal(state.cash, initialCash);
  assert.equal(state.cupsServedToday, 0);
  assert.ok(state.lastActionFeedback.includes('Drink incomplete!'));

  // 2. Attempting to Tamp or Pull Espresso before Grinding MUST be locked!
  state = performCupAction(state, 'tamp');
  assert.equal(state.currentCup.isTamped, false);
  state = performCupAction(state, 'pull_espresso');
  assert.equal(state.currentCup.hasEspresso, false);

  // 3. Valid sequential steps via quick_brew_step (7-station layout: 3=Cups, 4=Espresso, 5=Tea&Milk, 6=Serve)
  state = performCupAction(state, 'quick_brew_step'); // grind
  assert.equal(state.currentCup.hasGrounds, true);
  assert.equal(state.activeStation, 4);

  state = performCupAction(state, 'quick_brew_step'); // tamp
  assert.equal(state.currentCup.isTamped, true);

  state = performCupAction(state, 'quick_brew_step'); // pull espresso -> stays at Station 4 until milk step
  assert.equal(state.currentCup.hasEspresso, true);

  state = performCupAction(state, 'quick_brew_step'); // steam milk at Station 5
  assert.equal(state.currentCup.hasSteamedMilk, true);
  assert.equal(state.activeStation, 5);

  state = performCupAction(state, 'quick_brew_step'); // serve drink -> auto-syncs to Station 6
  assert.equal(state.cupsServedToday, 1);
  assert.equal(state.activeStation, 6);
  assert.ok(state.cash > initialCash);
  assert.deepEqual(state.currentCup, createEmptyCup());
});

test('validateDrinkForServe and serveCurrentCupToCustomer penalize wrong ingredients with customer complaint, $0 tip, and -8% Vibe', () => {
  let state = createInitialGameState();
  state = acceptCustomerOrder(state, 'cust-initial-1');
  const initialCash = state.cash;
  const initialSatisfaction = state.satisfactionScore;

  // Maya ordered a hot Garage Velvet Latte (no syrup, no ice). Add all base steps + unrequested Chocolate syrup!
  state.currentCup = {
    selectedVessel: 'hot-mug',
    hasGrounds: true,
    isTamped: true,
    hasEspresso: true,
    hasSteepedTea: false,
    hasSteamedMilk: true,
    hasIce: false,
    syrup: 'chocolate',
    createdAt: Date.now() + 10,
  };

  const validation = validateDrinkForServe(
    state.currentCup,
    getRecipeById('velvet-latte'),
    state.customers[0]
  );
  assert.equal(validation.isComplete, true);
  assert.equal(validation.hasWrongIngredient, true);

  // Forcing Serve with a wrong ingredient causes customer complaint, $0 payout, and -8% satisfaction
  state = serveCurrentCupToCustomer(state);
  assert.equal(state.cash, initialCash);
  assert.equal(state.cupsServedToday, 0);
  assert.equal(state.satisfactionScore, initialSatisfaction - 8);
  assert.ok(state.lastActionFeedback.includes("Wait—I didn't ask for"));
});

test('getStepDurationMs scales barista step durations with purchased equipment upgrades', () => {
  let state = createInitialGameState();
  assert.equal(getStepDurationMs(state, 'grind'), 1800);
  assert.equal(getStepDurationMs(state, 'tamp'), 1200);
  assert.equal(getStepDurationMs(state, 'pull_espresso'), 2600);
  assert.equal(getStepDurationMs(state, 'steam_milk'), 2200);
  assert.equal(getStepDurationMs(state, 'steep_tea'), 2200);

  state.cash = 500;
  state = purchaseUpgrade(state, 'precision-burr-grinder');
  state = purchaseUpgrade(state, 'dual-pid-boiler');
  state = purchaseUpgrade(state, 'kyoto-glass-tea-siphon');

  assert.ok(getStepDurationMs(state, 'grind') < 1800);
  assert.ok(getStepDurationMs(state, 'tamp') < 1200);
  assert.ok(getStepDurationMs(state, 'pull_espresso') < 2600);
  assert.ok(getStepDurationMs(state, 'steam_milk') < 2200);
  assert.ok(getStepDurationMs(state, 'steep_tea') < 2200);
});

test('performCupAction steep_tea brews Artisanal Tea & Cold Refreshers step-by-step', () => {
  let state = createInitialGameState();
  // Accept & Pin Customer 3 (Sora - ordering Earl Grey Vanilla London Fog)
  state = acceptCustomerOrder(state, 'cust-initial-3');
  state.pinnedOrderId = 'cust-initial-3';
  state = selectCupVessel(state, 'hot-mug');

  state = performCupAction(state, 'quick_brew_step'); // steep_tea at Station 5
  assert.equal(state.currentCup.hasSteepedTea, true);
  assert.equal(state.activeStation, 5);

  state = performCupAction(state, 'quick_brew_step'); // add vanilla syrup
  assert.equal(state.currentCup.syrup, 'vanilla');

  state = performCupAction(state, 'quick_brew_step'); // steam milk
  assert.equal(state.currentCup.hasSteamedMilk, true);

  const cashBefore = state.cash;
  state = performCupAction(state, 'quick_brew_step'); // serve drink
  assert.ok(state.cash > cashBefore);
});

test('Golden Espresso Machine requires 50k gross income (rebalanced from 150k) and doubles (2x) all drink sale income once equipped', () => {
  assert.equal(GOLDEN_MACHINE_GROSS_THRESHOLD, 50000);
  let state = createInitialGameState();
  const recipe = getRecipeById('velvet-latte');

  const normalPayout = calculateDrinkPayout(state, recipe, 100, 100, 2);
  assert.equal(normalPayout.multiplier, 1);

  // Cannot equip before reaching $50,000 gross income
  state.lifetimeGrossIncome = 42000;
  state = unlockOrEquipEquipmentSkin(state, 'golden-espresso-machine');
  assert.notEqual(state.equippedMachineSkin, 'golden-espresso-machine');

  // Reach $50,000 gross income milestone -> unlocks Golden Espresso, Gold Chain, and secret cat Tisay!
  state = reachGoldenMachineMilestone(state);
  assert.ok(state.lifetimeGrossIncome >= 50000);
  assert.equal(state.equippedMachineSkin, 'golden-espresso-machine');
  assert.equal(state.goldenEspressoUnlocked, true);
  assert.ok(state.unlockedCats.includes('tisay'));
  assert.ok(state.secretCatsUnlocked.includes('tisay'));
  assert.ok(state.unlockedCosmetics.includes('gold_chain'));

  const goldenPayout = calculateDrinkPayout(state, recipe, 100, 100, 2);
  assert.equal(goldenPayout.multiplier, 2);
  assert.equal(goldenPayout.totalPayout, normalPayout.totalPayout * 2);
});

test('claimLoginReward enforces strict once-per-24h real-calendar claiming and advances streak on consecutive local days', () => {
  let state = createInitialGameState();
  const initialCash = state.cash;
  const day1 = new Date(2026, 4, 10, 10, 0, 0);
  const sameDayLater = new Date(2026, 4, 10, 22, 30, 0);
  const day2 = new Date(2026, 4, 11, 8, 15, 0);

  assert.equal(canClaimLoginReward(state, day1), true);
  state = claimLoginReward(state, 1, day1);
  assert.ok(state.cash > initialCash);
  assert.equal(state.dailyLogin.lastClaimDateKey, getLocalDateKey(day1));
  assert.equal(state.dailyLogin.claimedToday, true);
  assert.equal(canClaimLoginReward(state, sameDayLater), false);

  // Attempting a second claim on the same real calendar day MUST be blocked!
  const cashAfterDay1 = state.cash;
  const blockedSameDay = claimLoginReward(state, 2, sameDayLater);
  assert.equal(blockedSameDay.cash, cashAfterDay1);
  assert.ok(blockedSameDay.lastActionFeedback.includes('Already claimed'));

  // Next local calendar day allows Day 2 claim (unlocks tokyo-streetwear + $200)
  assert.equal(canClaimLoginReward(state, day2), true);
  const day2State = claimLoginReward(state, 2, day2);
  assert.equal(day2State.cash, cashAfterDay1 + 200);
  const pack = day2State.customerSkinPacks.find((p) => p.id === 'tokyo-streetwear');
  assert.equal(pack?.unlocked, true);
});

test('catalog contains 50+ unique recipes, upgrades, equipment skins, customer packs, login rewards, and decor options', () => {
  const decorCount = 5 + 6 + 5 + 2; // counterWood (5) + mugColor (6) + neonSignColor (5) + plantDensity (2) = 18
  const totalUniqueItems =
    RECIPES.length +
    INITIAL_UPGRADES.length +
    INITIAL_EQUIPMENT_SKINS.length +
    INITIAL_CUSTOMER_SKIN_PACKS.length +
    INITIAL_LOGIN_REWARDS.length +
    decorCount;
  assert.ok(totalUniqueItems >= 55, `Expected 55+ items, got ${totalUniqueItems}`);
});

test('serveCurrentCupToCustomer seats the served customer at a Garage Garden table and awards +$120 daily quota bonus on 35th cup', () => {
  let state = createInitialGameState();
  state = acceptCustomerOrder(state, 'cust-initial-1');
  state.cupsServedToday = state.dailyOrderQuota - 1;
  state.currentCup = {
    selectedVessel: 'hot-mug',
    hasGrounds: true,
    isTamped: true,
    hasEspresso: true,
    hasSteepedTea: false,
    hasSteamedMilk: true,
    hasIce: false,
    syrup: 'none',
    createdAt: Date.now() + 10,
  };
  const prevCash = state.cash;
  const nextState = serveCurrentCupToCustomer(state);
  const seatedCustomers = nextState.customers.filter((c) => c.state === 'seated');
  assert.equal(seatedCustomers.length, 1);
  assert.equal(seatedCustomers[0].seatIndex, 0);
  assert.equal(nextState.quotaBonusAwarded, true);
  assert.ok(nextState.cash >= prevCash + DAILY_QUOTA_COMPLETION_BONUS);
});

test('spawnCustomerOrder generates natural dialogue, custom add-on badges, and social behavior including car_selfie', () => {
  const order = spawnCustomerOrder(2, 3);
  assert.ok(order.dialogueLine.length > 10);
  assert.ok(order.customAddons.length >= 1);
  assert.ok(order.customBonusTip >= 2);
  assert.ok(
    ['selfie', 'chatting', 'laptop', 'relaxing', 'car_selfie'].includes(order.socialBehavior)
  );
});

test('purchaseUpgrade deducts cash and marks upgrade as purchased', () => {
  let state = createInitialGameState();
  state.cash = 100;
  const nextState = purchaseUpgrade(state, 'precision-burr-grinder');
  const upg = nextState.upgrades.find((u) => u.id === 'precision-burr-grinder');
  assert.equal(upg?.purchased, true);
  assert.equal(nextState.cash, 65);
});

test('exportSaveJson and importSaveJson round-trip game state, realismMode, 50k Golden Machine qualification, and equipped skins accurately', () => {
  let state = createInitialGameState();
  state.day = 4;
  state.cash = 148;
  state.realismMode = true;
  state.lifetimeGrossIncome = 55000;
  state.goldenEspressoUnlocked = true;
  state.activeShiftSeconds = 1850;
  state.equippedMachineSkin = 'golden-espresso-machine';
  state.dailyOrderQuota = 45;
  state.decor.counterWood = 'white-oak';
  const json = exportSaveJson(state);
  const restored = importSaveJson(json);
  assert.ok(restored);
  assert.equal(restored.day, 4);
  assert.equal(restored.cash, 148);
  assert.equal(restored.realismMode, true);
  assert.equal(restored.lifetimeGrossIncome, 55000);
  assert.equal(restored.goldenEspressoUnlocked, true);
  assert.equal(restored.activeShiftSeconds, 1850);
  assert.equal(restored.equippedMachineSkin, 'golden-espresso-machine');
  assert.equal(restored.dailyOrderQuota, 45);
  assert.equal(restored.decor.counterWood, 'white-oak');

  // Verify Golden Machine cannot be equipped via save import if gross income < $50,000 and not unlocked
  state.lifetimeGrossIncome = 35000;
  state.goldenEspressoUnlocked = false;
  const underQualifiedRestored = importSaveJson(exportSaveJson(state));
  assert.ok(underQualifiedRestored);
  assert.equal(underQualifiedRestored.equippedMachineSkin, 'classic-steel');
});

import { computeGranularWeatherParams } from './sound';
import {
  resolveRuntimeVersionFromHints,
  resolveShouldShowLandscapeCue,
} from '../pwa/pwaManager';
import { buildNativePhoneSpotifyLinks } from './spotifyManager';

test('computeGranularWeatherParams generates rhythmic roof raindrops for rainy mode and distant birds/wind chimes for sunny modes', () => {
  // Rainy mode: rhythmic roof raindrops across all steps
  for (let i = 0; i < 8; i++) {
    const p = computeGranularWeatherParams('rainy', i);
    assert.ok(['roof_raindrop', 'skylight_patter', 'gutter_drip'].includes(p.grainType));
    assert.ok(p.carrierFreqHz >= 300 && p.carrierFreqHz <= 1600);
    assert.ok(p.durationSec >= 0.02 && p.durationSec <= 0.12);
    assert.ok(p.pan >= -1 && p.pan <= 1);
  }

  // Sunny (morning & golden) modes: alternates distant bird chirps and pentatonic wind chimes
  const morningBird = computeGranularWeatherParams('morning', 0);
  const morningChime = computeGranularWeatherParams('morning', 1);
  assert.equal(morningBird.grainType, 'distant_bird');
  assert.equal(morningChime.grainType, 'wind_chime');
  assert.ok(morningBird.carrierFreqHz > 2000);

  const goldenChime = computeGranularWeatherParams('golden', 2);
  const goldenBird = computeGranularWeatherParams('golden', 3);
  assert.equal(goldenChime.grainType, 'wind_chime');
  assert.equal(goldenBird.grainType, 'distant_bird');
});

test('resolveRuntimeVersionFromHints distinguishes web, pwa, and apk runtime versions accurately', () => {
  assert.equal(
    resolveRuntimeVersionFromHints({
      queryPlatform: null,
      envPlatform: undefined,
      protocol: 'https:',
      userAgent: 'Mozilla/5.0 Chrome/125.0',
      isStandaloneDisplay: false,
      isCapacitorNative: false,
    }),
    'web'
  );

  assert.equal(
    resolveRuntimeVersionFromHints({
      queryPlatform: null,
      envPlatform: undefined,
      protocol: 'https:',
      userAgent: 'Mozilla/5.0 Chrome/125.0',
      isStandaloneDisplay: true,
      isCapacitorNative: false,
    }),
    'pwa'
  );

  assert.equal(
    resolveRuntimeVersionFromHints({
      queryPlatform: null,
      envPlatform: 'apk',
      protocol: 'https:',
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8 Build/UQ1A; wv)',
      isStandaloneDisplay: false,
      isCapacitorNative: true,
    }),
    'apk'
  );

  assert.equal(
    resolveRuntimeVersionFromHints({
      queryPlatform: 'apk',
      envPlatform: undefined,
      protocol: 'http:',
      userAgent: 'Mozilla/5.0',
      isStandaloneDisplay: false,
      isCapacitorNative: false,
    }),
    'apk'
  );
});

test('buildNativePhoneSpotifyLinks generates native spotify: URI and Android intent:// fallback for APK Spotify redirect', () => {
  const links = buildNativePhoneSpotifyLinks('spotify:playlist:37i9dQZF1DX4WYpdgoIcn6');
  assert.equal(links.spotifyDeepLink, 'spotify:playlist:37i9dQZF1DX4WYpdgoIcn6');
  assert.ok(
    links.androidIntentUrl.startsWith(
      'intent://playlist/37i9dQZF1DX4WYpdgoIcn6#Intent;scheme=spotify;package=com.spotify.music;'
    )
  );
  assert.equal(links.webFallbackUrl, 'https://open.spotify.com/playlist/37i9dQZF1DX4WYpdgoIcn6');
});

import {
  BARISTA_VIBRATION_PATTERNS,
  BaristaHapticEvent,
  getHapticPatternForTool,
  shouldTriggerApkVibration,
  triggerBaristaHaptic,
  triggerChampyPurrHaptic,
} from './haptics';

test('Android APK Vibration API gating and barista tool haptic patterns are valid', () => {
  assert.equal(shouldTriggerApkVibration('apk', true), true);
  assert.equal(shouldTriggerApkVibration('apk', false), false);
  assert.equal(shouldTriggerApkVibration('web', true), false);
  assert.equal(shouldTriggerApkVibration('pwa', true), false);

  const events: BaristaHapticEvent[] = [
    'grind',
    'tamp',
    'pull_espresso',
    'steep_tea',
    'steam_milk',
    'add_ice',
    'add_syrup',
    'whisk_matcha',
    'rinse_cup',
    'serve_success',
    'blocked_or_error',
  ];

  for (const evt of events) {
    const pattern = getHapticPatternForTool(evt);
    assert.ok(Array.isArray(pattern) && pattern.length >= 3);
    for (const ms of pattern) {
      assert.ok(ms > 0 && ms <= 100);
    }
    assert.deepEqual(pattern, BARISTA_VIBRATION_PATTERNS[evt]);
  }
});

test('triggerBaristaHaptic dispatches navigator.vibrate only in Android APK runtime', () => {
  const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const calls: Array<number | number[]> = [];

  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      vibrate: (pattern: number | number[]) => {
        calls.push(pattern);
        return true;
      },
    },
  });

  try {
    assert.equal(triggerBaristaHaptic('grind', 'web'), false);
    assert.equal(triggerBaristaHaptic('serve_success', 'pwa'), false);
    assert.equal(calls.length, 0);

    assert.equal(triggerBaristaHaptic('grind', 'apk'), true);
    assert.equal(triggerBaristaHaptic('serve_success', 'apk'), true);
    assert.equal(triggerBaristaHaptic('blocked_or_error', 'apk'), true);
    assert.equal(calls.length, 3);
    assert.deepEqual(calls[0], BARISTA_VIBRATION_PATTERNS.grind);
    assert.deepEqual(calls[1], BARISTA_VIBRATION_PATTERNS.serve_success);
    assert.deepEqual(calls[2], BARISTA_VIBRATION_PATTERNS.blocked_or_error);
  } finally {
    if (originalDescriptor) {
      Object.defineProperty(globalThis, 'navigator', originalDescriptor);
    }
  }
});

test('stripKeyboardShortcutsForApk removes bracketed keyboard hints only for Android APK version', () => {
  const sample = 'Stainless Rinse Sink [Key R] — Click to Dump & Rinse Cup [R]';
  assert.equal(stripKeyboardShortcutsForApk(sample, false), sample);
  assert.equal(
    stripKeyboardShortcutsForApk(sample, true),
    'Stainless Rinse Sink — Click to Dump & Rinse Cup'
  );
});

test('Phase 3: graphicsQuality defaults to low on fresh startup and supports calibrated 3-tier LOW -> MEDIUM -> MAX cycle', () => {
  const initial = createInitialGameState();
  assert.equal(initial.graphicsQuality, 'low');
  assert.equal(STORAGE_GFX_KEY, 'klasik3d_gfx_quality_v2');
  assert.equal(normalizeGraphicsQuality(undefined), 'low');
  assert.equal(normalizeGraphicsQuality('medium'), 'medium');
  assert.equal(normalizeGraphicsQuality('low'), 'low');
  assert.equal(normalizeGraphicsQuality('max'), 'max');
  assert.equal(normalizeGraphicsQuality('unknown'), 'low');
  assert.equal(cycleGraphicsQuality('low'), 'medium');
  assert.equal(cycleGraphicsQuality('medium'), 'max');
  assert.equal(cycleGraphicsQuality('max'), 'low');
});

test('Phase 2: resolveShouldShowLandscapeCue gates the 1s landscape indicator to mobile/PWA/APK only', () => {
  // Desktop mouse/keyboard browser -> skip
  assert.equal(
    resolveShouldShowLandscapeCue({
      appVersion: 'web',
      isCapacitorNative: false,
      isStandaloneDisplay: false,
      userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Chrome/126.0',
      hasCoarsePointer: false,
      maxTouchPoints: 0,
    }),
    false
  );

  // Android Capacitor APK -> show
  assert.equal(
    resolveShouldShowLandscapeCue({
      appVersion: 'apk',
      isCapacitorNative: true,
      isStandaloneDisplay: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8; wv)',
      hasCoarsePointer: true,
      maxTouchPoints: 5,
    }),
    true
  );

  // Mobile standalone PWA -> show
  assert.equal(
    resolveShouldShowLandscapeCue({
      appVersion: 'pwa',
      isCapacitorNative: false,
      isStandaloneDisplay: true,
      userAgent: 'Mozilla/5.0 (Linux; Android 14; Mobile) Chrome/126.0',
      hasCoarsePointer: true,
      maxTouchPoints: 5,
    }),
    true
  );

  // Explicit query override for deterministic QA
  assert.equal(
    resolveShouldShowLandscapeCue({
      queryForceCue: '1',
      appVersion: 'web',
      userAgent: 'Mozilla/5.0 (X11; Linux x86_64) Chrome/126.0',
      hasCoarsePointer: false,
      maxTouchPoints: 0,
    }),
    true
  );
  assert.equal(
    resolveShouldShowLandscapeCue({
      queryForceCue: '0',
      appVersion: 'apk',
      isCapacitorNative: true,
    }),
    false
  );
});

test('Phase 6: every Garage-Garden lounge table and chair is strictly clear of the 1990 Miata MX-5 showroom bay', () => {
  assert.ok(LOUNGE_TABLE_LAYOUT.length >= 4);
  assert.ok(LOUNGE_SEAT_COORDS.length >= 6);

  for (const table of LOUNGE_TABLE_LAYOUT) {
    assert.ok(
      isClearOfMiataBay(table.x, table.z, table.radius),
      `Table ${table.id} at (${table.x}, ${table.z}) overlaps MIATA_BAY`
    );
    const distToMiata = Math.hypot(table.x - MIATA_BAY.centerX, table.z - MIATA_BAY.centerZ);
    assert.ok(
      distToMiata >= 2.8,
      `Table ${table.id} is too close to MIATA_BAY (${distToMiata.toFixed(2)}m)`
    );
    assert.ok(table.x >= -0.35, `Table ${table.id} x=${table.x} crosses into Miata showroom zone`);
  }

  for (const [idx, seat] of LOUNGE_SEAT_COORDS.entries()) {
    const distToMiata = Math.hypot(seat.x - MIATA_BAY.centerX, seat.z - MIATA_BAY.centerZ);
    assert.ok(
      distToMiata >= 2.4,
      `Seat ${idx} at (${seat.x}, ${seat.z}) is too close to MIATA_BAY (${distToMiata.toFixed(2)}m)`
    );
  }
});

test('Phase 2 Anti-Exploit: authoritative single-flight step lock blocks rapid-tap shortcuts & serves until duration expires', () => {
  let state = createInitialGameState();
  state = acceptCustomerOrder(state, 'cust-initial-1');
  state = selectCupVessel(state, 'hot-mug');
  const t0 = 10_000;

  // Create an active lock for 'grind' (1800ms on starter equipment)
  const grindMs = getStepDurationMs(state, 'grind');
  assert.equal(grindMs, 1800);
  const lock = createActiveStepLock(state, 'grind', 2, 'Grinding...', t0);
  assert.equal(isStepLockActive(lock, t0), true);
  assert.equal(isStepLockActive(lock, t0 + 500), true);
  assert.equal(isStepLockActive(lock, t0 + grindMs - 1), true);
  assert.equal(isStepLockActive(lock, t0 + grindMs), false);

  // Attach active lock to state -> rapid-tap quick_brew_step, tamp, pull_espresso, and serve MUST be rejected!
  state = { ...state, activeStepLock: lock };
  const spamQuick = performCupAction(state, 'quick_brew_step', undefined, t0 + 200);
  assert.equal(spamQuick.currentCup.hasGrounds, false);
  assert.equal(spamQuick.currentCup.isTamped, false);

  const spamGrind = performCupAction(state, 'grind', undefined, t0 + 350);
  assert.equal(spamGrind.currentCup.hasGrounds, false);

  // Even if cup were full, serving while locked MUST be rejected!
  const readyLocked = {
    ...state,
    currentCup: {
      selectedVessel: 'hot-mug' as const,
      hasGrounds: true,
      isTamped: true,
      hasEspresso: true,
      hasSteepedTea: false,
      hasSteamedMilk: true,
      hasIce: false,
      syrup: 'none' as const,
      createdAt: t0 + 50,
    },
  };
  const spamServe = serveCurrentCupToCustomer(readyLocked, undefined, t0 + 400);
  assert.equal(spamServe.cupsServedToday, 0);
  assert.equal(spamServe.cash, state.cash);

  // Once lock expires (nowMs >= endsAtMs), performCupAction succeeds normally!
  const unlocked = performCupAction(state, 'grind', undefined, t0 + grindMs);
  assert.equal(unlocked.currentCup.hasGrounds, true);
  assert.equal(unlocked.activeStepLock, null);
});

test('Phase 2 Anti-Exploit: fully upgraded equipment durations always remain strictly positive (>= 380ms)', () => {
  let state = createInitialGameState();
  state.cash = 10000;
  for (const upg of INITIAL_UPGRADES) {
    state = purchaseUpgrade(state, upg.id);
  }
  const actions: Array<'grind' | 'tamp' | 'pull_espresso' | 'steep_tea' | 'steam_milk' | 'add_ice' | 'add_syrup' | 'rinse_cup' | 'serve_drink'> = [
    'grind',
    'tamp',
    'pull_espresso',
    'steep_tea',
    'steam_milk',
    'add_ice',
    'add_syrup',
    'rinse_cup',
    'serve_drink',
  ];
  for (const act of actions) {
    const dur = getStepDurationMs(state, act);
    assert.ok(dur >= 380, `Action ${act} duration ${dur}ms fell below minimum realistic floor`);
  }
});

test('Phase 2: getOrderVesselType selects all 4 authentic vessels (hot-mug, iced-glass, hot-takeout, iced-takeout)', () => {
  const initial = createInitialGameState();
  // Maya: Hot Velvet Latte (dine-in) -> hot-mug
  assert.equal(getOrderVesselType(initial.customers[0]), 'hot-mug');
  assert.equal(isColdOrIcedOrder(initial.customers[0]), false);

  // Kenji: Iced Caramel Macchiato (takeout) -> iced-takeout
  assert.equal(getOrderVesselType(initial.customers[1]), 'iced-takeout');
  assert.equal(isColdOrIcedOrder(initial.customers[1]), true);

  // Iced Dine-In -> iced-glass
  assert.equal(
    getOrderVesselType({
      ...initial.customers[0],
      recipeId: 'iced-caramel-macchiato',
      orderType: 'dine-in',
      customNeedsIce: true,
    }),
    'iced-glass'
  );

  // Hot Takeout -> hot-takeout
  assert.equal(
    getOrderVesselType({
      ...initial.customers[0],
      recipeId: 'velvet-latte',
      orderType: 'takeout',
      customNeedsIce: false,
    }),
    'hot-takeout'
  );
});

test('Phase 2: serving a Takeout order routes the customer straight to departing without occupying an indoor lounge chair', () => {
  let state = createInitialGameState();
  // Accept & Pin Kenji (takeout Iced Caramel Macchiato)
  state = acceptCustomerOrder(state, 'cust-initial-2');
  state.pinnedOrderId = 'cust-initial-2';
  state.currentCup = {
    selectedVessel: 'iced-takeout',
    hasGrounds: true,
    isTamped: true,
    hasEspresso: true,
    hasSteepedTea: false,
    hasSteamedMilk: true,
    hasIce: true,
    syrup: 'caramel',
    createdAt: Date.now() + 10,
  };

  const next = serveCurrentCupToCustomer(state);
  const kenji = next.customers.find((c) => c.id === 'cust-initial-2');
  assert.ok(kenji);
  assert.equal(kenji.orderType, 'takeout');
  assert.equal(kenji.state, 'departing');
  assert.equal(kenji.seatIndex, null);
  assert.ok(next.lastActionFeedback.includes('(Takeout)'));
});

test('Phase 7: Night Shift & Rainy Night weather modes round-trip through save import, helpers, and granular audio params', () => {
  assert.equal(isRainyWeather('rainy'), true);
  assert.equal(isRainyWeather('rainy-night'), true);
  assert.equal(isRainyWeather('night'), false);
  assert.equal(isRainyWeather('morning'), false);

  assert.equal(isNightWeather('night'), true);
  assert.equal(isNightWeather('rainy-night'), true);
  assert.equal(isNightWeather('golden'), false);
  assert.equal(isNightWeather('rainy'), false);

  assert.equal(normalizeWeatherMode('night'), 'night');
  assert.equal(normalizeWeatherMode('rainy-night'), 'rainy-night');
  assert.equal(normalizeWeatherMode('unknown-mode'), 'morning');

  // Granular weather audio for night & rainy-night
  const nightGrain = computeGranularWeatherParams('night', 0);
  assert.equal(nightGrain.grainType, 'wind_chime');
  const rainyNightGrain = computeGranularWeatherParams('rainy-night', 1);
  assert.ok(['roof_raindrop', 'skylight_patter', 'gutter_drip'].includes(rainyNightGrain.grainType));

  // Save/Import round-trip for rainy-night & night
  let state = createInitialGameState();
  state = applyWeatherPreferences(state, 'night', 'rain');
  const restored = importSaveJson(exportSaveJson(state));
  assert.ok(restored);
  assert.equal(restored.weather, 'rainy-night');

  state = applyWeatherPreferences(state, 'night', 'clear');
  const restoredNight = importSaveJson(exportSaveJson(state));
  assert.ok(restoredNight);
  assert.equal(restoredNight.weather, 'night');
});

test('Phase 1: rollMoodDurationSec produces integers in 60..120s and computeMoodTipBonus awards tiered mood tips', () => {
  for (let i = 0; i < 40; i++) {
    const dur = rollMoodDurationSec(() => i / 40);
    assert.ok(Number.isInteger(dur), `Expected integer mood duration, got ${dur}`);
    assert.ok(dur >= 60 && dur <= 120, `Expected 60..120s, got ${dur}`);
    assert.equal(rollOrderTimeLimitSec(() => i / 40), dur);
  }
  assert.equal(rollMoodDurationSec(() => 0), 60);
  assert.equal(rollMoodDurationSec(() => 0.999), 120);

  // Mood 75..100 -> Happy (+$3), 40..74 -> Neutral (+$1), 1..39 -> Impatient ($0)
  assert.equal(getMoodTier(95), 'happy');
  assert.equal(getMoodTier(75), 'happy');
  assert.equal(computeMoodTipBonus(95).tip, 3);
  assert.equal(computeSpeedTipBonus(90, 90, false).tip, 3);

  // Mood 40..74 -> Content (+$1)
  assert.equal(getMoodTier(74), 'content');
  assert.equal(getMoodTier(40), 'content');
  assert.equal(computeMoodTipBonus(55).tip, 1);

  // Mood 1..39 -> Impatient ($0)
  assert.equal(getMoodTier(39), 'impatient');
  assert.equal(getMoodTier(1), 'impatient');
  assert.equal(computeMoodTipBonus(20).tip, 0);
});

test('Phase 1: Barista Order Queueing keeps unaccepted patrons at Mood 100 and drains accepted patrons over 60..120s to dissatisfied $0 walkout', () => {
  let state = createInitialGameState();
  state.phase = 'playing';
  state.mode = 'career';

  // Initial customers start waiting in line with orderAccepted=false and mood=100 (NO drain!)
  assert.equal(state.customers[0].orderAccepted, false);
  assert.equal(state.customers[0].mood, 100);
  const afterWait = advanceSimulationTick(state, 0.25);
  assert.equal(afterWait.customers[0].mood, 100);
  assert.equal(afterWait.customers[1].mood, 100);

  // Reaching counter alone does NOT start draining mood before Barista accepts the order
  const arrived = markCustomerAtCounter(afterWait, afterWait.customers[0].id);
  const afterArrivedWait = advanceSimulationTick(arrived, 0.25);
  assert.equal(afterArrivedWait.customers[0].mood, 100);
  assert.equal(afterArrivedWait.customers[0].orderAccepted, false);

  // Barista accepts Customer 0's order -> orderAccepted=true, mood begins draining over moodDurationSec (100s => 1 pt/s)
  let accepted = acceptCustomerOrder(afterArrivedWait, afterArrivedWait.customers[0].id);
  accepted = {
    ...accepted,
    customers: accepted.customers.map((c, idx) =>
      idx === 0 ? { ...c, moodDurationSec: 100, orderTimeLimitSec: 100, orderTimeRemainingSec: 100, mood: 100, patience: 100 } : c
    ),
  };
  assert.equal(accepted.customers[0].orderAccepted, true);
  assert.equal(accepted.customers[1].orderAccepted, false);

  // 1. Non-recipe modal pauses mood drain completely
  const modalPaused = advanceSimulationTick(accepted, 0.25, { modalOpen: true, isRecipeBookOpen: false });
  assert.equal(modalPaused.customers[0].mood, 100);

  // 2. Recipe Book modal grants 0.35x grace slowdown
  const recipeBookGrace = advanceSimulationTick(accepted, 0.25, { modalOpen: true, isRecipeBookOpen: true });
  assert.ok(Math.abs(recipeBookGrace.customers[0].mood - (100 - 0.25 * 0.35)) < 1e-6);

  // 3. Zen mode pauses mood drain completely
  const zenState = advanceSimulationTick({ ...accepted, mode: 'zen' }, 0.25);
  assert.equal(zenState.customers[0].mood, 100);

  // 4. Normal tick drains accepted customer 0 while keeping unaccepted customer 1 frozen at 100
  const ticked = advanceSimulationTick(accepted, 0.25);
  assert.ok(Math.abs(ticked.customers[0].mood - 99.75) < 1e-6);
  assert.equal(ticked.customers[1].mood, 100);

  // 5. Running accepted customer 0 down to Mood 0 triggers dissatisfied $0 walkout & -8% satisfaction
  const cashBefore = accepted.cash;
  const vibeBefore = accepted.satisfactionScore;
  let expiring = {
    ...accepted,
    customers: accepted.customers.map((c, idx) =>
      idx === 0 ? { ...c, mood: 0.2, patience: 0.2, orderTimeRemainingSec: 0.2 } : c
    ),
  };
  expiring = advanceSimulationTick(expiring, 0.25);
  const walkedOut = expiring.customers.find((c) => c.id === 'cust-initial-1');
  assert.ok(walkedOut);
  assert.equal(walkedOut.state, 'departing');
  assert.equal(walkedOut.moodExpired, true);
  assert.equal(walkedOut.expired, true);
  assert.equal(expiring.cash, cashBefore);
  assert.equal(expiring.satisfactionScore, vibeBefore - 8);
  assert.equal(expiring.missedOrders, 1);
  assert.equal(expiring.lastExpiredEventSeq, 1);
  assert.ok(expiring.lastActionFeedback.includes('left dissatisfied ($0)'));
});

test('Phase 1: staggered spawn guard enforces MIN_ARRIVAL_GAP_SEC >= 3.2s and blocks spawns while an actor is already arriving', () => {
  assert.ok(MIN_ARRIVAL_GAP_SEC >= 3.2);
  let state = createInitialGameState();
  state.phase = 'playing';
  state.customers = [];
  state.nextCustomerSpawnTimer = 0.05;

  // Blocked when activeArrivingCount >= 1
  const blocked = advanceSimulationTick(state, 0.25, { activeArrivingCount: 1 });
  assert.equal(blocked.customers.length, 0);

  // Allowed when doorway/entry is clear (activeArrivingCount === 0)
  const spawned = advanceSimulationTick(state, 0.25, { activeArrivingCount: 0 });
  assert.equal(spawned.customers.length, 1);
  assert.equal(spawned.customers[0].timerStarted, false);
  assert.ok(spawned.nextCustomerSpawnTimer >= MIN_ARRIVAL_GAP_SEC);
});

test('Phase 6: Champy petting & hanging ticket pin haptics work with valid vibration patterns across APK and PWA', () => {
  const petPat = BARISTA_VIBRATION_PATTERNS.pet_champy;
  const pinPat = BARISTA_VIBRATION_PATTERNS.pin_ticket;
  assert.ok(Array.isArray(petPat) && petPat.length >= 3);
  assert.ok(Array.isArray(pinPat) && pinPat.length >= 3);

  const originalDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'navigator');
  const calls: Array<number | number[]> = [];
  Object.defineProperty(globalThis, 'navigator', {
    configurable: true,
    value: {
      vibrate: (pattern: number | number[]) => {
        calls.push(pattern);
        return true;
      },
    },
  });
  try {
    assert.equal(triggerChampyPurrHaptic('web'), false);
    assert.equal(triggerChampyPurrHaptic('pwa'), true);
    assert.equal(triggerChampyPurrHaptic('apk'), true);
    assert.equal(calls.length, 2);
    assert.deepEqual(calls[0], BARISTA_VIBRATION_PATTERNS.pet_champy);
  } finally {
    if (originalDescriptor) {
      Object.defineProperty(globalThis, 'navigator', originalDescriptor);
    }
  }
});

test('Phase 3: All 12 Cafe Cats (9 original + Amby, Gigi, secret Tisay) have exact specs and unlock via revenue, shop adoption, and 7/7 Lilo mastery', () => {
  assert.equal(CAFE_CATS.length, 12);
  assert.equal(LILO_REQUIRED_CAT_IDS.length, 7);
  assert.deepEqual(SECRET_CAFE_CAT_IDS, ['tisay']);

  // Exact heterochromia checks (Chunky = Left Yellow / Right Blue; Cheeto = Left Blue / Right Yellow)
  const chunky = getCafeCatSpec('chunky');
  assert.equal(chunky.leftEyeHex, 0xeab308);
  assert.equal(chunky.rightEyeHex, 0x38bdf8);
  assert.equal(chunky.hasCollar, true);

  const cheeto = getCafeCatSpec('cheeto');
  assert.equal(cheeto.leftEyeHex, 0x38bdf8);
  assert.equal(cheeto.rightEyeHex, 0xeab308);
  assert.equal(cheeto.hasCollar, false);

  // Exact relative scale hierarchy: Kicks (largest) > Mikmik (2nd largest) > Champy (standard); Luna slender; Lilo shortest & chubby
  const kicks = getCafeCatSpec('kicks');
  const mikmik = getCafeCatSpec('mikmik');
  const champy = getCafeCatSpec('champy');
  const luna = getCafeCatSpec('luna');
  const lilo = getCafeCatSpec('lilo');

  assert.equal(kicks.collarThin, true);
  assert.equal(kicks.hasBell, false);
  assert.ok(kicks.scale[1] > mikmik.scale[1]);
  assert.ok(mikmik.scale[1] > champy.scale[1]);
  assert.ok(luna.scale[0] < champy.scale[0]);
  assert.ok(lilo.scale[1] < champy.scale[1]);
  assert.ok(lilo.scale[0] > champy.scale[0]);

  // Automatic Revenue Milestone unlocks ($1000 Chimny, $1500 Chunky, $2000 Kicks, $2250 Cheeto)
  let state = createInitialGameState();
  assert.deepEqual(state.unlockedCats, ['champy']);
  assert.equal(state.equippedCatId, 'champy');

  const sync1500 = syncCatUnlocks(state.unlockedCats, 1500);
  assert.ok(sync1500.unlockedCats.includes('chimny'));
  assert.ok(sync1500.unlockedCats.includes('chunky'));
  assert.ok(!sync1500.unlockedCats.includes('kicks'));

  const sync2250 = syncCatUnlocks(sync1500.unlockedCats, 2250);
  assert.ok(sync2250.unlockedCats.includes('kicks'));
  assert.ok(sync2250.unlockedCats.includes('cheeto'));
  assert.ok(!sync2250.unlockedCats.includes('lilo')); // Still missing shop cats!

  // Shop adoption purchases (Katkat $150, Luna $500, Mikmik $1000) automatically trigger Lilo mastery unlock!
  state = { ...state, cash: 2000, lifetimeGrossIncome: 2250, unlockedCats: sync2250.unlockedCats };
  state = purchaseOrEquipCafeCat(state, 'katkat');
  assert.equal(state.cash, 1850);
  assert.equal(state.equippedCatId, 'katkat');
  assert.ok(!state.unlockedCats.includes('lilo'));

  state = purchaseOrEquipCafeCat(state, 'luna');
  assert.equal(state.cash, 1350);
  assert.equal(state.equippedCatId, 'luna');
  assert.ok(!state.unlockedCats.includes('lilo'));

  state = purchaseOrEquipCafeCat(state, 'mikmik');
  assert.equal(state.cash, 350);
  assert.equal(state.equippedCatId, 'mikmik');
  assert.ok(state.unlockedCats.includes('lilo'), 'Lilo MUST auto-unlock once all 7 prerequisite cats are owned!');
});

test('Phase 3 Passives: Mikmik multiplies drink revenue & mood drain by 1.3x; Lilo disables Customer Mood Meter completely', () => {
  const baseState = createInitialGameState();
  const recipe = getRecipeById('velvet-latte');

  // 1. Mikmik +30% drink revenue multiplier
  const champyPayout = calculateDrinkPayout(baseState, recipe, 100, 100, 2);
  const mikmikState: typeof baseState = {
    ...baseState,
    phase: 'playing',
    unlockedCats: ['champy', 'mikmik'],
    equippedCatId: 'mikmik',
  };
  const mikmikPayout = calculateDrinkPayout(mikmikState, recipe, 100, 100, 2);
  assert.equal(mikmikPayout.catRevenueMultiplier, 1.3);
  assert.equal(mikmikPayout.totalPayout, Math.round(champyPayout.totalPayout * 1.3));

  // 2. Mikmik +30% faster mood drain (40 ticks * 0.25s = 10s elapsed)
  const prepOrderState = (catId: 'champy' | 'mikmik' | 'lilo') => {
    let s = createInitialGameState();
    s.phase = 'playing';
    s.mode = 'career';
    s.unlockedCats = ['champy', 'mikmik', 'lilo'];
    s.equippedCatId = catId;
    s = acceptCustomerOrder(s, 'cust-initial-1');
    s.customers = s.customers.map((c) =>
      c.id === 'cust-initial-1'
        ? { ...c, mood: 100, patience: 100, moodDurationSec: 100, orderTimeLimitSec: 100, orderTimeRemainingSec: 100 }
        : c
    );
    return s;
  };

  let champyAfter = prepOrderState('champy');
  let mikmikAfter = prepOrderState('mikmik');
  for (let i = 0; i < 40; i++) {
    champyAfter = advanceSimulationTick(champyAfter, 0.25);
    mikmikAfter = advanceSimulationTick(mikmikAfter, 0.25);
  }
  assert.ok(Math.abs(champyAfter.customers[0].mood - 90) < 1e-6);
  assert.ok(Math.abs(mikmikAfter.customers[0].mood - 87) < 1e-6);

  // 3. Lilo locks mood at 100 even after long simulation ticks (zero walkouts!)
  let liloState = prepOrderState('lilo');
  liloState.customers = liloState.customers.map((c) =>
    c.id === 'cust-initial-1' ? { ...c, mood: 45, patience: 45 } : c
  );
  let liloAfter = liloState;
  for (let i = 0; i < 40; i++) {
    liloAfter = advanceSimulationTick(liloAfter, 0.25);
  }
  assert.equal(liloAfter.customers[0].mood, 100);
  assert.equal(liloAfter.customers[0].state, 'ordering');
  assert.equal(liloAfter.missedOrders, 0);
});

test('Phase 4 & 5: 7-Cookie Jar cheat unlocks ALL upgrades, skins (incl. Golden Machine), customer packs, login rewards, all 9 cats, exact message, and persists via save JSON', () => {
  const initial = createInitialGameState();
  const unlocked = unlockAllEverythingCheat(initial);

  assert.equal(unlocked.cookieJarCheatUnlocked, true);
  assert.equal(unlocked.lastActionFeedback, 'you got what you wanted, now enjoy');
  assert.ok(unlocked.upgrades.every((u) => u.purchased));
  assert.ok(unlocked.equipmentSkins.every((s) => s.unlocked));
  assert.ok(unlocked.customerSkinPacks.every((p) => p.unlocked));
  assert.ok(unlocked.loginRewards.every((r) => r.claimed));
  for (const catId of ALL_CAFE_CAT_IDS) {
    assert.ok(unlocked.unlockedCats.includes(catId), `Expected cat ${catId} to be unlocked by cheat`);
  }

  // Equip Golden Espresso Machine + Lilo after cheat and verify save/import preserves both!
  let equipped = unlockOrEquipEquipmentSkin(unlocked, 'golden-espresso-machine');
  equipped = purchaseOrEquipCafeCat(equipped, 'lilo');
  assert.equal(equipped.equippedMachineSkin, 'golden-espresso-machine');
  assert.equal(equipped.equippedCatId, 'lilo');

  const restored = importSaveJson(exportSaveJson(equipped));
  assert.ok(restored);
  assert.equal(restored.cookieJarCheatUnlocked, true);
  assert.equal(restored.equippedMachineSkin, 'golden-espresso-machine');
  assert.equal(restored.equippedCatId, 'lilo');
  assert.equal(restored.unlockedCats.length, ALL_CAFE_CAT_IDS.length);
  assert.equal(restored.unlockedCosmetics.length, CAT_COSMETICS_CATALOG.length);
});

test('V2 Phase 1: 24h Owner Loop never triggers forced 5-min gameover and resets daily 35-cup quota at local midnight', () => {
  let state = createInitialGameState();
  state.phase = 'playing';
  state.mode = 'career';
  state.shiftTimeRemaining = 0.1;
  state.cupsServedToday = 19;
  state.quotaBonusAwarded = false;

  // Advancing past 0s shiftTimeRemaining MUST keep store open (no forced gameover!)
  const afterTick = advanceSimulationTick(state, 0.5);
  assert.equal(afterTick.phase, 'playing');

  // Local midnight rollover resets daily quota cleanly
  const today = new Date(2026, 4, 15, 23, 55, 0);
  const tomorrow = new Date(2026, 4, 16, 0, 5, 0);
  const syncedToday = syncDailyQuotaForDate(
    {
      ...afterTick,
      dailyQuota: {
        dateKey: getLocalDateKey(today),
        cupsServedToday: 35,
        dailyCupQuota: 35,
        quotaBonusClaimed: true,
      },
      cupsServedToday: 35,
      quotaBonusAwarded: true,
    },
    tomorrow
  );
  assert.equal(syncedToday.cupsServedToday, 0);
  assert.equal(syncedToday.quotaBonusAwarded, false);
  assert.equal(syncedToday.dailyQuota.dateKey, getLocalDateKey(tomorrow));
  assert.ok(formatLocalClock(tomorrow).length >= 6);
  assert.ok(getTimeUntilMidnightLabel(today).includes('Next'));
});

test('V2 Phase 2: Device-clock Time Realism maps all 5 time bands and combines cleanly with independent Rain into 10 atmospheres', () => {
  assert.equal(resolveDeviceTimeOfDay(new Date(2026, 4, 10, 5, 30)), 'dawn');
  assert.equal(resolveDeviceTimeOfDay(new Date(2026, 4, 10, 9, 0)), 'morning');
  assert.equal(resolveDeviceTimeOfDay(new Date(2026, 4, 10, 13, 15)), 'noon');
  assert.equal(resolveDeviceTimeOfDay(new Date(2026, 4, 10, 17, 45)), 'golden');
  assert.equal(resolveDeviceTimeOfDay(new Date(2026, 4, 10, 22, 0)), 'night');
  assert.equal(resolveDeviceTimeOfDay(new Date(2026, 4, 10, 2, 0)), 'night');

  assert.equal(resolveCompositeWeather('dawn', false), 'dawn');
  assert.equal(resolveCompositeWeather('dawn', true), 'rainy-dawn');
  assert.equal(resolveCompositeWeather('noon', false), 'noon');
  assert.equal(resolveCompositeWeather('noon', true), 'rainy-noon');
  assert.equal(resolveCompositeWeather('golden', true), 'rainy-golden');
  assert.equal(isRainyWeather('rainy-dawn'), true);
  assert.equal(isRainyWeather('rainy-noon'), true);
  assert.equal(isRainyWeather('rainy-golden'), true);

  let state = createInitialGameState();
  state = applyWeatherPreferences(state, 'dawn', 'rain', new Date(2026, 4, 10, 12, 0));
  assert.equal(state.weather, 'rainy-dawn');
  assert.equal(state.isRaining, true);
  state = applyWeatherPreferences(state, 'auto', 'clear', new Date(2026, 4, 10, 13, 0));
  assert.equal(state.weather, 'noon');
  assert.equal(state.isRaining, false);
});

test('V2 Phase 6: Pastries catalog has 3 pastries and preparePastry is 100% decoupled from active coffee cup steps', () => {
  assert.equal(PASTRY_CATALOG.length, 3);
  let state = createInitialGameState();
  state = acceptCustomerOrder(state, 'cust-initial-1');
  // Ensure accepted order also requests a pastry so 2 pending items (drink + pastry) can be staged simultaneously
  state.customers = state.customers.map((c) =>
    c.id === 'cust-initial-1' ? { ...c, requestedPastry: 'miata-cake' as const } : c
  );
  // Start brewing coffee (Pick Cup + Grind + Tamp)
  state = selectCupVessel(state, 'hot-mug');
  state = performCupAction(state, 'grind');
  state = performCupAction(state, 'tamp');
  assert.equal(state.currentCup.hasGrounds, true);
  assert.equal(state.currentCup.isTamped, true);

  // Grab Miata Cake mid-brew -> MUST NOT reset or alter currentCup!
  state = preparePastry(state, 'miata-cake');
  assert.equal(state.preparedPastry, 'miata-cake');
  assert.equal(state.currentCup.hasGrounds, true);
  assert.equal(state.currentCup.isTamped, true);
  assert.equal(state.currentCup.hasEspresso, false);

  // Order requesting Daisy Donut is not ready until Daisy Donut is staged
  const orderWithPastry = { ...state.customers[0], requestedPastry: 'daisy-donut' as const };
  const completeCup = {
    hasGrounds: true,
    isTamped: true,
    hasEspresso: true,
    hasSteepedTea: false,
    hasSteamedMilk: true,
    hasIce: false,
    syrup: 'none' as const,
  };
  assert.equal(isOrderReadyToServe(completeCup, 'miata-cake', orderWithPastry).ready, false);
  assert.equal(isOrderReadyToServe(completeCup, 'daisy-donut', orderWithPastry).ready, true);
});

test('V2 Phase 7: Delivery Rider spawns as takeout + pastry + variant uniform and pays +$3 Delivery Partner Bonus', () => {
  assert.equal(DELIVERY_PARTNER_BONUS, 3);
  assert.equal(DELIVERY_RIDER_MIN_REGULAR_COOLDOWN, 0);
  assert.equal(MAX_ACTIVE_DELIVERY_RIDERS, 2);

  const rider = spawnDeliveryRiderOrder(1, 0, undefined, () => 0.4);
  assert.equal(rider.isDeliveryRider, true);
  assert.equal(rider.orderType, 'takeout');
  assert.ok(rider.requestedPastry !== null);
  assert.ok(['blue', 'green', 'red'].includes(rider.riderVariant!));

  let state = createInitialGameState();
  const riderAccepted = { ...rider, orderAccepted: true, arrivedAtCounter: true };
  state.customers = [riderAccepted];
  state.pinnedOrderId = riderAccepted.id;
  const rec = getRecipeById(riderAccepted.recipeId);
  state.currentCup = {
    selectedVessel: getOrderVesselType(riderAccepted, rec),
    hasGrounds: rec.needsEspresso,
    isTamped: rec.needsEspresso,
    hasEspresso: rec.needsEspresso,
    hasSteepedTea: rec.needsTeaSteep,
    hasSteamedMilk: rec.needsSteamedMilk,
    hasIce: rec.needsIce,
    syrup: rec.syrup,
  };
  state = preparePastry(state, riderAccepted.requestedPastry!);
  const cashBefore = state.cash;
  const served = serveCurrentCupToCustomer(state);
  const servedRider = served.customers.find((c) => c.id === riderAccepted.id);
  assert.equal(servedRider?.state, 'departing');
  assert.equal(served.preparedPastry, null);
  assert.ok(served.cash >= cashBefore + rec.price + 4 + DELIVERY_PARTNER_BONUS);
});

test('Expansion Phase 1: Dine-in seated customer transitions smoothly to departing with leavingTable=true and preserves chair index for stand-up clearance', () => {
  let state = createInitialGameState();
  state.phase = 'playing';
  state.customers = [
    {
      ...state.customers[0],
      state: 'seated',
      seatIndex: 2,
      seatedTimer: 0.1,
    },
  ];
  const ticked = advanceSimulationTick(state, 0.25);
  assert.equal(ticked.customers.length, 1);
  assert.equal(ticked.customers[0].state, 'departing');
  assert.equal(ticked.customers[0].leavingTable, true);
  assert.equal(ticked.customers[0].seatIndex, 2);
  assert.equal(ticked.customers[0].seatedTimer, 16);
});

test('Expansion Phase 1: Delivery Rider spawn probability is 50%–80% with pity cap and strict max-2 active riders cap', () => {
  assert.equal(computeDeliveryRiderProbability('dawn', 0), 0.5);
  assert.equal(computeDeliveryRiderProbability('night', 0), 0.5);
  assert.equal(computeDeliveryRiderProbability('golden', 0), 0.65);
  assert.equal(computeDeliveryRiderProbability('morning', 0), 0.8);
  assert.equal(computeDeliveryRiderProbability('noon', 0), 0.8);
  // Pity cap guarantees rider after 2 regular orders
  assert.equal(computeDeliveryRiderProbability('night', 2), 1.0);

  // When 2 delivery riders are already active, advanceSimulationTick MUST NOT spawn a 3rd delivery rider!
  let state = createInitialGameState();
  state.phase = 'playing';
  const r1 = spawnDeliveryRiderOrder(1, 0, undefined, () => 0.2);
  const r2 = spawnDeliveryRiderOrder(1, 1, undefined, () => 0.7);
  state.customers = [r1, r2];
  state.regularCustomersSinceLastRider = 5; // Would normally trigger 100% pity
  state.nextCustomerSpawnTimer = 0.05;
  const next = advanceSimulationTick(state, 0.25, { activeArrivingCount: 0 });
  const activeRiders = next.customers.filter((c) => c.isDeliveryRider);
  assert.equal(activeRiders.length, 2, 'Active delivery riders MUST never exceed MAX_ACTIVE_DELIVERY_RIDERS (2)');
});

test('Expansion Phase 1: returnPreparedPastry clears plated pastry back to display case with zero cash penalty and untouched coffee cup', () => {
  let state = createInitialGameState();
  state = acceptCustomerOrder(state, 'cust-initial-1');
  state.customers = state.customers.map((c) =>
    c.id === 'cust-initial-1' ? { ...c, requestedPastry: 'miata-cake' as const } : c
  );
  state = selectCupVessel(state, 'hot-mug');
  state = performCupAction(state, 'grind');
  state = preparePastry(state, 'miata-cake');
  const cashBefore = state.cash;
  assert.equal(state.preparedPastry, 'miata-cake');

  const returned = returnPreparedPastry(state);
  assert.equal(returned.preparedPastry, null);
  assert.equal(returned.cash, cashBefore);
  assert.equal(returned.currentCup.hasGrounds, true);
  assert.ok(returned.lastActionFeedback.includes('back to the pastry display case'));
});

test('Expansion Phase 1: Legacy save migration auto-unlocks $50k Golden Espresso + Tisay + Gold Chain and never cold-boots into external audio mode', () => {
  const legacyPayload = JSON.stringify({
    version: 'klasik3d-save-v1',
    data: {
      day: 8,
      cash: 900,
      lifetimeGrossIncome: 62000,
      audioPreferences: {
        mode: 'external',
        musicVolume: 0.42,
        ambienceVolume: 0.75,
        vinylCrackle: false,
      },
    },
  });
  const migrated = importSaveJson(legacyPayload);
  assert.ok(migrated);
  assert.equal(migrated.goldenEspressoUnlocked, true);
  assert.ok(migrated.unlockedCats.includes('tisay'));
  assert.ok(migrated.unlockedCosmetics.includes('gold_chain'));
  assert.ok(migrated.unlockedCosmetics.includes('beret'));
  // External mode is transient — saved audioPreferences.mode falls back cleanly to 'vinyl'
  assert.equal(migrated.audioPreferences.mode, 'vinyl');
  assert.equal(migrated.audioPreferences.musicVolume, 0.42);
  assert.equal(migrated.audioPreferences.ambienceVolume, 0.75);
  assert.equal(migrated.audioPreferences.vinylCrackle, false);
});

test('Expansion Phase 2 & 3: Radio Browser station filter enforces strict HTTPS + MP3/AAC and cleans BYO filenames', () => {
  const verified = filterVerifiedRadioStations([
    { stationuuid: '1', name: 'Easy Rock 96.3', url_resolved: 'https://stream.example.ph/easy.mp3', codec: 'MP3', countrycode: 'PH', bitrate: 128 },
    { stationuuid: '2', name: 'Insecure HTTP', url_resolved: 'http://insecure.example.ph/radio.mp3', codec: 'MP3', countrycode: 'PH' },
    { stationuuid: '3', name: 'Flaky HLS', url_resolved: 'https://hls.example.ph/live.m3u8', codec: 'HLS', countrycode: 'PH' },
    { stationuuid: '4', name: 'Wish 107.5', url_resolved: 'https://stream.example.ph/wish.aac', codec: 'AAC+', countrycode: 'PH', bitrate: 96 },
    { stationuuid: '5', name: 'Duplicate URL', url_resolved: 'https://stream.example.ph/easy.mp3', codec: 'MP3', countrycode: 'PH' },
  ]);
  assert.equal(verified.length, 2);
  assert.equal(verified[0].name, 'Easy Rock 96.3');
  assert.equal(verified[1].name, 'Wish 107.5');
  assert.equal(cleanAudioFileName('01_rainy-cafe_lofi_v2.ogg'), '01 rainy cafe lofi v2');
});

test('Expansion Phase 3: New cats Amby ($1,500), Gigi ($500 kitten), and Secret Tisay (hidden until $50k Golden Espresso) work cleanly', () => {
  let state = createInitialGameState();
  // Before $50k Golden Espresso, Tisay MUST be completely hidden from getVisibleShopCats!
  const beforeVisible = getVisibleShopCats(state.unlockedCats);
  assert.equal(beforeVisible.some((c) => c.id === 'tisay'), false);
  assert.equal(beforeVisible.some((c) => c.id === 'amby'), true);
  assert.equal(beforeVisible.some((c) => c.id === 'gigi'), true);
  assert.equal(beforeVisible.length, 11);

  const gigiSpec = getCafeCatSpec('gigi');
  assert.equal(gigiSpec.unlockAmount, 500);
  assert.equal(gigiSpec.scale[0], 0.68);
  const ambySpec = getCafeCatSpec('amby');
  assert.equal(ambySpec.unlockAmount, 1500);
  const tisaySpec = getCafeCatSpec('tisay');
  assert.equal(tisaySpec.isSecret, true);
  assert.equal(tisaySpec.hasCollar, false);

  // Adopt Gigi ($500) and Amby ($1,500)
  state.cash = 2500;
  state = purchaseOrEquipCafeCat(state, 'gigi');
  assert.equal(state.cash, 2000);
  assert.ok(state.unlockedCats.includes('gigi'));
  state = purchaseOrEquipCafeCat(state, 'amby');
  assert.equal(state.cash, 500);
  assert.ok(state.unlockedCats.includes('amby'));

  // Reaching $50k Golden Espresso reveals and auto-unlocks secret cat Tisay
  state = reachGoldenMachineMilestone(state);
  const afterVisible = getVisibleShopCats(state.unlockedCats);
  assert.equal(afterVisible.some((c) => c.id === 'tisay'), true);
  assert.equal(afterVisible.length, 12);
});

test('Expansion Phase 4: Adaptive Cat Cosmetics, CAT_FIT_PROFILES, Dinosaur Costume 9/9 Meta-Unlock, and full_suit override work cleanly', () => {
  assert.equal(BASE_CAT_COSMETIC_IDS.length, 9);
  assert.equal(CAT_COSMETICS_CATALOG.length, 28);
  assert.equal(BERET_REVENUE_MILESTONE, 10000);
  assert.equal(MONOCLE_REVENUE_MILESTONE, 50000);

  // Fit profiles exist for key builds: tiny Gigi, thin Tisay, wide Chunky, standard Amby
  assert.equal(CAT_FIT_PROFILES.gigi.bodyScale, 0.68);
  assert.equal(CAT_FIT_PROFILES.tisay.torsoScale[0], 0.82);
  assert.equal(CAT_FIT_PROFILES.chunky.torsoScale[0], 1.28);
  assert.equal(getCatFitProfile('amby').bodyScale, 1.0);

  // Purchase all 7 shop cosmetics + reach $50k (unlocks Beret $10k + Gold Chain $50k) -> auto-unlocks Dinosaur Costume!
  let state = createInitialGameState();
  state.cash = 2000;
  const shopCosmetics = [
    'glasses',
    'thuglife_glasses',
    'cloth_pink',
    'cloth_yellow',
    'cloth_blue',
    'cloth_white',
    'cloth_orange',
  ] as const;
  for (const id of shopCosmetics) {
    state = purchaseCatCosmetic(state, id);
    assert.ok(state.unlockedCosmetics.includes(id));
  }
  assert.equal(state.unlockedCosmetics.includes('dino_costume'), false);

  // Reach $50k -> unlocks Beret + Gold Chain -> triggers 9/9 Dinosaur Costume meta-unlock!
  state = reachGoldenMachineMilestone(state);
  assert.ok(state.unlockedCosmetics.includes('beret'));
  assert.ok(state.unlockedCosmetics.includes('gold_chain'));
  assert.ok(state.unlockedCosmetics.includes('dino_costume'));
  assert.equal(checkDinoCostumeUnlock(BASE_CAT_COSMETIC_IDS).justUnlockedDino, true);

  // Equip headwear + body + eyewear, then equip dino_costume -> full_suit visually overrides headwear + body while preserving eyewear!
  state = equipCatCosmetic(state, 'champy', 'glasses', 'eyewear');
  state = equipCatCosmetic(state, 'champy', 'beret', 'headwear');
  state = equipCatCosmetic(state, 'champy', 'cloth_pink', 'body');
  state = equipCatCosmetic(state, 'champy', 'dino_costume', 'full_suit');
  const effective = getEffectiveVisibleLoadout(state.catLoadouts.champy);
  assert.equal(effective.full_suit, 'dino_costume');
  assert.equal(effective.eyewear, 'glasses');
  assert.equal(effective.headwear, null);
  assert.equal(effective.body, null);

  // Persist catLoadouts through save JSON
  const restored = importSaveJson(exportSaveJson(state));
  assert.ok(restored);
  assert.equal(restored.catLoadouts.champy?.full_suit, 'dino_costume');
  assert.equal(restored.catLoadouts.champy?.eyewear, 'glasses');
});

test('Expansion Phase 5: Cat Station pauses customer patience/mood decay cleanly without penalizing the barista', () => {
  let state = createInitialGameState();
  state.phase = 'playing';
  state.mode = 'career';
  state = acceptCustomerOrder(state, 'cust-initial-1');
  const beforeMood = state.customers[0].mood;

  const pausedTick = advanceSimulationTick(state, 1.0, { catStationOpen: true });
  assert.equal(pausedTick.customers[0].mood, beforeMood);
  assert.equal(pausedTick.missedOrders, 0);
});

test('Outdoor Sceneries Phase 1: All 9 sceneries have exact economy, $35K/$65K gross milestones, Snow exclusivity, and Mt. Everest Always Winter lock', () => {
  assert.equal(SCENERY_CATALOG.length, 9);
  const byId = Object.fromEntries(SCENERY_CATALOG.map((s) => [s.id, s]));
  assert.equal(byId.busy_street.cost, 0);
  assert.equal(byId.mayon_volcano.cost, 2000);
  assert.equal(byId.hilltop_city_lights.cost, 4000);
  assert.equal(byId.japanese_tranquility.cost, 6500);
  assert.equal(byId.brazilian_favela.cost, 9500);
  assert.equal(byId.cyberpunk_neon.cost, 14000);
  assert.equal(byId.eiffel_tower.cost, 22000);
  assert.equal(byId.switzerland_hilltop.revenueMilestone, 35000);
  assert.equal(byId.mt_everest.revenueMilestone, 65000);

  // Snow exclusivity: ONLY eiffel_tower, switzerland_hilltop, mt_everest allow snow
  assert.equal(isSnowAllowedForScenery('busy_street'), false);
  assert.equal(isSnowAllowedForScenery('mayon_volcano'), false);
  assert.equal(isSnowAllowedForScenery('japanese_tranquility'), false);
  assert.equal(isSnowAllowedForScenery('brazilian_favela'), false);
  assert.equal(isSnowAllowedForScenery('cyberpunk_neon'), false);
  assert.equal(isSnowAllowedForScenery('eiffel_tower'), true);
  assert.equal(isSnowAllowedForScenery('switzerland_hilltop'), true);
  assert.equal(isSnowAllowedForScenery('mt_everest'), true);

  // Always Winter lock ONLY on mt_everest
  assert.equal(isAlwaysWinterScenery('eiffel_tower'), false);
  assert.equal(isAlwaysWinterScenery('switzerland_hilltop'), false);
  assert.equal(isAlwaysWinterScenery('mt_everest'), true);

  // Clamping rainPreference on non-snow vs always-winter sceneries
  assert.equal(clampRainPreferenceForScenery('busy_street', 'snow'), 'clear');
  assert.equal(clampRainPreferenceForScenery('eiffel_tower', 'snow'), 'snow');
  assert.equal(clampRainPreferenceForScenery('mt_everest', 'clear'), 'snow');
  assert.equal(clampRainPreferenceForScenery('mt_everest', 'rain'), 'snow');

  // Revenue milestones auto-unlock Switzerland ($35K) and Mt. Everest ($65K)
  const at35k = syncSceneryMilestones(['busy_street'], 35000);
  assert.ok(at35k.unlockedSceneries.includes('switzerland_hilltop'));
  assert.ok(!at35k.unlockedSceneries.includes('mt_everest'));

  const at65k = syncSceneryMilestones(at35k.unlockedSceneries, 65000);
  assert.ok(at65k.unlockedSceneries.includes('mt_everest'));

  // Buying a cash scenery deducts cash, equips it, and clamps snow when switching away
  let state = createInitialGameState();
  state = {
    ...state,
    cash: 30000,
    lifetimeGrossIncome: 66000,
    unlockedSceneries: ['busy_street', 'eiffel_tower', 'mt_everest'],
  };
  state = purchaseOrEquipScenery(state, 'mt_everest');
  assert.equal(state.activeScenery, 'mt_everest');
  assert.equal(state.isSnowing, true);
  assert.equal(state.climateState, 'winter');

  // Switching from Mt. Everest (snow) to Mayon Volcano ($2000) clamps snow back off & restores summer
  state = purchaseOrEquipScenery(state, 'mayon_volcano');
  assert.equal(state.activeScenery, 'mayon_volcano');
  assert.equal(state.cash, 28000);
  assert.equal(state.isSnowing, false);
  assert.equal(state.climateState, 'summer');
  assert.equal(resolveClimateState('eiffel_tower', 'snow', true), 'winter');
  assert.equal(resolveClimateState('eiffel_tower', 'clear', false), 'summer');
});

test('Outdoor Sceneries Phase 4: All 6 Patron Outfits support Auto-Match Scenery vs Custom Mix, Weather-Reactive Summer/Winter, and Winter-Only Hiker', () => {
  assert.equal(PATRON_OUTFIT_CATALOG.length, 6);

  let state = createInitialGameState();
  state = { ...state, cash: 10000 };
  for (const outfit of PATRON_OUTFIT_CATALOG) {
    state = purchasePatronOutfit(state, outfit.id);
    assert.ok(state.unlockedPatronOutfits.includes(outfit.id));
  }

  // Auto-Match Scenery mode picks regional outfit matching the active scenery
  const jpMatch = resolvePatronOutfitForSpawn({
    activeScenery: 'japanese_tranquility',
    climateState: 'summer',
    unlockedPatronOutfits: state.unlockedPatronOutfits,
    patronOutfitAutoMatch: true,
    enabledCustomPatronOutfits: [],
    rng: () => 0.1,
  });
  assert.equal(jpMatch.outfitId, 'ancient_japanese');

  const parisWinter = resolvePatronOutfitForSpawn({
    activeScenery: 'eiffel_tower',
    climateState: 'winter',
    unlockedPatronOutfits: state.unlockedPatronOutfits,
    patronOutfitAutoMatch: true,
    enabledCustomPatronOutfits: [],
    rng: () => 0.1,
  });
  assert.equal(parisWinter.outfitId, 'french');
  assert.equal(parisWinter.climateVariant, 'winter');

  // Mt. Everest auto-matches Winter-Only Hiker pack
  const everestMatch = resolvePatronOutfitForSpawn({
    activeScenery: 'mt_everest',
    climateState: 'winter',
    unlockedPatronOutfits: state.unlockedPatronOutfits,
    patronOutfitAutoMatch: true,
    enabledCustomPatronOutfits: [],
    rng: () => 0.1,
  });
  assert.equal(everestMatch.outfitId, 'hiker');
  assert.equal(everestMatch.climateVariant, 'winter');

  // Custom Mix mode excludes Hiker during summer weather, includes it in winter
  state = setPatronOutfitAutoMatch(state, false);
  assert.equal(state.patronOutfitAutoMatch, false);
  // Newly bought outfits are enabled by default; toggling removes then re-adds
  assert.ok(state.enabledCustomPatronOutfits.includes('hiker'));
  state = toggleCustomPatronOutfit(state, 'hiker');
  assert.equal(state.enabledCustomPatronOutfits.includes('hiker'), false);
  state = toggleCustomPatronOutfit(state, 'hiker');
  assert.equal(state.enabledCustomPatronOutfits.includes('hiker'), true);

  const hikerInSummer = resolvePatronOutfitForSpawn({
    activeScenery: 'busy_street',
    climateState: 'summer',
    unlockedPatronOutfits: state.unlockedPatronOutfits,
    patronOutfitAutoMatch: false,
    enabledCustomPatronOutfits: ['hiker'],
    rng: () => 0.1,
  });
  assert.equal(hikerInSummer.outfitId, null, 'Hiker pack must NOT spawn in non-winter climate');

  const hikerInWinter = resolvePatronOutfitForSpawn({
    activeScenery: 'eiffel_tower',
    climateState: 'winter',
    unlockedPatronOutfits: state.unlockedPatronOutfits,
    patronOutfitAutoMatch: false,
    enabledCustomPatronOutfits: ['hiker'],
    rng: () => 0.1,
  });
  assert.equal(hikerInWinter.outfitId, 'hiker');
});

test('Outdoor Sceneries Phase 5: Secret Easter Egg NPC rotates Beb -> Anton -> Duminiki, enforces singleton + 270s cooldown, cap/hood weather logic, 0.25x patience drain, and 2x tip bonus', () => {
  assert.deepEqual([...SECRET_NPC_NAMES], ['Beb', 'Anton', 'Duminiki']);
  assert.equal(SECRET_NPC_COOLDOWN_SEC, 270);
  assert.equal(SECRET_NPC_PATIENCE_DRAIN_MULT, 0.25);
  assert.equal(SECRET_NPC_TIP_MULTIPLIER, 2);

  // Strict sequential name rotation
  assert.equal(advanceSecretNpcNameIdx(0), 1);
  assert.equal(advanceSecretNpcNameIdx(1), 2);
  assert.equal(advanceSecretNpcNameIdx(2), 0);

  // Cap (40%) + Hood ALWAYS down across all weather/climate states
  const withCapInRain = resolveSecretNpcAppearance('summer', true, () => 0.1);
  assert.equal(withCapInRain.wearsCap, true);
  assert.equal(withCapInRain.hoodUp, false);

  const caplessInRain = resolveSecretNpcAppearance('summer', true, () => 0.65);
  assert.equal(caplessInRain.wearsCap, false);
  assert.equal(caplessInRain.hoodUp, false);

  // Singleton & Cooldown enforcement
  assert.equal(
    canSpawnSecretNpc({ role: 'customer', isSecretNpcActive: true, cooldownRemainingSec: 0, rng: () => 0.01 }),
    false
  );
  assert.equal(
    canSpawnSecretNpc({ role: 'passerby', isSecretNpcActive: false, cooldownRemainingSec: 12, rng: () => 0.01 }),
    false
  );
  assert.equal(
    canSpawnSecretNpc({ role: 'customer', isSecretNpcActive: false, cooldownRemainingSec: 0, rng: () => 0.01 }),
    true
  );

  // 0.25x patience drain & 2x tip bonus
  let state = createInitialGameState();
  state.phase = 'playing';
  state.mode = 'career';
  state = acceptCustomerOrder(state, 'cust-initial-1');
  state.customers = state.customers.map((c, i) =>
    i === 0
      ? {
          ...c,
          customerName: 'Beb',
          isSecretNpc: true,
          mood: 100,
          patience: 100,
          moodDurationSec: 100,
          orderTimeLimitSec: 100,
          orderTimeRemainingSec: 100,
        }
      : c
  );
  let after1Sec = state;
  for (let i = 0; i < 4; i++) {
    after1Sec = advanceSimulationTick(after1Sec, 0.25);
  }
  assert.ok(
    Math.abs(after1Sec.customers[0].mood - (100 - 1.0 * 0.25)) < 1e-6,
    `Expected Secret NPC mood to drain at 0.25x rate, got ${after1Sec.customers[0].mood}`
  );

  const recipe = getRecipeById('velvet-latte');
  const regularPay = calculateDrinkPayout(state, recipe, 100, 100, 2, null, false, false);
  const secretPay = calculateDrinkPayout(state, recipe, 100, 100, 2, null, false, true);
  assert.equal(secretPay.tip, regularPay.tip * 2);
});

test('Outdoor Sceneries Phase 6 & 7: Go Outside Overlook pauses customer mood decay and Save/Load preserves scenery, patron outfits, and Secret NPC rotation', () => {
  let state = createInitialGameState();
  state.phase = 'playing';
  state.mode = 'career';
  state = acceptCustomerOrder(state, 'cust-initial-1');
  const moodBefore = state.customers[0].mood;

  const pausedOutside = advanceSimulationTick(state, 1.5, { outdoorOverlookOpen: true });
  assert.equal(pausedOutside.customers[0].mood, moodBefore);
  assert.equal(pausedOutside.missedOrders, 0);

  // Full Save/Load migration round-trip
  let rich: typeof state = {
    ...state,
    cash: 25000,
    lifetimeGrossIncome: 40000,
    secretNpcNameIdx: 2,
  };
  rich = purchaseOrEquipScenery(rich, 'mayon_volcano');
  rich = purchasePatronOutfit(rich, 'filipino');
  rich = setPatronOutfitAutoMatch(rich, false);

  const restored = importSaveJson(exportSaveJson(rich));
  assert.ok(restored);
  assert.equal(restored.activeScenery, 'mayon_volcano');
  assert.ok(restored.unlockedSceneries.includes('mayon_volcano'));
  assert.ok(restored.unlockedSceneries.includes('switzerland_hilltop'));
  assert.ok(restored.unlockedPatronOutfits.includes('filipino'));
  assert.equal(restored.patronOutfitAutoMatch, false);
  assert.ok(restored.enabledCustomPatronOutfits.includes('filipino'));
  assert.equal(restored.secretNpcNameIdx, 2);
});

test('Bugfix Phase A: Cookie Jar cheat unlocks ALL 9 sceneries & ALL 6 patron outfits dynamically, and sidewalk avoidance detours around parked Miata', () => {
  const initial = createInitialGameState();
  const unlocked = unlockAllEverythingCheat(initial);
  assert.equal(unlocked.unlockedSceneries.length, ALL_SCENERY_IDS.length);
  for (const scId of ALL_SCENERY_IDS) {
    assert.ok(unlocked.unlockedSceneries.includes(scId), `Expected scenery ${scId} unlocked`);
  }
  assert.equal(unlocked.unlockedPatronOutfits.length, ALL_PATRON_OUTFIT_IDS.length);
  for (const outfitId of ALL_PATRON_OUTFIT_IDS) {
    assert.ok(unlocked.unlockedPatronOutfits.includes(outfitId), `Expected outfit ${outfitId} unlocked`);
  }

  // Sidewalk obstacle avoidance steers smoothly outside the parked Miata's padded AABB
  const obstacles = getSidewalkObstacles(true, true);
  const miata = obstacles.find((o) => o.id === 'parked-miata');
  assert.ok(miata, 'Expected parked-miata obstacle when Miata is parked outside');
  const laneThroughMiata = -8.55;
  const avoidedZ = computeAvoidedSidewalkZ(-3.55, laneThroughMiata, obstacles);
  assert.ok(
    avoidedZ >= miata.maxZ - 0.02 || avoidedZ <= miata.minZ + 0.02,
    `Expected avoidedZ (${avoidedZ}) to clear Miata Z band [${miata.minZ}, ${miata.maxZ}]`
  );
  // Far from Miata, sidewalk lane stays undisturbed
  const clearZ = computeAvoidedSidewalkZ(10.0, -8.55, obstacles);
  assert.equal(clearZ, -8.55);
});

test('Bugfix Phase B: Conformal Cat Cloth & Skeleton T-Rex spline sampling stay strictly outside cat torso/chest ellipsoids', () => {
  assert.ok(CAT_COSMETIC_CLEARANCE >= 0.028);
  const dims = DEFAULT_CAT_RIG_DIMENSIONS;
  // Every sampled torso shell point must sit strictly outside both torso and chest ellipsoids
  for (const y of [0.22, 0.28, 0.34, 0.40]) {
    for (let i = 0; i < 16; i++) {
      const theta = (i / 16) * Math.PI * 2;
      const pt = sampleCatTorsoOuterPoint(y, theta, dims, CAT_COSMETIC_CLEARANCE);
      const tx = pt.x / dims.torsoRadiusX;
      const ty = (pt.y - dims.torsoCenterY) / dims.torsoRadiusY;
      const tz = (pt.z - dims.torsoCenterZ) / dims.torsoRadiusZ;
      const torsoNorm = Math.sqrt(tx * tx + ty * ty + tz * tz);
      assert.ok(torsoNorm > 1.05, `Sampled point (${pt.x}, ${pt.y}, ${pt.z}) must clear torso ellipsoid (norm=${torsoNorm})`);

      const cx = pt.x / dims.chestRadiusX;
      const cy = (pt.y - dims.chestCenterY) / dims.chestRadiusY;
      const cz = (pt.z - dims.chestCenterZ) / dims.chestRadiusZ;
      const chestNorm = Math.sqrt(cx * cx + cy * cy + cz * cz);
      assert.ok(chestNorm > 1.05, `Sampled point must clear chest ellipsoid (norm=${chestNorm})`);
    }
  }

  // External dorsal spine spline rides strictly behind/outside the back surface (z < torso back)
  const dorsalPts = sampleCatDorsalSplinePoints(dims, 6, CAT_COSMETIC_CLEARANCE + 0.015);
  assert.equal(dorsalPts.length, 6);
  for (const dp of dorsalPts) {
    assert.ok(dp.z < dims.torsoCenterZ - dims.torsoRadiusZ * 0.5, `Dorsal spline point must sit externally behind back (z=${dp.z})`);
  }
});

test('Bugfix Phase C & Polish Phase 1: Scenic Overlook hidden on 4 street-corridor maps, leash points hand-to-collar, road Y-layers prevent z-fighting, Everest trail avoids snowbanks, and two-lane traffic stays spaced', () => {
  // 1. Scenic Overlook flag: disabled on 4 enclosed street-corridor maps, enabled on 5 open-vista maps
  const enclosedMaps = new Set([
    'busy_street',
    'cyberpunk_neon',
    'brazilian_favela',
    'japanese_tranquility',
  ]);
  for (const scId of ALL_SCENERY_IDS) {
    assert.equal(
      getScenerySpec(scId).hasScenicOverlook,
      !enclosedMaps.has(scId),
      `Unexpected hasScenicOverlook for ${scId}`
    );
  }

  // 2. Dog leash orientation: strictly extends forward (+Z) and downward (-Y) from walker hand to dog collar
  const leashTf = computeLeashTransform(
    { x: 0.21, y: 0.78, z: 0.21 },
    { x: 0.26, y: 0.29, z: 0.85 }
  );
  assert.ok(leashTf.direction.z > 0.65, `Leash must point forward (+Z), got ${leashTf.direction.z}`);
  assert.ok(leashTf.direction.y < -0.45, `Leash must angle downward (-Y), got ${leashTf.direction.y}`);
  assert.ok(leashTf.length > 0.7 && leashTf.length < 0.95);

  // 3. Road/Gutter/Sidewalk vertical Y-separation >= 0.012 prevents coplanar z-fighting
  assert.ok(ROAD_ELEVATION_LAYERS.asphaltY - ROAD_ELEVATION_LAYERS.outerTerrainY >= 0.05);
  assert.ok(ROAD_ELEVATION_LAYERS.gutterY - ROAD_ELEVATION_LAYERS.asphaltY >= 0.012);
  assert.ok(ROAD_ELEVATION_LAYERS.crosswalkY - ROAD_ELEVATION_LAYERS.gutterY >= 0.012);
  assert.ok(ROAD_ELEVATION_LAYERS.sidewalkTopY - ROAD_ELEVATION_LAYERS.crosswalkY >= 0.05);
  assert.ok(ROAD_ELEVATION_LAYERS.curbTopY - ROAD_ELEVATION_LAYERS.sidewalkTopY >= 0.015);

  // 4. Mt. Everest snowbank avoidance keeps every hiker strictly on the cleared stone trail (never buried at z <= -14.6)
  const everestObstacles = getSidewalkObstacles(false, false, 'mt_everest');
  assert.ok(everestObstacles.some((o) => o.id === 'everest-snowbank-west'));
  for (const testX of [-15, -10, 0, 10, 15]) {
    const safeTrailZ = computeAvoidedSidewalkZ(
      testX,
      -16.5,
      everestObstacles,
      DEFAULT_SIDEWALK_BOUNDS,
      'mt_everest'
    );
    assert.ok(
      safeTrailZ >= EVEREST_FAR_TRAIL_BOUNDS.outerZ && safeTrailZ <= EVEREST_FAR_TRAIL_BOUNDS.innerZ,
      `Everest hiker at x=${testX} drifted off cleared trail: z=${safeTrailZ}`
    );
    assert.ok(safeTrailZ > -14.5, `Everest hiker must clear snowbank wall (z=${safeTrailZ})`);
  }

  // 5. Biome prop hygiene (Switzerland & Everest are non-urban & have zero street traffic)
  assert.equal(isUrbanStreetScenery('busy_street'), true);
  assert.equal(isUrbanStreetScenery('cyberpunk_neon'), true);
  assert.equal(isUrbanStreetScenery('switzerland_hilltop'), false);
  assert.equal(isUrbanStreetScenery('mt_everest'), false);
  assert.equal(hasStreetTrafficScenery('switzerland_hilltop'), false);
  assert.equal(hasStreetTrafficScenery('mt_everest'), false);
  assert.equal(hasStreetTrafficScenery('busy_street'), true);

  // 6. Inside vs. Outside Adaptive Performance LOD budgets
  const inside = getOutdoorLodBudgets({
    isPlayerOutside: false,
    graphicsQuality: 'max',
    isSoftwareGl: false,
    sceneryId: 'busy_street',
  });
  const outside = getOutdoorLodBudgets({
    isPlayerOutside: true,
    graphicsQuality: 'max',
    isSoftwareGl: false,
    sceneryId: 'busy_street',
  });
  assert.equal(inside.showCloudsAndBirds, false);
  assert.equal(inside.enableRichNpcBehaviors, false);
  assert.ok(inside.maxTraffic >= 1 && inside.maxTraffic <= 2);
  assert.ok(inside.maxPedestrians >= 2 && inside.maxPedestrians <= 3);
  assert.equal(outside.showCloudsAndBirds, true);
  assert.equal(outside.enableRichNpcBehaviors, true);
  assert.equal(outside.maxTraffic, 6);
  assert.equal(outside.maxPedestrians, 8);
  assert.ok(getSceneryOutdoorBehaviors('busy_street').includes('dog_walker'));
  assert.ok(getSceneryOutdoorBehaviors('mt_everest').includes('everest_hiker'));
  assert.ok(getSceneryOutdoorBehaviors('japanese_tranquility').includes('lantern_stroll'));
  assert.ok(getSceneryOutdoorBehaviors('brazilian_favela').includes('favela_tiktok_dance'));

  // 7. Two-lane traffic spacing prevents overlapping even when vehicles start close together
  const vehicles = [
    { x: 0.0, dir: 1 as const, speed: 4.5, visible: true },
    { x: -2.0, dir: 1 as const, speed: 6.0, visible: true },
    { x: 5.0, dir: -1 as const, speed: 5.0, visible: true },
    { x: 6.5, dir: -1 as const, speed: 5.5, visible: true },
  ];
  for (let step = 0; step < 30; step++) {
    stepTwoLaneTraffic(vehicles, 0.1, TRAFFIC_X_BOUND, TRAFFIC_MIN_LANE_SPACING);
  }
  const eastGap = Math.abs(vehicles[0].x - vehicles[1].x);
  const westGap = Math.abs(vehicles[2].x - vehicles[3].x);
  const wrapEastGap = Math.min(eastGap, TRAFFIC_X_BOUND * 2 - eastGap);
  const wrapWestGap = Math.min(westGap, TRAFFIC_X_BOUND * 2 - westGap);
  assert.ok(wrapEastGap >= TRAFFIC_MIN_LANE_SPACING - 0.1, `Eastbound gap too tight: ${wrapEastGap}`);
  assert.ok(wrapWestGap >= TRAFFIC_MIN_LANE_SPACING - 0.1, `Westbound gap too tight: ${wrapWestGap}`);
});

test('Polish Phases 4 & 5: Cyberpunk Neon runs sleek ground cyber-cars alongside aerial hover-cars with indoor hard-cull, and every curated radio station provides verified multi-mirror HTTPS failover', () => {
  // 1. Cyberpunk Neon runs sleek ground cyber-cars on its T-road outside, and hard-culls to 0 indoors
  assert.equal(hasStreetTrafficScenery('cyberpunk_neon'), true);
  const cyberOutside = getOutdoorLodBudgets({
    isPlayerOutside: true,
    graphicsQuality: 'max',
    isSoftwareGl: false,
    sceneryId: 'cyberpunk_neon',
  });
  const cyberInside = getOutdoorLodBudgets({
    isPlayerOutside: false,
    graphicsQuality: 'max',
    isSoftwareGl: false,
    sceneryId: 'cyberpunk_neon',
  });
  assert.ok(cyberOutside.maxTraffic > 0);
  assert.ok(cyberInside.maxTraffic >= 1 && cyberInside.maxTraffic <= 2);
  assert.ok(cyberInside.maxPedestrians >= 2 && cyberInside.maxPedestrians <= 3);
  // Busy Street, Eiffel Tower, and Brazilian Favela all support ground street traffic
  assert.equal(hasStreetTrafficScenery('busy_street'), true);
  assert.equal(hasStreetTrafficScenery('eiffel_tower'), true);
  assert.equal(hasStreetTrafficScenery('brazilian_favela'), true);

  // 2. Every curated radio station has >= 2 verified HTTPS mirrors for automatic backup failover
  assert.ok(CURATED_RADIO_STATIONS.length >= 8);
  for (const st of CURATED_RADIO_STATIONS) {
    const mirrors = resolveStationMirrorUrls(st);
    assert.ok(
      mirrors.length >= 2,
      `Curated station ${st.id} must have >= 2 HTTPS mirrors, got ${mirrors.length}`
    );
    for (const url of mirrors) {
      assert.ok(url.startsWith('https://'), `Station mirror must be HTTPS: ${url}`);
    }
  }

  // 3. resolveStationMirrorUrls deduplicates and strips insecure HTTP URLs
  const filtered = resolveStationMirrorUrls({
    streamUrl: 'http://insecure.example/stream',
    backupUrls: [
      'https://ice1.somafm.com/groovesalad-128-mp3',
      'https://ice1.somafm.com/groovesalad-128-mp3',
      'https://ice2.somafm.com/groovesalad-128-mp3',
    ],
  });
  assert.deepEqual(filtered, [
    'https://ice1.somafm.com/groovesalad-128-mp3',
    'https://ice2.somafm.com/groovesalad-128-mp3',
  ]);
});

test('Scenery Detail Overhaul Phases 2–5: smooth 90-degree corner turns, 9 unique bilateral streetlight themes, and unobstructed elevated overlook pitch', () => {
  // 1. C1-continuous 90-degree intersection corner turning behind corner buildings (no mid-road popping)
  assert.ok(TRAFFIC_X_BOUND >= 44.0);
  assert.ok(PEDESTRIAN_CORNER_BOUND >= 35.0);

  const straightPose = evaluateCornerTurnPath(10, -11.2, 1, 31.0, 2.8, -1);
  assert.equal(straightPose.x, 10);
  assert.equal(straightPose.z, -11.2);
  assert.equal(straightPose.isOnCrossStreet, false);
  assert.ok(Math.abs(straightPose.vehicleYaw) < 1e-6);

  const midTurnPose = evaluateCornerTurnPath(31.0 + Math.PI * 0.7, -11.2, 1, 31.0, 2.8, -1);
  assert.ok(midTurnPose.x > 31.0 && midTurnPose.z < -11.2);
  assert.equal(midTurnPose.isOnCrossStreet, false);

  const crossStreetPose = evaluateCornerTurnPath(40.0, -11.2, 1, 31.0, 2.8, -1);
  assert.equal(crossStreetPose.isOnCrossStreet, true);
  assert.ok(Math.abs(crossStreetPose.x - 33.8) < 1e-6);
  assert.ok(crossStreetPose.z < -14.0);
  assert.ok(Math.abs(crossStreetPose.vx) < 1e-6 && crossStreetPose.vz === -1);
  assert.ok(Math.abs(crossStreetPose.vehicleYaw - Math.PI / 2) < 1e-6);

  // Opposite (-X) corner turns cleanly as well
  const westCrossPose = evaluateCornerTurnPath(-40.0, -14.1, -1, 31.0, 2.8, -1);
  assert.equal(westCrossPose.isOnCrossStreet, true);
  assert.ok(Math.abs(westCrossPose.x - -33.8) < 1e-6);
  assert.ok(westCrossPose.z < -16.9);

  // 2. All 9 sceneries define distinct bilateral streetlight themes with cliffside low-bollard exemptions
  const styles = new Set<string>();
  for (const item of SCENERY_CATALOG) {
    const spec = getSceneryStreetlightSpec(item.id);
    assert.equal(spec.bilateral, true, `${item.id} must have bilateral streetlights`);
    styles.add(spec.style);
  }
  assert.equal(styles.size, SCENERY_CATALOG.length, 'Every scenery must have a unique streetlight style');
  assert.equal(getSceneryStreetlightSpec('hilltop_city_lights').farSideLowOverlookBollards, true);
  assert.equal(getSceneryStreetlightSpec('switzerland_hilltop').farSideLowOverlookBollards, true);
  assert.equal(getSceneryStreetlightSpec('busy_street').farSideLowOverlookBollards, false);
  assert.equal(getSceneryStreetlightSpec('japanese_tranquility').spacingMode, 'balanced_cozy');

  // 3. Elevated cliffside overlooks step to the unobstructed viewing rail pitched gently downward into the valley
  const hilltopOverlook = resolveOutdoorVantageForScenery('overlook', 'hilltop_city_lights');
  const swissOverlook = resolveOutdoorVantageForScenery('overlook', 'switzerland_hilltop');
  const eiffelOverlook = resolveOutdoorVantageForScenery('overlook', 'eiffel_tower');
  const busyOverlook = resolveOutdoorVantageForScenery('overlook', 'busy_street');
  assert.ok(hilltopOverlook.basePitch < -0.15, 'Hilltop overlook must pitch downward into valley');
  assert.ok(swissOverlook.basePitch < -0.12, 'Switzerland overlook must pitch downward into glacial valley');
  assert.ok(eiffelOverlook.basePitch < 0, 'Eiffel overlook must pitch gently toward Champ de Mars park');
  assert.ok(hilltopOverlook.pos[2] <= -17.15 && swissOverlook.pos[2] <= -17.15);
  assert.ok(busyOverlook.basePitch > 0);
  // Porch and Look Back presets remain unchanged across sceneries
  assert.deepEqual(
    resolveOutdoorVantageForScenery('porch', 'hilltop_city_lights'),
    resolveOutdoorVantageForScenery('porch', 'busy_street')
  );
  assert.deepEqual(
    resolveOutdoorVantageForScenery('lookback', 'switzerland_hilltop'),
    resolveOutdoorVantageForScenery('lookback', 'busy_street')
  );
});

test('Detail Polishing & Performance Optimization Plan (Phases 1–5): indoor hard-cull, T/L road network, Eiffel downhill slope, Cyberpunk aerial 90-degree banking turns, Anton cap-safe hair, and Favela grounding', () => {
  // 1. Phase 1 + Balanced Indoor Ambient Life: light 1-2 cars & 2-3 passersby indoors while culling sky/birds & rich props
  for (const item of SCENERY_CATALOG) {
    const indoor = getOutdoorLodBudgets({
      isPlayerOutside: false,
      graphicsQuality: 'max',
      isSoftwareGl: false,
      sceneryId: item.id,
    });
    const expectsTraffic = hasStreetTrafficScenery(item.id);
    assert.equal(
      indoor.maxTraffic,
      expectsTraffic ? 2 : 0,
      `${item.id} indoor traffic must match balanced window budget`
    );
    assert.equal(indoor.maxPedestrians, 3, `${item.id} indoor passersby must match balanced window budget`);
    assert.equal(indoor.showCloudsAndBirds, false);
    assert.equal(indoor.enableRichNpcBehaviors, false);
  }

  // 2. Phase 2: Standardized road topologies (T-roads, Eiffel downhill T-road, backward +Z L-junctions)
  assert.equal(getSceneryRoadTopology('busy_street'), 't_road');
  assert.equal(getSceneryRoadTopology('japanese_tranquility'), 't_road');
  assert.equal(getSceneryRoadTopology('brazilian_favela'), 't_road');
  assert.equal(getSceneryRoadTopology('cyberpunk_neon'), 't_road');
  assert.equal(getSceneryRoadTopology('eiffel_tower'), 'downhill_t_road');
  assert.equal(getSceneryRoadTopology('mayon_volcano'), 'l_junction');
  assert.equal(getSceneryRoadTopology('hilltop_city_lights'), 'l_junction');
  assert.equal(getSceneryRoadTopology('switzerland_hilltop'), 'l_junction');
  assert.equal(getSceneryRoadTopology('mt_everest'), 'l_junction');

  // L-junctions strictly bend backward (+1 -> +Z away from vista); T-roads turn forward (-1 -> -Z on far lane)
  assert.equal(getJunctionTurnOutZSign('mayon_volcano', -13.75), 1);
  assert.equal(getJunctionTurnOutZSign('hilltop_city_lights', -13.75), 1);
  assert.equal(getJunctionTurnOutZSign('switzerland_hilltop', -13.75), 1);
  assert.equal(getJunctionTurnOutZSign('mt_everest', -13.75), 1);
  assert.equal(getJunctionTurnOutZSign('busy_street', -13.75), -1);
  assert.equal(getJunctionTurnOutZSign('eiffel_tower', -13.75), -1);
  assert.equal(getJunctionTurnOutZSign('eiffel_tower', -11.05), 1);

  // 3. Phase 2: Eiffel Tower Montmartre downhill slope is flat on main street & smoothly descends northward
  const flatMain = getEiffelRoadPose(-12.0, 1, 0);
  assert.equal(flatMain.y, 0);
  assert.equal(flatMain.pitch, 0);
  assert.equal(flatMain.isOnDownhillBranch, false);

  const descending = getEiffelRoadPose(-24.0, 0, -1);
  assert.ok(descending.y < -1.5, `Expected negative elevation on Montmartre ramp, got ${descending.y}`);
  assert.ok(descending.pitch < -0.1, `Expected nose-down pitch descending ramp, got ${descending.pitch}`);
  assert.equal(descending.isOnDownhillBranch, true);

  const ascending = getEiffelRoadPose(-24.0, 0, 1);
  assert.ok(ascending.y < -1.5);
  assert.ok(ascending.pitch > 0.1, `Expected nose-up pitch climbing ramp, got ${ascending.pitch}`);

  // 4. Phase 2: Cyberpunk aerial hover-cars bank during 90-degree turn and turn into perpendicular sky-canyon
  const aerialMid = evaluateAerialTurnPath(0, -32, 16, 1, 30, 5.0, -1);
  assert.equal(aerialMid.bankRoll, 0);
  assert.equal(aerialMid.z, -32);
  const aerialBanking = evaluateAerialTurnPath(33.5, -32, 16, 1, 30, 5.0, -1);
  assert.ok(Math.abs(aerialBanking.bankRoll) > 0.15, `Expected aerial banking roll during turn, got ${aerialBanking.bankRoll}`);
  const aerialCanyon = evaluateAerialTurnPath(48.0, -32, 16, 1, 30, 5.0, -1);
  assert.ok(aerialCanyon.z < -38, `Expected hover-car to continue down perpendicular -Z canyon, got z=${aerialCanyon.z}`);

  // 5. Phase 3: Anton / Beb / Duminiki cap-safe dual-state hair hides crown hair under cap or hood
  assert.deepEqual(resolveSecretNpcHairVisibility({ wearsCap: true, hoodUp: false }), {
    showHairCrown: false,
    showUnderCapTrim: true,
  });
  assert.deepEqual(resolveSecretNpcHairVisibility({ wearsCap: false, hoodUp: true }), {
    showHairCrown: false,
    showUnderCapTrim: true,
  });
  assert.deepEqual(resolveSecretNpcHairVisibility({ wearsCap: false, hoodUp: false }), {
    showHairCrown: true,
    showUnderCapTrim: true,
  });

  // 6. Phase 5: Brazilian Favela terrain elevation & house grounding (zero floating or buried homes)
  assert.equal(getFavelaHillHeight(0, -15.0), 0);
  const midHill = getFavelaHillHeight(-15, -28);
  const highHill = getFavelaHillHeight(-15, -42);
  assert.ok(midHill > 3 && highHill > midHill, `Expected rising favela terrain: mid=${midHill}, high=${highHill}`);
  const houseFloor = computeFavelaHouseFloorY(-15, -30, 2.8);
  const frontGround = getFavelaHillHeight(-15, -30 + 1.4);
  const backGround = getFavelaHillHeight(-15, -30 - 1.4);
  assert.ok(houseFloor >= frontGround + 0.14, 'House main floor must sit cleanly above downhill slope');
  assert.ok(houseFloor - 4.5 <= frontGround, 'Retaining plinth (-4.5) must anchor deeply below downhill terrain');
  assert.ok(houseFloor >= backGround - 0.72, 'House main floor must avoid burying windows inside uphill slope');
});

test('Extended Detail Polish Phase 2: Cold-climate drink bias rolls ~95% hot / ~5% iced on switzerland_hilltop & mt_everest and stays balanced elsewhere', () => {
  assert.deepEqual(getSceneryDrinkTempBias('switzerland_hilltop'), { hotWeight: 0.95, icedWeight: 0.05 });
  assert.deepEqual(getSceneryDrinkTempBias('mt_everest'), { hotWeight: 0.95, icedWeight: 0.05 });
  assert.deepEqual(getSceneryDrinkTempBias('busy_street'), { hotWeight: 0.5, icedWeight: 0.5 });

  // Deterministic LCG PRNG
  const makeRng = (seedInit: number) => {
    let s = seedInit >>> 0;
    return () => {
      s = (Math.imul(1664525, s) + 1013904223) >>> 0;
      return s / 0x100000000;
    };
  };

  for (const coldScenery of ['switzerland_hilltop', 'mt_everest'] as const) {
    const rng = makeRng(coldScenery === 'switzerland_hilltop' ? 12345 : 67890);
    let hotCount = 0;
    let icedCount = 0;
    const N = 2000;
    for (let i = 0; i < N; i++) {
      const order = spawnCustomerOrder(1, i, undefined, rng, coldScenery);
      if (isColdOrIcedOrder(order)) icedCount++;
      else hotCount++;
    }
    const hotRatio = hotCount / N;
    const icedRatio = icedCount / N;
    assert.ok(hotRatio >= 0.9, `Expected ${coldScenery} hotRatio >= 0.90, got ${hotRatio}`);
    assert.ok(
      icedRatio > 0 && icedRatio <= 0.1,
      `Expected ${coldScenery} icedRatio in (0, 0.10], got ${icedRatio}`
    );
  }

  // Non-cold scenery maintains balanced hot/iced mix
  const warmRng = makeRng(424242);
  let warmIced = 0;
  const N = 1000;
  for (let i = 0; i < N; i++) {
    const order = spawnCustomerOrder(1, i, undefined, warmRng, 'busy_street');
    if (isColdOrIcedOrder(order)) warmIced++;
  }
  const warmIcedRatio = warmIced / N;
  assert.ok(
    warmIcedRatio >= 0.3 && warmIcedRatio <= 0.7,
    `Expected balanced iced ratio on busy_street, got ${warmIcedRatio}`
  );
});

test('Extended Detail Polish Phase 2: Manual Patron Outfit control, Custom Mix, Opt-In Auto-Match & Double-Layer Secret NPC immunity', () => {
  const initial = createInitialGameState();
  // Default: autoMatch OFF, manual mode with Standard Casual (null)
  assert.equal(initial.patronOutfitAutoMatch, false);
  assert.equal(initial.patronOutfitMode, 'manual');
  assert.equal(initial.equippedPatronOutfitId, null);

  let state = unlockAllEverythingCheat(initial);

  // 1. Manual Single Equip ignores active scenery
  state = equipManualPatronOutfit(state, 'french');
  assert.equal(state.patronOutfitMode, 'manual');
  assert.equal(state.equippedPatronOutfitId, 'french');
  for (const scId of ALL_SCENERY_IDS) {
    const res = resolveActivePatronOutfit({
      activeScenery: scId,
      climateState: 'summer',
      unlockedPatronOutfits: state.unlockedPatronOutfits,
      mode: state.patronOutfitMode,
      equippedOutfitId: state.equippedPatronOutfitId,
      enabledCustomMixIds: state.enabledCustomPatronOutfits,
    });
    assert.equal(res.outfitId, 'french', `Manual equip must apply on ${scId}`);
  }

  // Standard Casual manual equip returns null across all sceneries
  state = equipManualPatronOutfit(state, null);
  assert.equal(state.equippedPatronOutfitId, null);
  const stdRes = resolveActivePatronOutfit({
    activeScenery: 'japanese_tranquility',
    climateState: 'summer',
    unlockedPatronOutfits: state.unlockedPatronOutfits,
    mode: 'manual',
    equippedOutfitId: null,
    enabledCustomMixIds: ['filipino', 'french'],
  });
  assert.equal(stdRes.outfitId, null);

  // 2. Custom Mix only returns outfits inside enabledCustomMixIds
  state = setPatronOutfitMode(state, 'custom_mix');
  const pool = ['filipino', 'french'] as const;
  for (let i = 0; i < 20; i++) {
    const res = resolveActivePatronOutfit({
      activeScenery: 'cyberpunk_neon',
      climateState: 'summer',
      unlockedPatronOutfits: state.unlockedPatronOutfits,
      mode: 'custom_mix',
      equippedOutfitId: 'ancient_japanese',
      enabledCustomMixIds: [...pool],
      rng: () => (i % 10) / 10,
    });
    assert.ok(res.outfitId !== null && (pool as readonly string[]).includes(res.outfitId));
  }

  // 3. Opt-in Auto-Match resolves accurately across all 9 sceneries
  assert.equal(Object.keys(SCENERY_TO_OUTFIT_MAP).length, 9);
  for (const scId of ALL_SCENERY_IDS) {
    const expected = SCENERY_TO_OUTFIT_MAP[scId];
    const climate = scId === 'mt_everest' || scId === 'switzerland_hilltop' ? 'winter' : 'summer';
    const res = resolveActivePatronOutfit({
      activeScenery: scId,
      climateState: climate,
      unlockedPatronOutfits: state.unlockedPatronOutfits,
      mode: 'auto_match',
      equippedOutfitId: 'ancient_japanese',
      enabledCustomMixIds: ['filipino'],
    });
    assert.equal(res.outfitId, expected, `Auto-match mismatch for ${scId}`);
  }

  // 4. Secret NPC (Beb / Anton / Duminiki) is 100% immune across ALL 3 modes and ALL 9 sceneries
  for (const mode of ['manual', 'custom_mix', 'auto_match'] as const) {
    for (const scId of ALL_SCENERY_IDS) {
      const secretRes = resolveActivePatronOutfit({
        activeScenery: scId,
        climateState: 'winter',
        unlockedPatronOutfits: state.unlockedPatronOutfits,
        mode,
        equippedOutfitId: 'french',
        enabledCustomMixIds: ['filipino', 'french', 'swiss'],
        isSecretNpc: true,
      });
      assert.equal(secretRes.outfitId, null, `Secret NPC must be immune in ${mode} on ${scId}`);
      assert.equal(secretRes.isSecretBypass, true);
    }
  }
});

test('Extended Detail Polish Phase 2: Pre-acceptance order crafting & serve anti-exploit guards', () => {
  // Unit guard checks
  assert.deepEqual(canStartOrderPrep({ acceptedOrders: [], activePrepCount: 0 }), {
    allowed: false,
    reason: 'no_accepted_order',
  });
  assert.deepEqual(
    canStartOrderPrep({
      acceptedOrders: [{ id: 'o1', acceptedAt: 100, pendingItemCount: 1 }],
      activePrepCount: 0,
    }),
    { allowed: true }
  );
  assert.deepEqual(
    canStartOrderPrep({
      acceptedOrders: [{ id: 'o1', acceptedAt: 100, pendingItemCount: 1 }],
      activePrepCount: 1,
    }),
    { allowed: false, reason: 'slot_cap_reached' }
  );
  assert.equal(canServePreparedItem(100, 150), false);
  assert.equal(canServePreparedItem(150, 150), true);
  assert.equal(canServePreparedItem(220, 150), true);

  // End-to-end state enforcement: 0 accepted orders blocks grind, quick_brew_step, and preparePastry
  let state = createInitialGameState();
  const blockedGrind = performCupAction(state, 'grind');
  assert.equal(blockedGrind.currentCup.hasGrounds, false);
  assert.ok(blockedGrind.lastActionFeedback.includes('Accept a customer'));

  const blockedPastry = preparePastry(state, 'croissant');
  assert.equal(blockedPastry.preparedPastry, null);
  assert.ok(blockedPastry.lastActionFeedback.includes('Accept a customer'));

  // Even if a pre-accepted cup were injected with createdAt < acceptedAt, serve MUST reject it!
  let acceptedState = acceptCustomerOrder(state, 'cust-initial-1');
  const acceptedAt = acceptedState.customers.find((c) => c.id === 'cust-initial-1')?.acceptedAt ?? 1000;
  acceptedState = {
    ...acceptedState,
    currentCup: {
      selectedVessel: 'hot-mug',
      hasGrounds: true,
      isTamped: true,
      hasEspresso: true,
      hasSteepedTea: false,
      hasSteamedMilk: true,
      hasIce: false,
      syrup: 'none',
      createdAt: acceptedAt - 500,
    },
  };
  const rejectedServe = serveCurrentCupToCustomer(acceptedState);
  assert.equal(rejectedServe.cupsServedToday, 0);
  assert.ok(rejectedServe.lastActionFeedback.includes('before accepting this order'));

  // Anti-stashing cap: with 1 accepted drink-only order and 1 active cup in progress, cannot also stash a pastry
  let normalState = acceptCustomerOrder(state, 'cust-initial-1');
  normalState = selectCupVessel(normalState, 'hot-mug');
  normalState = performCupAction(normalState, 'grind');
  assert.equal(normalState.currentCup.hasGrounds, true);
  const stashedPastry = preparePastry(normalState, 'croissant');
  assert.equal(stashedPastry.preparedPastry, null);
  // Modifying the existing in-progress cup is still allowed!
  normalState = performCupAction(normalState, 'tamp');
  assert.equal(normalState.currentCup.isTamped, true);
});

test('Detail Polish Phase 3: Global T-Junction curb geometry, vehicle turning clearance, and doorway cubic easing', () => {
  assert.ok(Math.abs(T_JUNCTION_OUTER_EDGE - 37.7) < 1e-6);
  assert.ok(T_JUNCTION_FAR_SIDEWALK_WIDTH >= 2.6, 'Far-side pedestrian sidewalk must be >= 2.6 units wide');
  assert.ok(
    Math.abs(T_JUNCTION_BUILDING_FRONT_X - (T_JUNCTION_OUTER_EDGE + T_JUNCTION_FAR_SIDEWALK_WIDTH)) < 1e-6,
    'End-of-road buildings must sit flush behind far-side pedestrian sidewalk'
  );
  // Default urban corner turn (turnStart=29.0, turnRadius=4.6) clears far-side curb with >= 0.6u margin
  assert.equal(hasCornerTurnCurbClearance(29.0, 4.6), true);
  // Oversized turn that reaches past 37.1u would clip the far-side curb and MUST fail clearance
  assert.equal(hasCornerTurnCurbClearance(33.5, 4.6), false);

  // Verify evaluateCornerTurnPath stays strictly inside T_JUNCTION_OUTER_EDGE across the full arc
  for (let u = 29.0; u <= 42.0; u += 0.5) {
    const poseRight = evaluateCornerTurnPath(u, -10.3, 1, 29.0, 4.6, -1);
    assert.ok(
      Math.abs(poseRight.x) <= T_JUNCTION_OUTER_EDGE - 1.5,
      `Turning vehicle at u=${u} overshot T-junction outer edge: x=${poseRight.x}`
    );
  }

  // Smooth cubic ease-in-out bounds & monotonicity for animated doorways
  assert.equal(easeInOutCubic(-0.2), 0);
  assert.equal(easeInOutCubic(0), 0);
  assert.equal(easeInOutCubic(0.5), 0.5);
  assert.equal(easeInOutCubic(1), 1);
  assert.equal(easeInOutCubic(1.5), 1);
  assert.ok(easeInOutCubic(0.25) < 0.25 && easeInOutCubic(0.75) > 0.75);
});

test('Detail Polish Phase 4: Procedural mountain ranges bake vertex colors, drop open-bottom skirts to skirtFloorY, and enforce Low vs High triangle budgets', () => {
  const lowRibbon = createMountainRangeRibbon({
    seed: 42,
    arcRadius: 120,
    startAngle: -1.0,
    endAngle: 1.0,
    depth: 36,
    peakCount: 4,
    minPeakHeight: 30,
    maxPeakHeight: 65,
    baseY: -24,
    skirtFloorY: -30,
    palette: SWISS_ALPINE,
    tier: 'low',
  });
  const highRibbon = createMountainRangeRibbon({
    seed: 42,
    arcRadius: 120,
    startAngle: -1.0,
    endAngle: 1.0,
    depth: 36,
    peakCount: 4,
    minPeakHeight: 30,
    maxPeakHeight: 65,
    baseY: -24,
    skirtFloorY: -30,
    palette: SWISS_ALPINE,
    tier: 'high',
  });

  // Both must have position, normal, color attributes & index buffer
  assert.ok(lowRibbon.attributes.position);
  assert.ok(lowRibbon.attributes.normal);
  assert.ok(lowRibbon.attributes.color);
  assert.ok(lowRibbon.index);
  assert.ok(highRibbon.index);

  const lowTris = lowRibbon.index.count / 3;
  const highTris = highRibbon.index.count / 3;
  assert.ok(lowTris < highTris, `Low tier (${lowTris}) should have fewer triangles than High tier (${highTris})`);
  assert.ok(lowTris <= 400, `Low tier mountain ribbon exceeded mobile triangle budget: ${lowTris}`);

  // Verify vertical skirt reaches skirtFloorY (-30) and peaks rise cleanly above baseY
  const pos = lowRibbon.attributes.position;
  let minY = Infinity;
  let maxY = -Infinity;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i);
    if (y < minY) minY = y;
    if (y > maxY) maxY = y;
  }
  assert.equal(minY, -30, 'Vertical skirt MUST ground strictly down to skirtFloorY');
  assert.ok(maxY > 0, 'Mountain ribbon peaks must rise well above baseY');

  // Verify createRidgedPeakGeometry & shared material / mesh guards
  const hornGeo = createRidgedPeakGeometry({
    seed: 99,
    radiusX: 40,
    radiusZ: 32,
    height: 55,
    baseY: 0,
    skirtFloorY: -26,
    palette: HIMALAYAN_HORN,
    tier: 'medium',
  });
  assert.ok(hornGeo.attributes.color);
  assert.ok(hornGeo.index);

  const sharedMat = createSharedMountainMaterial();
  assert.equal(sharedMat.vertexColors, true);
  assert.equal(sharedMat.flatShading, true);

  const mesh = createMountainRibbonMesh(
    {
      seed: 12,
      arcRadius: 90,
      startAngle: -0.9,
      endAngle: 0.9,
      depth: 28,
      peakCount: 3,
      minPeakHeight: 10,
      maxPeakHeight: 20,
      baseY: 0,
      skirtFloorY: -10,
      palette: MAYON_FOOTHILLS,
      tier: 'low',
    },
    sharedMat
  );
  assert.equal(mesh.castShadow, false);
  assert.equal(mesh.receiveShadow, false);
  assert.equal(mesh.userData.alwaysVisibleBackdrop, true);
  assert.equal(COASTAL_SIERRA.snowlineNormalized, 1.5);
  assert.equal(MAYON_FOOTHILLS.snowlineNormalized, 1.5);
});

test('Detail Polish Phase 5: Favela stepped hillside alley walker interpolation stays grounded across risers and lands flush on sidewalk at t=0', () => {
  // Street sidewalk arrival (t = 0) lands cleanly at y = 0.08
  const bottom = interpolateAlleyStepY(0, -5.2);
  assert.equal(bottom.y, 0.08);
  assert.ok(Math.abs(bottom.z - (-17.6)) < 1e-6);

  // Upper staircase (t = 0.5 and t = 1.0) rises monotonically above the hillside terrain
  const mid = interpolateAlleyStepY(0.5, -5.2);
  const top = interpolateAlleyStepY(1.0, -5.2);
  assert.ok(mid.y > bottom.y + 2.0, `Expected mid-stair elevation > bottom, got ${mid.y}`);
  assert.ok(top.y > mid.y + 3.0, `Expected top-stair elevation > mid, got ${top.y}`);
  assert.ok(top.z < mid.z && mid.z < bottom.z);

  // Clamping out-of-range inputs stays bounded and finite
  const under = interpolateAlleyStepY(-0.5, 6.2);
  const over = interpolateAlleyStepY(1.8, 6.2);
  assert.equal(under.y, 0.08);
  assert.ok(Number.isFinite(over.x) && Number.isFinite(over.y) && Number.isFinite(over.z));

  // Kyoto mamachari cyclist turn path (turnStartX = 29.0, turnRadius = 4.6) clears T-junction outer curb
  assert.equal(hasCornerTurnCurbClearance(29.0, 4.6, 0.45, 0.6), true);
});

test('Detail Truncation Fix Phase A: Articulated outdoor NPC & Kyoto cyclist enforce bone-parented accessory slots and batch immunity', () => {
  const npc = createArticulatedOutdoorNpc({
    skinHex: 0xdca57c,
    shirtHex: 0x0284c7,
    pantsHex: 0x1e293b,
    seed: 42,
  });
  assert.equal(npc.root.userData.outdoorOnly, true);
  assert.equal(npc.root.userData.skipStaticBatch, true);
  assert.equal(npc.root.userData.noMerge, true);

  // Strict bone-parenting check: accessories move rigidly with head/torso/hand joints (zero floating props)
  assert.equal(npc.slots.headwear.parent, npc.headPivot);
  assert.equal(npc.slots.backProp.parent, npc.torsoGroup);
  assert.equal(npc.slots.leftHandProp.parent, npc.leftElbowPivot);
  assert.equal(npc.slots.rightHandProp.parent, npc.rightElbowPivot);

  // Kyoto mamachari cyclist uses rotating tubular wheels + articulated rider with outdoor/batch guards
  const cyclist = createKyotoCyclist({ frameHex: 0x166534, jacketHex: 0x334155, seed: 11 });
  assert.equal(cyclist.group.userData.outdoorOnly, true);
  assert.equal(cyclist.group.userData.skipStaticBatch, true);
  assert.ok(cyclist.frontWheel.children.length >= 6, 'Front wheel must include spoked hub + tire');
  assert.ok(cyclist.rearWheel.children.length >= 6, 'Rear wheel must include spoked hub + tire');
});

test('Detail Truncation Fix Phase B: Seamless sidewalk-to-doorway handoff waits for door clearance (>=0.85) and closed recycle (<=0.05)', () => {
  // Entry flow: waits for door >= 0.85 before stepping into foyer
  const waitIn = evaluateDoorwayEntryStep('WaitDoorOpenIn', 0.5, 0);
  assert.equal(waitIn.nextPhase, 'WaitDoorOpenIn');
  assert.equal(waitIn.wantDoorOpen, true);

  const stepIn = evaluateDoorwayEntryStep('WaitDoorOpenIn', DOORWAY_OPEN_PASS_THRESHOLD, 0);
  assert.equal(stepIn.nextPhase, 'StepIntoFoyer');

  // Inside foyer: NEVER recycles off-screen while door is still open (> 0.05)
  const stillOpen = evaluateDoorwayEntryStep('HiddenInFoyer', 0.4, 1);
  assert.equal(stillOpen.nextPhase, 'HiddenInFoyer');
  assert.equal(stillOpen.shouldRecycleOffscreen, false);

  const closedRecycle = evaluateDoorwayEntryStep('HiddenInFoyer', DOORWAY_CLOSED_RECYCLE_THRESHOLD, 1);
  assert.equal(closedRecycle.nextPhase, 'RecycledOffscreen');
  assert.equal(closedRecycle.shouldRecycleOffscreen, true);

  // Exit flow: ONLY selects off-screen pedestrians (never pops in on open sidewalk)
  assert.equal(isPedestrianOffscreenForDoorwayExit(4.2, false, false), false);
  assert.equal(isPedestrianOffscreenForDoorwayExit(-28.0, false, false), true);
  assert.equal(isPedestrianOffscreenForDoorwayExit(-28.0, true, false), false);
  assert.equal(isPedestrianOffscreenForDoorwayExit(-28.0, false, true), false);

  // Exit waits for door >= 0.85 before stepping out, then hands seamlessly to SidewalkWalk
  assert.equal(evaluateDoorwayExitStep('WaitDoorOpenOut', 0.6, 0).nextPhase, 'WaitDoorOpenOut');
  assert.equal(evaluateDoorwayExitStep('WaitDoorOpenOut', 0.9, 0).nextPhase, 'StepOntoSidewalk');
  const handoff = evaluateDoorwayExitStep('TurnOntoSidewalk', 0.1, 1);
  assert.equal(handoff.nextPhase, 'SidewalkWalk');
  assert.equal(handoff.releaseToSidewalk, true);
});

test('Detail Truncation Fix Phase C: Cyberpunk hover-cars survive static batching intact and clean highway has zero emissive neon glow', () => {
  const container = new THREE.Group();
  const hoverCar = createCyberHoverCar({ isPolice: true });
  assert.equal(hoverCar.group.userData.skipStaticBatch, true);
  const initialChildCount = hoverCar.group.children.length;
  assert.ok(initialChildCount >= 12, 'Watertight hover-car must have hull, canopy, pontoons, lights, thrusters');
  container.add(hoverCar.group);

  // Run batchStaticMeshesByMaterial — MUST NOT rip or strip any hover-car sub-meshes!
  batchStaticMeshesByMaterial(container);
  assert.equal(
    hoverCar.group.children.length,
    initialChildCount,
    'skipStaticBatch guard must preserve 100% of hover-car sub-meshes after batching'
  );

  // Verify zero emissive road glow on clean charcoal Cyberpunk highway
  const highway = createCleanCyberHighwayOverlay();
  let checkedMaterials = 0;
  highway.traverse((obj) => {
    const mesh = obj as THREE.Mesh;
    if (mesh.isMesh && mesh.material instanceof THREE.MeshStandardMaterial) {
      checkedMaterials++;
      assert.equal(mesh.material.emissive.getHex(), 0x000000, 'Cyberpunk road must have zero emissive neon bleed');
    }
  });
  assert.ok(checkedMaterials >= 3);
});

test('Detail Truncation Fix Phase D: Mountain range ribbon locks ALL 4 perimeter edges (front, back, left, right) down to skirtFloorY', () => {
  const skirtY = -36;
  const geo = createMountainRangeRibbon({
    seed: 555,
    arcRadius: 120,
    startAngle: -1.4,
    endAngle: 1.4,
    depth: 36,
    peakCount: 4,
    minPeakHeight: 24,
    maxPeakHeight: 48,
    baseY: -12,
    skirtFloorY: skirtY,
    palette: COASTAL_SIERRA,
    tier: 'low',
  });
  const pos = geo.attributes.position;
  // Low tier ribbon dimensions: widthSegs = 22 (23 cols), depthSegs = 4 (7 rows incl. front/back skirts)
  const cols = 23;
  const rows = pos.count / cols;
  assert.equal(Number.isInteger(rows), true);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const isPerimeter = r === 0 || r === rows - 1 || c === 0 || c === cols - 1;
      if (isPerimeter) {
        const idx = r * cols + c;
        assert.equal(
          pos.getY(idx),
          skirtY,
          `Perimeter vertex (row=${r}, col=${c}) must lock strictly to skirtFloorY=${skirtY}`
        );
      }
    }
  }
});

test('Cat Cosmetics Expansion: Secret Skeleton Outfits (Warm White/Gray/Black), Top Hat ($250 x3), Mustache ($50 x3 in Eyewear), Platinum Chain (Golden Espresso), and Monocle ($50k Revenue)', () => {
  let state = createInitialGameState();
  state.cash = 5000;

  // 1. Secret Cat Skeleton variants MUST remain invisible & non-purchasable until dino_costume is unlocked
  const skeletonIds = ['skeleton_warm_white', 'skeleton_gray', 'skeleton_black'] as const;
  for (const id of skeletonIds) {
    const spec = getCatCosmeticSpec(id);
    assert.equal(spec.cost, 350);
    assert.equal(spec.slot, 'full_suit');
    assert.equal(isCatCosmeticVisibleInShop(spec, state.unlockedCosmetics), false);
    const blocked = purchaseCatCosmetic(state, id);
    assert.equal(blocked.unlockedCosmetics.includes(id), false);
    assert.equal(blocked.cash, 5000);
  }

  // 2. Cat Mustache ($50 x3) lives in Eyewear and purchases cleanly
  const mustacheIds = ['mustache_black', 'mustache_brown', 'mustache_white'] as const;
  for (const id of mustacheIds) {
    const spec = getCatCosmeticSpec(id);
    assert.equal(spec.slot, 'eyewear');
    assert.equal(spec.cost, 50);
    assert.equal(isCatCosmeticVisibleInShop(spec, state.unlockedCosmetics), true);
    state = purchaseCatCosmetic(state, id);
    assert.ok(state.unlockedCosmetics.includes(id));
  }
  assert.equal(state.cash, 5000 - 150);

  // 3. Cat Top Hat ($250 x3) lives in Headwear and purchases cleanly
  const topHatIds = ['top_hat_white', 'top_hat_black', 'top_hat_gray'] as const;
  for (const id of topHatIds) {
    const spec = getCatCosmeticSpec(id);
    assert.equal(spec.slot, 'headwear');
    assert.equal(spec.cost, 250);
    state = purchaseCatCosmetic(state, id);
    assert.ok(state.unlockedCosmetics.includes(id));
  }
  assert.equal(state.cash, 5000 - 150 - 750);

  // 4. Buy the original 7 shop items + reach $50k Golden Espresso -> unlocks Platinum Chain, Monocle ($50k), AND Dino Costume!
  for (const id of [
    'glasses',
    'thuglife_glasses',
    'cloth_pink',
    'cloth_yellow',
    'cloth_blue',
    'cloth_white',
    'cloth_orange',
  ] as const) {
    state = purchaseCatCosmetic(state, id);
  }
  assert.equal(state.unlockedCosmetics.includes('platinum_chain'), false);
  assert.equal(state.unlockedCosmetics.includes('monocle'), false);
  assert.equal(state.unlockedCosmetics.includes('dino_costume'), false);

  state = reachGoldenMachineMilestone(state);
  assert.ok(state.unlockedCosmetics.includes('platinum_chain'), 'Platinum Chain must auto-unlock with Golden Espresso');
  assert.ok(state.unlockedCosmetics.includes('monocle'), 'Monocle must auto-unlock at $50k gross revenue');
  assert.ok(state.unlockedCosmetics.includes('dino_costume'), 'Dinosaur Costume must unlock on 9/9 base cosmetics');

  // 5. Once dino_costume is unlocked, all 3 Secret Cat Skeleton outfits become visible and purchasable for $350 each
  state.cash = 1500;
  for (const id of skeletonIds) {
    const spec = getCatCosmeticSpec(id);
    assert.equal(isCatCosmeticVisibleInShop(spec, state.unlockedCosmetics), true);
    state = purchaseCatCosmetic(state, id);
    assert.ok(state.unlockedCosmetics.includes(id));
  }
  assert.equal(state.cash, 1500 - 1050);

  // 6. Equip Platinum Chain, Monocle, and Skeleton full suit
  state = equipCatCosmetic(state, 'champy', 'platinum_chain', 'neckwear');
  state = equipCatCosmetic(state, 'champy', 'monocle', 'eyewear');
  state = equipCatCosmetic(state, 'champy', 'skeleton_warm_white', 'full_suit');
  const eff = getEffectiveVisibleLoadout(state.catLoadouts.champy);
  assert.equal(eff.neckwear, 'platinum_chain');
  assert.equal(eff.eyewear, 'monocle');
  assert.equal(eff.full_suit, 'skeleton_warm_white');
  assert.equal(eff.headwear, null);
  assert.equal(eff.body, null);
});

test('Radio & External Audio Overhaul: strictly allows PH & US channels only, includes PH staples, rejects India/Pakistan/dead hosts, and parses tab audio titles', () => {
  assert.equal(isAllowedRadioCountry('PH'), true);
  assert.equal(isAllowedRadioCountry('US'), true);
  assert.equal(isAllowedRadioCountry('IN'), false);
  assert.equal(isAllowedRadioCountry('PK'), false);
  assert.equal(isAllowedRadioCountry('GB'), false);
  assert.equal(isAllowedRadioCountry('JP'), false);

  assert.ok(CURATED_RADIO_STATIONS.length >= 10);
  for (const st of CURATED_RADIO_STATIONS) {
    assert.ok(
      st.countryCode === 'PH' || st.countryCode === 'US',
      `Curated station ${st.id} had disallowed country ${st.countryCode}`
    );
    for (const url of resolveStationMirrorUrls(st)) {
      assert.ok(!url.includes('radioca.st'), `Dead host radioca.st found in ${st.id}: ${url}`);
    }
  }

  const phNames = CURATED_RADIO_STATIONS.filter((s) => s.countryCode === 'PH').map((s) =>
    s.name.toLowerCase()
  );
  assert.ok(phNames.some((n) => n.includes('90.7') && n.includes('love radio')), 'Missing 90.7 Love Radio');
  assert.ok(phNames.some((n) => n.includes('101.1') || n.includes('yes')), 'Missing 101.1 Yes FM');
  assert.ok(phNames.some((n) => n.includes('101.5') || n.includes('101.7')), 'Missing 101.5/101.7 FM');
  assert.ok(phNames.some((n) => n.includes('bombo radyo')), 'Missing Bombo Radyo');
  assert.ok(CURATED_RADIO_STATIONS.some((s) => s.countryCode === 'US'), 'Must include US radio stations');

  const filtered = filterVerifiedRadioStations([
    { stationuuid: 'ph1', name: '90.7 Love Radio', url_resolved: 'https://azura.loveradio.com.ph/listen/love_radio_manila/radio.mp3', codec: 'MP3', countrycode: 'PH' },
    { stationuuid: 'us1', name: 'SomaFM Groove', url_resolved: 'https://ice1.somafm.com/groovesalad-128-mp3', codec: 'MP3', countrycode: 'US' },
    { stationuuid: 'in1', name: 'Bollywood FM', url_resolved: 'https://stream.india.example/radio.mp3', codec: 'MP3', countrycode: 'IN' },
    { stationuuid: 'pk1', name: 'Karachi FM', url_resolved: 'https://stream.pakistan.example/radio.mp3', codec: 'MP3', countrycode: 'PK' },
    { stationuuid: 'gb1', name: 'London Radio', url_resolved: 'https://stream.uk.example/radio.mp3', codec: 'MP3', countrycode: 'GB' },
    { stationuuid: 'dead1', name: 'Dead PH Stream', url_resolved: 'https://s2.radioca.st/stream', codec: 'MP3', countrycode: 'PH' },
  ]);
  assert.equal(filtered.length, 2);
  assert.deepEqual(
    filtered.map((s) => s.countryCode),
    ['PH', 'US']
  );

  const yt = parseCapturedTabTitle('Laufey - From The Start - YouTube Music');
  assert.equal(yt.artist, 'Laufey');
  assert.equal(yt.title, 'From The Start');
  assert.equal(yt.sourceApp, 'YouTube Music');

  const sp = parseCapturedTabTitle('Coffee Shop Jazz • Cozy Beats | Spotify');
  assert.equal(sp.title, 'Coffee Shop Jazz');
  assert.equal(sp.artist, 'Cozy Beats');
  assert.equal(sp.sourceApp, 'Spotify Web');
});

test('Optimization Batch: Favela dancer walks cleanly from far off-view with extended sidewalk travel', () => {
  assert.ok(FAVELA_DANCER_WALK_START_X <= -20, 'Dancer must enter from far off-view left');
  assert.ok(FAVELA_DANCER_WALK_END_X >= 20, 'Dancer must exit far off-view right');
  assert.ok(FAVELA_DANCER_PHASE_DURATIONS.walk_in >= 9, 'Walk-in duration must match natural stride');
  assert.ok(FAVELA_DANCER_PHASE_DURATIONS.walk_out >= 9, 'Walk-out duration must match natural stride');
});

test('Optimization Batch: Customer dynamic facial expressions react to mood meter and show ^ ^ + D smile when served above 60 mood', () => {
  // Live mood meter states while ordering
  assert.equal(resolveCustomerFaceExpression({ state: 'ordering', moodPercent: 88 }), 'happy');
  assert.equal(resolveCustomerFaceExpression({ state: 'ordering', moodPercent: 50 }), 'neutral');
  assert.equal(resolveCustomerFaceExpression({ state: 'ordering', moodPercent: 25 }), 'worried');
  assert.equal(resolveCustomerFaceExpression({ state: 'ordering', moodPercent: 10 }), 'angry');

  // Served above 60 mood -> delighted (^ ^ eyes + "D" smile)
  assert.equal(
    resolveCustomerFaceExpression({ state: 'seated', moodPercent: 80, servedMood: 61 }),
    'delighted'
  );
  assert.equal(
    resolveCustomerFaceExpression({ state: 'departing', moodPercent: 75, servedMood: 85 }),
    'delighted'
  );
  // Served at or below 60 mood -> regular happy / neutral
  assert.equal(
    resolveCustomerFaceExpression({ state: 'seated', moodPercent: 60, servedMood: 60 }),
    'happy'
  );
  assert.equal(
    resolveCustomerFaceExpression({ state: 'seated', moodPercent: 30, servedMood: 30 }),
    'neutral'
  );
  // Expired or wrong-order complaint -> angry
  assert.equal(
    resolveCustomerFaceExpression({ state: 'departing', moodPercent: 0, moodExpired: true }),
    'angry'
  );
  assert.equal(
    resolveCustomerFaceExpression({ state: 'departing', moodPercent: 90, complaintDeparting: true }),
    'angry'
  );

  // End-to-end serve stamps servedMood > 60 on the customer order
  let state = createInitialGameState();
  state = acceptCustomerOrder(state, 'cust-initial-1');
  state.customers = state.customers.map((c) =>
    c.id === 'cust-initial-1' ? { ...c, mood: 82, patience: 82 } : c
  );
  state.currentCup = {
    selectedVessel: 'hot-mug',
    hasGrounds: true,
    isTamped: true,
    hasEspresso: true,
    hasSteepedTea: false,
    hasSteamedMilk: true,
    hasIce: false,
    syrup: 'none',
    createdAt: Date.now(),
  };
  const served = serveCurrentCupToCustomer(state);
  const maya = served.customers.find((c) => c.id === 'cust-initial-1');
  assert.ok(maya);
  assert.equal(maya.servedMood, 82);
  assert.equal(
    resolveCustomerFaceExpression({
      state: maya.state,
      moodPercent: maya.mood,
      servedMood: maya.servedMood,
    }),
    'delighted'
  );
});

test('Optimization Batch: Cat Shop Sunglasses ($20) and 3 Necktie variants ($50 each incl. Saul Goodman yellow) purchase, equip, and persist', () => {
  const shadesSpec = getCatCosmeticSpec('sunglasses');
  assert.equal(shadesSpec.slot, 'eyewear');
  assert.equal(shadesSpec.cost, 20);

  const tieIds = ['necktie_black', 'necktie_white', 'necktie_saul_yellow'] as const;
  for (const id of tieIds) {
    const spec = getCatCosmeticSpec(id);
    assert.equal(spec.slot, 'neckwear');
    assert.equal(spec.cost, 50);
    assert.equal(spec.variantGroup, 'necktie');
  }

  let state = createInitialGameState();
  state.cash = 500;
  state = purchaseCatCosmetic(state, 'sunglasses');
  assert.equal(state.cash, 480);
  assert.ok(state.unlockedCosmetics.includes('sunglasses'));

  for (const id of tieIds) {
    state = purchaseCatCosmetic(state, id);
    assert.ok(state.unlockedCosmetics.includes(id));
  }
  assert.equal(state.cash, 480 - 150);

  state = equipCatCosmetic(state, 'champy', 'sunglasses', 'eyewear');
  state = equipCatCosmetic(state, 'champy', 'necktie_saul_yellow', 'neckwear');
  const restored = importSaveJson(exportSaveJson(state));
  assert.ok(restored);
  assert.equal(restored.catLoadouts.champy?.eyewear, 'sunglasses');
  assert.equal(restored.catLoadouts.champy?.neckwear, 'necktie_saul_yellow');
});

test('Optimization Batch: Secret NPC variant routing enforces helmet for delivery, exclusive hike for Mt. Everest, and all 4 exact .js assets partition & animate cleanly', async () => {
  // Delivery always uses helmet (even on Mt. Everest)
  assert.equal(
    resolveSecretNpcModelVariant({ activeScenery: 'mt_everest', isDeliveryRider: true, wearsCap: false }),
    'helmet'
  );
  assert.equal(
    resolveSecretNpcModelVariant({ activeScenery: 'busy_street', isDeliveryRider: true, wearsCap: true }),
    'helmet'
  );

  // Mt. Everest non-delivery ALWAYS uses hike exclusively
  assert.equal(
    resolveSecretNpcModelVariant({ activeScenery: 'mt_everest', isDeliveryRider: false, wearsCap: true }),
    'hike'
  );
  assert.equal(
    resolveSecretNpcModelVariant({ activeScenery: 'mt_everest', isDeliveryRider: false, wearsCap: false }),
    'hike'
  );

  // Other sceneries NEVER use hike; alternate cleanly between hat and default
  for (const scenery of ALL_SCENERY_IDS) {
    if (scenery === 'mt_everest') continue;
    assert.equal(
      resolveSecretNpcModelVariant({ activeScenery: scenery, isDeliveryRider: false, wearsCap: true }),
      'hat'
    );
    assert.equal(
      resolveSecretNpcModelVariant({ activeScenery: scenery, isDeliveryRider: false, wearsCap: false }),
      'default'
    );
  }

  // Verify all 4 imported `.js` modules build, partition into articulated joints, and animate cleanly
  const prevDoc = (globalThis as { document?: unknown }).document;
  if (!prevDoc) {
    (globalThis as { document?: unknown }).document = {
      createElementNS: () => ({
        addEventListener() {},
        removeEventListener() {},
        src: '',
      }),
    };
  }
  try {
    for (const variant of ['default', 'hat', 'helmet', 'hike'] as const) {
      const rig = await buildSecretNpcAssetRig(variant);
      assert.equal(rig.variant, variant);
      assert.ok(rig.meshCounts.total >= 80, `${variant} should contain >= 80 meshes, got ${rig.meshCounts.total}`);
      assert.ok(rig.meshCounts.neck > 0, `${variant} missing head/neck meshes`);
      assert.ok(rig.meshCounts.torso > 0, `${variant} missing torso meshes`);
      assert.ok(rig.meshCounts.leftUpperArm + rig.meshCounts.leftForearm > 0, `${variant} missing left arm meshes`);
      assert.ok(rig.meshCounts.rightUpperArm + rig.meshCounts.rightForearm > 0, `${variant} missing right arm meshes`);
      assert.ok(rig.meshCounts.leftThigh + rig.meshCounts.leftShin > 0, `${variant} missing left leg meshes`);
      assert.ok(rig.meshCounts.rightThigh + rig.meshCounts.rightShin > 0, `${variant} missing right leg meshes`);

      // Drive a lively walk pose & verify joints respond without NaN
      updateSecretNpcAssetPose(rig, {
        walkBlend: 1,
        seatedBlend: 0,
        walkPhase: 1.2,
        elapsed: 4.5,
        seed: 7,
        pelvisYOffset: 0.02,
        pelvisRollZ: 0.03,
        torsoYawY: -0.05,
        torsoRollZ: -0.02,
        neckPitchX: 0.04,
        neckYawY: 0.08,
        neckRollZ: 0,
        leftHipX: 0.42,
        rightHipX: -0.42,
        leftKneeX: 0.3,
        rightKneeX: 0.05,
        leftShoulderX: -0.35,
        leftElbowX: -0.25,
        rightShoulderX: 0.35,
        rightElbowX: -0.25,
      });
      assert.ok(Number.isFinite(rig.pelvisPivot.position.y));
      assert.ok(Math.abs(rig.leftHipPivot.rotation.x) > 0.1);
      assert.ok(Math.abs(rig.torsoPivot.rotation.y) > 0.01);
    }
  } finally {
    if (!prevDoc) {
      delete (globalThis as { document?: unknown }).document;
    }
  }
});

test('Optimization Batch 2: Secret NPC delivery rider enforces secretnpchelmet.js variant and animates scooter riding & stowing poses', async () => {
  const prevDoc = (globalThis as { document?: unknown }).document;
  if (!prevDoc) {
    (globalThis as { document?: unknown }).document = {
      createElementNS: () => ({
        addEventListener: () => {},
        removeEventListener: () => {},
        style: {},
      }),
    };
  }
  try {
    const baseState = createInitialGameState();
    const state = {
      ...baseState,
      phase: 'playing' as const,
      activeScenery: 'mt_everest' as const,
      secretNpcCooldownRemaining: 0,
      regularCustomersSinceLastRider: 5,
      nextCustomerSpawnTimer: 0.01,
      customers: [],
    };
    // Low deterministic RNG forces delivery rider spawn AND secret NPC rider roll
    const rng = () => 0.01;
    const nextState = advanceSimulationTick(state, 0.1, { rng });
    const order = nextState.customers[0];
    assert.ok(order, 'Expected advanceSimulationTick to spawn a customer');
    assert.equal(order.isDeliveryRider, true);
    assert.equal(order.isSecretNpc, true);
    assert.equal(
      order.secretNpcAppearance?.modelVariant,
      'helmet',
      'Secret NPC delivery rider must always enforce helmet variant even on Mt. Everest'
    );

    const { buildSecretNpcAssetRig, updateSecretNpcAssetPose } = await import('./secretNpc3d');
    const helmetRig = await buildSecretNpcAssetRig('helmet');
    assert.equal(helmetRig.variant, 'helmet');
    updateSecretNpcAssetPose(helmetRig, {
      walkBlend: 0,
      seatedBlend: 1,
      walkPhase: 0,
      elapsed: 2.0,
      seed: 1,
      pelvisYOffset: -0.14,
      pelvisRollZ: 0,
      torsoYawY: 0,
      torsoRollZ: 0,
      neckPitchX: 0,
      neckYawY: 0,
      neckRollZ: 0,
      leftHipX: -1.15,
      rightHipX: -1.15,
      leftKneeX: 1.15,
      rightKneeX: 1.15,
      leftShoulderX: -0.78,
      leftElbowX: -0.35,
      rightShoulderX: -0.78,
      rightElbowX: -0.35,
      isRidingScooter: true,
    });
    assert.ok(helmetRig.leftHipPivot.rotation.x < -0.8, 'Scooter ride pose must bend hips');
    assert.ok(helmetRig.leftKneePivot.rotation.x > 0.8, 'Scooter ride pose must bend knees');

    updateSecretNpcAssetPose(helmetRig, {
      walkBlend: 0,
      seatedBlend: 0,
      walkPhase: 0,
      elapsed: 3.0,
      seed: 1,
      pelvisYOffset: 0,
      pelvisRollZ: 0,
      torsoYawY: 0,
      torsoRollZ: 0,
      neckPitchX: 0.16,
      neckYawY: 0,
      neckRollZ: 0,
      leftHipX: 0,
      rightHipX: 0,
      leftKneeX: 0,
      rightKneeX: 0,
      leftShoulderX: -1.05,
      leftElbowX: -0.45,
      rightShoulderX: -1.05,
      rightElbowX: -0.45,
      isStowingScooter: true,
    });
    assert.ok(helmetRig.leftShoulderPivot.rotation.x < -0.6, 'Scooter stow pose must reach into cargo box');
  } finally {
    if (!prevDoc) {
      delete (globalThis as { document?: unknown }).document;
    }
  }
});

test('Optimization Batch 2: Regular customers predominantly dine in (~75%) and counter exits route into queue bypass lane', async () => {
  let seed = 1337;
  const rng = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 0x100000000;
  };
  let dineInCount = 0;
  const total = 240;
  for (let i = 0; i < total; i++) {
    const order = spawnCustomerOrder(1, i, undefined, rng, 'busy_street');
    if (order.orderType === 'dine-in') dineInCount++;
  }
  const dineInRatio = dineInCount / total;
  assert.ok(
    dineInRatio >= 0.67 && dineInRatio <= 0.83,
    `Expected regular dine-in ratio around 75%, got ${(dineInRatio * 100).toFixed(1)}%`
  );

  const { buildChairSafeExitWaypoints } = await import('./npcPhysicsAndSteering');
  const exitPts = buildChairSafeExitWaypoints({
    from: { x: -1.18, z: -0.82 },
    goal: { x: 9.2, z: -8.15 },
    seatExitOrigin: null,
    tables: LOUNGE_TABLE_LAYOUT,
    egressLaneX: 0.28,
    doorX: -0.85,
    corridorZ: -1.78,
    centerAisleZ: -3.65,
  });
  assert.ok(
    exitPts.some((pt) => pt.x >= 0.25 && pt.z > -4.6 && pt.z < -0.7),
    'Exiting from counter pickup must step east into egress bypass lane to clear the ordering queue column'
  );
});

test('Optimization Batch 2: Overlook NPC rig exposes customer-grade micro-detail meshes and Low-graphics distance LOD', async () => {
  const THREE = await import('three');
  const { createArticulatedOutdoorNpc, updateOutdoorNpcDetailLod } = await import('./outdoorNpcRig');
  const container = new THREE.Group();
  const nearRig = createArticulatedOutdoorNpc({
    shirtHex: 0x2563eb,
    pantsHex: 0x1e293b,
    hairStyle: 'short',
    seed: 5,
  });
  nearRig.root.position.set(0, 0, 0);
  const farRig = createArticulatedOutdoorNpc({
    shirtHex: 0xdc2626,
    pantsHex: 0x334155,
    hairStyle: 'bun',
    seed: 1,
  });
  farRig.root.position.set(0, 0, -28);
  container.add(nearRig.root, farRig.root);
  container.updateMatrixWorld(true);

  assert.ok(nearRig.detailNodes.length >= 16, 'Overlook NPC should have customer-grade facial, hair, garment & sneaker details');
  assert.ok(farRig.detailNodes.length >= 16, 'Overlook NPC bun/crossbody variant should expose detailNodes');

  const camPos = new THREE.Vector3(0, 1.8, 4);
  updateOutdoorNpcDetailLod(container, camPos, true, 16);
  assert.equal(nearRig.detailNodes.every((n) => n.visible), true, 'Near NPC keeps full detail on Low graphics');
  assert.equal(farRig.detailNodes.every((n) => !n.visible), true, 'Far NPC culls micro-detail on Low graphics');

  updateOutdoorNpcDetailLod(container, camPos, false, 16);
  assert.equal(farRig.detailNodes.every((n) => n.visible), true, 'Far NPC restores full detail on Medium/High/Max graphics');
});

test('Optimization Batch 3: Cookie Jar password strictly validates DAISY (trimmed, case-insensitive)', async () => {
  const { COOKIE_JAR_PASSWORD, isValidCookieJarPassword } = await import('./rules');
  assert.equal(COOKIE_JAR_PASSWORD, 'DAISY');
  assert.equal(isValidCookieJarPassword('DAISY'), true);
  assert.equal(isValidCookieJarPassword('daisy'), true);
  assert.equal(isValidCookieJarPassword('  Daisy  '), true);
  assert.equal(isValidCookieJarPassword(''), false);
  assert.equal(isValidCookieJarPassword('DAIS'), false);
  assert.equal(isValidCookieJarPassword('DAISY!'), false);
  assert.equal(isValidCookieJarPassword('COOKIE'), false);
});

test('Optimization Batch 3: Strict Secret NPC 4-variant enforcement never leaks helmet onto non-riders or passerby', async () => {
  const { enforceSecretNpcAppearance } = await import('./rules');

  // Corrupt non-rider appearance carrying 'helmet' MUST be stripped back to default or hat
  const sanitizedDefault = enforceSecretNpcAppearance(
    { wearsCap: false, hoodUp: false, wearsCharcoalTee: false, modelVariant: 'helmet' },
    { activeScenery: 'busy_street', isDeliveryRider: false }
  );
  assert.equal(sanitizedDefault.modelVariant, 'default');
  assert.equal(sanitizedDefault.wearsCap, false);

  const sanitizedHat = enforceSecretNpcAppearance(
    { wearsCap: true, hoodUp: false, wearsCharcoalTee: false, modelVariant: 'helmet' },
    { activeScenery: 'busy_street', isDeliveryRider: false }
  );
  assert.equal(sanitizedHat.modelVariant, 'hat');
  assert.equal(sanitizedHat.wearsCap, true);

  // Mt. Everest non-rider strictly resolves to 'hike' (secretnpchike.js)
  const sanitizedHike = enforceSecretNpcAppearance(
    { wearsCap: true, hoodUp: false, wearsCharcoalTee: false, modelVariant: 'helmet' },
    { activeScenery: 'mt_everest', isDeliveryRider: false }
  );
  assert.equal(sanitizedHike.modelVariant, 'hike');

  // Delivery rider strictly resolves to 'helmet' (secretnpchelmet.js), even on Mt. Everest
  const sanitizedRider = enforceSecretNpcAppearance(
    { wearsCap: true, hoodUp: false, wearsCharcoalTee: false, modelVariant: 'default' },
    { activeScenery: 'mt_everest', isDeliveryRider: true }
  );
  assert.equal(sanitizedRider.modelVariant, 'helmet');
  assert.equal(sanitizedRider.wearsCap, false);
});

test('Optimization Batch 3: Order acceptance is disabled until customer reaches the indoor counter', async () => {
  const { isCustomerAtCounter, markCustomerAtCounter } = await import('./rules');
  const base = createInitialGameState();
  const outsideGuest = spawnCustomerOrder(1, 42, undefined, () => 0.4, 'busy_street');
  assert.equal(outsideGuest.timerStarted, false, 'Newly spawned outdoor customer starts with timerStarted = false');
  assert.equal(isCustomerAtCounter(outsideGuest), false);

  const stateWithWalkingGuest = {
    ...base,
    customers: [outsideGuest],
    pinnedOrderId: null,
  };

  // Attempting to accept while customer is still outside / walking in MUST be ignored
  const premature = acceptCustomerOrder(stateWithWalkingGuest, outsideGuest.id, 10_000);
  assert.equal(premature.customers[0].orderAccepted, false);
  assert.equal(premature.customers[0].timerStarted, false);

  // Once customer physically reaches the indoor counter queue, markCustomerAtCounter unlocks acceptance
  const arrived = markCustomerAtCounter(premature, outsideGuest.id);
  assert.equal(arrived.customers[0].timerStarted, true);
  assert.equal(isCustomerAtCounter(arrived.customers[0]), true);
  assert.equal(arrived.pinnedOrderId, outsideGuest.id);

  const accepted = acceptCustomerOrder(arrived, outsideGuest.id, 12_000);
  assert.equal(accepted.customers[0].orderAccepted, true);
});

test('Optimization Batch 3: Matcha uses dedicated 3-stage ceremonial duration distinct from standard syrup', async () => {
  const { getStepDurationMs } = await import('./rules');
  const state = createInitialGameState();
  const matchaMs = getStepDurationMs(state, 'add_syrup', 'matcha');
  const vanillaMs = getStepDurationMs(state, 'add_syrup', 'vanilla');
  assert.equal(matchaMs, 2450);
  assert.equal(vanillaMs, 1100);
  assert.ok(matchaMs > vanillaMs, 'Matcha scoop-whisk-pour ceremony should have its own longer duration');
});

test('Dedicated Station 3 (Cup Station): order acceptance auto-advances 2->3, cup pick auto-advances 3->4/5, and premature brew auto-jumps with pulsing highlight', () => {
  const baseNow = 50_000;
  let state = createInitialGameState();
  state = { ...state, activeStation: 2 };

  // 1. Accepting an espresso drink order at Station 2 auto-advances directly to Station 3 (Cup Station)
  state = acceptCustomerOrder(state, 'cust-initial-1', baseNow);
  assert.equal(state.activeStation, 3);

  // 2. If player manually jumps to Station 4 (Espresso) and clicks Grind without picking a cup,
  //    anti-stuck auto-jump snaps back to Station 3 and activates cupPromptPulseUntilMs!
  const jumpedToEspresso = { ...state, activeStation: 4 as const };
  const redirected = performCupAction(jumpedToEspresso, 'grind', undefined, baseNow + 100);
  assert.equal(redirected.activeStation, 3);
  assert.equal(redirected.currentCup.hasGrounds, false);
  assert.ok((redirected.cupPromptPulseUntilMs ?? 0) > baseNow + 100, 'Anti-stuck auto-jump must set pulsing highlight timestamp');

  // 3. Picking the cup clears pulse and auto-advances to Station 4 (Espresso) for espresso drinks
  const afterEspressoCup = selectCupVessel(redirected, 'hot-mug');
  assert.equal(afterEspressoCup.activeStation, 4);
  assert.equal(afterEspressoCup.cupPromptPulseUntilMs, 0);

  // 4. For tea-only orders (Sora — London Fog), picking a cup auto-advances straight to Station 5 (Tea & Milk)
  let teaState = createInitialGameState();
  teaState = acceptCustomerOrder(teaState, 'cust-initial-3', baseNow);
  teaState = { ...teaState, pinnedOrderId: 'cust-initial-3', activeStation: 3 };
  const afterTeaCup = selectCupVessel(teaState, 'hot-mug');
  assert.equal(afterTeaCup.activeStation, 5);
});









