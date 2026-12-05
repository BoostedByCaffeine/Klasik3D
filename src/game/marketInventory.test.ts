import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAT_MARKET_PERKS,
  EMERGENCY_CARE_PACK_UNITS,
  FAVELA_VAN_SPAWN_CHANCE,
  GRINDER_HOPPER_MAX,
  INVENTORY_CATEGORIES,
  INVENTORY_CATEGORY_ORDER,
  LOW_STOCK_THRESHOLD_RATIO,
  MARKET_THEMES,
  MAX_STORAGE_CAP,
  ONLINE_BASE_DELIVERY_SEC,
  ONLINE_RUSH_FEE_RATE,
  STOCK_FULL_THRESHOLD_RATIO,
  STORAGE_UPGRADES,
  advancePendingDelivery,
  canClaimEmergencyCarePack,
  checkoutWalkupMarket,
  claimEmergencyCarePack,
  consumeGrinderHopperBean,
  consumeStockForCategory,
  createInitialBetaInventoryState,
  disableBetaMarketMode,
  enableBetaMarketMode,
  getBetaTipMultiplier,
  getCategoryForBaristaAction,
  getGrinderHopperRatio,
  getLowStockCategories,
  getMaxCapacity,
  getPackYieldUnits,
  isPhysicalMarketAvailable,
  isStockFull,
  isStockLow,
  placeOnlineSupplierOrder,
  purchaseStorageUpgrade,
  quoteCategoryPack,
  quoteMarketCart,
  refillGrinderHopperFromStock,
  rollFavelaVanPresence,
  rollShiftMarketEvents,
  unpackSupplyCrate,
} from './marketInventory';
import {
  WHATS_NEW_RELEASES,
  getLatestWhatsNewRelease,
  hasUnreadWhatsNew,
  shouldAutoOpenWhatsNewOnLaunch,
} from './whatsNew';
import { SCENERY_CATALOG } from './sceneryData';
import {
  CAFE_CATS,
  createInitialGameState,
  isInteriorThemeUnlocked,
  purchaseOrEquipInteriorTheme,
  purchaseOrEquipScenery,
} from './rules';
import * as THREE from 'three';
import { APP_VERSION } from './appVersion';
import { FAVELA_VAN_WORLD_BOUNDS, MarketProps3DRig } from './marketStalls3d';
import { computeCrowdAndObstacleSteering } from './npcPhysicsAndSteering';
import { OutdoorOverlookController } from './OutdoorOverlookController';
import {
  SIDE_SHELF_WORLD_POS,
  resolveDeliveryArrivalState,
} from './marketDeliveryChoreography';
import { buildPrecisionDeliveryRig } from './marketDetailAssets3d';
import { buildInteriorDecorThemes3D } from './interiorDecorThemes3d';
import { LOUNGE_TABLE_LAYOUT } from './rules';

test('Market Beta starts disabled (Classic infinite-stock mode) and initializes 100% full on first opt-in', () => {
  const initial = createInitialBetaInventoryState(false);
  assert.equal(initial.enabled, false);
  assert.equal(initial.initializedOnce, false);

  // Classic mode never consumes stock even if stock is manually set to 0
  const classicZero = {
    ...initial,
    stock: { beans: 0, milk: 0, syrup: 0, cups: 0, pastries: 0 },
  };
  const classicConsume = consumeStockForCategory(classicZero, 'beans', 'champy', 0.99);
  assert.equal(classicConsume.allowed, true);
  assert.equal(classicConsume.blockedCategory, null);

  // First activation fills every category to 100% so existing saves are never soft-locked
  const activated = enableBetaMarketMode(classicZero, 10);
  assert.equal(activated.enabled, true);
  assert.equal(activated.initializedOnce, true);
  for (const cat of INVENTORY_CATEGORY_ORDER) {
    assert.equal(activated.stock[cat], INVENTORY_CATEGORIES[cat].baseMax);
  }

  // Disabling and re-enabling preserves previously depleted stock instead of re-filling
  const depleted = { ...activated, stock: { ...activated.stock, beans: 12 } };
  const toggledOff = disableBetaMarketMode(depleted);
  assert.equal(toggledOff.enabled, false);
  const toggledBackOn = enableBetaMarketMode(toggledOff, 10);
  assert.equal(toggledBackOn.enabled, true);
  assert.equal(toggledBackOn.stock.beans, 12);
});

test('Anti-hoarding 80% Stock Full cap and calm low-stock thresholds enforce boundaries cleanly', () => {
  const state = enableBetaMarketMode(createInitialBetaInventoryState(false));
  assert.equal(STOCK_FULL_THRESHOLD_RATIO, 0.8);
  assert.equal(LOW_STOCK_THRESHOLD_RATIO, 0.25);

  // At 100% capacity, all categories are Stock Full and none are low
  for (const cat of INVENTORY_CATEGORY_ORDER) {
    assert.equal(isStockFull(state, cat), true);
    assert.equal(isStockLow(state, cat), false);
  }
  assert.deepEqual(getLowStockCategories(state), []);

  // Beans Lv.0 baseMax is 10: 8 = 80% (Stock Full), 7 = 70% (buyable), 4 = not low, 3 = low (<=3)
  assert.equal(isStockFull({ ...state, stock: { ...state.stock, beans: 8 } }, 'beans'), true);
  assert.equal(isStockFull({ ...state, stock: { ...state.stock, beans: 7 } }, 'beans'), false);
  assert.equal(isStockLow({ ...state, stock: { ...state.stock, beans: 4 } }, 'beans'), false);
  assert.equal(isStockLow({ ...state, stock: { ...state.stock, beans: 3 } }, 'beans'), true);

  const lowState = { ...state, stock: { ...state.stock, beans: 2, milk: 2 } };
  assert.deepEqual(getLowStockCategories(lowState), ['beans', 'milk']);
});

test('Barista actions map to the 5 supply categories, block at 0 stock, and apply Cat free-use perks', () => {
  assert.equal(getCategoryForBaristaAction('grind'), 'beans');
  assert.equal(getCategoryForBaristaAction('steam_milk'), 'milk');
  assert.equal(getCategoryForBaristaAction('add_syrup'), 'syrup');
  assert.equal(getCategoryForBaristaAction('grab_pastry'), 'pastries');
  assert.equal(getCategoryForBaristaAction('serve_cup'), 'cups');
  assert.equal(getCategoryForBaristaAction('add_ice'), null);

  const base = enableBetaMarketMode(createInitialBetaInventoryState(false));
  const oneBean = { ...base, stock: { ...base.stock, beans: 1 } };

  // Champy has 18% chance to save beans: roll 0.05 saves the bean
  const saved = consumeStockForCategory(oneBean, 'beans', 'champy', 0.05);
  assert.equal(saved.allowed, true);
  assert.equal(saved.savedByCat, true);
  assert.equal(saved.nextState.stock.beans, 1);

  // Roll 0.9 consumes the last bean
  const spent = consumeStockForCategory(oneBean, 'beans', 'champy', 0.9);
  assert.equal(spent.allowed, true);
  assert.equal(spent.savedByCat, false);
  assert.equal(spent.nextState.stock.beans, 0);

  // Next grind is blocked cleanly at 0 stock
  const blocked = consumeStockForCategory(spent.nextState, 'beans', 'champy', 0.01);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.blockedCategory, 'beans');
});

test('All 9 sceneries have market themes and all 12 Cafe Cats have unique market perks', () => {
  assert.equal(SCENERY_CATALOG.length, 9);
  for (const scenery of SCENERY_CATALOG) {
    const theme = MARKET_THEMES[scenery.id];
    assert.ok(theme, `Missing MARKET_THEMES entry for ${scenery.id}`);
    assert.ok(theme.stallName.length > 0);
    assert.ok(theme.courierLabel.length > 0);
    assert.ok(theme.regionalPerkLabel.length > 0);
  }

  assert.equal(CAFE_CATS.length, 12);
  for (const cat of CAFE_CATS) {
    const perk = CAT_MARKET_PERKS[cat.id];
    assert.ok(perk, `Missing CAT_MARKET_PERKS entry for ${cat.id}`);
    assert.ok(perk.title.length > 0);
    assert.ok(perk.summary.length > 0);
  }
});

test('Regional market pricing, yields, Cyberpunk flash sales, and Everest +35% Beta tip multiplier work accurately', () => {
  // Brazil: 30% off beans
  const brazilBeans = quoteCategoryPack('beans', 'brazilian_favela', 'champy', 'milk');
  assert.equal(brazilBeans.hasRegionalDiscount, true);
  assert.equal(brazilBeans.unitCost, Math.round(INVENTORY_CATEGORIES.beans.basePackCost * 0.7));

  // Switzerland: 25% off milk + 20% extra milk yield
  const swissMilk = quoteCategoryPack('milk', 'switzerland_hilltop', 'champy', 'beans');
  assert.equal(swissMilk.unitCost, Math.round(INVENTORY_CATEGORIES.milk.basePackCost * 0.75));
  assert.equal(swissMilk.packUnits, Math.round(INVENTORY_CATEGORIES.milk.packUnits * 1.2));
  assert.equal(getPackYieldUnits('milk', 'switzerland_hilltop'), swissMilk.packUnits);

  // Cyberpunk Neon: 35% flash sale on active flashSaleCategory only
  const cyberSale = quoteCategoryPack('syrup', 'cyberpunk_neon', 'champy', 'syrup');
  const cyberNormal = quoteCategoryPack('beans', 'cyberpunk_neon', 'champy', 'syrup');
  assert.equal(cyberSale.isFlashSale, true);
  assert.equal(cyberSale.unitCost, Math.round(INVENTORY_CATEGORIES.syrup.basePackCost * 0.65));
  assert.equal(cyberNormal.isFlashSale, false);
  assert.equal(cyberNormal.unitCost, INVENTORY_CATEGORIES.beans.basePackCost);

  // Mt. Everest: +20% supply surcharge and +35% Beta tip multiplier (1.0 in Classic)
  const everestBeans = quoteCategoryPack('beans', 'mt_everest', 'champy', 'beans');
  assert.equal(everestBeans.hasRegionalSurcharge, true);
  assert.equal(everestBeans.unitCost, Math.round(INVENTORY_CATEGORIES.beans.basePackCost * 1.2));

  const betaOff = createInitialBetaInventoryState(false);
  const betaOn = enableBetaMarketMode(betaOff);
  assert.equal(getBetaTipMultiplier(betaOff, 'mt_everest'), 1);
  assert.equal(getBetaTipMultiplier(betaOn, 'mt_everest'), 1.35);
  assert.equal(getBetaTipMultiplier(betaOn, 'busy_street'), 1);
});

test('Walk-up checkout charges 0% fee and restocks immediately; Online Supplier charges rush fee, dispatches courier, and unpacks crate', () => {
  const base = enableBetaMarketMode(createInitialBetaInventoryState(false));
  const low = { ...base, stock: { ...base.stock, beans: 5, milk: 5 } };

  // Walk-up market has 0% delivery fee and immediately fills stock (clamped to max)
  const walkupQuote = quoteMarketCart({ beans: 1 }, 'walkup', 'busy_street', 'champy', 'beans');
  assert.equal(walkupQuote.deliveryFee, 0);
  assert.equal(walkupQuote.totalCost, walkupQuote.subtotal);

  const walkupRes = checkoutWalkupMarket(low, { beans: 1 }, 100, 'busy_street', 'champy');
  assert.equal(walkupRes.ok, true);
  assert.equal(walkupRes.costDeducted, walkupQuote.totalCost);
  assert.equal(walkupRes.nextState.stock.beans, 5 + INVENTORY_CATEGORIES.beans.packUnits);

  // Online Supplier adds 20% rush fee by default, halved to 10% with Mikmik
  const stdOnlineQuote = quoteMarketCart({ milk: 1 }, 'online', 'busy_street', 'champy', 'beans');
  assert.equal(stdOnlineQuote.deliveryFeeRate, ONLINE_RUSH_FEE_RATE);
  assert.ok(stdOnlineQuote.deliveryFee > 0);

  const mikmikOnlineQuote = quoteMarketCart({ milk: 1 }, 'online', 'busy_street', 'mikmik', 'beans');
  assert.equal(mikmikOnlineQuote.deliveryFeeRate, ONLINE_RUSH_FEE_RATE * 0.5);
  assert.ok(mikmikOnlineQuote.deliveryFee <= stdOnlineQuote.deliveryFee);

  // Place online order with Luna (35% faster courier)
  const orderRes = placeOnlineSupplierOrder(low, { milk: 1 }, 100, 'japanese_tranquility', 'luna');
  assert.equal(orderRes.ok, true);
  assert.ok(orderRes.nextState.pendingDelivery);
  assert.equal(
    orderRes.nextState.pendingDelivery.totalEtaSec,
    Math.round(ONLINE_BASE_DELIVERY_SEC * 0.65)
  );

  // Advance delivery until arrival -> transitions to awaitingCrateUnpack
  const midTick = advancePendingDelivery(orderRes.nextState, 3);
  assert.equal(midTick.crateJustArrived, false);
  assert.ok(midTick.nextState.pendingDelivery);

  const arrivedTick = advancePendingDelivery(midTick.nextState, 20);
  assert.equal(arrivedTick.crateJustArrived, true);
  assert.equal(arrivedTick.nextState.pendingDelivery, null);
  assert.ok(arrivedTick.nextState.awaitingCrateUnpack);

  // Unpack crate adds stock and clears awaitingCrateUnpack
  const unpacked = unpackSupplyCrate(arrivedTick.nextState);
  assert.equal(unpacked.unpacked, true);
  assert.equal(unpacked.nextState.awaitingCrateUnpack, null);
  assert.equal(unpacked.nextState.stock.milk, 5 + INVENTORY_CATEGORIES.milk.packUnits);
});

test('Broke-safety Emergency Care Pack triggers only when a category is 0 and cash cannot afford restock', () => {
  const base = enableBetaMarketMode(createInitialBetaInventoryState(false));
  const emptyBeans = { ...base, stock: { ...base.stock, beans: 0, cups: 0 } };

  // With plenty of cash, care pack is NOT offered
  assert.equal(canClaimEmergencyCarePack(emptyBeans, 200, 'busy_street', 'champy'), false);

  // With $5 cash, player cannot afford any online pack -> care pack unlocks
  assert.equal(canClaimEmergencyCarePack(emptyBeans, 5, 'busy_street', 'champy'), true);
  const claimed = claimEmergencyCarePack(emptyBeans, 5, 'busy_street', 'champy');
  assert.equal(claimed.claimed, true);
  assert.deepEqual(claimed.refilledCategories, ['beans', 'cups']);
  assert.equal(claimed.nextState.stock.beans, EMERGENCY_CARE_PACK_UNITS);
  assert.equal(claimed.nextState.stock.cups, EMERGENCY_CARE_PACK_UNITS);

  // Once refilled, care pack cannot be spammed
  assert.equal(canClaimEmergencyCarePack(claimed.nextState, 5, 'busy_street', 'champy'), false);
});

test('Storage upgrades start at 10 (Lv.0) and scale across Lv.0-4 [10, 12, 15, 18, 20] up to MAX_STORAGE_CAP (20)', () => {
  assert.equal(STORAGE_UPGRADES.length, 4);
  assert.equal(MAX_STORAGE_CAP, 20);
  const base = enableBetaMarketMode(createInitialBetaInventoryState(false));
  for (const cat of INVENTORY_CATEGORY_ORDER) {
    assert.equal(getMaxCapacity(cat, base.storageUpgrades), 10);
  }

  const tier1 = purchaseStorageUpgrade(base, 'twin_bean_hopper', 2000);
  assert.equal(tier1.ok, true);
  assert.equal(tier1.costDeducted, 90);
  const tier1Max = getMaxCapacity('beans', tier1.nextState.storageUpgrades);
  assert.equal(tier1Max, 12);
  assert.equal(tier1.nextState.stock.beans, tier1Max);

  const tier2 = purchaseStorageUpgrade(tier1.nextState, 'twin_bean_hopper', 2000);
  assert.equal(getMaxCapacity('beans', tier2.nextState.storageUpgrades), 15);
  const tier3 = purchaseStorageUpgrade(tier2.nextState, 'twin_bean_hopper', 2000);
  assert.equal(getMaxCapacity('beans', tier3.nextState.storageUpgrades), 18);
  const tier4 = purchaseStorageUpgrade(tier3.nextState, 'twin_bean_hopper', 2000);
  assert.equal(getMaxCapacity('beans', tier4.nextState.storageUpgrades), 20);

  // Even with all upgrades maxed to Lv.4, NO category may ever exceed MAX_STORAGE_CAP (20)
  const maxed = {
    twin_bean_hopper: 4,
    commercial_mini_fridge: 4,
    artisan_syrup_cup_rack: 4,
    expanded_pastry_case: 4,
  };
  for (const cat of INVENTORY_CATEGORY_ORDER) {
    assert.equal(
      getMaxCapacity(cat, maxed),
      MAX_STORAGE_CAP,
      `Expected ${cat} maxed capacity to hit exact ceiling ${MAX_STORAGE_CAP}`
    );
  }

  // Artisan Syrup & Cup Rack upgrades both syrup and cups simultaneously
  const rack1 = purchaseStorageUpgrade(tier1.nextState, 'artisan_syrup_cup_rack', 500);
  assert.equal(rack1.ok, true);
  assert.equal(getMaxCapacity('syrup', rack1.nextState.storageUpgrades), 12);
  assert.equal(getMaxCapacity('cups', rack1.nextState.storageUpgrades), 12);
});

test('Realistic coffee grinder hopper depletes down to 0, blocks grinding when empty, and pours from bean stock on tap refill', () => {
  const state = enableBetaMarketMode(createInitialBetaInventoryState(false));
  assert.equal(state.hopperBeans, GRINDER_HOPPER_MAX);
  assert.equal(getGrinderHopperRatio(state), 1);

  // Deplete all 10 shots from hopper (using roll 0.99 so cat perk does not save)
  let cur = state;
  for (let i = 0; i < GRINDER_HOPPER_MAX; i++) {
    const res = consumeGrinderHopperBean(cur, 'champy', 0.99);
    assert.equal(res.allowed, true);
    cur = res.nextState;
  }
  assert.equal(cur.hopperBeans, 0);
  assert.equal(getGrinderHopperRatio(cur), 0);

  // Next grind is blocked cleanly because hopper is visibly empty
  const blocked = consumeGrinderHopperBean(cur, 'champy', 0.01);
  assert.equal(blocked.allowed, false);
  assert.equal(blocked.hopperEmpty, true);

  // Tap-to-pour refills full 10 shots from stock.beans (20 -> 10)
  const refilled = refillGrinderHopperFromStock(cur);
  assert.equal(refilled.refilled, true);
  assert.equal(refilled.unitsTransferred, GRINDER_HOPPER_MAX);
  assert.equal(refilled.nextState.hopperBeans, GRINDER_HOPPER_MAX);
  assert.equal(refilled.nextState.stock.beans, state.stock.beans - GRINDER_HOPPER_MAX);

  // Partial refill when bean stock < needed transfers exact available beans
  const lowBeansEmptyHopper = {
    ...cur,
    hopperBeans: 2,
    stock: { ...cur.stock, beans: 4 },
  };
  const partial = refillGrinderHopperFromStock(lowBeansEmptyHopper);
  assert.equal(partial.refilled, true);
  assert.equal(partial.unitsTransferred, 4);
  assert.equal(partial.nextState.hopperBeans, 6);
  assert.equal(partial.nextState.stock.beans, 0);

  // Out of bean stock signals outOfBeanStock cleanly
  const dry = refillGrinderHopperFromStock({ ...cur, hopperBeans: 0, stock: { ...cur.stock, beans: 0 } });
  assert.equal(dry.refilled, false);
  assert.equal(dry.outOfBeanStock, true);
});

test('What\'s New changelog matches active app version and auto-opens once per version without stacking on Dev Note', () => {
  const latest = getLatestWhatsNewRelease();
  assert.equal(latest.version, APP_VERSION.versionName);
  assert.equal(latest.buildCode, APP_VERSION.versionCode);
  assert.ok(WHATS_NEW_RELEASES.length >= 2);
  assert.ok(latest.highlights.length >= 4);

  assert.equal(hasUnreadWhatsNew(null, '2.6.0'), true);
  assert.equal(hasUnreadWhatsNew('2.5.0', '2.6.0'), true);
  assert.equal(hasUnreadWhatsNew('2.6.0', '2.6.0'), false);

  // Auto-opens on fresh/upgraded version when not autostart and Dev Note is already dismissed
  assert.equal(
    shouldAutoOpenWhatsNewOnLaunch({
      seenVersion: '2.5.0',
      currentVersion: '2.6.0',
      isAutostart: false,
      isDevNotePending: false,
    }),
    true
  );

  // Politely defers if Developer Note is currently showing so two modals never stack
  assert.equal(
    shouldAutoOpenWhatsNewOnLaunch({
      seenVersion: null,
      currentVersion: '2.6.0',
      isAutostart: false,
      isDevNotePending: true,
    }),
    false
  );

  // Never auto-opens in ?autostart=1 mode or after player already viewed current version
  assert.equal(
    shouldAutoOpenWhatsNewOnLaunch({
      seenVersion: '2.5.0',
      currentVersion: '2.6.0',
      isAutostart: true,
      isDevNotePending: false,
    }),
    false
  );
  assert.equal(
    shouldAutoOpenWhatsNewOnLaunch({
      seenVersion: '2.6.0',
      currentVersion: '2.6.0',
      isAutostart: false,
      isDevNotePending: false,
    }),
    false
  );
});

test('All 9 sceneries enforce distinct market access types, Favela van ~40% shift spawns + obstacle footprints, and Cyberpunk decor auto-unlocks with Cyberpunk scenery', () => {
  // 1. Access type matrix across all 9 sceneries
  assert.equal(MARKET_THEMES.busy_street.accessType, 'indoor_store');
  assert.equal(MARKET_THEMES.japanese_tranquility.accessType, 'indoor_store');
  assert.equal(MARKET_THEMES.cyberpunk_neon.accessType, 'indoor_store');
  assert.equal(MARKET_THEMES.mayon_volcano.accessType, 'corner_stall');
  assert.equal(MARKET_THEMES.brazilian_favela.accessType, 'mobile_van');
  assert.equal(MARKET_THEMES.hilltop_city_lights.accessType, 'online_only');
  assert.equal(MARKET_THEMES.eiffel_tower.accessType, 'online_only');
  assert.equal(MARKET_THEMES.switzerland_hilltop.accessType, 'online_only');
  assert.equal(MARKET_THEMES.mt_everest.accessType, 'online_only');

  // 2. Physical market availability & Favela van ~40% cadence
  assert.equal(FAVELA_VAN_SPAWN_CHANCE, 0.4);
  const betaBase = enableBetaMarketMode(createInitialBetaInventoryState(false), 123);
  assert.equal(isPhysicalMarketAvailable(betaBase, 'busy_street'), true);
  assert.equal(isPhysicalMarketAvailable(betaBase, 'mayon_volcano'), true);
  assert.equal(isPhysicalMarketAvailable(betaBase, 'hilltop_city_lights'), false);
  assert.equal(isPhysicalMarketAvailable(betaBase, 'eiffel_tower'), false);
  assert.equal(isPhysicalMarketAvailable(betaBase, 'switzerland_hilltop'), false);
  assert.equal(isPhysicalMarketAvailable(betaBase, 'mt_everest'), false);

  const vanHere = { ...betaBase, favelaVanPresent: true };
  const vanAway = { ...betaBase, favelaVanPresent: false };
  assert.equal(isPhysicalMarketAvailable(vanHere, 'brazilian_favela'), true);
  assert.equal(isPhysicalMarketAvailable(vanAway, 'brazilian_favela'), false);

  // Verify exact 40% spawn threshold across normalized 0..1 rolls
  let hits = 0;
  for (let i = 0; i < 200; i++) {
    if (rollFavelaVanPresence((i + 0.5) / 200)) hits++;
  }
  assert.equal(hits, 80, `Expected exact 40% spawn rate (80/200), got ${hits}`);
  const rolled = rollShiftMarketEvents(betaBase, 42, 0.25);
  assert.equal(rolled.favelaVanPresent, true);
  const rolledAway = rollShiftMarketEvents(betaBase, 42, 0.75);
  assert.equal(rolledAway.favelaVanPresent, false);

  // 3. 3D MarketProps3DRig exposes active pedestrian avoidance obstacles ONLY when Favela van is parked
  const rig = new MarketProps3DRig();
  const fullStock = { beans: 1, milk: 1, syrup: 1, cups: 1, pastries: 1 };
  rig.update(0.016, 1.0, {
    enabled: true,
    sceneryId: 'brazilian_favela',
    stockRatios: fullStock,
    deliveryProgress: null,
    awaitingCrateUnpack: false,
    isOutdoorMode: true,
    isInMarketInterior: false,
    favelaVanPresent: true,
  });
  assert.equal(rig.getActiveStreetObstacles().length, 3);

  rig.update(0.016, 1.0, {
    enabled: true,
    sceneryId: 'brazilian_favela',
    stockRatios: fullStock,
    deliveryProgress: null,
    awaitingCrateUnpack: false,
    isOutdoorMode: true,
    isInMarketInterior: false,
    favelaVanPresent: false,
  });
  assert.equal(rig.getActiveStreetObstacles().length, 0);

  // Busy Street exposes clickable storefront door when outside and hides it when inside the grocery room
  rig.update(0.016, 1.0, {
    enabled: true,
    sceneryId: 'busy_street',
    stockRatios: fullStock,
    deliveryProgress: null,
    awaitingCrateUnpack: false,
    isOutdoorMode: true,
    isInMarketInterior: false,
    favelaVanPresent: false,
  });
  assert.equal(rig.getMarketDoorClickTargets().length, 1);

  rig.update(0.016, 1.0, {
    enabled: true,
    sceneryId: 'busy_street',
    stockRatios: fullStock,
    deliveryProgress: null,
    awaitingCrateUnpack: false,
    isOutdoorMode: true,
    isInMarketInterior: true,
    favelaVanPresent: false,
  });
  assert.equal(rig.getMarketDoorClickTargets().length, 0);
  assert.equal(rig.getStallPropClickTargets().length, 5);
  rig.dispose();

  // 4. Cyberpunk Neon Bar interior decor auto-unlocks with Cyberpunk Neon scenery
  let game = createInitialGameState();
  assert.equal(isInteriorThemeUnlocked(game, 'cyberpunk_neon'), false);
  const blockedAttempt = purchaseOrEquipInteriorTheme(game, 'cyberpunk_neon');
  assert.notEqual(blockedAttempt.decor.interiorTheme, 'cyberpunk_neon');

  game = { ...game, cash: 20000 };
  const afterCyberScenery = purchaseOrEquipScenery(game, 'cyberpunk_neon');
  assert.equal(afterCyberScenery.unlockedSceneries.includes('cyberpunk_neon'), true);
  assert.equal(isInteriorThemeUnlocked(afterCyberScenery, 'cyberpunk_neon'), true);
  const equippedCyberDecor = purchaseOrEquipInteriorTheme(afterCyberScenery, 'cyberpunk_neon');
  assert.equal(equippedCyberDecor.decor.interiorTheme, 'cyberpunk_neon');
  assert.equal(equippedCyberDecor.cash, afterCyberScenery.cash); // $0 free auto-unlock!
});

test('Full 360-degree indoor store free-look allows unclamped yaw inside Busy Street, Kyoto Machiya, and Cyberpunk Neo-Mart', () => {
  const cam = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 100);
  const ctrl = new OutdoorOverlookController(cam);

  for (const sc of ['busy_street', 'japanese_tranquility', 'cyberpunk_neon'] as const) {
    ctrl.setSceneryId(sc);
    ctrl.enter('market');
    assert.equal(ctrl.isFull360IndoorRoom(), true);
    // Drag past 180° (Math.PI ≈ 3.14 rad) — should never clamp to 2.6!
    ctrl.onDrag(-800, 0);
    for (let i = 0; i < 60; i++) ctrl.update(0.05);
    assert.ok(
      Math.abs(cam.rotation.y) > Math.PI,
      `Expected full 360° yaw rotation (> Math.PI) inside ${sc}, got ${cam.rotation.y}`
    );
  }

  // Outdoor porch now supports full 360° free look/pan as well
  ctrl.setSceneryId('busy_street');
  ctrl.enter('porch');
  assert.equal(ctrl.isFull360IndoorRoom(), false);
  ctrl.onDrag(-1000, 0);
  for (let i = 0; i < 60; i++) ctrl.update(0.05);
  assert.ok(Math.abs(cam.rotation.y) > Math.PI);
});

test('Delivery choreography keeps riders professionally seated, deploys kickstand while parked, drops at Side Bar Shelf, and rides off smoothly', () => {
  const styles = Object.values(MARKET_THEMES).map((t) => t.courierStyle);
  assert.equal(styles.length, 9);

  // Side Bar Counter Hand-Off Shelf sits cleanly at east end of barista counter, clear of customer walkways
  assert.ok(SIDE_SHELF_WORLD_POS.x > 3.0 && SIDE_SHELF_WORLD_POS.y > 0.9);

  for (const style of styles) {
    const start = resolveDeliveryArrivalState(0.05, style, 1.0);
    const mid = resolveDeliveryArrivalState(0.18, style, 2.0);
    const carry = resolveDeliveryArrivalState(0.45, style, 3.0);
    const ret = resolveDeliveryArrivalState(0.76, style, 4.0);
    const dep = resolveDeliveryArrivalState(0.94, style, 5.0);

    assert.equal(start.phase, 'approaching');
    assert.equal(mid.phase, 'approaching');
    assert.ok(mid.vehicleX > start.vehicleX, `${style} vehicle must advance along curb toward side shelf`);
    assert.equal(carry.phase, 'dismount_carry');
    assert.equal(ret.phase, 'returning');
    assert.equal(dep.phase, 'departing');
    assert.ok(dep.vehicleX > carry.vehicleX, `${style} vehicle must smoothly accelerate off-screen when departing`);

    if (style === 'hover_drone') {
      const droneDrop = resolveDeliveryArrivalState(0.64, style, 3.5);
      assert.ok(droneDrop.droneDropOffset > 0.1, 'Hover drone must lower magnetic drop pod at shelf');
      assert.ok(carry.rotorSpinFactor > 0.5);
    } else {
      // Mounted riders must NEVER stand upright on motorcycles/scooters/bikes/sleds (Sherpa runner walks on foot)
      const expectedSeated =
        style === 'expedition_runner'
          ? 'walk'
          : style === 'parisian_bicycle'
            ? 'seated_cycling'
            : 'seated_rider';
      assert.equal(start.courierPoseMode, expectedSeated, `${style} courier must use ${expectedSeated} on approach`);
      assert.equal(dep.courierPoseMode, expectedSeated, `${style} courier must use ${expectedSeated} on departure`);
      assert.equal(start.kickstandDown, false, `${style} kickstand retracts while moving`);
      if (style !== 'expedition_runner') {
        assert.equal(carry.kickstandDown, true, `${style} kickstand deploys while parked`);
      }
      assert.equal(carry.courierDismounted, true, `${style} courier must step off vehicle`);
      assert.equal(carry.carryCrateInHands, true, `${style} courier must hold supply crate while walking to side shelf`);
      assert.equal(carry.crateOnVehicle, false, `${style} vehicle cargo rack crate hides while carried`);
      assert.ok(carry.courierOffsetZ > 0.5, `${style} courier must walk along east apron toward Side Bar Shelf (+Z)`);
      assert.equal(ret.carryCrateInHands, false, `${style} courier returns empty-handed after drop-off`);
    }
  }
});

test('Microscopic-precision 3D markets build 3D rear street dioramas with zero dynamic PointLights, Side Bar Hand-Off Shelf, and rich delivery vehicles', () => {
  const countMeshes = (obj: THREE.Object3D): number => {
    let n = 0;
    obj.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) n++;
    });
    return n;
  };
  const countPointLights = (obj: THREE.Object3D): number => {
    let n = 0;
    obj.traverse((child) => {
      if ((child as THREE.PointLight).isPointLight) n++;
    });
    return n;
  };

  // Every single one of the 9 scenery delivery vehicles must have rich multi-part detail
  for (const scenery of SCENERY_CATALOG) {
    const style = MARKET_THEMES[scenery.id].courierStyle;
    const deliveryRig = buildPrecisionDeliveryRig(style);
    const totalMeshes = countMeshes(deliveryRig.vehicleRoot) + countMeshes(deliveryRig.courierRoot);
    assert.ok(
      totalMeshes >= 20,
      `Expected rich multi-part delivery rig (>=20 meshes) for ${style}, got ${totalMeshes}`
    );
  }

  // Indoor store rooms must contain 3D exterior street diorama, Side Receiving Shelf, POS hardware, InstancedMeshes, and ZERO dynamic PointLights
  const marketRig = new MarketProps3DRig();
  assert.ok(
    marketRig.rootGroup.getObjectByName('side_bar_counter_handoff_shelf'),
    'Missing Side Bar Counter Hand-Off Shelf'
  );
  const fullStock = { beans: 1, milk: 1, syrup: 1, cups: 1, pastries: 1 };
  const dioramaSuffix: Record<'busy_street' | 'japanese_tranquility' | 'cyberpunk_neon', string> = {
    busy_street: 'bodega',
    japanese_tranquility: 'machiya',
    cyberpunk_neon: 'neomart',
  };
  for (const sc of ['busy_street', 'japanese_tranquility', 'cyberpunk_neon'] as const) {
    marketRig.update(0.016, 1.0, {
      enabled: true,
      sceneryId: sc,
      stockRatios: fullStock,
      deliveryProgress: null,
      awaitingCrateUnpack: false,
      isOutdoorMode: true,
      isInMarketInterior: true,
      favelaVanPresent: false,
    });
    const room = marketRig.rootGroup.getObjectByName('market_indoor_grocery_room');
    assert.ok(room, `Missing indoor room for ${sc}`);
    assert.ok(room.getObjectByName('indoor_store_rear_entrance_wall'), `Missing rear entrance wall in ${sc}`);
    assert.ok(
      room.getObjectByName(`indoor_exterior_street_diorama_${dioramaSuffix[sc]}`),
      `Missing 3D exterior street diorama in ${sc}`
    );
    assert.ok(room.getObjectByName('checkout_pos_hardware'), `Missing checkout POS hardware in ${sc}`);
    assert.equal(countPointLights(room), 0, `Indoor room for ${sc} must NOT spawn dynamic PointLights (causes WebGL FPS drops)`);
    assert.ok(countMeshes(room) >= 95, `Expected high-precision indoor room + 3D diorama (>=95 meshes) in ${sc}, got ${countMeshes(room)}`);
  }
  marketRig.dispose();
});

test('Neo-Tokyo Cyber Lounge interior decor builds holo menu, server walls, ducts, spinning fans, and animates them', () => {
  const decorRig = buildInteriorDecorThemes3D(LOUNGE_TABLE_LAYOUT);
  const cyberGroup = decorRig.themeGroups.cyberpunk_neon;
  assert.ok(cyberGroup);
  assert.ok(cyberGroup.getObjectByName('cyber_holo_menu_console'), 'Missing suspended holographic menu console');
  assert.ok(cyberGroup.getObjectByName('cyber_ceiling_ducts_and_fans'), 'Missing ceiling air ducts & spinning fans');
  assert.ok(cyberGroup.getObjectByName('cyber_armored_bar_bulkhead'), 'Missing armored bar bulkhead');
  assert.ok(cyberGroup.getObjectByName('cyber_server_rack_0_0'), 'Missing server rack cabinets');
  assert.ok(cyberGroup.getObjectByName('cyber_neon_blade_sign_0'), 'Missing Neo-Tokyo neon blade signs');
  assert.ok(cyberGroup.getObjectByName('cyber_bonsai_0'), 'Missing cyber-bonsai lounge centerpieces');

  assert.ok(decorRig.cyberFanBlades.length >= 3, 'Expected >=3 spinning ceiling exhaust fans');
  assert.ok(decorRig.cyberServerLedMats.length >= 16, 'Expected >=16 blinking server-rack LEDs');
  assert.ok(decorRig.cyberEqBars.length >= 8, 'Expected >=8 animated acoustic equalizer bars');

  // Verify live animation ticks rotate fans and modulate equalizer bars
  decorRig.applyTheme('cyberpunk_neon', true, 1.0);
  const rot1 = decorRig.cyberFanBlades[0].rotation.y;
  const eq1 = decorRig.cyberEqBars[0].scale.y;
  decorRig.applyTheme('cyberpunk_neon', true, 2.5);
  assert.notEqual(decorRig.cyberFanBlades[0].rotation.y, rot1, 'Ceiling exhaust fan blades must spin');
  assert.notEqual(decorRig.cyberEqBars[0].scale.y, eq1, 'Holo menu equalizer bars must animate');
  decorRig.dispose();
});

test('Upgraded Favela Feira Van parks inside recessed roadside bay off traffic lanes and steers pedestrians cleanly around it', () => {
  // 1. Bay clearance from cafe facade (z = -6.00) and nearest passing road car lane (z = -10.10)
  assert.ok(FAVELA_VAN_WORLD_BOUNDS.maxZ <= -6.0, `Favela van bay must stay south of facade (maxZ=${FAVELA_VAN_WORLD_BOUNDS.maxZ})`);
  assert.ok(FAVELA_VAN_WORLD_BOUNDS.minZ > -10.1 + 1.5, `Favela van bay must clear car traffic lane by >1.5m (minZ=${FAVELA_VAN_WORLD_BOUNDS.minZ})`);

  // 2. Upgraded van 3D asset is rich and detailed (>= 45 meshes)
  const rig = new MarketProps3DRig();
  rig.update(0.016, 1.0, {
    enabled: true,
    sceneryId: 'brazilian_favela',
    stockRatios: { beans: 1, milk: 1, syrup: 1, cups: 1, pastries: 1 },
    deliveryProgress: null,
    awaitingCrateUnpack: false,
    isOutdoorMode: true,
    isInMarketInterior: false,
    favelaVanPresent: true,
  });
  let vanMeshCount = 0;
  rig.rootGroup.traverse((c) => {
    if ((c as THREE.Mesh).isMesh) vanMeshCount++;
  });
  assert.ok(vanMeshCount >= 45, `Expected detailed Favela van rig (>=45 meshes), got ${vanMeshCount}`);

  // 3. Passing near-sidewalk pedestrian smoothly routes around all 3 bay obstacle circles without entering van box or car lane
  const obstacles = rig.getActiveStreetObstacles();
  assert.equal(obstacles.length, 3);
  let x = 7.5;
  let z = -7.35;
  let avoidSide: -1 | 0 | 1 = 0;
  for (let step = 0; step < 120; step++) {
    const steer = computeCrowdAndObstacleSteering({
      selfId: 'favela-walker',
      x,
      z,
      dir: 1,
      baseLaneZ: -7.35,
      minZ: -9.45,
      maxZ: -6.28,
      selfRadius: 0.34,
      preferredAvoidSide: avoidSide,
      obstacles,
      neighbors: [],
    });
    avoidSide = steer.chosenAvoidSide;
    const targetZ = Math.max(-9.45, Math.min(-6.28, -7.35 + steer.avoidZOffset));
    x += 0.08 * steer.speedScale;
    z += (targetZ - z) * 0.35 + steer.lateralPushZ * 0.08;

    const insideVanBox =
      x > FAVELA_VAN_WORLD_BOUNDS.minX + 0.1 &&
      x < FAVELA_VAN_WORLD_BOUNDS.maxX - 0.1 &&
      z > FAVELA_VAN_WORLD_BOUNDS.minZ + 0.1 &&
      z < FAVELA_VAN_WORLD_BOUNDS.maxZ - 0.1;
    assert.equal(insideVanBox, false, `Pedestrian penetrated Favela van bay at x=${x.toFixed(2)}, z=${z.toFixed(2)}`);
    assert.ok(z >= -9.55, `Pedestrian stepped into car traffic lane (z=${z.toFixed(2)})`);
  }
  assert.ok(x > FAVELA_VAN_WORLD_BOUNDS.maxX, 'Pedestrian must complete walk past Favela van bay without stalling');
  rig.dispose();
});



