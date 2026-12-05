// Pure Market & Inventory Expansion Engine (Beta — Phases 1, 2 & 3).
// Zero DOM or Three.js dependencies so every rule, perk, cap, delivery, and safety guard
// is 100% deterministic and unit-tested under node:test.

import type { SceneryId } from './sceneryData';
import type { CafeCatId, PastryId } from './rules';

export const BETA_INVENTORY_STORAGE_KEY = 'klasik3d_beta_inventory_v1';

export type InventoryCategoryId = 'beans' | 'milk' | 'syrup' | 'cups' | 'pastries';

export const INVENTORY_CATEGORY_ORDER: readonly InventoryCategoryId[] = [
  'beans',
  'milk',
  'syrup',
  'cups',
  'pastries',
];

export type StorageUpgradeId =
  | 'twin_bean_hopper'
  | 'commercial_mini_fridge'
  | 'artisan_syrup_cup_rack'
  | 'expanded_pastry_case';

export type MarketSfxProfile =
  | 'bodega_bell'
  | 'palengke_chime'
  | 'highland_chime'
  | 'konbini_jingle'
  | 'feira_groove'
  | 'synth_confirm'
  | 'parisian_bell'
  | 'alpine_cowbell'
  | 'everest_radio';

export type MarketAccessType =
  | 'indoor_store'
  | 'corner_stall'
  | 'mobile_van'
  | 'online_only';

/** Brazilian Favela open-back mobile market van spawns randomly on ~40% of shifts. */
export const FAVELA_VAN_SPAWN_CHANCE = 0.4;

export type MarketCourierStyle =
  | 'standard_scooter'
  | 'local_trike'
  | 'ridge_moto'
  | 'kei_scooter'
  | 'street_moto'
  | 'hover_drone'
  | 'parisian_bicycle'
  | 'alpine_sled'
  | 'expedition_runner';

export interface InventoryCategorySpec {
  readonly id: InventoryCategoryId;
  readonly label: string;
  readonly shortLabel: string;
  readonly unitLabel: string;
  readonly baseMax: number;
  readonly packUnits: number;
  readonly basePackCost: number;
  readonly stallPropName: string;
  readonly accentHex: string;
}

/** Hard maximum inventory cap for every supply category at Max Storage Lv. 4. */
export const MAX_STORAGE_CAP = 20;
/** Exact storage capacity ladder across Lv. 0 (Starter) through Lv. 4 (Max). */
export const STORAGE_TIER_CAPS: readonly [number, number, number, number, number] = [
  10, 12, 15, 18, 20,
];
/** Maximum espresso shots held inside the coffee grinder's visible glass bean hopper (1 full 10-order shift). */
export const GRINDER_HOPPER_MAX = 10;
/** Standard countertop vessel capacity for cups, milk pitcher, tea carafe, syrup bottles, and pastry case. */
export const COUNTER_VESSEL_MAX = 10;

/** Ordered pastry variants displayed inside the 3D glass pastry case (1:1 with Station 1 showcase slots). */
export const PASTRY_CASE_VARIANT_ORDER: readonly PastryId[] = [
  'daisy-donut',
  'miata-cake',
  'croissant',
];

/** Per-variant display slot capacities summing to COUNTER_VESSEL_MAX (10). */
export const PASTRY_VARIANT_SLOT_CAPS: Record<PastryId, number> = {
  'daisy-donut': 4,
  'miata-cake': 3,
  croissant: 3,
};

export type CounterVesselId = 'beans' | 'cups' | 'milk' | 'tea' | 'syrup' | 'pastries';

export const COUNTER_VESSEL_ORDER: readonly CounterVesselId[] = [
  'beans',
  'cups',
  'milk',
  'tea',
  'syrup',
  'pastries',
];

export interface CounterVesselSpec {
  readonly id: CounterVesselId;
  readonly label: string;
  readonly shortLabel: string;
  readonly unitLabel: string;
  readonly stockCategory: InventoryCategoryId;
  readonly station: 1 | 3 | 4 | 5;
  readonly capacity: number;
}

export const COUNTER_VESSEL_SPECS: Record<CounterVesselId, CounterVesselSpec> = {
  beans: {
    id: 'beans',
    label: 'Grinder Hopper',
    shortLabel: 'Grinder',
    unitLabel: 'shots',
    stockCategory: 'beans',
    station: 4,
    capacity: GRINDER_HOPPER_MAX,
  },
  cups: {
    id: 'cups',
    label: 'Cup Dispenser',
    shortLabel: 'Cups',
    unitLabel: 'cups',
    stockCategory: 'cups',
    station: 3,
    capacity: COUNTER_VESSEL_MAX,
  },
  milk: {
    id: 'milk',
    label: 'Milk Pitcher',
    shortLabel: 'Milk',
    unitLabel: 'pours',
    stockCategory: 'milk',
    station: 5,
    capacity: COUNTER_VESSEL_MAX,
  },
  tea: {
    id: 'tea',
    label: 'Tea Carafe',
    shortLabel: 'Tea',
    unitLabel: 'steeps',
    stockCategory: 'syrup',
    station: 5,
    capacity: COUNTER_VESSEL_MAX,
  },
  syrup: {
    id: 'syrup',
    label: 'Syrup & Matcha',
    shortLabel: 'Syrups',
    unitLabel: 'pumps',
    stockCategory: 'syrup',
    station: 5,
    capacity: COUNTER_VESSEL_MAX,
  },
  pastries: {
    id: 'pastries',
    label: 'Pastry Case',
    shortLabel: 'Pastries',
    unitLabel: 'pcs',
    stockCategory: 'pastries',
    station: 1,
    capacity: COUNTER_VESSEL_MAX,
  },
};

/**
 * Rescaled Virtual-Shift active-economy caps (starting at 10 units = 1 full shift,
 * upgradeable across Lv. 0–4 to 20 max = 2 full shifts) so physical markets,
 * courier deliveries, and grinder hopper refills align tightly with the 10-order shift loop.
 */
export const INVENTORY_CATEGORIES: Record<InventoryCategoryId, InventoryCategorySpec> = {
  beans: {
    id: 'beans',
    label: 'Coffee Beans',
    shortLabel: 'Beans',
    unitLabel: 'shots',
    baseMax: 10,
    packUnits: 5,
    basePackCost: 11,
    stallPropName: 'Roast Bean Sacks',
    accentHex: '#b45309',
  },
  milk: {
    id: 'milk',
    label: 'Fresh Milk',
    shortLabel: 'Milk',
    unitLabel: 'pours',
    baseMax: 10,
    packUnits: 5,
    basePackCost: 10,
    stallPropName: 'Chilled Milk Crates',
    accentHex: '#e2e8f0',
  },
  syrup: {
    id: 'syrup',
    label: 'Syrup & Matcha',
    shortLabel: 'Syrups',
    unitLabel: 'servings',
    baseMax: 10,
    packUnits: 5,
    basePackCost: 9,
    stallPropName: 'Syrup & Matcha Caddy',
    accentHex: '#10b981',
  },
  cups: {
    id: 'cups',
    label: 'Cups & Lids',
    shortLabel: 'Cups',
    unitLabel: 'cups',
    baseMax: 10,
    packUnits: 5,
    basePackCost: 8,
    stallPropName: 'Kraft Cup Sleeves',
    accentHex: '#d97706',
  },
  pastries: {
    id: 'pastries',
    label: 'Fresh Pastries',
    shortLabel: 'Pastries',
    unitLabel: 'pcs',
    baseMax: 10,
    packUnits: 5,
    basePackCost: 12,
    stallPropName: 'Bakery Pastry Tray',
    accentHex: '#f59e0b',
  },
};

/** Anti-hoarding refill lock: at or above 80% capacity, listing locks as "Stock Full". */
export const STOCK_FULL_THRESHOLD_RATIO = 0.8;
/** Low-stock warning triggers at or below the tier threshold (~25%: <=3 / 3 / 4 / 4 / 5). */
export const LOW_STOCK_THRESHOLD_RATIO = 0.25;
/** Default online emergency delivery rush fee (20%), modifiable by Cat Passive perks. */
export const ONLINE_RUSH_FEE_RATE = 0.2;
/** Base online courier arrival time in seconds (~40% slower realistic vehicle & foot walk pace, shortened by Luna/Lilo). */
export const ONLINE_BASE_DELIVERY_SEC = 22;
/** Free broke-safety mini-pack amount restored to zeroed categories when player cannot afford restock. */
export const EMERGENCY_CARE_PACK_UNITS = 5;

export interface StorageUpgradeSpec {
  readonly id: StorageUpgradeId;
  readonly name: string;
  readonly description: string;
  readonly categories: readonly InventoryCategoryId[];
  readonly maxTier: number;
  readonly tierCosts: readonly [number, number, number, number];
  readonly capacityBoostPerTier: number;
}

export const STORAGE_UPGRADES: readonly StorageUpgradeSpec[] = [
  {
    id: 'twin_bean_hopper',
    name: 'Twin Bean Canister',
    description: 'Expands Coffee Beans storage across Lv. 0–4: 10 → 12 → 15 → 18 → 20 shots.',
    categories: ['beans'],
    maxTier: 4,
    tierCosts: [90, 160, 260, 380],
    capacityBoostPerTier: 0.25,
  },
  {
    id: 'commercial_mini_fridge',
    name: 'Commercial Mini-Fridge',
    description: 'Expands Fresh Milk capacity across Lv. 0–4: 10 → 12 → 15 → 18 → 20 pours.',
    categories: ['milk'],
    maxTier: 4,
    tierCosts: [85, 150, 250, 360],
    capacityBoostPerTier: 0.25,
  },
  {
    id: 'artisan_syrup_cup_rack',
    name: 'Artisan Syrup & Cup Rack',
    description: 'Expands Syrup & Matcha and Cups & Lids across Lv. 0–4: 10 → 12 → 15 → 18 → 20.',
    categories: ['syrup', 'cups'],
    maxTier: 4,
    tierCosts: [110, 195, 310, 440],
    capacityBoostPerTier: 0.25,
  },
  {
    id: 'expanded_pastry_case',
    name: 'Expanded Pastry Case',
    description: 'Expands Fresh Pastries storage across Lv. 0–4: 10 → 12 → 15 → 18 → 20 pcs.',
    categories: ['pastries'],
    maxTier: 4,
    tierCosts: [95, 170, 275, 390],
    capacityBoostPerTier: 0.25,
  },
];

export interface SceneryMarketTheme {
  readonly sceneryId: SceneryId;
  readonly accessType: MarketAccessType;
  readonly stallName: string;
  readonly marketEntryLabel: string;
  readonly vendorSubtitle: string;
  readonly vendorName: string;
  readonly vendorRoleLabel: string;
  readonly courierLabel: string;
  readonly courierDetailLabel: string;
  readonly courierStyle: MarketCourierStyle;
  readonly sfxProfile: MarketSfxProfile;
  readonly regionalPerkLabel: string;
  readonly accentHex: string;
  readonly canopyPrimaryHex: number;
  readonly canopySecondaryHex: number;
  readonly frameWoodHex: number;
  /** Per-category walk-up price multipliers (1.0 = standard, 0.7 = 30% discount, 1.2 = +20% cost). */
  readonly priceMultipliers: Partial<Record<InventoryCategoryId, number>>;
  /** Per-category pack yield multiplier (e.g., Switzerland Alpine Dairy gives +20% extra Milk per pack). */
  readonly yieldMultipliers?: Partial<Record<InventoryCategoryId, number>>;
  /** Optional tip multiplier while Beta Mode is active (e.g. Mt. Everest 1.35x expedition tips). */
  readonly betaTipMultiplier?: number;
  /** Cyberpunk Neon rotates a 35% flash sale category each shift. */
  readonly hasShiftFlashSale?: boolean;
}

export const MARKET_THEMES: Record<SceneryId, SceneryMarketTheme> = {
  busy_street: {
    sceneryId: 'busy_street',
    accessType: 'indoor_store',
    stallName: 'Corner Bodega Grocery',
    marketEntryLabel: 'Enter Grocery',
    vendorSubtitle: 'Across-the-Road Neighborhood Grocer',
    vendorName: 'Tito Marco',
    vendorRoleLabel: 'Neighborhood Grocer',
    courierLabel: 'City Delivery Scooter',
    courierDetailLabel: 'Express scooter courier with insulated crate',
    courierStyle: 'standard_scooter',
    sfxProfile: 'bodega_bell',
    regionalPerkLabel: 'Balanced standard pricing · 10% off Cups & Lids',
    accentHex: '#f59e0b',
    canopyPrimaryHex: 0xb91c1c,
    canopySecondaryHex: 0xfef3c7,
    frameWoodHex: 0x5c3d28,
    priceMultipliers: { cups: 0.9 },
  },
  mayon_volcano: {
    sceneryId: 'mayon_volcano',
    accessType: 'corner_stall',
    stallName: 'Bicol Palengke Corner',
    marketEntryLabel: 'Souvenir Corner',
    vendorSubtitle: 'Far-Corner Souvenir Plaza Stall',
    vendorName: 'Ate Marisol',
    vendorRoleLabel: 'Bicol Market Vendor',
    courierLabel: 'Local Trike & Scooter',
    courierDetailLabel: 'Bicol passenger trike outfitted with supply baskets',
    courierStyle: 'local_trike',
    sfxProfile: 'palengke_chime',
    regionalPerkLabel: '25% off Cups & Lids · +15% bundle yield',
    accentHex: '#f97316',
    canopyPrimaryHex: 0xc2410c,
    canopySecondaryHex: 0xfde68a,
    frameWoodHex: 0x785032,
    priceMultipliers: { cups: 0.75, syrup: 0.9 },
    yieldMultipliers: { cups: 1.15 },
  },
  hilltop_city_lights: {
    sceneryId: 'hilltop_city_lights',
    accessType: 'online_only',
    stallName: 'Ridge Express Supply',
    marketEntryLabel: 'Online Delivery',
    vendorSubtitle: 'Online Phone Delivery Only',
    vendorName: 'Kuya Dex',
    vendorRoleLabel: 'Highland Café-Racer Courier',
    courierLabel: 'Ridge Café-Racer Moto',
    courierDetailLabel: 'Night-lit café-racer motorcycle & leather-jacket rider',
    courierStyle: 'ridge_moto',
    sfxProfile: 'highland_chime',
    regionalPerkLabel: 'Online Only · 20% off Coffee Beans & Syrups',
    accentHex: '#38bdf8',
    canopyPrimaryHex: 0x1e3a5f,
    canopySecondaryHex: 0xe2e8f0,
    frameWoodHex: 0x3b2f2f,
    priceMultipliers: { beans: 0.8, syrup: 0.8 },
  },
  japanese_tranquility: {
    sceneryId: 'japanese_tranquility',
    accessType: 'indoor_store',
    stallName: 'Kura Machiya Grocery',
    marketEntryLabel: 'Enter Machiya',
    vendorSubtitle: 'Ancient Wooden Store Across the Lane',
    vendorName: 'Master Kenzo',
    vendorRoleLabel: 'Traditional Machiya Grocer',
    courierLabel: 'Compact Kei-Scooter',
    courierDetailLabel: 'Vintage Kyoto delivery moped with lacquered box',
    courierStyle: 'kei_scooter',
    sfxProfile: 'konbini_jingle',
    regionalPerkLabel: '25% off Milk & Syrup Packs',
    accentHex: '#fb7185',
    canopyPrimaryHex: 0x1e293b,
    canopySecondaryHex: 0xfef2f2,
    frameWoodHex: 0x6b4f3b,
    priceMultipliers: { milk: 0.75, syrup: 0.75 },
  },
  brazilian_favela: {
    sceneryId: 'brazilian_favela',
    accessType: 'mobile_van',
    stallName: 'Feira Van Market',
    marketEntryLabel: 'Market Van',
    vendorSubtitle: 'Rare Roadside Open-Back Roaster Van',
    vendorName: 'Seu Rafael',
    vendorRoleLabel: 'Mobile Roaster Vendor',
    courierLabel: 'Nimble Street Moto',
    courierDetailLabel: 'Hillside delivery bike weaving up favela streets',
    courierStyle: 'street_moto',
    sfxProfile: 'feira_groove',
    regionalPerkLabel: '30% off Coffee Beans · Rare ~40% shift van',
    accentHex: '#22c55e',
    canopyPrimaryHex: 0x15803d,
    canopySecondaryHex: 0xfacc15,
    frameWoodHex: 0x6c462c,
    priceMultipliers: { beans: 0.7 },
  },
  cyberpunk_neon: {
    sceneryId: 'cyberpunk_neon',
    accessType: 'indoor_store',
    stallName: 'Neo-Mart 2099 Counter',
    marketEntryLabel: 'Enter Neo-Mart',
    vendorSubtitle: 'Across-the-Road Neon Supply Store',
    vendorName: 'Nova-7',
    vendorRoleLabel: 'Cyber-Clerk',
    courierLabel: 'Autonomous Hover-Drone',
    courierDetailLabel: 'Twin-rotor cyber drone with neon supply pod',
    courierStyle: 'hover_drone',
    sfxProfile: 'synth_confirm',
    regionalPerkLabel: 'Rotating 35% Flash Sale item every shift',
    accentHex: '#22d3ee',
    canopyPrimaryHex: 0x0f172a,
    canopySecondaryHex: 0x06b6d4,
    frameWoodHex: 0x1e293b,
    priceMultipliers: {},
    hasShiftFlashSale: true,
  },
  eiffel_tower: {
    sceneryId: 'eiffel_tower',
    accessType: 'online_only',
    stallName: 'Maison Porteur Delivery',
    marketEntryLabel: 'Online Delivery',
    vendorSubtitle: 'Online Phone Delivery Only',
    vendorName: 'Henri',
    vendorRoleLabel: 'Parisian Cargo Cyclist',
    courierLabel: 'Parisian Porteur Bicycle',
    courierDetailLabel: 'Wicker-basket porteur bike & beret-wearing boulanger',
    courierStyle: 'parisian_bicycle',
    sfxProfile: 'parisian_bell',
    regionalPerkLabel: 'Online Only · 30% off Fresh Pastries',
    accentHex: '#fbbf24',
    canopyPrimaryHex: 0x1d4ed8,
    canopySecondaryHex: 0xf8fafc,
    frameWoodHex: 0x4b3621,
    priceMultipliers: { pastries: 0.7 },
  },
  switzerland_hilltop: {
    sceneryId: 'switzerland_hilltop',
    accessType: 'online_only',
    stallName: 'Alpine Dairy Express',
    marketEntryLabel: 'Online Delivery',
    vendorSubtitle: 'Online Phone Delivery Only',
    vendorName: 'Lukas',
    vendorRoleLabel: 'Alpine Snow Courier',
    courierLabel: 'Alpine Tracked Snow-Sled',
    courierDetailLabel: 'Twin-ski alpine snow-scooter & winter-parka courier',
    courierStyle: 'alpine_sled',
    sfxProfile: 'alpine_cowbell',
    regionalPerkLabel: 'Online Only · 25% off Milk + 20% extra yield',
    accentHex: '#7dd3fc',
    canopyPrimaryHex: 0x991b1b,
    canopySecondaryHex: 0xf1f5f9,
    frameWoodHex: 0x5c4033,
    priceMultipliers: { milk: 0.75 },
    yieldMultipliers: { milk: 1.2 },
  },
  mt_everest: {
    sceneryId: 'mt_everest',
    accessType: 'online_only',
    stallName: 'Khumbu Supply Dispatch',
    marketEntryLabel: 'Online Delivery',
    vendorSubtitle: 'Online Phone Delivery Only',
    vendorName: 'Tenzin',
    vendorRoleLabel: 'High-Altitude Sherpa Runner',
    courierLabel: 'Expedition Sherpa Carrier',
    courierDetailLabel: 'High-altitude sherpa porter with framed expedition pack',
    courierStyle: 'expedition_runner',
    sfxProfile: 'everest_radio',
    regionalPerkLabel: 'Online Only · +20% altitude cost · +35% Beta tips',
    accentHex: '#93c5fd',
    canopyPrimaryHex: 0xea580c,
    canopySecondaryHex: 0xe2e8f0,
    frameWoodHex: 0x334155,
    priceMultipliers: {
      beans: 1.2,
      milk: 1.2,
      syrup: 1.2,
      cups: 1.2,
      pastries: 1.2,
    },
    betaTipMultiplier: 1.35,
  },
};

export interface CatMarketPerkSpec {
  readonly catId: CafeCatId;
  readonly title: string;
  readonly summary: string;
  /** Chance (0..1) to save 1 unit of a given category on use. */
  readonly freeUseCategory?: InventoryCategoryId | 'all';
  readonly freeUseChance?: number;
  /** Flat market discount (0..1, e.g. 0.1 = 10% off all market prices). */
  readonly marketDiscountRate?: number;
  /** Reduction to the online rush delivery fee rate (e.g. 0.5 halves the 20% fee to 10%). */
  readonly rushFeeReductionRatio?: number;
  /** Multiplier to online delivery arrival time (e.g. 0.65 = 35% faster courier). */
  readonly courierSpeedMultiplier?: number;
}

export const CAT_MARKET_PERKS: Record<CafeCatId, CatMarketPerkSpec> = {
  champy: {
    catId: 'champy',
    title: 'Barista Bean Saver',
    summary: '18% chance espresso shots use 0 Coffee Beans',
    freeUseCategory: 'beans',
    freeUseChance: 0.18,
  },
  chimny: {
    catId: 'chimny',
    title: 'Neat Cup Stacker',
    summary: '18% chance serving uses 0 Cups & Lids',
    freeUseCategory: 'cups',
    freeUseChance: 0.18,
  },
  chunky: {
    catId: 'chunky',
    title: 'Bakery Regular',
    summary: '15% off Fresh Pastries & 12% pastry save chance',
    freeUseCategory: 'pastries',
    freeUseChance: 0.12,
    marketDiscountRate: 0.06,
  },
  kicks: {
    catId: 'kicks',
    title: 'Sweet Tooth Efficiency',
    summary: '20% chance syrups & matcha use 0 Syrup stock',
    freeUseCategory: 'syrup',
    freeUseChance: 0.2,
  },
  cheeto: {
    catId: 'cheeto',
    title: 'Creamery Pal',
    summary: '18% chance steamed milk uses 0 Milk stock',
    freeUseCategory: 'milk',
    freeUseChance: 0.18,
  },
  katkat: {
    catId: 'katkat',
    title: 'Market Haggler',
    summary: '10% discount across all walk-up & supplier orders',
    marketDiscountRate: 0.1,
  },
  luna: {
    catId: 'luna',
    title: 'Midnight Express',
    summary: 'Online Supplier couriers arrive 35% faster',
    courierSpeedMultiplier: 0.65,
  },
  mikmik: {
    catId: 'mikmik',
    title: 'VIP Rush Waiver',
    summary: 'Cuts online rush delivery fee in half (10% instead of 20%)',
    rushFeeReductionRatio: 0.5,
  },
  amby: {
    catId: 'amby',
    title: 'Gentle Pour',
    summary: '15% milk save chance + 5% vendor discount',
    freeUseCategory: 'milk',
    freeUseChance: 0.15,
    marketDiscountRate: 0.05,
  },
  gigi: {
    catId: 'gigi',
    title: 'Smart Restocker',
    summary: '8% vendor discount + 20% faster couriers',
    marketDiscountRate: 0.08,
    courierSpeedMultiplier: 0.8,
  },
  tisay: {
    catId: 'tisay',
    title: 'Lucky Charm',
    summary: '12% chance any ingredient step uses 0 stock',
    freeUseCategory: 'all',
    freeUseChance: 0.12,
  },
  lilo: {
    catId: 'lilo',
    title: 'Master Cafe Partner',
    summary: '12% market discount, 15% all-stock save & 30% faster couriers',
    freeUseCategory: 'all',
    freeUseChance: 0.15,
    marketDiscountRate: 0.12,
    rushFeeReductionRatio: 0.5,
    courierSpeedMultiplier: 0.7,
  },
};

export interface PendingSupplyDelivery {
  readonly items: Partial<Record<InventoryCategoryId, number>>;
  readonly etaSec: number;
  readonly totalEtaSec: number;
  readonly sceneryId: SceneryId;
  readonly courierLabel: string;
  /** High-resolution epoch timestamp when the order was dispatched for smooth 60 FPS scene interpolation. */
  readonly startedAtMs?: number;
}

export interface BetaInventoryState {
  readonly enabled: boolean;
  readonly initializedOnce: boolean;
  readonly stock: Record<InventoryCategoryId, number>;
  /** Current espresso bean shots loaded inside the coffee grinder's visible glass hopper (0..GRINDER_HOPPER_MAX). */
  readonly hopperBeans: number;
  /** Countertop Cup Organizer stack level (0..COUNTER_VESSEL_MAX), refilled from stock.cups. */
  readonly counterCups?: number;
  /** Countertop Stainless Milk Pitcher fill level (0..COUNTER_VESSEL_MAX), refilled from stock.milk. */
  readonly counterMilk?: number;
  /** Countertop Kyoto Glass Tea Carafe fill level (0..COUNTER_VESSEL_MAX), refilled from stock.syrup. */
  readonly counterTea?: number;
  /** Countertop Syrup & Matcha station fill level (0..COUNTER_VESSEL_MAX), refilled from stock.syrup. */
  readonly counterSyrup?: number;
  /** Countertop Glass Pastry Display Case tray level (0..COUNTER_VESSEL_MAX), refilled from stock.pastries. */
  readonly counterPastries?: number;
  /** Per-variant countertop pastry display quantities matching the 3D glass showcase meshes 1:1. */
  readonly counterPastryVariants?: Record<PastryId, number>;
  readonly storageUpgrades: Record<StorageUpgradeId, number>;
  readonly pendingDelivery: PendingSupplyDelivery | null;
  readonly awaitingCrateUnpack: Partial<Record<InventoryCategoryId, number>> | null;
  readonly flashSaleCategory: InventoryCategoryId;
  /** True when the rare Brazilian Favela mobile market van (~40% per shift) is parked outside. */
  readonly favelaVanPresent: boolean;
  readonly totalRestocksCompleted: number;
}

export function rollFavelaVanPresence(randomRoll: number = Math.random()): boolean {
  return randomRoll < FAVELA_VAN_SPAWN_CHANCE;
}

export function isPhysicalMarketAvailable(
  state: Pick<BetaInventoryState, 'enabled' | 'favelaVanPresent'>,
  sceneryId: SceneryId
): boolean {
  if (!state.enabled) return false;
  const theme = getMarketTheme(sceneryId);
  if (theme.accessType === 'online_only') return false;
  if (theme.accessType === 'mobile_van') return Boolean(state.favelaVanPresent);
  return true;
}

export function getMarketTheme(sceneryId: SceneryId): SceneryMarketTheme {
  return MARKET_THEMES[sceneryId] || MARKET_THEMES.busy_street;
}

export function getCatMarketPerk(catId: CafeCatId): CatMarketPerkSpec {
  return CAT_MARKET_PERKS[catId] || CAT_MARKET_PERKS.champy;
}

export function getStorageUpgradeSpec(id: StorageUpgradeId): StorageUpgradeSpec {
  return STORAGE_UPGRADES.find((u) => u.id === id) || STORAGE_UPGRADES[0];
}

export function getMaxCapacity(
  category: InventoryCategoryId,
  storageUpgrades: Record<StorageUpgradeId, number>
): number {
  let tier = 0;
  for (const upg of STORAGE_UPGRADES) {
    if (upg.categories.includes(category)) {
      tier = Math.max(0, Math.min(upg.maxTier, Math.floor(storageUpgrades[upg.id] || 0)));
    }
  }
  return STORAGE_TIER_CAPS[Math.min(STORAGE_TIER_CAPS.length - 1, tier)] ?? MAX_STORAGE_CAP;
}

export function getLowStockThreshold(maxCapacity: number): number {
  if (maxCapacity >= 20) return 5;
  if (maxCapacity >= 15) return 4;
  return 3;
}

export function buildFullStockRecord(
  storageUpgrades: Record<StorageUpgradeId, number>
): Record<InventoryCategoryId, number> {
  return {
    beans: getMaxCapacity('beans', storageUpgrades),
    milk: getMaxCapacity('milk', storageUpgrades),
    syrup: getMaxCapacity('syrup', storageUpgrades),
    cups: getMaxCapacity('cups', storageUpgrades),
    pastries: getMaxCapacity('pastries', storageUpgrades),
  };
}

export function createInitialBetaInventoryState(
  enabled = false,
  favelaVanRoll: number = Math.random()
): BetaInventoryState {
  const storageUpgrades: Record<StorageUpgradeId, number> = {
    twin_bean_hopper: 0,
    commercial_mini_fridge: 0,
    artisan_syrup_cup_rack: 0,
    expanded_pastry_case: 0,
  };
  const stock = buildFullStockRecord(storageUpgrades);
  const initialPastriesTotal = Math.min(COUNTER_VESSEL_MAX, stock.pastries);
  return {
    enabled,
    initializedOnce: enabled,
    stock,
    hopperBeans: Math.min(GRINDER_HOPPER_MAX, stock.beans),
    counterCups: Math.min(COUNTER_VESSEL_MAX, stock.cups),
    counterMilk: Math.min(COUNTER_VESSEL_MAX, stock.milk),
    counterTea: Math.min(COUNTER_VESSEL_MAX, stock.syrup),
    counterSyrup: Math.min(COUNTER_VESSEL_MAX, stock.syrup),
    counterPastries: initialPastriesTotal,
    counterPastryVariants: distributeCounterPastriesAcrossVariants(initialPastriesTotal),
    storageUpgrades,
    pendingDelivery: null,
    awaitingCrateUnpack: null,
    flashSaleCategory: 'beans',
    favelaVanPresent: rollFavelaVanPresence(favelaVanRoll),
    totalRestocksCompleted: 0,
  };
}

export function rollFlashSaleCategory(seedValue: number = Date.now()): InventoryCategoryId {
  const idx = Math.abs(Math.floor(seedValue)) % INVENTORY_CATEGORY_ORDER.length;
  return INVENTORY_CATEGORY_ORDER[idx];
}

export function rollShiftMarketEvents(
  state: BetaInventoryState,
  seedValue: number = Date.now(),
  favelaVanRoll: number = Math.random()
): BetaInventoryState {
  return {
    ...state,
    flashSaleCategory: rollFlashSaleCategory(seedValue),
    favelaVanPresent: rollFavelaVanPresence(favelaVanRoll),
  };
}

export function enableBetaMarketMode(
  state: BetaInventoryState,
  seedValue: number = Date.now(),
  favelaVanRoll: number = Math.random()
): BetaInventoryState {
  if (state.enabled) return state;
  // First activation initializes all 5 pools & grinder hopper at 100% full so testers are never soft-locked.
  const nextStock = state.initializedOnce
    ? { ...state.stock }
    : buildFullStockRecord(state.storageUpgrades);
  const nextHopper = state.initializedOnce
    ? Math.max(0, Math.min(GRINDER_HOPPER_MAX, state.hopperBeans ?? GRINDER_HOPPER_MAX))
    : Math.min(GRINDER_HOPPER_MAX, nextStock.beans);
  const resolveVessel = (raw: number | undefined, backing: number): number =>
    state.initializedOnce
      ? Math.max(0, Math.min(COUNTER_VESSEL_MAX, raw ?? Math.min(COUNTER_VESSEL_MAX, backing)))
      : Math.min(COUNTER_VESSEL_MAX, backing);
  const nextCounterPastries = resolveVessel(state.counterPastries, nextStock.pastries);
  const nextPastryVariants = state.initializedOnce
    ? normalizePastryVariants(state.counterPastryVariants, nextCounterPastries)
    : distributeCounterPastriesAcrossVariants(nextCounterPastries);
  return {
    ...state,
    enabled: true,
    initializedOnce: true,
    stock: nextStock,
    hopperBeans: nextHopper,
    counterCups: resolveVessel(state.counterCups, nextStock.cups),
    counterMilk: resolveVessel(state.counterMilk, nextStock.milk),
    counterTea: resolveVessel(state.counterTea, nextStock.syrup),
    counterSyrup: resolveVessel(state.counterSyrup, nextStock.syrup),
    counterPastries: sumPastryVariants(nextPastryVariants),
    counterPastryVariants: nextPastryVariants,
    flashSaleCategory: state.flashSaleCategory || rollFlashSaleCategory(seedValue),
    favelaVanPresent: state.initializedOnce
      ? Boolean(state.favelaVanPresent)
      : rollFavelaVanPresence(favelaVanRoll),
  };
}

export function disableBetaMarketMode(state: BetaInventoryState): BetaInventoryState {
  if (!state.enabled) return state;
  return {
    ...state,
    enabled: false,
  };
}

export function getCategoryStockRatio(
  state: BetaInventoryState,
  category: InventoryCategoryId
): number {
  const max = Math.max(1, getMaxCapacity(category, state.storageUpgrades));
  const cur = Math.max(0, state.stock[category] ?? 0);
  return Math.min(1, cur / max);
}

/** Anti-hoarding cap: >= 80% capacity locks the market listing as "Stock Full". */
export function isStockFull(
  state: BetaInventoryState,
  category: InventoryCategoryId,
  extraPendingPacks = 0,
  sceneryId: SceneryId = 'busy_street'
): boolean {
  const max = getMaxCapacity(category, state.storageUpgrades);
  const packYield = getPackYieldUnits(category, sceneryId);
  const projected = (state.stock[category] ?? 0) + extraPendingPacks * packYield;
  return projected / Math.max(1, max) >= STOCK_FULL_THRESHOLD_RATIO;
}

/** Calm low-stock HUD alert triggers at or below the tier's low-stock threshold (<=3/3/4/4/5). */
export function isStockLow(
  state: BetaInventoryState,
  category: InventoryCategoryId
): boolean {
  const max = getMaxCapacity(category, state.storageUpgrades);
  const cur = Math.max(0, state.stock[category] ?? 0);
  return cur <= getLowStockThreshold(max);
}

export function getLowStockCategories(state: BetaInventoryState): InventoryCategoryId[] {
  if (!state.enabled) return [];
  return INVENTORY_CATEGORY_ORDER.filter((cat) => isStockLow(state, cat));
}

export function getPackYieldUnits(
  category: InventoryCategoryId,
  sceneryId: SceneryId
): number {
  const baseUnits = INVENTORY_CATEGORIES[category].packUnits;
  const theme = getMarketTheme(sceneryId);
  const mult = theme.yieldMultipliers?.[category] ?? 1;
  return Math.max(1, Math.round(baseUnits * mult));
}

export interface CategoryPriceQuote {
  readonly category: InventoryCategoryId;
  readonly baseCost: number;
  readonly unitCost: number;
  readonly packUnits: number;
  readonly hasRegionalDiscount: boolean;
  readonly hasRegionalSurcharge: boolean;
  readonly isFlashSale: boolean;
  readonly discountPct: number;
}

export function quoteCategoryPack(
  category: InventoryCategoryId,
  sceneryId: SceneryId,
  equippedCatId: CafeCatId,
  flashSaleCategory: InventoryCategoryId
): CategoryPriceQuote {
  const spec = INVENTORY_CATEGORIES[category];
  const theme = getMarketTheme(sceneryId);
  const catPerk = getCatMarketPerk(equippedCatId);

  const isFlashSale = Boolean(theme.hasShiftFlashSale && flashSaleCategory === category);
  let sceneryMult = theme.priceMultipliers[category] ?? 1.0;
  if (isFlashSale) {
    sceneryMult = Math.min(sceneryMult, 0.65);
  }
  const catMult = 1 - (catPerk.marketDiscountRate ?? 0);
  const unitCost = Math.max(4, Math.round(spec.basePackCost * sceneryMult * catMult));
  const packUnits = getPackYieldUnits(category, sceneryId);
  const rawPct = Math.round((1 - unitCost / spec.basePackCost) * 100);

  return {
    category,
    baseCost: spec.basePackCost,
    unitCost,
    packUnits,
    hasRegionalDiscount: sceneryMult < 0.99 || isFlashSale,
    hasRegionalSurcharge: sceneryMult > 1.01,
    isFlashSale,
    discountPct: Math.max(0, rawPct),
  };
}

export type MarketCart = Partial<Record<InventoryCategoryId, number>>;

export interface MarketCartQuote {
  readonly subtotal: number;
  readonly deliveryFee: number;
  readonly deliveryFeeRate: number;
  readonly totalCost: number;
  readonly totalPacks: number;
  readonly deliveryUnitsByCategory: Partial<Record<InventoryCategoryId, number>>;
}

export function quoteMarketCart(
  cart: MarketCart,
  mode: 'walkup' | 'online',
  sceneryId: SceneryId,
  equippedCatId: CafeCatId,
  flashSaleCategory: InventoryCategoryId
): MarketCartQuote {
  let subtotal = 0;
  let totalPacks = 0;
  const deliveryUnitsByCategory: Partial<Record<InventoryCategoryId, number>> = {};

  for (const cat of INVENTORY_CATEGORY_ORDER) {
    const packs = Math.max(0, Math.floor(cart[cat] || 0));
    if (packs <= 0) continue;
    const q = quoteCategoryPack(cat, sceneryId, equippedCatId, flashSaleCategory);
    subtotal += q.unitCost * packs;
    totalPacks += packs;
    deliveryUnitsByCategory[cat] = q.packUnits * packs;
  }

  const catPerk = getCatMarketPerk(equippedCatId);
  const effectiveRushRate =
    mode === 'online'
      ? ONLINE_RUSH_FEE_RATE * (1 - (catPerk.rushFeeReductionRatio ?? 0))
      : 0;
  const deliveryFee = totalPacks > 0 && mode === 'online' ? Math.max(2, Math.round(subtotal * effectiveRushRate)) : 0;

  return {
    subtotal,
    deliveryFee,
    deliveryFeeRate: effectiveRushRate,
    totalCost: subtotal + deliveryFee,
    totalPacks,
    deliveryUnitsByCategory,
  };
}

export function getCategoryForBaristaAction(
  action:
    | 'grind'
    | 'tamp'
    | 'pull_espresso'
    | 'steep_tea'
    | 'steam_milk'
    | 'add_ice'
    | 'add_syrup'
    | 'rinse_cup'
    | 'grab_pastry'
    | 'serve_cup'
    | 'serve_drink'
): InventoryCategoryId | null {
  switch (action) {
    case 'grind':
      return 'beans';
    case 'steam_milk':
      return 'milk';
    case 'add_syrup':
      return 'syrup';
    case 'grab_pastry':
      return 'pastries';
    case 'serve_cup':
    case 'serve_drink':
      return 'cups';
    default:
      return null;
  }
}

export interface StockConsumptionResult {
  readonly allowed: boolean;
  readonly blockedCategory: InventoryCategoryId | null;
  readonly savedByCat: boolean;
  readonly nextState: BetaInventoryState;
}

/**
 * Checks and deducts 1 unit from the target category when Beta Mode is active.
 * Returns `allowed: true` with zero side effects when Beta Mode is OFF (Classic Mode).
 */
export function consumeStockForCategory(
  state: BetaInventoryState,
  category: InventoryCategoryId | null,
  equippedCatId: CafeCatId,
  randomRoll: number = Math.random()
): StockConsumptionResult {
  if (!state.enabled || !category) {
    return { allowed: true, blockedCategory: null, savedByCat: false, nextState: state };
  }

  const current = state.stock[category] ?? 0;
  if (current <= 0) {
    return { allowed: false, blockedCategory: category, savedByCat: false, nextState: state };
  }

  const catPerk = getCatMarketPerk(equippedCatId);
  const applies =
    catPerk.freeUseCategory === 'all' || catPerk.freeUseCategory === category;
  if (applies && catPerk.freeUseChance && randomRoll < catPerk.freeUseChance) {
    return { allowed: true, blockedCategory: null, savedByCat: true, nextState: state };
  }

  return {
    allowed: true,
    blockedCategory: null,
    savedByCat: false,
    nextState: {
      ...state,
      stock: {
        ...state.stock,
        [category]: Math.max(0, current - 1),
      },
    },
  };
}

export function getGrinderHopperRatio(state: BetaInventoryState): number {
  const cur = Math.max(0, Math.min(GRINDER_HOPPER_MAX, state.hopperBeans ?? 0));
  return cur / GRINDER_HOPPER_MAX;
}

export interface GrinderHopperConsumeResult extends StockConsumptionResult {
  readonly hopperEmpty: boolean;
}

/**
 * Deducts 1 shot from the coffee grinder's visible bean hopper (`hopperBeans`) when Beta Mode is ON.
 * When `hopperBeans <= 0`, grinding is blocked until the player taps the grinder to pour beans from `stock.beans`.
 */
export function consumeGrinderHopperBean(
  state: BetaInventoryState,
  equippedCatId: CafeCatId,
  randomRoll: number = Math.random()
): GrinderHopperConsumeResult {
  if (!state.enabled) {
    return {
      allowed: true,
      blockedCategory: null,
      savedByCat: false,
      hopperEmpty: false,
      nextState: state,
    };
  }
  const current = Math.max(0, state.hopperBeans ?? 0);
  if (current <= 0) {
    return {
      allowed: false,
      blockedCategory: 'beans',
      savedByCat: false,
      hopperEmpty: true,
      nextState: state,
    };
  }
  const catPerk = getCatMarketPerk(equippedCatId);
  const applies =
    catPerk.freeUseCategory === 'all' || catPerk.freeUseCategory === 'beans';
  if (applies && catPerk.freeUseChance && randomRoll < catPerk.freeUseChance) {
    return {
      allowed: true,
      blockedCategory: null,
      savedByCat: true,
      hopperEmpty: false,
      nextState: state,
    };
  }
  const nextHopper = Math.max(0, current - 1);
  return {
    allowed: true,
    blockedCategory: null,
    savedByCat: false,
    hopperEmpty: nextHopper === 0,
    nextState: {
      ...state,
      hopperBeans: nextHopper,
    },
  };
}

export interface GrinderHopperRefillResult {
  readonly refilled: boolean;
  readonly unitsTransferred: number;
  readonly outOfBeanStock: boolean;
  readonly alreadyFull: boolean;
  readonly nextState: BetaInventoryState;
}

/**
 * Pours whole roasted beans from `stock.beans` into the grinder's glass hopper up to `GRINDER_HOPPER_MAX` (10).
 */
export function refillGrinderHopperFromStock(
  state: BetaInventoryState
): GrinderHopperRefillResult {
  if (!state.enabled) {
    return {
      refilled: false,
      unitsTransferred: 0,
      outOfBeanStock: false,
      alreadyFull: true,
      nextState: state,
    };
  }
  const currentHopper = Math.max(0, Math.min(GRINDER_HOPPER_MAX, state.hopperBeans ?? 0));
  const needed = GRINDER_HOPPER_MAX - currentHopper;
  if (needed <= 0) {
    return {
      refilled: false,
      unitsTransferred: 0,
      outOfBeanStock: false,
      alreadyFull: true,
      nextState: state,
    };
  }
  const availableStock = Math.max(0, state.stock.beans ?? 0);
  if (availableStock <= 0) {
    return {
      refilled: false,
      unitsTransferred: 0,
      outOfBeanStock: true,
      alreadyFull: false,
      nextState: state,
    };
  }
  const transfer = Math.min(needed, availableStock);
  return {
    refilled: true,
    unitsTransferred: transfer,
    outOfBeanStock: false,
    alreadyFull: false,
    nextState: {
      ...state,
      hopperBeans: currentHopper + transfer,
      stock: {
        ...state.stock,
        beans: Math.max(0, availableStock - transfer),
      },
    },
  };
}

export function distributeCounterPastriesAcrossVariants(
  total: number
): Record<PastryId, number> {
  let remaining = Math.max(0, Math.min(COUNTER_VESSEL_MAX, Math.round(total)));
  const counts: Record<PastryId, number> = {
    'daisy-donut': 0,
    'miata-cake': 0,
    croissant: 0,
  };
  while (remaining > 0) {
    let addedAny = false;
    for (const id of PASTRY_CASE_VARIANT_ORDER) {
      if (remaining <= 0) break;
      if (counts[id] < PASTRY_VARIANT_SLOT_CAPS[id]) {
        counts[id] += 1;
        remaining -= 1;
        addedAny = true;
      }
    }
    if (!addedAny) break;
  }
  return counts;
}

function sumPastryVariants(variants: Record<PastryId, number>): number {
  return (
    Math.max(0, variants['daisy-donut']) +
    Math.max(0, variants['miata-cake']) +
    Math.max(0, variants.croissant)
  );
}

function normalizePastryVariants(
  raw: Partial<Record<PastryId, number>> | undefined,
  fallbackTotal: number
): Record<PastryId, number> {
  if (
    raw &&
    typeof raw === 'object' &&
    PASTRY_CASE_VARIANT_ORDER.every(
      (id) => typeof raw[id] === 'number' && Number.isFinite(raw[id])
    )
  ) {
    return {
      'daisy-donut': Math.max(
        0,
        Math.min(PASTRY_VARIANT_SLOT_CAPS['daisy-donut'], Math.round(raw['daisy-donut']!))
      ),
      'miata-cake': Math.max(
        0,
        Math.min(PASTRY_VARIANT_SLOT_CAPS['miata-cake'], Math.round(raw['miata-cake']!))
      ),
      croissant: Math.max(
        0,
        Math.min(PASTRY_VARIANT_SLOT_CAPS.croissant, Math.round(raw.croissant!))
      ),
    };
  }
  return distributeCounterPastriesAcrossVariants(fallbackTotal);
}

export function getCounterPastryVariants(
  state: BetaInventoryState
): Record<PastryId, number> {
  if (!state.enabled) {
    return { ...PASTRY_VARIANT_SLOT_CAPS };
  }
  const fallbackTotal =
    typeof state.counterPastries === 'number' && Number.isFinite(state.counterPastries)
      ? state.counterPastries
      : Math.min(COUNTER_VESSEL_MAX, state.stock.pastries ?? COUNTER_VESSEL_MAX);
  return normalizePastryVariants(state.counterPastryVariants, fallbackTotal);
}

export function getCounterPastryVariantCount(
  state: BetaInventoryState,
  pastryId: PastryId
): number {
  if (!state.enabled) {
    return PASTRY_VARIANT_SLOT_CAPS[pastryId];
  }
  return getCounterPastryVariants(state)[pastryId] ?? 0;
}

export function isPastryVariantAvailableInCase(
  state: BetaInventoryState,
  pastryId: PastryId
): boolean {
  if (!state.enabled) return true;
  return getCounterPastryVariantCount(state, pastryId) > 0;
}

export function getPastryVariantAvailabilityMap(
  state: BetaInventoryState
): Record<PastryId, boolean> {
  if (!state.enabled) {
    return { 'daisy-donut': true, 'miata-cake': true, croissant: true };
  }
  const variants = getCounterPastryVariants(state);
  return {
    'daisy-donut': variants['daisy-donut'] > 0,
    'miata-cake': variants['miata-cake'] > 0,
    croissant: variants.croissant > 0,
  };
}

export function getCounterVesselLevel(
  state: BetaInventoryState,
  vessel: CounterVesselId
): number {
  const cap = COUNTER_VESSEL_SPECS[vessel].capacity;
  if (vessel === 'pastries' && state.counterPastryVariants) {
    const variants = normalizePastryVariants(
      state.counterPastryVariants,
      typeof state.counterPastries === 'number' ? state.counterPastries : cap
    );
    return Math.max(0, Math.min(cap, sumPastryVariants(variants)));
  }
  const raw =
    vessel === 'beans'
      ? state.hopperBeans
      : vessel === 'cups'
      ? state.counterCups
      : vessel === 'milk'
      ? state.counterMilk
      : vessel === 'tea'
      ? state.counterTea
      : vessel === 'syrup'
      ? state.counterSyrup
      : state.counterPastries;
  if (typeof raw !== 'number' || !Number.isFinite(raw)) {
    const backing = state.stock[COUNTER_VESSEL_SPECS[vessel].stockCategory] ?? cap;
    return Math.max(0, Math.min(cap, Math.round(backing)));
  }
  return Math.max(0, Math.min(cap, Math.round(raw)));
}

export function getCounterVesselRatio(
  state: BetaInventoryState,
  vessel: CounterVesselId
): number {
  const cap = Math.max(1, COUNTER_VESSEL_SPECS[vessel].capacity);
  return getCounterVesselLevel(state, vessel) / cap;
}

export function getCounterVesselRatiosMap(
  state: BetaInventoryState
): Record<CounterVesselId, number> {
  return {
    beans: getCounterVesselRatio(state, 'beans'),
    cups: getCounterVesselRatio(state, 'cups'),
    milk: getCounterVesselRatio(state, 'milk'),
    tea: getCounterVesselRatio(state, 'tea'),
    syrup: getCounterVesselRatio(state, 'syrup'),
    pastries: getCounterVesselRatio(state, 'pastries'),
  };
}

function withCounterVesselLevel(
  state: BetaInventoryState,
  vessel: CounterVesselId,
  level: number
): BetaInventoryState {
  const clamped = Math.max(0, Math.min(COUNTER_VESSEL_SPECS[vessel].capacity, Math.round(level)));
  switch (vessel) {
    case 'beans':
      return { ...state, hopperBeans: clamped };
    case 'cups':
      return { ...state, counterCups: clamped };
    case 'milk':
      return { ...state, counterMilk: clamped };
    case 'tea':
      return { ...state, counterTea: clamped };
    case 'syrup':
      return { ...state, counterSyrup: clamped };
    case 'pastries': {
      const currentVariants = getCounterPastryVariants(state);
      const currentTotal = sumPastryVariants(currentVariants);
      let nextVariants: Record<PastryId, number>;
      if (clamped < currentTotal) {
        nextVariants = { ...currentVariants };
        let toRemove = currentTotal - clamped;
        while (toRemove > 0) {
          let bestId: PastryId | null = null;
          let bestCount = 0;
          for (const id of PASTRY_CASE_VARIANT_ORDER) {
            if (nextVariants[id] > bestCount) {
              bestCount = nextVariants[id];
              bestId = id;
            }
          }
          if (!bestId || bestCount <= 0) break;
          nextVariants[bestId] -= 1;
          toRemove -= 1;
        }
      } else if (clamped > currentTotal) {
        nextVariants = { ...currentVariants };
        let toAdd = clamped - currentTotal;
        // Prioritize completely empty pastry variants first so missing items return immediately!
        while (toAdd > 0) {
          let targetId: PastryId | null = null;
          let lowestCount = Infinity;
          for (const id of PASTRY_CASE_VARIANT_ORDER) {
            if (nextVariants[id] < PASTRY_VARIANT_SLOT_CAPS[id] && nextVariants[id] < lowestCount) {
              lowestCount = nextVariants[id];
              targetId = id;
            }
          }
          if (!targetId) break;
          nextVariants[targetId] += 1;
          toAdd -= 1;
        }
      } else {
        nextVariants = currentVariants;
      }
      return {
        ...state,
        counterPastries: sumPastryVariants(nextVariants),
        counterPastryVariants: nextVariants,
      };
    }
  }
}

export interface CounterPastryVariantConsumeResult extends CounterVesselConsumeResult {
  readonly pastryId: PastryId;
  readonly variantEmpty: boolean;
}

/**
 * Deducts 1 unit of a specific pastry variant (Daisy Donut, Miata Cake, or Croissant)
 * from the Station 1 display case when Inventory Mode is active.
 * Strictly blocks grabbing/serving any variant whose display slot count is 0.
 */
export function consumeCounterPastryVariant(
  state: BetaInventoryState,
  pastryId: PastryId,
  equippedCatId: CafeCatId,
  randomRoll: number = Math.random()
): CounterPastryVariantConsumeResult {
  if (!state.enabled) {
    return {
      vessel: 'pastries',
      pastryId,
      allowed: true,
      blockedCategory: null,
      savedByCat: false,
      vesselEmpty: false,
      variantEmpty: false,
      nextState: state,
    };
  }
  const variants = getCounterPastryVariants(state);
  const currentVariantCount = variants[pastryId] ?? 0;
  const totalBefore = sumPastryVariants(variants);
  if (currentVariantCount <= 0) {
    return {
      vessel: 'pastries',
      pastryId,
      allowed: false,
      blockedCategory: 'pastries',
      savedByCat: false,
      vesselEmpty: totalBefore <= 0,
      variantEmpty: true,
      nextState: state,
    };
  }
  const catPerk = getCatMarketPerk(equippedCatId);
  const applies =
    catPerk.freeUseCategory === 'all' || catPerk.freeUseCategory === 'pastries';
  if (applies && catPerk.freeUseChance && randomRoll < catPerk.freeUseChance) {
    return {
      vessel: 'pastries',
      pastryId,
      allowed: true,
      blockedCategory: null,
      savedByCat: true,
      vesselEmpty: false,
      variantEmpty: false,
      nextState: state,
    };
  }
  const nextVariants: Record<PastryId, number> = {
    ...variants,
    [pastryId]: Math.max(0, currentVariantCount - 1),
  };
  const nextTotal = sumPastryVariants(nextVariants);
  return {
    vessel: 'pastries',
    pastryId,
    allowed: true,
    blockedCategory: null,
    savedByCat: false,
    vesselEmpty: nextTotal <= 0,
    variantEmpty: nextVariants[pastryId] <= 0,
    nextState: {
      ...state,
      counterPastries: nextTotal,
      counterPastryVariants: nextVariants,
    },
  };
}

/**
 * Returns 1 plated pastry back to its exact variant slot in the display case (never exceeding slot cap).
 */
export function restoreCounterPastryVariant(
  state: BetaInventoryState,
  pastryId: PastryId
): BetaInventoryState {
  if (!state.enabled) return state;
  const variants = getCounterPastryVariants(state);
  const nextCount = Math.min(
    PASTRY_VARIANT_SLOT_CAPS[pastryId],
    (variants[pastryId] ?? 0) + 1
  );
  const nextVariants: Record<PastryId, number> = {
    ...variants,
    [pastryId]: nextCount,
  };
  return {
    ...state,
    counterPastries: sumPastryVariants(nextVariants),
    counterPastryVariants: nextVariants,
  };
}

export interface CounterVesselConsumeResult extends StockConsumptionResult {
  readonly vessel: CounterVesselId;
  readonly vesselEmpty: boolean;
}

/**
 * Deducts 1 unit from a countertop station vessel (cups, milk pitcher, tea carafe, syrup bottles, pastry case, or grinder hopper)
 * when Beta Inventory Mode is enabled. Classic Mode (`!state.enabled`) stays completely infinite and untouched.
 */
export function consumeCounterVessel(
  state: BetaInventoryState,
  vessel: CounterVesselId,
  equippedCatId: CafeCatId,
  randomRoll: number = Math.random()
): CounterVesselConsumeResult {
  const spec = COUNTER_VESSEL_SPECS[vessel];
  if (!state.enabled) {
    return {
      vessel,
      allowed: true,
      blockedCategory: null,
      savedByCat: false,
      vesselEmpty: false,
      nextState: state,
    };
  }
  const current = getCounterVesselLevel(state, vessel);
  if (current <= 0) {
    return {
      vessel,
      allowed: false,
      blockedCategory: spec.stockCategory,
      savedByCat: false,
      vesselEmpty: true,
      nextState: state,
    };
  }
  const catPerk = getCatMarketPerk(equippedCatId);
  const applies =
    catPerk.freeUseCategory === 'all' || catPerk.freeUseCategory === spec.stockCategory;
  if (applies && catPerk.freeUseChance && randomRoll < catPerk.freeUseChance) {
    return {
      vessel,
      allowed: true,
      blockedCategory: null,
      savedByCat: true,
      vesselEmpty: false,
      nextState: state,
    };
  }
  const nextLevel = Math.max(0, current - 1);
  return {
    vessel,
    allowed: true,
    blockedCategory: null,
    savedByCat: false,
    vesselEmpty: nextLevel === 0,
    nextState: withCounterVesselLevel(state, vessel, nextLevel),
  };
}

export interface CounterVesselRefillResult {
  readonly vessel: CounterVesselId;
  readonly stockCategory: InventoryCategoryId;
  readonly refilled: boolean;
  readonly unitsTransferred: number;
  readonly outOfStock: boolean;
  readonly alreadyFull: boolean;
  readonly nextState: BetaInventoryState;
}

/**
 * Refills a depleted countertop station vessel from back-of-house `state.stock[stockCategory]`
 * up to its countertop capacity (10), mirroring the Grinder Hopper refill ritual.
 */
export function refillCounterVesselFromStock(
  state: BetaInventoryState,
  vessel: CounterVesselId
): CounterVesselRefillResult {
  const spec = COUNTER_VESSEL_SPECS[vessel];
  if (!state.enabled) {
    return {
      vessel,
      stockCategory: spec.stockCategory,
      refilled: false,
      unitsTransferred: 0,
      outOfStock: false,
      alreadyFull: true,
      nextState: state,
    };
  }
  const current = getCounterVesselLevel(state, vessel);
  const needed = spec.capacity - current;
  if (needed <= 0) {
    return {
      vessel,
      stockCategory: spec.stockCategory,
      refilled: false,
      unitsTransferred: 0,
      outOfStock: false,
      alreadyFull: true,
      nextState: state,
    };
  }
  const availableStock = Math.max(0, state.stock[spec.stockCategory] ?? 0);
  if (availableStock <= 0) {
    return {
      vessel,
      stockCategory: spec.stockCategory,
      refilled: false,
      unitsTransferred: 0,
      outOfStock: true,
      alreadyFull: false,
      nextState: state,
    };
  }
  const transfer = Math.min(needed, availableStock);
  const updatedVessel = withCounterVesselLevel(state, vessel, current + transfer);
  return {
    vessel,
    stockCategory: spec.stockCategory,
    refilled: true,
    unitsTransferred: transfer,
    outOfStock: false,
    alreadyFull: false,
    nextState: {
      ...updatedVessel,
      stock: {
        ...updatedVessel.stock,
        [spec.stockCategory]: Math.max(0, availableStock - transfer),
      },
    },
  };
}

/**
 * Returns countertop vessels (excluding beans, which has its dedicated Grinder Hopper button)
 * that should surface a tap-to-refill chip: empty (0), low (<= 2), or partially depleted on the active station.
 */
export function getCounterVesselsNeedingRefill(
  state: BetaInventoryState,
  activeStation: number
): CounterVesselId[] {
  if (!state.enabled) return [];
  const results: CounterVesselId[] = [];
  for (const id of COUNTER_VESSEL_ORDER) {
    if (id === 'beans') continue;
    const spec = COUNTER_VESSEL_SPECS[id];
    const level = getCounterVesselLevel(state, id);
    const hasDepletedPastryVariant =
      id === 'pastries' &&
      PASTRY_CASE_VARIANT_ORDER.some((pid) => getCounterPastryVariantCount(state, pid) <= 0);
    if (
      level === 0 ||
      level <= 2 ||
      hasDepletedPastryVariant ||
      (activeStation === spec.station && level < spec.capacity)
    ) {
      results.push(id);
    }
  }
  return results;
}

export function applyRestockUnits(
  state: BetaInventoryState,
  unitsByCategory: Partial<Record<InventoryCategoryId, number>>
): BetaInventoryState {
  const nextStock = { ...state.stock };
  for (const cat of INVENTORY_CATEGORY_ORDER) {
    const add = Math.max(0, Math.floor(unitsByCategory[cat] || 0));
    if (add <= 0) continue;
    const cur = nextStock[cat] ?? 0;
    const max = getMaxCapacity(cat, state.storageUpgrades);
    // Preserve any legacy over-cap saved stock; only cap newly purchased units at current max
    nextStock[cat] = Math.max(cur, Math.min(max, cur + add));
  }
  return {
    ...state,
    stock: nextStock,
    totalRestocksCompleted: state.totalRestocksCompleted + 1,
  };
}

/** Redeems a 7-Day Welcome Track Free Full Market Restock Voucher ($0) filling every bin + all countertop vessels! */
export function redeemFreeFullRestockVoucher(
  state: BetaInventoryState
): BetaInventoryState {
  const nextStock = { ...state.stock };
  for (const cat of INVENTORY_CATEGORY_ORDER) {
    const max = getMaxCapacity(cat, state.storageUpgrades);
    nextStock[cat] = Math.max(nextStock[cat] ?? 0, max);
  }
  return {
    ...state,
    stock: nextStock,
    hopperBeans: GRINDER_HOPPER_MAX,
    counterCups: COUNTER_VESSEL_MAX,
    counterMilk: COUNTER_VESSEL_MAX,
    counterTea: COUNTER_VESSEL_MAX,
    counterSyrup: COUNTER_VESSEL_MAX,
    counterPastries: COUNTER_VESSEL_MAX,
    counterPastryVariants: { ...PASTRY_VARIANT_SLOT_CAPS },
    totalRestocksCompleted: state.totalRestocksCompleted + 1,
  };
}

export interface MarketCheckoutResult {
  readonly ok: boolean;
  readonly reason?: 'empty_cart' | 'insufficient_cash' | 'delivery_in_progress' | 'stock_full';
  readonly costDeducted: number;
  readonly nextState: BetaInventoryState;
}

/** Walk-up stall checkout: 0% delivery fee, regional perk applied, immediate restock. */
export function checkoutWalkupMarket(
  state: BetaInventoryState,
  cart: MarketCart,
  playerCash: number,
  sceneryId: SceneryId,
  equippedCatId: CafeCatId
): MarketCheckoutResult {
  const sanitizedCart: MarketCart = {};
  for (const cat of INVENTORY_CATEGORY_ORDER) {
    const qty = Math.max(0, Math.floor(cart[cat] || 0));
    if (qty > 0 && !isStockFull(state, cat, 0, sceneryId)) {
      sanitizedCart[cat] = qty;
    }
  }
  const quote = quoteMarketCart(
    sanitizedCart,
    'walkup',
    sceneryId,
    equippedCatId,
    state.flashSaleCategory
  );
  if (quote.totalPacks <= 0) {
    return { ok: false, reason: 'empty_cart', costDeducted: 0, nextState: state };
  }
  if (playerCash < quote.totalCost) {
    return { ok: false, reason: 'insufficient_cash', costDeducted: 0, nextState: state };
  }

  return {
    ok: true,
    costDeducted: quote.totalCost,
    nextState: applyRestockUnits(state, quote.deliveryUnitsByCategory),
  };
}

/** Online Supplier App rush order: deducts cash + rush fee, dispatches courier for 12s (modified by Luna/Lilo). */
export function placeOnlineSupplierOrder(
  state: BetaInventoryState,
  cart: MarketCart,
  playerCash: number,
  sceneryId: SceneryId,
  equippedCatId: CafeCatId
): MarketCheckoutResult {
  if (state.pendingDelivery || state.awaitingCrateUnpack) {
    return { ok: false, reason: 'delivery_in_progress', costDeducted: 0, nextState: state };
  }

  const sanitizedCart: MarketCart = {};
  for (const cat of INVENTORY_CATEGORY_ORDER) {
    const qty = Math.max(0, Math.floor(cart[cat] || 0));
    if (qty > 0 && !isStockFull(state, cat, 0, sceneryId)) {
      sanitizedCart[cat] = qty;
    }
  }
  const quote = quoteMarketCart(
    sanitizedCart,
    'online',
    sceneryId,
    equippedCatId,
    state.flashSaleCategory
  );
  if (quote.totalPacks <= 0) {
    return { ok: false, reason: 'empty_cart', costDeducted: 0, nextState: state };
  }
  if (playerCash < quote.totalCost) {
    return { ok: false, reason: 'insufficient_cash', costDeducted: 0, nextState: state };
  }

  const theme = getMarketTheme(sceneryId);
  const catPerk = getCatMarketPerk(equippedCatId);
  const eta = Math.max(
    12,
    Math.round(ONLINE_BASE_DELIVERY_SEC * (catPerk.courierSpeedMultiplier ?? 1))
  );

  return {
    ok: true,
    costDeducted: quote.totalCost,
    nextState: {
      ...state,
      pendingDelivery: {
        items: quote.deliveryUnitsByCategory,
        etaSec: eta,
        totalEtaSec: eta,
        sceneryId,
        courierLabel: theme.courierLabel,
        startedAtMs: Date.now(),
      },
    },
  };
}

export function advancePendingDelivery(
  state: BetaInventoryState,
  dtSec: number
): { nextState: BetaInventoryState; crateJustArrived: boolean } {
  if (!state.enabled || !state.pendingDelivery) {
    return { nextState: state, crateJustArrived: false };
  }
  const remaining = Math.max(0, state.pendingDelivery.etaSec - dtSec);
  if (remaining > 0) {
    return {
      crateJustArrived: false,
      nextState: {
        ...state,
        pendingDelivery: {
          ...state.pendingDelivery,
          etaSec: remaining,
        },
      },
    };
  }
  return {
    crateJustArrived: true,
    nextState: {
      ...state,
      pendingDelivery: null,
      awaitingCrateUnpack: { ...state.pendingDelivery.items },
    },
  };
}

export function unpackSupplyCrate(state: BetaInventoryState): {
  unpacked: boolean;
  nextState: BetaInventoryState;
} {
  if (!state.awaitingCrateUnpack) {
    return { unpacked: false, nextState: state };
  }
  const restocked = applyRestockUnits(state, state.awaitingCrateUnpack);
  return {
    unpacked: true,
    nextState: {
      ...restocked,
      awaitingCrateUnpack: null,
    },
  };
}

/**
 * Broke-Safety Guarantee: true if at least one category is completely empty (0)
 * AND the player's cash cannot cover the cheapest online pack for that empty category.
 */
export function canClaimEmergencyCarePack(
  state: BetaInventoryState,
  playerCash: number,
  sceneryId: SceneryId,
  equippedCatId: CafeCatId
): boolean {
  if (!state.enabled) return false;
  if (state.pendingDelivery || state.awaitingCrateUnpack) return false;
  const emptyCats = INVENTORY_CATEGORY_ORDER.filter((cat) => (state.stock[cat] ?? 0) <= 0);
  if (emptyCats.length === 0) return false;

  const cheapestOnlineCost = Math.min(
    ...emptyCats.map((cat) => {
      const q = quoteMarketCart(
        { [cat]: 1 },
        'online',
        sceneryId,
        equippedCatId,
        state.flashSaleCategory
      );
      return q.totalCost;
    })
  );
  return playerCash < cheapestOnlineCost;
}

export function claimEmergencyCarePack(
  state: BetaInventoryState,
  playerCash: number,
  sceneryId: SceneryId,
  equippedCatId: CafeCatId
): { claimed: boolean; refilledCategories: InventoryCategoryId[]; nextState: BetaInventoryState } {
  if (!canClaimEmergencyCarePack(state, playerCash, sceneryId, equippedCatId)) {
    return { claimed: false, refilledCategories: [], nextState: state };
  }
  const emptyCats = INVENTORY_CATEGORY_ORDER.filter((cat) => (state.stock[cat] ?? 0) <= 0);
  const grant: Partial<Record<InventoryCategoryId, number>> = {};
  for (const cat of emptyCats) {
    grant[cat] = EMERGENCY_CARE_PACK_UNITS;
  }
  return {
    claimed: true,
    refilledCategories: emptyCats,
    nextState: applyRestockUnits(state, grant),
  };
}

export function getNextStorageUpgradeCost(
  state: BetaInventoryState,
  upgradeId: StorageUpgradeId
): number | null {
  const spec = getStorageUpgradeSpec(upgradeId);
  const currentTier = state.storageUpgrades[upgradeId] || 0;
  if (currentTier >= spec.maxTier) return null;
  return spec.tierCosts[currentTier];
}

export function purchaseStorageUpgrade(
  state: BetaInventoryState,
  upgradeId: StorageUpgradeId,
  playerCash: number
): { ok: boolean; costDeducted: number; nextState: BetaInventoryState } {
  const cost = getNextStorageUpgradeCost(state, upgradeId);
  if (cost === null || playerCash < cost) {
    return { ok: false, costDeducted: 0, nextState: state };
  }
  const spec = getStorageUpgradeSpec(upgradeId);
  const nextTier = (state.storageUpgrades[upgradeId] || 0) + 1;
  const nextUpgrades = {
    ...state.storageUpgrades,
    [upgradeId]: nextTier,
  };
  // Top up the newly added capacity slice immediately as a rewarding bonus!
  const nextStock = { ...state.stock };
  for (const cat of spec.categories) {
    const oldMax = getMaxCapacity(cat, state.storageUpgrades);
    const newMax = getMaxCapacity(cat, nextUpgrades);
    nextStock[cat] = Math.min(newMax, (nextStock[cat] ?? 0) + (newMax - oldMax));
  }
  return {
    ok: true,
    costDeducted: cost,
    nextState: {
      ...state,
      storageUpgrades: nextUpgrades,
      stock: nextStock,
    },
  };
}

export function getBetaTipMultiplier(
  state: BetaInventoryState,
  sceneryId: SceneryId
): number {
  if (!state.enabled) return 1;
  return getMarketTheme(sceneryId).betaTipMultiplier ?? 1;
}

export function getStockRatiosMap(
  state: BetaInventoryState
): Record<InventoryCategoryId, number> {
  return {
    beans: getCategoryStockRatio(state, 'beans'),
    milk: getCategoryStockRatio(state, 'milk'),
    syrup: getCategoryStockRatio(state, 'syrup'),
    cups: getCategoryStockRatio(state, 'cups'),
    pastries: getCategoryStockRatio(state, 'pastries'),
  };
}

/**
 * Non-destructive legacy save migration: preserves any saved stock counts exceeding the
 * new 10–20 tier cap so legacy players never lose purchased ingredients. Only future
 * purchases clamp to the active tier cap.
 */
export function migrateBetaInventoryRecord(
  parsed: Partial<BetaInventoryState> | null | undefined
): BetaInventoryState {
  const fallback = createInitialBetaInventoryState(false);
  if (!parsed || typeof parsed !== 'object') return fallback;
  const upgrades: Record<StorageUpgradeId, number> = {
    twin_bean_hopper: Math.max(0, Math.min(4, Math.floor(Number(parsed.storageUpgrades?.twin_bean_hopper || 0)))),
    commercial_mini_fridge: Math.max(0, Math.min(4, Math.floor(Number(parsed.storageUpgrades?.commercial_mini_fridge || 0)))),
    artisan_syrup_cup_rack: Math.max(0, Math.min(4, Math.floor(Number(parsed.storageUpgrades?.artisan_syrup_cup_rack || 0)))),
    expanded_pastry_case: Math.max(0, Math.min(4, Math.floor(Number(parsed.storageUpgrades?.expanded_pastry_case || 0)))),
  };
  const full = buildFullStockRecord(upgrades);
  const preserveStock = (raw: unknown, fallbackVal: number): number => {
    const num = Number(raw);
    if (!Number.isFinite(num)) return fallbackVal;
    return Math.max(0, Math.round(num));
  };
  const stock: Record<InventoryCategoryId, number> = {
    beans: preserveStock(parsed.stock?.beans, full.beans),
    milk: preserveStock(parsed.stock?.milk, full.milk),
    syrup: preserveStock(parsed.stock?.syrup, full.syrup),
    cups: preserveStock(parsed.stock?.cups, full.cups),
    pastries: preserveStock(parsed.stock?.pastries, full.pastries),
  };
  const flash = INVENTORY_CATEGORY_ORDER.includes(parsed.flashSaleCategory as InventoryCategoryId)
    ? (parsed.flashSaleCategory as InventoryCategoryId)
    : 'beans';
  const rawHopper = parsed.hopperBeans;
  const hopperBeans =
    typeof rawHopper === 'number' && Number.isFinite(rawHopper)
      ? Math.max(0, Math.min(GRINDER_HOPPER_MAX, Math.round(rawHopper)))
      : Math.min(GRINDER_HOPPER_MAX, stock.beans);
  const migrateVessel = (raw: unknown, backingStock: number): number =>
    typeof raw === 'number' && Number.isFinite(raw)
      ? Math.max(0, Math.min(COUNTER_VESSEL_MAX, Math.round(raw)))
      : Math.min(COUNTER_VESSEL_MAX, backingStock);
  const migratedCounterPastries = migrateVessel(parsed.counterPastries, stock.pastries);
  const migratedPastryVariants = normalizePastryVariants(
    parsed.counterPastryVariants,
    migratedCounterPastries
  );
  return {
    enabled: Boolean(parsed.enabled),
    initializedOnce: Boolean(parsed.initializedOnce),
    stock,
    hopperBeans,
    counterCups: migrateVessel(parsed.counterCups, stock.cups),
    counterMilk: migrateVessel(parsed.counterMilk, stock.milk),
    counterTea: migrateVessel(parsed.counterTea, stock.syrup),
    counterSyrup: migrateVessel(parsed.counterSyrup, stock.syrup),
    counterPastries: sumPastryVariants(migratedPastryVariants),
    counterPastryVariants: migratedPastryVariants,
    storageUpgrades: upgrades,
    pendingDelivery: parsed.pendingDelivery ?? null,
    awaitingCrateUnpack: parsed.awaitingCrateUnpack ?? null,
    flashSaleCategory: flash,
    favelaVanPresent:
      typeof parsed.favelaVanPresent === 'boolean'
        ? parsed.favelaVanPresent
        : rollFavelaVanPresence(),
    totalRestocksCompleted: Math.max(0, Number(parsed.totalRestocksCompleted || 0)),
  };
}

export function loadBetaInventoryFromStorage(): BetaInventoryState {
  const fallback = createInitialBetaInventoryState(false);
  if (typeof window === 'undefined') return fallback;
  try {
    const raw = window.localStorage.getItem(BETA_INVENTORY_STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Partial<BetaInventoryState>;
    return migrateBetaInventoryRecord(parsed);
  } catch {
    return fallback;
  }
}

export function saveBetaInventoryToStorage(state: BetaInventoryState): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(BETA_INVENTORY_STORAGE_KEY, JSON.stringify(state));
  } catch {
    // ignore quota errors
  }
}
