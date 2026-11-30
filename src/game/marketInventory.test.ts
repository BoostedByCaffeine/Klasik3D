import test from 'node:test';
import assert from 'node:assert/strict';
import {
  CAT_MARKET_PERKS,
  EMERGENCY_CARE_PACK_UNITS,
  FAVELA_VAN_SPAWN_CHANCE,
  INVENTORY_CATEGORIES,
  INVENTORY_CATEGORY_ORDER,
  LOW_STOCK_THRESHOLD_RATIO,
  MARKET_THEMES,
  ONLINE_BASE_DELIVERY_SEC,
  ONLINE_RUSH_FEE_RATE,
  STOCK_FULL_THRESHOLD_RATIO,
  STORAGE_UPGRADES,
  advancePendingDelivery,
  canClaimEmergencyCarePack,
  checkoutWalkupMarket,
  claimEmergencyCarePack,
  consumeStockForCategory,
  createInitialBetaInventoryState,
  disableBetaMarketMode,
  enableBetaMarketMode,
  getBetaTipMultiplier,
  getCategoryForBaristaAction,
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
import { APP_VERSION } from './appVersion';
import { MarketProps3DRig } from './marketStalls3d';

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

test('Anti-hoarding 80% Stock Full cap and <20% calm low-stock thresholds enforce boundaries cleanly', () => {
  const state = enableBetaMarketMode(createInitialBetaInventoryState(false));
  assert.equal(STOCK_FULL_THRESHOLD_RATIO, 0.8);
  assert.equal(LOW_STOCK_THRESHOLD_RATIO, 0.2);

  // At 100% capacity, all categories are Stock Full and none are low
  for (const cat of INVENTORY_CATEGORY_ORDER) {
    assert.equal(isStockFull(state, cat), true);
    assert.equal(isStockLow(state, cat), false);
  }
  assert.deepEqual(getLowStockCategories(state), []);

  // Beans max is 50: 40 = 80% (Stock Full), 39 = 78% (buyable), 10 = 20% (not low), 9 = 18% (low)
  assert.equal(isStockFull({ ...state, stock: { ...state.stock, beans: 40 } }, 'beans'), true);
  assert.equal(isStockFull({ ...state, stock: { ...state.stock, beans: 39 } }, 'beans'), false);
  assert.equal(isStockLow({ ...state, stock: { ...state.stock, beans: 10 } }, 'beans'), false);
  assert.equal(isStockLow({ ...state, stock: { ...state.stock, beans: 9 } }, 'beans'), true);

  const lowState = { ...state, stock: { ...state.stock, beans: 5, milk: 3 } };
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
  const low = { ...base, stock: { ...base.stock, beans: 10, milk: 5 } };

  // Walk-up market has 0% delivery fee and immediately fills stock (clamped to max)
  const walkupQuote = quoteMarketCart({ beans: 1 }, 'walkup', 'busy_street', 'champy', 'beans');
  assert.equal(walkupQuote.deliveryFee, 0);
  assert.equal(walkupQuote.totalCost, walkupQuote.subtotal);

  const walkupRes = checkoutWalkupMarket(low, { beans: 1 }, 100, 'busy_street', 'champy');
  assert.equal(walkupRes.ok, true);
  assert.equal(walkupRes.costDeducted, walkupQuote.totalCost);
  assert.equal(walkupRes.nextState.stock.beans, 10 + INVENTORY_CATEGORIES.beans.packUnits);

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

test('Storage upgrades expand max capacity by +25% per tier and top up the added storage slice', () => {
  assert.equal(STORAGE_UPGRADES.length, 4);
  const base = enableBetaMarketMode(createInitialBetaInventoryState(false));
  const startMax = getMaxCapacity('beans', base.storageUpgrades);
  assert.equal(startMax, 50);

  const tier1 = purchaseStorageUpgrade(base, 'twin_bean_hopper', 500);
  assert.equal(tier1.ok, true);
  assert.equal(tier1.costDeducted, 140);
  const tier1Max = getMaxCapacity('beans', tier1.nextState.storageUpgrades);
  assert.equal(tier1Max, Math.round(50 * 1.25));
  assert.equal(tier1.nextState.stock.beans, tier1Max);

  // Artisan Syrup & Cup Rack upgrades both syrup and cups simultaneously
  const rack1 = purchaseStorageUpgrade(tier1.nextState, 'artisan_syrup_cup_rack', 500);
  assert.equal(rack1.ok, true);
  assert.equal(getMaxCapacity('syrup', rack1.nextState.storageUpgrades), Math.round(40 * 1.25));
  assert.equal(getMaxCapacity('cups', rack1.nextState.storageUpgrades), Math.round(50 * 1.25));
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
  assert.equal(rig.getActiveStreetObstacles().length, 2);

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

