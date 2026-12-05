import * as THREE from 'three';
import type { SceneryId } from './sceneryData';
import type { WeatherMode } from './rules';
import {
  INVENTORY_CATEGORY_ORDER,
  InventoryCategoryId,
  MarketCourierStyle,
  getMarketTheme,
} from './marketInventory';
import { ArticulatedOutdoorNpcRig, updateArticulatedNpcPose } from './outdoorNpcRig';
import type { StaticObstacleCircle } from './npcPhysicsAndSteering';
import {
  NpcPositionXZ,
  SIDE_SHELF_WORLD_POS,
  advanceCourierVisualProgress,
  computeCourierNpcAvoidanceOffset,
  createCourierDepartureEpilogueState,
  resolveDeliveryArrivalState,
  shortestAngleDelta,
} from './marketDeliveryChoreography';
import {
  IndoorExteriorDioramaHandle,
  PrecisionDeliveryRigResult,
  buildCheckoutCounterHardware,
  buildIndoorExteriorStreetDiorama,
  buildPrecisionCounterGoods,
  buildPrecisionDeliveryRig,
  buildPrecisionVendorNpc,
  createChalkboardTexture,
  createLabelTexture,
  createStoreFloorTexture,
  createStoreWallTexture,
} from './marketDetailAssets3d';

export interface MarketPropsUpdateState {
  enabled: boolean;
  sceneryId: SceneryId;
  stockRatios: Record<InventoryCategoryId, number>;
  deliveryProgress: number | null; // 0..1 fallback while courier is en route, null otherwise
  deliveryStartedAtMs?: number | null;
  deliveryTotalEtaSec?: number | null;
  awaitingCrateUnpack: boolean;
  isOutdoorMode: boolean;
  isInMarketInterior: boolean;
  favelaVanPresent: boolean;
  weatherMode?: WeatherMode;
  isNight?: boolean;
  rainIntensity?: number;
  customerNpcPositions?: readonly NpcPositionXZ[];
}

const INDOOR_ROOM_ORIGIN = new THREE.Vector3(0, -18, 0);
/** Recessed roadside pull-out bay cleanly south of sidewalk & >1.8m clear of road car lanes (z = -11.05). */
export const FAVELA_VAN_POS = new THREE.Vector3(11.6, 0.08, -7.15);
/** Conservative world-space AABB envelope of the parked Favela Feira Van (body + folded doors + tucked crates). */
export const FAVELA_VAN_WORLD_BOUNDS = {
  minX: 10.35,
  maxX: 15.55,
  minZ: -8.25,
  maxZ: -6.05,
} as const;
const MAYON_STALL_POS = new THREE.Vector3(16.4, 0.08, -19.8);
const FAR_SHOP_DOOR_BY_SCENERY: Partial<Record<SceneryId, [number, number, number]>> = {
  busy_street: [0.95, 0.08, -17.92],
  japanese_tranquility: [5.4, 0.08, -17.65],
  cyberpunk_neon: [2.2, 0.08, -17.85],
};
const DEFAULT_FAR_SHOP_DOOR_POS = new THREE.Vector3(0.95, 0.08, -17.92);

/**
 * Fix #1: Strict Market World Isolation Guard.
 * Returns true ONLY for the 3 enclosed indoor store sceneries ('busy_street', 'japanese_tranquility',
 * 'cyberpunk_neon') when viewing the 'market' vantage. NEVER isolates/hides the outdoor world for
 * Mayon Volcano ('corner_stall'), Brazilian Favela ('mobile_van'), or online-only sceneries!
 */
export function shouldIsolateOutdoorWorldForMarket(
  sceneryId: SceneryId,
  betaInventoryEnabled: boolean,
  outdoorOverlookActive: boolean,
  vantageKey: string | null | undefined
): boolean {
  if (!betaInventoryEnabled || !outdoorOverlookActive || vantageKey !== 'market') {
    return false;
  }
  return getMarketTheme(sceneryId).accessType === 'indoor_store';
}

export interface FixtureCollisionViolation {
  fixtureA: string;
  fixtureB: string;
  overlapX: number;
  overlapY: number;
  overlapZ: number;
}

/**
 * Fix #6: Automated 3D bounding-box audit ensuring zero structural penetration between
 * indoor store walls/baseboards, reach-in fridge, right gondola aisle, and checkout counter.
 */
export function auditIndoorMarketFixtureCollisions(
  indoorRoomGroup: THREE.Group,
  minWallClearance = 0.05
): {
  violations: FixtureCollisionViolation[];
  checkedFixtures: string[];
} {
  indoorRoomGroup.updateMatrixWorld(true);
  const namedObjects = new Map<string, THREE.Object3D>();
  indoorRoomGroup.traverse((obj) => {
    if (obj.name) namedObjects.set(obj.name, obj);
  });

  const fixtureNames = [
    'indoor_reach_in_fridge',
    'indoor_tea_chests',
    'indoor_right_aisle',
    'indoor_checkout_counter',
  ].filter((name) => namedObjects.has(name));

  const wallNames = ['indoor_left_wall', 'indoor_right_wall', 'indoor_back_wall'].filter((name) =>
    namedObjects.has(name)
  );

  const violations: FixtureCollisionViolation[] = [];
  const boxA = new THREE.Box3();
  const boxB = new THREE.Box3();

  // Check fixtures against walls (with minWallClearance margin for baseboards/trim)
  for (const fName of fixtureNames) {
    const fObj = namedObjects.get(fName)!;
    boxA.setFromObject(fObj);
    for (const wName of wallNames) {
      const wObj = namedObjects.get(wName)!;
      boxB.setFromObject(wObj);
      boxB.expandByScalar(minWallClearance);
      if (boxA.intersectsBox(boxB)) {
        const overlapX = Math.min(boxA.max.x, boxB.max.x) - Math.max(boxA.min.x, boxB.min.x);
        const overlapY = Math.min(boxA.max.y, boxB.max.y) - Math.max(boxA.min.y, boxB.min.y);
        const overlapZ = Math.min(boxA.max.z, boxB.max.z) - Math.max(boxA.min.z, boxB.min.z);
        if (overlapX > 0.001 && overlapY > 0.001 && overlapZ > 0.001) {
          violations.push({ fixtureA: fName, fixtureB: wName, overlapX, overlapY, overlapZ });
        }
      }
    }
  }

  // Check pairwise fixture-to-fixture penetration
  for (let i = 0; i < fixtureNames.length; i++) {
    for (let j = i + 1; j < fixtureNames.length; j++) {
      boxA.setFromObject(namedObjects.get(fixtureNames[i])!);
      boxB.setFromObject(namedObjects.get(fixtureNames[j])!);
      if (boxA.intersectsBox(boxB)) {
        const overlapX = Math.min(boxA.max.x, boxB.max.x) - Math.max(boxA.min.x, boxB.min.x);
        const overlapY = Math.min(boxA.max.y, boxB.max.y) - Math.max(boxA.min.y, boxB.min.y);
        const overlapZ = Math.min(boxA.max.z, boxB.max.z) - Math.max(boxA.min.z, boxB.min.z);
        if (overlapX > 0.001 && overlapY > 0.001 && overlapZ > 0.001) {
          violations.push({
            fixtureA: fixtureNames[i],
            fixtureB: fixtureNames[j],
            overlapX,
            overlapY,
            overlapZ,
          });
        }
      }
    }
  }

  return { violations, checkedFixtures: fixtureNames };
}

/**
 * Market & Inventory Beta 3D Rig (V3 — Microscopic-Precision 360° Indoor Stores,
 * Detailed Counter Merchandise, Rich Vendors, Upgraded Mayon/Favela Markets &
 * Curbside Delivery Vehicle + Courier Dismount Choreography).
 */
export class MarketProps3DRig {
  public readonly rootGroup = new THREE.Group();
  public doorwayTransitActive = false;

  private readonly phoneDockGroup = new THREE.Group();
  private readonly sideReceivingShelfGroup = new THREE.Group();
  private readonly supplyCrateGroup = new THREE.Group();
  private readonly courierGroup = new THREE.Group();

  // Dedicated per-access-type physical market roots
  private readonly farDoorGroup = new THREE.Group();
  private readonly indoorRoomGroup = new THREE.Group();
  private readonly mayonCornerGroup = new THREE.Group();
  private readonly favelaVanGroup = new THREE.Group();

  private readonly stallClickableGroups = new Map<InventoryCategoryId, THREE.Group>();
  private readonly stallItemBounce = new Map<InventoryCategoryId, number>();

  private activeBuiltScenery: SceneryId | null = null;
  private activeCourierStyle: MarketCourierStyle | null = null;
  private activeVendorRig: ArticulatedOutdoorNpcRig | null = null;
  private activeDeliveryRig: PrecisionDeliveryRigResult | null = null;
  private indoorDioramaHandle: IndoorExteriorDioramaHandle | null = null;
  private indoorSpinningFans: THREE.Object3D[] = [];
  private indoorSwayingLanterns: THREE.Object3D[] = [];
  private favelaVanCurrentlyActive = false;
  private courierYawInitialized = false;
  private courierAvoidOffsetX = 0;
  private courierAvoidOffsetZ = 0;
  private courierEpilogue = createCourierDepartureEpilogueState();

  private phoneScreenCanvas: HTMLCanvasElement | null = null;
  private phoneScreenTexture: THREE.CanvasTexture | null = null;
  private lastPhoneScreenKey = '';
  private crateLidGroup: THREE.Group | null = null;
  private cratePulseRing: THREE.Mesh | null = null;
  private disposableTextures: THREE.Texture[] = [];

  constructor() {
    this.rootGroup.name = 'market_inventory_beta_rig';

    // 1. Sleek 3D Barista Smartphone on angled dock lined up beside the Audio Deck (x=2.04, y=1.0, z=0.28)
    // Completely clears Station 5's serving coaster (x=-1.25)!
    this.phoneDockGroup.name = 'counter_supplier_phone';
    this.phoneDockGroup.position.set(2.04, 1.003, 0.28);
    this.phoneDockGroup.rotation.y = -0.18;
    this.buildBaristaPhoneDock();
    this.rootGroup.add(this.phoneDockGroup);

    // 2. Across-the-road clickable storefront doorway (Busy Street / Japanese / Cyberpunk)
    this.farDoorGroup.name = 'market_across_road_door';
    this.farDoorGroup.position.copy(DEFAULT_FAR_SHOP_DOOR_POS);
    this.farDoorGroup.visible = false;
    this.rootGroup.add(this.farDoorGroup);

    // 3. Dedicated Full 360° 3D Indoor Grocery / Machiya / Neo-Mart Counter Room
    this.indoorRoomGroup.name = 'market_indoor_grocery_room';
    this.indoorRoomGroup.position.copy(INDOOR_ROOM_ORIGIN);
    this.indoorRoomGroup.visible = false;
    this.rootGroup.add(this.indoorRoomGroup);

    // 4. Mayon Volcano dedicated far-corner souvenir plaza stall
    this.mayonCornerGroup.name = 'market_mayon_souvenir_corner';
    this.mayonCornerGroup.position.copy(MAYON_STALL_POS);
    this.mayonCornerGroup.rotation.y = -0.34;
    this.mayonCornerGroup.visible = false;
    this.rootGroup.add(this.mayonCornerGroup);

    // 5. Brazilian Favela rare open-back roadside mobile market van
    this.favelaVanGroup.name = 'market_favela_mobile_van';
    this.favelaVanGroup.position.copy(FAVELA_VAN_POS);
    this.favelaVanGroup.rotation.y = -Math.PI * 0.5;
    this.favelaVanGroup.visible = false;
    this.rootGroup.add(this.favelaVanGroup);

    // 6. Dedicated Side Bar Counter Hand-Off Shelf (east end of barista counter — zero customer obstruction!)
    this.sideReceivingShelfGroup.name = 'side_bar_counter_handoff_shelf';
    this.sideReceivingShelfGroup.position.set(SIDE_SHELF_WORLD_POS.x, 0, SIDE_SHELF_WORLD_POS.z);
    this.buildSideReceivingShelf();
    this.rootGroup.add(this.sideReceivingShelfGroup);

    // 7. Supply Crate resting neatly on top of the Side Bar Counter Hand-Off Shelf!
    this.supplyCrateGroup.name = 'entrance_supply_crate';
    this.supplyCrateGroup.position.set(
      SIDE_SHELF_WORLD_POS.x,
      SIDE_SHELF_WORLD_POS.y,
      SIDE_SHELF_WORLD_POS.z
    );
    this.supplyCrateGroup.scale.setScalar(0.72);
    this.supplyCrateGroup.rotation.y = -0.14;
    this.buildSupplyCrate();
    this.supplyCrateGroup.visible = false;
    this.rootGroup.add(this.supplyCrateGroup);

    // 8. Bespoke Scenery-Themed Delivery Vehicle & Dismountable Articulated Courier
    this.courierGroup.name = 'market_delivery_courier';
    this.courierGroup.visible = false;
    this.rootGroup.add(this.courierGroup);

    this.rootGroup.visible = false;
  }

  private disposeGroupResources(group: THREE.Group): void {
    const disposedGeos = new Set<THREE.BufferGeometry>();
    const disposedMats = new Set<THREE.Material>();
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (mesh.geometry && !disposedGeos.has(mesh.geometry)) {
        // Skip shared outdoorNpcRig geometries (kept alive across frames)
        if (!mesh.userData?.sharedGeometry) {
          disposedGeos.add(mesh.geometry);
        }
      }
      if (mesh.material) {
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        for (const m of mats) {
          if (!disposedMats.has(m)) {
            disposedMats.add(m);
          }
        }
      }
    });
    // Only dispose non-shared geometries/materials created locally for market rooms
    group.clear();
  }

  public getSupplierTabletClickTargets(): THREE.Object3D[] {
    return this.phoneDockGroup.visible ? [this.phoneDockGroup] : [];
  }

  public getSupplyCrateClickTargets(): THREE.Object3D[] {
    return this.supplyCrateGroup.visible ? [this.supplyCrateGroup] : [];
  }

  public getMarketDoorClickTargets(): THREE.Object3D[] {
    return this.farDoorGroup.visible ? [this.farDoorGroup] : [];
  }

  public getStallPropClickTargets(): THREE.Object3D[] {
    const visibleMarket =
      this.indoorRoomGroup.visible || this.mayonCornerGroup.visible || this.favelaVanGroup.visible;
    if (!visibleMarket) return [];
    return Array.from(this.stallClickableGroups.values());
  }

  /**
   * Returns active pedestrian avoidance footprints whenever the Brazilian Favela
   * roadside mobile market van is parked in its recessed bay so passersby steer
   * cleanly along the outer sidewalk corridor (preferredSide = -1) without clipping
   * the van, folded rear doors, crates, or road traffic!
   */
  public getActiveStreetObstacles(): StaticObstacleCircle[] {
    if (!this.favelaVanCurrentlyActive || !this.favelaVanGroup.visible) return [];
    return [
      {
        id: 'favela-market-van-rear',
        x: FAVELA_VAN_POS.x - 0.55,
        z: FAVELA_VAN_POS.z,
        radius: 1.42,
        preferredSide: -1,
      },
      {
        id: 'favela-market-van-mid',
        x: FAVELA_VAN_POS.x + 1.15,
        z: FAVELA_VAN_POS.z,
        radius: 1.42,
        preferredSide: -1,
      },
      {
        id: 'favela-market-van-front',
        x: FAVELA_VAN_POS.x + 2.85,
        z: FAVELA_VAN_POS.z,
        radius: 1.42,
        preferredSide: -1,
      },
    ];
  }

  public pulseStallCategory(category: InventoryCategoryId): void {
    this.stallItemBounce.set(category, 1.0);
  }

  private trackTexture = (tex: THREE.Texture): THREE.Texture => {
    this.disposableTextures.push(tex);
    return tex;
  };

  // =========================================================================
  // 1. BARISTA SMARTPHONE DOCK (LINED UP BESIDE AUDIO DECK ON COUNTER)
  // =========================================================================
  private buildBaristaPhoneDock(): void {
    const dockMetalMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.28,
      metalness: 0.78,
    });
    const chassisMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.22,
      metalness: 0.72,
    });
    const rubberPadMat = new THREE.MeshStandardMaterial({
      color: 0x09090b,
      roughness: 0.88,
    });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x0f172a,
      roughness: 0.1,
      metalness: 0.9,
    });

    const dockBase = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.012, 0.105), dockMetalMat);
    dockBase.position.set(0, 0.006, 0);
    dockBase.userData.marketAction = 'open_supplier_app';
    this.phoneDockGroup.add(dockBase);

    const cradleLip = new THREE.Mesh(new THREE.BoxGeometry(0.096, 0.016, 0.022), rubberPadMat);
    cradleLip.position.set(0, 0.016, 0.036);
    cradleLip.userData.marketAction = 'open_supplier_app';
    this.phoneDockGroup.add(cradleLip);

    const riser = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.125, 0.014), dockMetalMat);
    riser.position.set(0, 0.068, -0.018);
    riser.rotation.x = -0.34;
    riser.userData.marketAction = 'open_supplier_app';
    this.phoneDockGroup.add(riser);

    const chargeLed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.0045, 0.0045, 0.004, 8),
      new THREE.MeshBasicMaterial({ color: 0x34d399 })
    );
    chargeLed.position.set(0.036, 0.013, 0.044);
    this.phoneDockGroup.add(chargeLed);

    const phonePivot = new THREE.Group();
    phonePivot.position.set(0, 0.125, 0.008);
    phonePivot.rotation.x = -0.34;

    const phoneBody = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.184, 0.011), chassisMat);
    phoneBody.userData.marketAction = 'open_supplier_app';
    phonePivot.add(phoneBody);

    const powerBtn = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.024, 0.004), dockMetalMat);
    powerBtn.position.set(0.047, 0.02, 0);
    phonePivot.add(powerBtn);

    const camBump = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.038, 0.006), dockMetalMat);
    camBump.position.set(-0.02, 0.062, -0.007);
    phonePivot.add(camBump);
    [
      [-0.028, 0.071],
      [-0.028, 0.053],
      [-0.012, 0.062],
    ].forEach(([lx, ly]) => {
      const lens = new THREE.Mesh(new THREE.CylinderGeometry(0.0065, 0.0065, 0.004, 10), lensMat);
      lens.rotation.x = Math.PI / 2;
      lens.position.set(lx, ly, -0.01);
      phonePivot.add(lens);
    });

    if (typeof document !== 'undefined') {
      const canvas = document.createElement('canvas');
      canvas.width = 180;
      canvas.height = 360;
      this.phoneScreenCanvas = canvas;
      this.phoneScreenTexture = new THREE.CanvasTexture(canvas);
      this.phoneScreenTexture.colorSpace = THREE.SRGBColorSpace;
      this.redrawPhoneScreen({ beans: 1, milk: 1, syrup: 1, cups: 1, pastries: 1 }, false);
    }

    const screenMat = new THREE.MeshStandardMaterial({
      map: this.phoneScreenTexture ?? undefined,
      emissive: 0xffffff,
      emissiveMap: this.phoneScreenTexture ?? undefined,
      emissiveIntensity: 0.56,
      roughness: 0.12,
      metalness: 0.05,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.082, 0.172), screenMat);
    screen.position.set(0, 0, 0.0062);
    screen.userData.marketAction = 'open_supplier_app';
    phonePivot.add(screen);

    const hitProxy = new THREE.Mesh(
      new THREE.BoxGeometry(0.18, 0.25, 0.14),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitProxy.position.set(0, 0.01, 0);
    hitProxy.userData.marketAction = 'open_supplier_app';
    phonePivot.add(hitProxy);

    this.phoneDockGroup.add(phonePivot);
  }

  private redrawPhoneScreen(
    ratios: Record<InventoryCategoryId, number>,
    hasCrateOrCourier: boolean
  ): void {
    if (!this.phoneScreenCanvas || !this.phoneScreenTexture) return;
    const key =
      INVENTORY_CATEGORY_ORDER.map((c) => Math.round((ratios[c] ?? 1) * 20)).join(',') +
      `|${hasCrateOrCourier ? 1 : 0}`;
    if (key === this.lastPhoneScreenKey) return;
    this.lastPhoneScreenKey = key;

    const ctx = this.phoneScreenCanvas.getContext('2d');
    if (!ctx) return;
    const w = this.phoneScreenCanvas.width;
    const h = this.phoneScreenCanvas.height;

    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, w, h);

    ctx.fillStyle = '#18181b';
    ctx.fillRect(w * 0.34, 10, w * 0.32, 12);
    ctx.fillStyle = '#e4e4e7';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('9:41', 14, 21);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(w - 30, 12, 16, 8);

    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('KLASIK EXPRESS', 14, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText('Supply App', 14, 70);

    const colors: Record<InventoryCategoryId, string> = {
      beans: '#f59e0b',
      milk: '#e2e8f0',
      syrup: '#10b981',
      cups: '#fbbf24',
      pastries: '#fb923c',
    };
    const labels: Record<InventoryCategoryId, string> = {
      beans: 'Beans',
      milk: 'Milk',
      syrup: 'Syrups',
      cups: 'Cups',
      pastries: 'Pastries',
    };
    INVENTORY_CATEGORY_ORDER.forEach((cat, idx) => {
      const y = 96 + idx * 36;
      const r = Math.max(0, Math.min(1, ratios[cat] ?? 1));
      ctx.fillStyle = '#18181b';
      ctx.fillRect(12, y, w - 24, 28);
      ctx.fillStyle = r < 0.2 ? '#fb7185' : '#d4d4d8';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText(labels[cat], 18, y + 12);
      ctx.fillStyle = '#27272a';
      ctx.fillRect(18, y + 18, w - 36, 5);
      ctx.fillStyle = r < 0.2 ? '#f43f5e' : colors[cat];
      ctx.fillRect(18, y + 18, Math.max(4, (w - 36) * r), 5);
    });

    ctx.fillStyle = hasCrateOrCourier ? '#10b981' : '#f59e0b';
    ctx.fillRect(14, h - 58, w - 28, 32);
    ctx.fillStyle = '#09090b';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(hasCrateOrCourier ? 'DELIVERY ACTIVE' : 'TAP TO ORDER', w * 0.5, h - 38);
    ctx.textAlign = 'left';

    ctx.fillStyle = '#71717a';
    ctx.fillRect(w * 0.34, h - 14, w * 0.32, 4);

    this.phoneScreenTexture.needsUpdate = true;
  }

  // =========================================================================
  // 2A. SIDE BAR COUNTER HAND-OFF SHELF (EAST END OF BARISTA COUNTER)
  // =========================================================================
  private buildSideReceivingShelf(): void {
    const walnutMat = new THREE.MeshStandardMaterial({ color: 0x5c3a22, roughness: 0.52 });
    const steelMat = new THREE.MeshStandardMaterial({
      color: 0x334155,
      roughness: 0.34,
      metalness: 0.78,
    });
    const brassMat = new THREE.MeshStandardMaterial({
      color: 0xd9a13b,
      roughness: 0.28,
      metalness: 0.85,
    });
    const matRubber = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });

    // Cantilevered Walnut Receiving Slab joined seamlessly to counter right edge (x = 2.93 .. 3.68, top y = 0.99)
    const shelfDeck = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.055, 0.82), walnutMat);
    shelfDeck.position.set(0, 0.96, 0);
    shelfDeck.castShadow = true;
    shelfDeck.receiveShadow = true;

    const frontTrim = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.02, 0.84), brassMat);
    frontTrim.position.set(0, 0.935, 0);

    // Brushed Steel Support Brackets & Lower Utility Shelf
    [-0.31, 0.31].forEach((bz) => {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.94, 0.055), steelMat);
      leg.position.set(0.32, 0.47, bz);
      const brace = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.045, 0.045), steelMat);
      brace.position.set(0, 0.84, bz);
      this.sideReceivingShelfGroup.add(leg, brace);
    });
    const lowerStorageShelf = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.035, 0.72), walnutMat);
    lowerStorageShelf.position.set(0, 0.28, 0);

    // Non-slip dark rubber receiving pad on top of shelf
    const receivingPad = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.012, 0.64), matRubber);
    receivingPad.position.set(0, 0.992, 0);

    // Compact brass "DELIVERIES" counter placard facing customers & courier side
    const signTex = createLabelTexture(
      'DELIVERIES',
      'HAND-OFF SHELF',
      '#1c1917',
      '#f59e0b',
      '#fef3c7',
      this.trackTexture
    );
    const placard = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.11, 0.025),
      new THREE.MeshStandardMaterial({
        map: signTex ?? undefined,
        roughness: 0.35,
      })
    );
    placard.position.set(0, 0.86, -0.42);
    placard.rotation.y = Math.PI;

    this.sideReceivingShelfGroup.add(shelfDeck, frontTrim, lowerStorageShelf, receivingPad, placard);
  }

  // =========================================================================
  // 2B. SIDE SHELF SUPPLY CRATE (ONLINE ORDER DROP-OFF)
  // =========================================================================
  private buildSupplyCrate(): void {
    const woodMat = new THREE.MeshStandardMaterial({ color: 0xb6844b, roughness: 0.78 });
    const slatMat = new THREE.MeshStandardMaterial({ color: 0x8d6233, roughness: 0.84 });
    const tapeMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.45 });

    const body = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.52, 0.56), woodMat);
    body.position.set(0, 0.26, 0);
    body.castShadow = true;
    body.userData.marketAction = 'unpack_supply_crate';
    this.supplyCrateGroup.add(body);

    [-0.14, 0.14].forEach((sy) => {
      const slatF = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.08, 0.03), slatMat);
      slatF.position.set(0, 0.26 + sy, 0.285);
      slatF.userData.marketAction = 'unpack_supply_crate';
      this.supplyCrateGroup.add(slatF);
    });

    const lidGroup = new THREE.Group();
    lidGroup.position.set(0, 0.52, 0);
    const lid = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.055, 0.6), slatMat);
    lid.position.set(0, 0.025, 0);
    lid.userData.marketAction = 'unpack_supply_crate';
    lidGroup.add(lid);
    const tape = new THREE.Mesh(new THREE.BoxGeometry(0.73, 0.06, 0.11), tapeMat);
    tape.position.set(0, 0.028, 0);
    tape.userData.marketAction = 'unpack_supply_crate';
    lidGroup.add(tape);
    this.crateLidGroup = lidGroup;
    this.supplyCrateGroup.add(lidGroup);

    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.46, 0.56, 28),
      new THREE.MeshBasicMaterial({
        color: 0x34d399,
        transparent: true,
        opacity: 0.72,
        side: THREE.DoubleSide,
      })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(0, 0.015, 0);
    ring.userData.marketAction = 'unpack_supply_crate';
    this.cratePulseRing = ring;
    this.supplyCrateGroup.add(ring);
  }

  private createSignTexture(
    title: string,
    subtitle: string,
    bgHex: string,
    borderHex: string,
    titleHex: string
  ): THREE.CanvasTexture | null {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 144;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = bgHex;
      ctx.fillRect(0, 0, 512, 144);
      ctx.strokeStyle = borderHex;
      ctx.lineWidth = 6;
      ctx.strokeRect(8, 8, 496, 128);
      ctx.fillStyle = titleHex;
      ctx.font = 'bold 34px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(title.toUpperCase(), 256, 66);
      ctx.fillStyle = '#e4e4e7';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText(subtitle, 256, 108);
    }
    const tex = new THREE.CanvasTexture(canvas);
    tex.colorSpace = THREE.SRGBColorSpace;
    this.trackTexture(tex);
    return tex;
  }

  // =========================================================================
  // 3. ACROSS-THE-ROAD CLICKABLE STOREFRONT DOOR (Busy Street / Japanese / Cyberpunk)
  // =========================================================================
  private buildFarSideMarketDoor(sceneryId: SceneryId): void {
    this.farDoorGroup.clear();
    const pos = FAR_SHOP_DOOR_BY_SCENERY[sceneryId];
    if (pos) {
      this.farDoorGroup.position.set(pos[0], pos[1], pos[2]);
    } else {
      this.farDoorGroup.position.copy(DEFAULT_FAR_SHOP_DOOR_POS);
    }
    const theme = getMarketTheme(sceneryId);
    const isCyber = sceneryId === 'cyberpunk_neon';
    const isJapan = sceneryId === 'japanese_tranquility';

    const frameMat = new THREE.MeshStandardMaterial({
      color: isCyber ? 0x0f172a : isJapan ? 0x452b1a : 0x3f2a1d,
      roughness: isCyber ? 0.3 : 0.78,
      metalness: isCyber ? 0.7 : 0.08,
    });
    const accentMat = new THREE.MeshStandardMaterial({
      color: isCyber ? 0x22d3ee : isJapan ? 0x1e3a5f : 0xb91c1c,
      emissive: isCyber ? 0x06b6d4 : 0x000000,
      emissiveIntensity: isCyber ? 1.4 : 0,
      roughness: isCyber ? 0.2 : 0.7,
    });
    const doorGlassMat = new THREE.MeshStandardMaterial({
      color: isCyber ? 0x0c4a6e : isJapan ? 0xfef3c7 : 0xffedd5,
      emissive: isCyber ? 0x0891b2 : isJapan ? 0xf59e0b : 0xfbbf24,
      emissiveIntensity: isCyber ? 0.65 : 0.42,
      roughness: 0.24,
    });

    const surround = new THREE.Mesh(new THREE.BoxGeometry(2.7, 3.0, 0.34), frameMat);
    surround.position.set(0, 1.5, -0.05);
    this.farDoorGroup.add(surround);

    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.78, 2.34, 0.14), doorGlassMat);
    doorPanel.position.set(0, 1.18, 0.1);
    this.farDoorGroup.add(doorPanel);

    if (isJapan) {
      for (let i = -2; i <= 2; i++) {
        const barH = new THREE.Mesh(new THREE.BoxGeometry(1.78, 0.04, 0.16), frameMat);
        barH.position.set(0, 1.18 + i * 0.42, 0.11);
        this.farDoorGroup.add(barH);
      }
      for (let c = -1; c <= 1; c++) {
        const noren = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.62, 0.04), accentMat);
        noren.position.set(c * 0.62, 2.15, 0.24);
        this.farDoorGroup.add(noren);
      }
      const lantern = new THREE.Mesh(
        new THREE.SphereGeometry(0.19, 10, 8),
        new THREE.MeshStandardMaterial({
          color: 0xffedd5,
          emissive: 0xf97316,
          emissiveIntensity: 1.15,
          roughness: 0.5,
        })
      );
      lantern.scale.set(0.85, 1.25, 0.85);
      lantern.position.set(1.18, 2.25, 0.32);
      this.farDoorGroup.add(lantern);
    } else if (isCyber) {
      const neonTop = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.06, 0.12), accentMat);
      neonTop.position.set(0, 2.45, 0.2);
      const neonSideMat = new THREE.MeshStandardMaterial({
        color: 0xf5d0fe,
        emissive: 0xd946ef,
        emissiveIntensity: 1.5,
      });
      [-0.95, 0.95].forEach((sx) => {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.38, 0.12), neonSideMat);
        pillar.position.set(sx, 1.2, 0.2);
        this.farDoorGroup.add(pillar);
      });
      this.farDoorGroup.add(neonTop);
    } else {
      const awning = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.1, 0.9), accentMat);
      awning.position.set(0, 2.55, 0.42);
      awning.rotation.x = 0.26;
      const stripeMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.72 });
      [-0.95, 0, 0.95].forEach((sx) => {
        const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.105, 0.91), stripeMat);
        stripe.position.set(sx, 2.555, 0.42);
        stripe.rotation.x = 0.26;
        this.farDoorGroup.add(stripe);
      });
      const brassMat = new THREE.MeshStandardMaterial({
        color: 0xfbbf24,
        roughness: 0.25,
        metalness: 0.85,
      });
      [-0.1, 0.1].forEach((hx) => {
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.4, 8), brassMat);
        handle.position.set(hx, 1.15, 0.22);
        this.farDoorGroup.add(handle);
      });
      this.farDoorGroup.add(awning);
    }

    const signTex = this.createSignTexture(
      theme.stallName,
      'CLICK DOOR TO ENTER · 0% FEE',
      isCyber ? '#070a14' : isJapan ? '#23160f' : '#18181b',
      theme.accentHex,
      isCyber ? '#67e8f9' : '#fef3c7'
    );
    const signBoard = new THREE.Mesh(
      new THREE.BoxGeometry(2.65, 0.64, 0.12),
      new THREE.MeshStandardMaterial({
        map: signTex ?? undefined,
        emissiveMap: signTex ?? undefined,
        emissive: 0xffffff,
        emissiveIntensity: isCyber ? 0.85 : 0.45,
        roughness: 0.35,
      })
    );
    signBoard.position.set(0, 3.06, 0.22);
    this.farDoorGroup.add(signBoard);

    const hitProxy = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 3.6, 1.2),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitProxy.position.set(0, 1.75, 0.3);
    this.farDoorGroup.add(hitProxy);

    this.farDoorGroup.traverse((obj) => {
      obj.userData.marketAction = 'enter_market_store';
    });
  }

  // =========================================================================
  // 4. FULL 360° LIVED-IN INDOOR MARKET ROOMS (DOORS, WINDOWS, FRIDGES, POS, CEILING!)
  // =========================================================================
  private buildIndoorMarketRoom(sceneryId: SceneryId): void {
    this.indoorRoomGroup.clear();
    this.indoorSpinningFans = [];
    this.indoorSwayingLanterns = [];

    const theme = getMarketTheme(sceneryId);
    const isCyber = sceneryId === 'cyberpunk_neon';
    const isJapan = sceneryId === 'japanese_tranquility';
    const storeKind: 'bodega' | 'machiya' | 'neomart' = isCyber
      ? 'neomart'
      : isJapan
      ? 'machiya'
      : 'bodega';

    const floorTex = createStoreFloorTexture(storeKind, this.trackTexture);
    const wallTex = createStoreWallTexture(storeKind, this.trackTexture);

    const floorMat = new THREE.MeshStandardMaterial({
      map: floorTex ?? undefined,
      color: 0xffffff,
      roughness: isCyber ? 0.36 : isJapan ? 0.72 : 0.56,
      metalness: isCyber ? 0.45 : 0.04,
    });
    const wallMat = new THREE.MeshStandardMaterial({
      map: wallTex ?? undefined,
      color: 0xffffff,
      roughness: isCyber ? 0.44 : 0.82,
      metalness: isCyber ? 0.52 : 0.04,
    });
    const ceilingMat = new THREE.MeshStandardMaterial({
      color: isCyber ? 0x0b101b : isJapan ? 0x452b1a : 0xd6cbb8,
      roughness: isCyber ? 0.48 : 0.86,
      metalness: isCyber ? 0.45 : 0.04,
    });
    const trimMat = new THREE.MeshStandardMaterial({
      color: isCyber ? 0x1e293b : isJapan ? 0x3b2314 : 0x5c3a23,
      roughness: isCyber ? 0.32 : 0.74,
      metalness: isCyber ? 0.72 : 0.08,
    });
    const counterBaseMat = new THREE.MeshStandardMaterial({
      color: isCyber ? 0x0f172a : isJapan ? 0x5c3a22 : 0x7f1d1d,
      roughness: isCyber ? 0.34 : 0.72,
      metalness: isCyber ? 0.65 : 0.08,
    });
    const counterTopMat = new THREE.MeshStandardMaterial({
      color: isCyber ? 0x1e293b : isJapan ? 0xe0be90 : 0xf5efe6,
      roughness: isCyber ? 0.24 : 0.48,
      metalness: isCyber ? 0.55 : 0.06,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.18,
      metalness: 0.9,
    });
    const glassMat = new THREE.MeshStandardMaterial({
      color: isCyber ? 0x67e8f9 : 0xe0f2fe,
      transparent: true,
      opacity: isCyber ? 0.22 : 0.26,
      roughness: 0.08,
      metalness: 0.2,
      depthWrite: false,
    });

    // A. ENCLOSED 4-WALL ARCHITECTURAL SHELL (6.6m wide x 3.65m tall x 6.0m deep: z = -2.6 .. +3.4)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 7.1), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 0.9);

    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 7.1), ceilingMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, 3.62, 0.9);

    const backWall = new THREE.Mesh(new THREE.BoxGeometry(6.6, 3.64, 0.16), wallMat);
    backWall.name = 'indoor_back_wall';
    backWall.position.set(0, 1.82, -2.6);

    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.64, 7.1), wallMat);
    leftWall.name = 'indoor_left_wall';
    leftWall.position.set(-3.26, 1.82, 0.9);

    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.64, 7.1), wallMat);
    rightWall.name = 'indoor_right_wall';
    rightWall.position.set(3.26, 1.82, 0.9);

    this.indoorRoomGroup.add(floor, ceiling, backWall, leftWall, rightWall);

    // Baseboard & Crown Molding wrapping cleanly around the perimeter
    [-2.5, 4.26].forEach((zPos) => {
      const baseM = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.14, 0.04), trimMat);
      baseM.position.set(0, 0.07, zPos);
      const crownM = new THREE.Mesh(new THREE.BoxGeometry(6.5, 0.12, 0.06), trimMat);
      crownM.position.set(0, 3.56, zPos);
      this.indoorRoomGroup.add(baseM, crownM);
    });
    [-3.16, 3.16].forEach((xPos) => {
      const baseS = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.14, 7.0), trimMat);
      baseS.position.set(xPos, 0.07, 0.9);
      const crownS = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.12, 7.0), trimMat);
      crownS.position.set(xPos, 3.56, 0.9);
      this.indoorRoomGroup.add(baseS, crownS);
    });

    // B. REAR ENTRANCE WALL (z = +4.32) — REAL GLAZED DOUBLE ENTRANCE DOORS + STREET WINDOWS + 3D STREET DIORAMA!
    const rearWallGroup = new THREE.Group();
    rearWallGroup.name = 'indoor_store_rear_entrance_wall';
    rearWallGroup.position.set(0, 0, 4.32);

    // Multi-layered True 3D Exterior Street Diorama outside the glass windows & doors (live-synced to time & weather!)
    this.indoorDioramaHandle = buildIndoorExteriorStreetDiorama(storeKind, this.trackTexture);
    rearWallGroup.add(this.indoorDioramaHandle.group);

    // Structural piers & kneewalls around the entrance doors + twin picture windows
    const transomWall = new THREE.Mesh(new THREE.BoxGeometry(6.6, 0.85, 0.16), wallMat);
    transomWall.position.set(0, 3.2, 0);
    rearWallGroup.add(transomWall);
    [-2.05, 2.05].forEach((wx) => {
      const knee = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.92, 0.16), wallMat);
      knee.position.set(wx, 0.46, 0);
      const sill = new THREE.Mesh(new THREE.BoxGeometry(2.36, 0.06, 0.22), trimMat);
      sill.position.set(wx, 0.93, -0.02);
      const winGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.14, 1.84), glassMat);
      winGlass.rotation.y = Math.PI;
      winGlass.position.set(wx, 1.86, 0.02);
      // Window mullions
      const mullV = new THREE.Mesh(new THREE.BoxGeometry(0.045, 1.86, 0.05), trimMat);
      mullV.position.set(wx, 1.86, 0.01);
      const mullH = new THREE.Mesh(new THREE.BoxGeometry(2.18, 0.045, 0.05), trimMat);
      mullH.position.set(wx, 1.9, 0.01);
      rearWallGroup.add(knee, sill, winGlass, mullV, mullH);
    });
    [-3.18, -0.94, 0.94, 3.18].forEach((px) => {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.62, 0.2), trimMat);
      post.position.set(px, 1.81, 0);
      rearWallGroup.add(post);
    });

    // Glazed Double Entrance Doors (x = -0.86 .. +0.86) with frames, push bars, kickplates & hanging OPEN sign!
    [-0.43, 0.43].forEach((dx) => {
      const doorFrameT = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.08, 0.07), trimMat);
      doorFrameT.position.set(dx, 2.72, 0);
      const doorKick = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.34, 0.07), chromeMat);
      doorKick.position.set(dx, 0.17, 0);
      const doorStileL = new THREE.Mesh(new THREE.BoxGeometry(0.07, 2.74, 0.07), trimMat);
      doorStileL.position.set(dx - 0.39, 1.37, 0);
      const doorStileR = doorStileL.clone();
      doorStileR.position.x = dx + 0.39;
      const doorGlass = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 2.34), glassMat);
      doorGlass.rotation.y = Math.PI;
      doorGlass.position.set(dx, 1.5, 0);
      const pushBar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.66, 8), chromeMat);
      pushBar.rotation.z = Math.PI / 2;
      pushBar.position.set(dx, 1.06, -0.07);
      rearWallGroup.add(doorFrameT, doorKick, doorStileL, doorStileR, doorGlass, pushBar);
    });

    // Hanging glowing "OPEN" / "営業中" / "AUTO-AIRLOCK" interior door sign + brass door chime
    const openTex = createLabelTexture(
      isCyber ? 'EXIT AIRLOCK' : isJapan ? '営業中 · OPEN' : 'OPEN · WELCOME',
      isCyber ? 'NEO-MART SECTOR 09' : isJapan ? 'いらっしゃいませ' : 'THANK YOU FOR SHOPPING',
      isCyber ? '#070a14' : isJapan ? '#1e3a5f' : '#7f1d1d',
      theme.accentHex,
      isCyber ? '#67e8f9' : '#fef3c7',
      this.trackTexture
    );
    if (openTex) {
      const openSign = new THREE.Mesh(
        new THREE.BoxGeometry(0.48, 0.21, 0.025),
        new THREE.MeshStandardMaterial({
          map: openTex,
          emissiveMap: openTex,
          emissive: 0xffffff,
          emissiveIntensity: 0.72,
        })
      );
      openSign.rotation.y = Math.PI;
      openSign.position.set(0.43, 2.22, -0.055);
      rearWallGroup.add(openSign);
    }

    // Rubber welcome mat + stacked shopping baskets right beside the entrance door!
    const matMesh = new THREE.Mesh(
      new THREE.BoxGeometry(1.48, 0.02, 0.72),
      new THREE.MeshStandardMaterial({ color: isCyber ? 0x1e293b : 0x292524, roughness: 0.94 })
    );
    matMesh.position.set(0, 0.01, -0.52);
    rearWallGroup.add(matMesh);

    const basketMat = new THREE.MeshStandardMaterial({
      color: isCyber ? 0x06b6d4 : isJapan ? 0x92400e : 0xb91c1c,
      roughness: 0.55,
    });
    for (let b = 0; b < 4; b++) {
      const bsk = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.14, 0.3), basketMat);
      bsk.position.set(-1.35, 0.08 + b * 0.065, -0.45);
      rearWallGroup.add(bsk);
    }
    this.indoorRoomGroup.add(rearWallGroup);

    // C. ZERO-RECOMPILE INDOOR LIGHTING (Scene pre-allocated lights are redirected when inside — NO new PointLights!)
    // Warm architectural ceiling light diffuser panels provide crisp ambient bounce with zero shader recompilation.
    const diffuserMat = new THREE.MeshBasicMaterial({
      color: isCyber ? 0x67e8f9 : isJapan ? 0xfff3d6 : 0xfffbeb,
    });
    [-1.4, 1.4].forEach((lx) => {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.04, 2.2), diffuserMat);
      panel.position.set(lx, 3.59, 0.6);
      this.indoorRoomGroup.add(panel);
    });

    // D. LEFT WALL (-3.15): ILLUMINATED GLASS-DOOR REACH-IN BEVERAGE/DAIRY FRIDGES (or Kyoto Shoji & Tokonoma)
    if (isJapan) {
      // Kyoto Machiya Left Wall: Glowing Shoji Windows + Recessed Tea Chest (Chabako) Alcove
      const shojiMat = new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xf59e0b,
        emissiveIntensity: 0.45,
        roughness: 0.85,
      });
      [-0.8, 1.35].forEach((wz) => {
        const panel = new THREE.Mesh(new THREE.PlaneGeometry(1.5, 1.65), shojiMat);
        panel.rotation.y = Math.PI / 2;
        panel.position.set(-3.16, 1.88, wz);
        this.indoorRoomGroup.add(panel);
        for (let k = -2; k <= 2; k++) {
          const bar = new THREE.Mesh(new THREE.BoxGeometry(0.03, 1.66, 0.03), trimMat);
          bar.position.set(-3.15, 1.88, wz + k * 0.32);
          this.indoorRoomGroup.add(bar);
        }
      });
      // Stacked cedar Chabako tea chests along left floor (>= 0.09m clear of left wall & baseboard)
      const teaChestsGroup = new THREE.Group();
      teaChestsGroup.name = 'indoor_tea_chests';
      for (let c = 0; c < 3; c++) {
        const chest = new THREE.Mesh(
          new THREE.BoxGeometry(0.62, 0.48, 0.62),
          new THREE.MeshStandardMaterial({ color: 0xb6864c, roughness: 0.78 })
        );
        chest.position.set(-2.76, 0.24 + (c === 2 ? 0.48 : 0), c === 2 ? -0.75 : -0.75 + c * 0.75);
        teaChestsGroup.add(chest);
      }
      this.indoorRoomGroup.add(teaChestsGroup);
    } else {
      // Busy Street Bodega & Cyberpunk Neo-Mart Left Wall: Clean Twin Illuminated Glass-Door Reach-In Refrigerators (no stretched marquee banner)
      const fridgeBodyMat = new THREE.MeshStandardMaterial({
        color: isCyber ? 0x0f172a : 0xe2e8f0,
        roughness: 0.32,
        metalness: isCyber ? 0.72 : 0.45,
      });
      const fridgeCavityMat = new THREE.MeshStandardMaterial({
        color: isCyber ? 0x082f49 : 0xf8fafc,
        emissive: isCyber ? 0x06b6d4 : 0xe0f2fe,
        emissiveIntensity: isCyber ? 0.55 : 0.32,
        roughness: 0.4,
      });

      // Fix #6: Precision-aligned reach-in fridge with >= 0.12m clearance from left wall & baseboard
      // (left wall inner face x = -3.18, baseboard x = -3.14; fridge spans x = [-3.02, -2.42], z = [-0.47, +1.77])
      const fridgeGroup = new THREE.Group();
      fridgeGroup.name = 'indoor_reach_in_fridge';
      fridgeGroup.position.set(-2.74, 0, 0.65);

      const cabinet = new THREE.Mesh(new THREE.BoxGeometry(0.56, 2.38, 2.24), fridgeBodyMat);
      cabinet.position.set(0, 1.19, 0);
      const cavity = new THREE.Mesh(new THREE.PlaneGeometry(2.08, 1.78), fridgeCavityMat);
      cavity.rotation.y = Math.PI / 2;
      cavity.position.set(0.285, 1.32, 0);
      const grille = new THREE.Mesh(
        new THREE.BoxGeometry(0.05, 0.3, 2.08),
        new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 })
      );
      grille.position.set(0.27, 0.19, 0);
      // Clean brushed metal top crown trim (replaces awkward stretched marquee label)
      const crownTrim = new THREE.Mesh(
        new THREE.BoxGeometry(0.58, 0.06, 2.26),
        new THREE.MeshStandardMaterial({
          color: isCyber ? 0x1e293b : 0xcbd5e1,
          roughness: 0.28,
          metalness: 0.65,
        })
      );
      crownTrim.position.set(0, 2.38, 0);
      fridgeGroup.add(cabinet, cavity, grille, crownTrim);

      // 4 Wire Shelves stocked with 28 chilled bottles batched into 1 InstancedMesh (28 draw calls -> 1!)
      const drinkPalette = isCyber
        ? [0x22d3ee, 0xe879f9, 0x38bdf8, 0x34d399]
        : [0xf8fafc, 0xf97316, 0x16a34a, 0xdc2626];
      const bottleGeo = new THREE.CylinderGeometry(0.046, 0.05, 0.24, 10);
      const bottleMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        emissive: isCyber ? 0x22d3ee : 0x000000,
        emissiveIntensity: isCyber ? 0.35 : 0,
        roughness: 0.24,
      });
      const bottleInst = new THREE.InstancedMesh(bottleGeo, bottleMat, 28);
      const dummy = new THREE.Object3D();
      const tmpColor = new THREE.Color();
      let bIdx = 0;
      for (let r = 0; r < 4; r++) {
        const sy = 0.56 + r * 0.38;
        const wireShelf = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.02, 2.06), chromeMat);
        wireShelf.position.set(0.14, sy, 0);
        fridgeGroup.add(wireShelf);
        for (let c = 0; c < 7; c++) {
          dummy.position.set(0.16, sy + 0.13, -0.87 + c * 0.29);
          dummy.rotation.set(0, 0, 0);
          dummy.scale.set(1, 1, 1);
          dummy.updateMatrix();
          bottleInst.setMatrixAt(bIdx, dummy.matrix);
          tmpColor.setHex(drinkPalette[(r + c) % drinkPalette.length]);
          bottleInst.setColorAt(bIdx, tmpColor);
          bIdx++;
        }
      }
      bottleInst.instanceMatrix.needsUpdate = true;
      if (bottleInst.instanceColor) bottleInst.instanceColor.needsUpdate = true;
      fridgeGroup.add(bottleInst);

      // Twin Glass Fridge Doors + Vertical Chrome Handles
      [-0.53, 0.53].forEach((dz) => {
        const doorGlass = new THREE.Mesh(new THREE.PlaneGeometry(1.0, 1.62), glassMat);
        doorGlass.rotation.y = Math.PI / 2;
        doorGlass.position.set(0.295, 1.24, dz);
        const handle = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.65, 8), chromeMat);
        handle.position.set(0.325, 1.28, dz + (dz < 0 ? 0.39 : -0.39));
        fridgeGroup.add(doorGlass, handle);
      });
      this.indoorRoomGroup.add(fridgeGroup);
    }

    // E. RIGHT WALL (+3.15): STOCKED SIDE GONDOLA AISLE (InstancedMesh batched, >= 0.08m clear of right wall & baseboard)
    const rightAisle = new THREE.Group();
    rightAisle.name = 'indoor_right_aisle';
    rightAisle.position.set(2.80, 0, 0.55);
    const aisleBack = new THREE.Mesh(new THREE.BoxGeometry(0.08, 2.15, 2.46), trimMat);
    aisleBack.position.set(0.24, 1.08, 0);
    rightAisle.add(aisleBack);

    const snackLabelTex = createLabelTexture(
      isCyber ? 'SYNTH' : isJapan ? 'MATCHA' : 'ROAST',
      isCyber ? 'NUTRI-PACK' : isJapan ? 'KYOTO TEA' : 'SPECIALTY',
      isCyber ? '#0f172a' : isJapan ? '#dcfce7' : '#fef3c7',
      theme.accentHex,
      isCyber ? '#67e8f9' : '#1c1917',
      this.trackTexture
    );
    const boxPalette = isCyber
      ? [0x06b6d4, 0xd946ef, 0x38bdf8, 0xf59e0b]
      : isJapan
      ? [0x15803d, 0x991b1b, 0xd97706, 0xf5efe6]
      : [0xd97706, 0xdc2626, 0x2563eb, 0x16a34a];
    const aisleCanInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.075, 0.075, 0.25, 10),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.42 }),
      9
    );
    const aisleBoxInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.18, 0.3, 0.24),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: snackLabelTex ?? undefined,
        roughness: 0.48,
      }),
      9
    );
    const aisleDummy = new THREE.Object3D();
    const aisleColor = new THREE.Color();
    let canIdx = 0;
    let boxIdx = 0;
    for (let r = 0; r < 3; r++) {
      const sy = 0.56 + r * 0.54;
      const ledge = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.04, 2.42), counterTopMat);
      ledge.position.set(0.06, sy, 0);
      rightAisle.add(ledge);
      for (let c = 0; c < 6; c++) {
        const isCan = (r + c) % 2 === 1;
        aisleDummy.position.set(0.04, sy + (isCan ? 0.145 : 0.17), -0.96 + c * 0.38);
        aisleDummy.rotation.set(0, 0, 0);
        aisleDummy.scale.set(1, 1, 1);
        aisleDummy.updateMatrix();
        aisleColor.setHex(boxPalette[(r + c) % boxPalette.length]);
        if (isCan) {
          aisleCanInst.setMatrixAt(canIdx, aisleDummy.matrix);
          aisleCanInst.setColorAt(canIdx, aisleColor);
          canIdx++;
        } else {
          aisleBoxInst.setMatrixAt(boxIdx, aisleDummy.matrix);
          aisleBoxInst.setColorAt(boxIdx, aisleColor);
          boxIdx++;
        }
      }
    }
    aisleCanInst.instanceMatrix.needsUpdate = true;
    aisleBoxInst.instanceMatrix.needsUpdate = true;
    if (aisleCanInst.instanceColor) aisleCanInst.instanceColor.needsUpdate = true;
    if (aisleBoxInst.instanceColor) aisleBoxInst.instanceColor.needsUpdate = true;
    rightAisle.add(aisleCanInst, aisleBoxInst);
    this.indoorRoomGroup.add(rightAisle);

    // Hanging Chalkboard Specials / Cyber Terminal Poster beside Right Aisle
    const boardTex = createChalkboardTexture(
      isCyber ? 'FLASH DEALS' : isJapan ? 'TODAY SPECIAL' : 'FRESH TODAY',
      isCyber
        ? ['ROTATING -35%', 'ZERO WALK-IN FEE', 'SYNTH-CHILLED', 'OPEN 24 / 7']
        : isJapan
        ? ['UJI MATCHA -25%', 'FARM MILK -25%', '0% DELIVERY FEE', 'KYOTO ROAST']
        : ['ROAST BEANS $22', 'FRESH MILK $18', 'CUPS -10% OFF', '0% WALK-IN FEE'],
      theme.accentHex,
      this.trackTexture
    );
    if (boardTex) {
      const boardFrame = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.06, 0.84), trimMat);
      boardFrame.position.set(3.15, 1.92, -1.42);
      const boardFace = new THREE.Mesh(
        new THREE.PlaneGeometry(0.76, 0.96),
        new THREE.MeshStandardMaterial({
          map: boardTex,
          emissiveMap: isCyber ? boardTex : undefined,
          emissive: isCyber ? 0xffffff : 0x000000,
          emissiveIntensity: isCyber ? 0.7 : 0,
          roughness: 0.8,
        })
      );
      boardFace.rotation.y = -Math.PI / 2;
      boardFace.position.set(3.11, 1.92, -1.42);
      this.indoorRoomGroup.add(boardFrame, boardFace);
    }

    // F. BACK WALL SIGNBOARD & DETAILED OPEN-FRONT STOCKED SHELVING FLANKS
    const signTex = this.createSignTexture(
      theme.stallName,
      `${theme.vendorName} · ${theme.vendorRoleLabel}`,
      isCyber ? '#070a14' : isJapan ? '#241811' : '#1c1917',
      theme.accentHex,
      isCyber ? '#67e8f9' : '#fef3c7'
    );
    const backSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.68, 0.66, 0.09),
      new THREE.MeshStandardMaterial({
        map: signTex ?? undefined,
        emissiveMap: signTex ?? undefined,
        emissive: 0xffffff,
        emissiveIntensity: isCyber ? 0.9 : 0.48,
        roughness: 0.3,
      })
    );
    backSign.position.set(0, 2.66, -2.46);
    this.indoorRoomGroup.add(backSign);

    const jarLabelTex = createLabelTexture(
      isCyber ? 'CYBER' : isJapan ? 'KYOTO' : 'ARTISAN',
      'RESERVE',
      '#f8fafc',
      theme.accentHex,
      '#18181b',
      this.trackTexture
    );
    // Back wall price tags, jars, boxes & jar lids batched via InstancedMesh (60 draw calls -> 4!)
    const tagInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.12, 0.036, 0.01),
      new THREE.MeshBasicMaterial({ color: isCyber ? 0x22d3ee : 0xfef08a }),
      24
    );
    const jarInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.088, 0.092, 0.25, 12),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: jarLabelTex ?? undefined,
        emissive: isCyber ? 0x06b6d4 : 0x000000,
        emissiveIntensity: isCyber ? 0.25 : 0,
        roughness: 0.24,
      }),
      12
    );
    const jarLidInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.072, 0.072, 0.035, 12),
      chromeMat,
      12
    );
    const backBoxInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.22, 0.31, 0.16),
      new THREE.MeshStandardMaterial({
        color: 0xffffff,
        map: jarLabelTex ?? undefined,
        emissive: isCyber ? 0xd946ef : 0x000000,
        emissiveIntensity: isCyber ? 0.22 : 0,
        roughness: 0.62,
      }),
      12
    );
    const backDummy = new THREE.Object3D();
    const backColor = new THREE.Color();
    let tagCount = 0;
    let jarCount = 0;
    let backBoxCount = 0;

    [-2.06, 2.06].forEach((sx, sideIdx) => {
      const backPanel = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.22, 0.06), trimMat);
      backPanel.position.set(sx, 1.11, -2.44);
      const topCap = new THREE.Mesh(new THREE.BoxGeometry(1.54, 0.07, 0.44), trimMat);
      topCap.position.set(sx, 2.22, -2.24);
      [-0.72, 0.72].forEach((ux) => {
        const upright = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.22, 0.44), trimMat);
        upright.position.set(sx + ux, 1.11, -2.24);
        this.indoorRoomGroup.add(upright);
      });
      this.indoorRoomGroup.add(backPanel, topCap);

      for (let row = 0; row < 3; row++) {
        const y = 0.62 + row * 0.56;
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.045, 0.42), counterTopMat);
        shelf.position.set(sx, y - 0.02, -2.22);
        this.indoorRoomGroup.add(shelf);
        for (let col = 0; col < 4; col++) {
          const px = sx - 0.46 + col * 0.31;
          backDummy.position.set(px, y - 0.02, -2.0);
          backDummy.rotation.set(0, 0, 0);
          backDummy.scale.set(1, 1, 1);
          backDummy.updateMatrix();
          tagInst.setMatrixAt(tagCount++, backDummy.matrix);

          const colorHex = boxPalette[(row + col + sideIdx) % boxPalette.length];
          backColor.setHex(colorHex);
          const isJar = (row + col) % 2 === 1;
          if (isJar) {
            backDummy.position.set(px, y + 0.135, -2.18);
            backDummy.updateMatrix();
            jarInst.setMatrixAt(jarCount, backDummy.matrix);
            jarInst.setColorAt(jarCount, backColor);

            backDummy.position.set(px, y + 0.275, -2.18);
            backDummy.updateMatrix();
            jarLidInst.setMatrixAt(jarCount, backDummy.matrix);
            jarCount++;
          } else {
            backDummy.position.set(px, y + 0.165, -2.18);
            backDummy.updateMatrix();
            backBoxInst.setMatrixAt(backBoxCount, backDummy.matrix);
            backBoxInst.setColorAt(backBoxCount, backColor);
            backBoxCount++;
          }
        }
      }
    });
    tagInst.instanceMatrix.needsUpdate = true;
    jarInst.instanceMatrix.needsUpdate = true;
    jarLidInst.instanceMatrix.needsUpdate = true;
    backBoxInst.instanceMatrix.needsUpdate = true;
    if (jarInst.instanceColor) jarInst.instanceColor.needsUpdate = true;
    if (backBoxInst.instanceColor) backBoxInst.instanceColor.needsUpdate = true;
    this.indoorRoomGroup.add(tagInst, jarInst, jarLidInst, backBoxInst);

    // G. SCENERY-SPECIFIC CEILING ARCHITECTURE & LIVE ANIMATED FIXTURES
    if (isCyber) {
      const cyanStrip = new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.9,
      });
      const magStrip = new THREE.MeshStandardMaterial({
        color: 0xf5d0fe,
        emissive: 0xd946ef,
        emissiveIntensity: 1.65,
      });
      // Overhead twin industrial ventilation ducts + spinning exhaust fans
      [-1.55, 1.55].forEach((dx, i) => {
        const duct = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.28, 5.6), trimMat);
        duct.position.set(dx, 3.42, 0.3);
        const neonUnder = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 5.4), i === 0 ? cyanStrip : magStrip);
        neonUnder.position.set(dx, 3.26, 0.3);
        this.indoorRoomGroup.add(duct, neonUnder);
      });
      const fanHub = new THREE.Group();
      fanHub.position.set(0, 3.36, 0.4);
      const fanHousing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 8, 18), trimMat);
      fanHousing.rotation.x = Math.PI / 2;
      fanHub.add(fanHousing);
      const blades = new THREE.Group();
      for (let b = 0; b < 4; b++) {
        const bl = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.018, 0.14), chromeMat);
        bl.rotation.y = (b / 4) * Math.PI;
        blades.add(bl);
      }
      fanHub.add(blades);
      this.indoorSpinningFans.push(blades);
      this.indoorRoomGroup.add(fanHub);

      const counterEdge = new THREE.Mesh(new THREE.BoxGeometry(3.36, 0.045, 0.04), cyanStrip);
      counterEdge.position.set(0, 0.96, 0.31);
      this.indoorRoomGroup.add(counterEdge);
    } else if (isJapan) {
      // Exposed cedar ceiling rafters + backlit shoji back window + gently swaying ribbed rice-paper lanterns
      for (let z = -2.0; z <= 2.6; z += 1.15) {
        const rafter = new THREE.Mesh(new THREE.BoxGeometry(6.4, 0.12, 0.12), trimMat);
        rafter.position.set(0, 3.52, z);
        this.indoorRoomGroup.add(rafter);
      }
      const shojiBack = new THREE.Mesh(
        new THREE.PlaneGeometry(2.24, 2.02),
        new THREE.MeshStandardMaterial({
          color: 0xfef3c7,
          emissive: 0xfbbf24,
          emissiveIntensity: 0.42,
          roughness: 0.82,
        })
      );
      shojiBack.position.set(0, 1.28, -2.48);
      this.indoorRoomGroup.add(shojiBack);
      for (let k = -2; k <= 2; k++) {
        const lV = new THREE.Mesh(new THREE.BoxGeometry(0.03, 2.02, 0.03), trimMat);
        lV.position.set(k * 0.44, 1.28, -2.46);
        this.indoorRoomGroup.add(lV);
      }
      [-1.05, 1.05].forEach((lx) => {
        const lanPivot = new THREE.Group();
        lanPivot.position.set(lx, 3.5, -0.2);
        const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.8, 6), trimMat);
        cord.position.y = -0.4;
        const lantern = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 14, 10),
          new THREE.MeshStandardMaterial({
            color: 0xffedd5,
            emissive: 0xf59e0b,
            emissiveIntensity: 1.15,
          })
        );
        lantern.scale.set(0.88, 1.24, 0.88);
        lantern.position.y = -0.94;
        const capT = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.04, 12), trimMat);
        capT.position.y = -0.68;
        const capB = capT.clone();
        capB.position.y = -1.2;
        lanPivot.add(cord, lantern, capT, capB);
        this.indoorSwayingLanterns.push(lanPivot);
        this.indoorRoomGroup.add(lanPivot);
      });
    } else {
      // Busy Street Bodega: Brass dome pendants + Vintage Spinning 4-Blade Brass Ceiling Fan + Silver HVAC Duct!
      const brassMat = new THREE.MeshStandardMaterial({ color: 0xd9a13b, roughness: 0.26, metalness: 0.82 });
      const duct = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 5.8, 14), chromeMat);
      duct.rotation.x = Math.PI / 2;
      duct.position.set(-2.35, 3.38, 0.4);
      this.indoorRoomGroup.add(duct);

      [-1.0, 1.0].forEach((lx) => {
        const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 0.92, 6), brassMat);
        stem.position.set(lx, 3.12, -0.2);
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.25, 0.16, 16), brassMat);
        shade.position.set(lx, 2.64, -0.2);
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.072, 10, 8),
          new THREE.MeshStandardMaterial({
            color: 0xfffbeb,
            emissive: 0xfbbf24,
            emissiveIntensity: 1.5,
          })
        );
        bulb.position.set(lx, 2.54, -0.2);
        this.indoorRoomGroup.add(stem, shade, bulb);
      });

      // Vintage 4-Blade Ceiling Fan right above center room
      const fanPivot = new THREE.Group();
      fanPivot.position.set(0, 3.32, 0.9);
      const downrod = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 0.34, 8), brassMat);
      downrod.position.y = 0.16;
      const motor = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.1, 14), brassMat);
      const fanBlades = new THREE.Group();
      const woodBladeMat = new THREE.MeshStandardMaterial({ color: 0x6c4224, roughness: 0.68 });
      for (let b = 0; b < 4; b++) {
        const blade = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.016, 0.14), woodBladeMat);
        const a = (b / 4) * Math.PI * 2;
        blade.position.set(Math.cos(a) * 0.42, 0, Math.sin(a) * 0.42);
        blade.rotation.y = -a;
        fanBlades.add(blade);
      }
      fanPivot.add(downrod, motor, fanBlades);
      this.indoorSpinningFans.push(fanBlades);
      this.indoorRoomGroup.add(fanPivot);
    }

    // H. DETAILED MAIN CHECKOUT COUNTER (BEVELED MOLDING, TOE-KICK, POS REGISTER, BELL, 5 PRECISION GOODS & VENDOR)
    const counterGroup = new THREE.Group();
    counterGroup.name = 'indoor_checkout_counter';
    const counterBody = new THREE.Mesh(new THREE.BoxGeometry(3.26, 0.94, 0.96), counterBaseMat);
    counterBody.position.set(0, 0.47, -0.22);
    const toeKick = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.1, 0.9),
      new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.7 })
    );
    toeKick.position.set(0, 0.05, -0.22);
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.42, 0.08, 1.08), counterTopMat);
    counterTop.position.set(0, 0.98, -0.22);
    counterGroup.add(counterBody, toeKick, counterTop);
    // Decorative recessed front counter wainscot panels
    [-1.02, 0, 1.02].forEach((px) => {
      const panel = new THREE.Mesh(new THREE.BoxGeometry(0.86, 0.62, 0.03), trimMat);
      panel.position.set(px, 0.49, 0.27);
      counterGroup.add(panel);
    });
    this.indoorRoomGroup.add(counterGroup);

    // Rich Precision Vendor NPC stationed behind the checkout counter facing +Z
    const vendorRig = buildPrecisionVendorNpc(sceneryId);
    vendorRig.root.position.set(0, 0, -1.16);
    vendorRig.root.rotation.y = 0;
    this.activeVendorRig = vendorRig;
    this.indoorRoomGroup.add(vendorRig.root);

    // High-Precision 5 Clickable Merchandise Clusters + Detailed POS Cash Register & Bell
    buildPrecisionCounterGoods(
      this.indoorRoomGroup,
      1.02,
      -0.14,
      1.02,
      this.stallClickableGroups,
      this.trackTexture
    );
    buildCheckoutCounterHardware(
      this.indoorRoomGroup,
      1.02,
      -0.14,
      theme.stallName,
      theme.accentHex,
      isCyber,
      this.trackTexture
    );
  }

  // =========================================================================
  // 5. MAYON VOLCANO — MICROSCOPIC-PRECISION BICOL PALENGKE CORNER STALL
  // =========================================================================
  private buildMayonCornerStall(): void {
    this.mayonCornerGroup.clear();
    const theme = getMarketTheme('mayon_volcano');

    const bambooMat = new THREE.MeshStandardMaterial({ color: 0xb0864c, roughness: 0.8 });
    const rattanMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.88 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6f4728, roughness: 0.78 });
    const counterTopMat = new THREE.MeshStandardMaterial({ color: 0xf0e1c6, roughness: 0.56 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: theme.canopyPrimaryHex, roughness: 0.75 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: theme.canopySecondaryHex, roughness: 0.75 });

    // Woven banig-patterned counter skirt + slatted bamboo base
    const counterBase = new THREE.Mesh(new THREE.BoxGeometry(2.86, 0.9, 0.94), woodMat);
    counterBase.position.set(0, 0.45, 0);
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.04, 0.08, 1.06), counterTopMat);
    counterTop.position.set(0, 0.94, 0);
    const frontApron = new THREE.Mesh(new THREE.BoxGeometry(2.68, 0.68, 0.04), canopyMat);
    frontApron.position.set(0, 0.45, 0.48);
    // Horizontal bamboo rail trim across apron
    for (let r = 0; r < 3; r++) {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.78, 8), bambooMat);
      rail.rotation.z = Math.PI / 2;
      rail.position.set(0, 0.18 + r * 0.28, 0.51);
      this.mayonCornerGroup.add(rail);
    }
    this.mayonCornerGroup.add(counterBase, counterTop, frontApron);

    // 4 Segmented Bamboo Corner Posts with Dark Rattan Node Rings & Diagonal Cross-Braces
    [
      [-1.36, -0.44],
      [1.36, -0.44],
      [-1.36, 0.44],
      [1.36, 0.44],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.068, 2.42, 10), bambooMat);
      post.position.set(px, 1.21, pz);
      this.mayonCornerGroup.add(post);
      for (let n = 0; n < 5; n++) {
        const node = new THREE.Mesh(new THREE.TorusGeometry(0.064, 0.012, 6, 12), rattanMat);
        node.rotation.x = Math.PI / 2;
        node.position.set(px, 0.35 + n * 0.48, pz);
        this.mayonCornerGroup.add(node);
      }
    });

    // Pitched Striped Palengke Awning + Exposed Bamboo Purlins + Curved Festoon Wire with Glass Bulbs
    for (let s = 0; s < 5; s++) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.64, 0.08, 1.72),
        s % 2 === 0 ? canopyMat : stripeMat
      );
      strip.position.set(-1.28 + s * 0.64, 2.44, 0.08);
      strip.rotation.x = 0.14;
      this.mayonCornerGroup.add(strip);
    }
    const wireCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-1.34, 2.34, 0.72),
      new THREE.Vector3(-0.65, 2.2, 0.74),
      new THREE.Vector3(0, 2.24, 0.75),
      new THREE.Vector3(0.65, 2.2, 0.74),
      new THREE.Vector3(1.34, 2.34, 0.72),
    ]);
    const cord = new THREE.Mesh(new THREE.TubeGeometry(wireCurve, 20, 0.008, 6, false), rattanMat);
    this.mayonCornerGroup.add(cord);

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffedd5,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.35,
    });
    [-0.95, -0.35, 0.35, 0.95].forEach((bx) => {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.06, 10, 8), bulbMat);
      bulb.position.set(bx, 2.18, 0.74);
      this.mayonCornerGroup.add(bulb);
    });

    // Hanging Bicol Sili Chili & Garlic Garlands beside Left Post!
    const chiliMat = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.38 });
    const garlicMat = new THREE.MeshStandardMaterial({ color: 0xf5f5f4, roughness: 0.85 });
    for (let i = 0; i < 6; i++) {
      const chili = new THREE.Mesh(new THREE.ConeGeometry(0.025, 0.095, 7), chiliMat);
      chili.position.set(-1.26, 2.02 - i * 0.1, 0.44);
      chili.rotation.z = i % 2 === 0 ? 0.55 : -0.55;
      const garlic = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 6), garlicMat);
      garlic.position.set(1.26, 2.02 - i * 0.1, 0.44);
      this.mayonCornerGroup.add(chili, garlic);
    }

    // Woven Abaca Produce Baskets filled with Green Mangoes & Pili Nuts flanking the stall!
    const mangoMat = new THREE.MeshStandardMaterial({ color: 0x65a30d, roughness: 0.45 });
    const basketMat = new THREE.MeshStandardMaterial({ color: 0xc29252, roughness: 0.9 });
    [-1.72, 1.72].forEach((bx, side) => {
      const basket = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.22, 0.36, 14), basketMat);
      basket.position.set(bx, 0.18, 0.15);
      this.mayonCornerGroup.add(basket);
      for (let f = 0; f < 5; f++) {
        const fruit = new THREE.Mesh(
          new THREE.SphereGeometry(0.075, 8, 6),
          side === 0 ? mangoMat : rattanMat
        );
        fruit.scale.set(1.2, 0.9, 0.9);
        fruit.position.set(bx + Math.cos(f * 1.3) * 0.12, 0.38, 0.15 + Math.sin(f * 1.3) * 0.12);
        this.mayonCornerGroup.add(fruit);
      }
    });

    // Hanging Hand-Painted Bicol Chalkboard Price Menu on Right Post
    const menuTex = createChalkboardTexture(
      'BICOL PALENGKE',
      ['CUPS -25% OFF', '+15% YIELD', 'PILI & SILI', '0% WALK-IN FEE'],
      '#fbbf24',
      this.trackTexture
    );
    if (menuTex) {
      const menu = new THREE.Mesh(
        new THREE.BoxGeometry(0.56, 0.72, 0.04),
        new THREE.MeshStandardMaterial({ map: menuTex, roughness: 0.85 })
      );
      menu.position.set(1.68, 1.48, 0.35);
      menu.rotation.y = -0.35;
      this.mayonCornerGroup.add(menu);
    }

    // Crisp Signboard
    const signTex = this.createSignTexture(
      theme.stallName,
      `${theme.vendorName} · Souvenir Plaza Corner`,
      '#1c1917',
      theme.accentHex,
      '#fde68a'
    );
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(2.3, 0.52, 0.08),
      new THREE.MeshStandardMaterial({
        map: signTex ?? undefined,
        emissiveMap: signTex ?? undefined,
        emissive: 0xffffff,
        emissiveIntensity: 0.38,
        roughness: 0.4,
      })
    );
    sign.position.set(0, 2.76, 0.36);
    this.mayonCornerGroup.add(sign);

    // Rich Precision Bicol Vendor NPC (Ate Marisol with woven salakot, coin pouch & bamboo fan!)
    const vendorRig = buildPrecisionVendorNpc('mayon_volcano');
    vendorRig.root.position.set(0, 0, -0.78);
    vendorRig.root.rotation.y = 0;
    this.activeVendorRig = vendorRig;
    this.mayonCornerGroup.add(vendorRig.root);

    // Fix #6: Upgraded Mayon Palengke low-draw-call InstancedMesh hanging coffee/spice sachets & bamboo display jars
    const sachetInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.11, 0.15, 0.03),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.55 }),
      10
    );
    const mayonJarInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.068, 0.072, 0.19, 10),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.28 }),
      6
    );
    const mayonDummy = new THREE.Object3D();
    const mayonCol = new THREE.Color();
    const sachetColors = [0xd97706, 0xdc2626, 0x16a34a, 0xfacc15, 0xb45309];
    for (let i = 0; i < 10; i++) {
      const sx = -1.05 + i * 0.23;
      mayonDummy.position.set(sx, 2.02 - (i % 2) * 0.08, 0.52);
      mayonDummy.rotation.set(0, 0, (i % 2 === 0 ? 1 : -1) * 0.06);
      mayonDummy.scale.set(1, 1, 1);
      mayonDummy.updateMatrix();
      sachetInst.setMatrixAt(i, mayonDummy.matrix);
      mayonCol.setHex(sachetColors[i % sachetColors.length]);
      sachetInst.setColorAt(i, mayonCol);
    }
    const jarColors = [0xf59e0b, 0x92400e, 0x15803d, 0xfef3c7, 0xb91c1c, 0xd97706];
    for (let j = 0; j < 6; j++) {
      const side = j < 3 ? -1 : 1;
      const idx = j % 3;
      mayonDummy.position.set(side * (1.28 + idx * 0.14), 1.07, -0.28 + idx * 0.18);
      mayonDummy.rotation.set(0, 0, 0);
      mayonDummy.scale.set(1, 1, 1);
      mayonDummy.updateMatrix();
      mayonJarInst.setMatrixAt(j, mayonDummy.matrix);
      mayonCol.setHex(jarColors[j % jarColors.length]);
      mayonJarInst.setColorAt(j, mayonCol);
    }
    sachetInst.instanceMatrix.needsUpdate = true;
    mayonJarInst.instanceMatrix.needsUpdate = true;
    if (sachetInst.instanceColor) sachetInst.instanceColor.needsUpdate = true;
    if (mayonJarInst.instanceColor) mayonJarInst.instanceColor.needsUpdate = true;
    this.mayonCornerGroup.add(sachetInst, mayonJarInst);

    buildPrecisionCounterGoods(
      this.mayonCornerGroup,
      0.98,
      0.04,
      0.98,
      this.stallClickableGroups,
      this.trackTexture
    );
  }

  // =========================================================================
  // 6. BRAZILIAN FAVELA — DETAILED OPEN-BACK ROASTER VAN IN RECESSED ROADSIDE BAY
  // =========================================================================
  private buildFavelaMobileVan(): void {
    this.favelaVanGroup.clear();
    const theme = getMarketTheme('brazilian_favela');

    // Calibrated PBR palette with distinct roughness & metalness separation across panels, trim, glass, and canvas
    const greenBodyMat = new THREE.MeshStandardMaterial({
      color: 0x166534,
      roughness: 0.32,
      metalness: 0.32,
    });
    const deepGreenTrimMat = new THREE.MeshStandardMaterial({
      color: 0x0f4c27,
      roughness: 0.48,
      metalness: 0.24,
    });
    const goldStripeMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.34,
      metalness: 0.28,
    });
    const creamRoofMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.44,
      metalness: 0.14,
    });
    const darkInteriorMat = new THREE.MeshStandardMaterial({ color: 0x1f2226, roughness: 0.86 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.92 });
    const chromeMat = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, roughness: 0.18, metalness: 0.9 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x264653,
      roughness: 0.1,
      metalness: 0.78,
    });
    const woodShelfMat = new THREE.MeshStandardMaterial({ color: 0x8d5b2d, roughness: 0.72 });
    const darkWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3a1e, roughness: 0.82 });
    const burlapMat = new THREE.MeshStandardMaterial({ color: 0xc29a6b, roughness: 0.94 });
    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfde68a,
      emissiveIntensity: 1.45,
      roughness: 0.15,
    });
    const taillightMat = new THREE.MeshStandardMaterial({
      color: 0xdc2626,
      emissive: 0xef4444,
      emissiveIntensity: 0.9,
      roughness: 0.25,
    });
    const amberSignalMat = new THREE.MeshStandardMaterial({
      color: 0xf59e0b,
      emissive: 0xfbbf24,
      emissiveIntensity: 0.85,
      roughness: 0.28,
    });
    const awningFabricMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.88,
      side: THREE.DoubleSide,
    });
    const awningStripeMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.86,
      side: THREE.DoubleSide,
    });

    // A. Recessed Cobblestone Pull-Out Bay Pad + Brazilian Safety Curb Striping + Soft Contact Shadow
    // (Local +Z faces -X west toward cafe; Local +/-X maps to world +/-Z, kept strictly within +/-1.08m!)
    const bayPadMat = new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 0.9 });
    const bayPad = new THREE.Mesh(new THREE.BoxGeometry(2.16, 0.04, 5.2), bayPadMat);
    bayPad.position.set(0, 0.0, -1.35);
    bayPad.receiveShadow = true;
    this.favelaVanGroup.add(bayPad);

    // Painted green/yellow roadside bay border stripe on road-facing flank (local -X -> world -Z)
    for (let s = 0; s < 6; s++) {
      const curbMark = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.045, 0.72),
        s % 2 === 0 ? goldStripeMat : greenBodyMat
      );
      curbMark.position.set(-1.05, 0.005, -3.55 + s * 0.84);
      this.favelaVanGroup.add(curbMark);
    }

    // Corner wooden market bollards framing the bay entrance (tucked cleanly within +/-1.02m)
    [-0.98, 0.98].forEach((bx) => {
      const bollard = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.62, 10), darkWoodMat);
      bollard.position.set(bx, 0.31, 1.18);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.058, 0.058, 0.08, 10), goldStripeMat);
      cap.position.set(bx, 0.54, 1.18);
      this.favelaVanGroup.add(bollard, cap);
    });

    // Soft grounded contact shadow underneath van chassis
    const shadowMat = new THREE.MeshBasicMaterial({
      color: 0x09090b,
      transparent: true,
      opacity: 0.36,
      depthWrite: false,
    });
    const underShadow = new THREE.Mesh(new THREE.PlaneGeometry(2.05, 4.35), shadowMat);
    underShadow.rotation.x = -Math.PI / 2;
    underShadow.position.set(0, 0.028, -1.62);
    this.favelaVanGroup.add(underShadow);

    // B. Sculpted Two-Tone Cargo Bay Shell (compact 1.94m width -> zero road/wall overlap!)
    const floorDeck = new THREE.Mesh(new THREE.BoxGeometry(1.92, 0.14, 2.74), darkInteriorMat);
    floorDeck.position.set(0, 0.46, -0.98);
    const lowerSkirtL = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.92, 2.74), greenBodyMat);
    lowerSkirtL.position.set(-0.92, 0.98, -0.98);
    const lowerSkirtR = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.92, 2.74), greenBodyMat);
    lowerSkirtR.position.set(0.92, 0.98, -0.98);
    const upperWallL = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.88, 2.72), creamRoofMat);
    upperWallL.position.set(-0.91, 1.88, -0.98);
    const upperWallR = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.88, 2.72), creamRoofMat);
    upperWallR.position.set(0.91, 1.88, -0.98);
    const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.14, 2.86), creamRoofMat);
    roofDeck.position.set(0, 2.36, -1.02);
    const roofCrown = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.09, 2.66), creamRoofMat);
    roofCrown.position.set(0, 2.46, -1.02);
    const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(1.84, 1.86, 0.12), darkInteriorMat);
    bulkhead.position.set(0, 1.42, -2.3);
    this.favelaVanGroup.add(
      floorDeck,
      lowerSkirtL,
      lowerSkirtR,
      upperWallL,
      upperWallR,
      roofDeck,
      roofCrown,
      bulkhead
    );

    // Recessed exterior side moldings, sliding-door panel seam, fuel cap & side windows
    [-0.975, 0.975].forEach((sx) => {
      const sign = Math.sign(sx);
      const beltStripe = new THREE.Mesh(new THREE.BoxGeometry(0.025, 0.14, 3.85), goldStripeMat);
      beltStripe.position.set(sx, 1.38, -1.52);
      const lowerRubRail = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.07, 2.68), tireMat);
      lowerRubRail.position.set(sx, 0.62, -0.98);
      const sideWindowFrame = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.56, 1.18), tireMat);
      sideWindowFrame.position.set(sx, 1.88, -1.12);
      const sideWindowPane = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.48, 1.1), glassMat);
      sideWindowPane.position.set(sx, 1.88, -1.12);
      const sideDoorHandle = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.04, 0.14), chromeMat);
      sideDoorHandle.position.set(sx + sign * 0.01, 1.24, -1.85);
      const cabMirrorStalk = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.028, 0.028), tireMat);
      cabMirrorStalk.position.set(sx + sign * 0.06, 1.56, -3.28);
      const cabMirror = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.22, 0.12), tireMat);
      cabMirror.position.set(sx + sign * 0.12, 1.62, -3.28);
      this.favelaVanGroup.add(
        beltStripe,
        lowerRubRail,
        sideWindowFrame,
        sideWindowPane,
        sideDoorHandle,
        cabMirrorStalk,
        cabMirror
      );
    });

    // Interior corrugated vertical ribs, wooden back shelf & warm overhead LED cargo tube
    for (let z = -2.02; z <= 0.12; z += 0.52) {
      [-0.85, 0.85].forEach((rx) => {
        const rib = new THREE.Mesh(new THREE.BoxGeometry(0.035, 1.76, 0.055), deepGreenTrimMat);
        rib.position.set(rx, 1.42, z);
        this.favelaVanGroup.add(rib);
      });
    }
    const rearWallShelf = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.05, 0.34), woodShelfMat);
    rearWallShelf.position.set(0, 1.48, -2.08);
    const cargoLed = new THREE.Mesh(
      new THREE.BoxGeometry(1.42, 0.038, 0.065),
      new THREE.MeshStandardMaterial({ color: 0xfffbeb, emissive: 0xfde68a, emissiveIntensity: 1.75 })
    );
    cargoLed.position.set(0, 2.26, -0.18);
    this.favelaVanGroup.add(rearWallShelf, cargoLed);

    // C. Tubular Chrome Roof Luggage Rack + Wood Slats + Strapped Burlap Rio Bean Sacks
    [-0.84, 0.84].forEach((rx) => {
      const rail = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 2.45, 8), chromeMat);
      rail.rotation.x = Math.PI / 2;
      rail.position.set(rx, 2.6, -1.08);
      this.favelaVanGroup.add(rail);
      for (const rz of [-2.1, -1.1, -0.1]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.16, 6), chromeMat);
        post.position.set(rx, 2.52, rz);
        this.favelaVanGroup.add(post);
      }
    });
    for (let sz = -2.05; sz <= -0.25; sz += 0.36) {
      const slat = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.022, 0.11), darkWoodMat);
      slat.position.set(0, 2.53, sz);
      this.favelaVanGroup.add(slat);
    }
    [-1.72, -1.04].forEach((sz, idx) => {
      const roofSack = new THREE.Mesh(new THREE.CapsuleGeometry(0.21, 0.44, 6, 10), burlapMat);
      roofSack.rotation.z = Math.PI / 2;
      roofSack.rotation.y = idx === 0 ? 0.08 : -0.1;
      roofSack.position.set(0, 2.69, sz);
      const strap = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.014, 6, 16), tireMat);
      strap.position.set(0, 2.69, sz);
      this.favelaVanGroup.add(roofSack, strap);
    });

    // D. Sculpted Forward Cab (Two-Tone Kombi/Delivery Front, Windshield Wipers, Slatted Grille, Headlights & Bumpers)
    const cabLower = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.94, 1.32), greenBodyMat);
    cabLower.position.set(0, 0.95, -2.96);
    const cabUpper = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.86, 1.24), creamRoofMat);
    cabUpper.position.set(0, 1.84, -2.92);
    const cabRoofCap = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.1, 1.12), creamRoofMat);
    cabRoofCap.position.set(0, 2.32, -2.92);
    const noseSlope = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.86, 0.14), greenBodyMat);
    noseSlope.position.set(0, 0.96, -3.62);
    noseSlope.rotation.x = 0.08;
    const windshieldFrame = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.68, 0.06), tireMat);
    windshieldFrame.position.set(0, 1.78, -3.55);
    windshieldFrame.rotation.x = -0.2;
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.58, 0.075), glassMat);
    windshield.position.set(0, 1.78, -3.56);
    windshield.rotation.x = -0.2;
    // Dual windshield wipers
    [-0.36, 0.36].forEach((wx) => {
      const wiper = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.018, 0.02), tireMat);
      wiper.position.set(wx, 1.54, -3.62);
      wiper.rotation.z = 0.16;
      this.favelaVanGroup.add(wiper);
    });
    // Multi-slat front grille + brass coffee emblem + dual round headlights & amber turn signals
    const grilleBox = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.3, 0.06), tireMat);
    grilleBox.position.set(0, 0.96, -3.68);
    const badge = new THREE.Mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.03, 14), goldStripeMat);
    badge.rotation.x = Math.PI / 2;
    badge.position.set(0, 1.26, -3.66);
    [-0.68, 0.68].forEach((hx) => {
      const bezel = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.05, 14), chromeMat);
      bezel.rotation.x = Math.PI / 2;
      bezel.position.set(hx, 0.96, -3.68);
      const lamp = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.095, 0.06, 14), headlightMat);
      lamp.rotation.x = Math.PI / 2;
      lamp.position.set(hx, 0.96, -3.69);
      const blinker = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.06, 0.05), amberSignalMat);
      blinker.position.set(hx, 1.14, -3.67);
      this.favelaVanGroup.add(bezel, lamp, blinker);
    });
    // Front & rear steel bumpers + taillights + RIO-CAFE rear plate
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.18, 0.18), chromeMat);
    frontBumper.position.set(0, 0.44, -3.72);
    const frontBumperStrip = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.07, 0.19), tireMat);
    frontBumperStrip.position.set(0, 0.44, -3.73);
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.0, 0.16, 0.18), chromeMat);
    rearBumper.position.set(0, 0.36, 0.46);
    const rearStepPad = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.04, 0.16), tireMat);
    rearStepPad.position.set(0, 0.45, 0.47);
    const rearPlate = new THREE.Mesh(
      new THREE.BoxGeometry(0.36, 0.13, 0.025),
      new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
    );
    rearPlate.position.set(0, 0.36, 0.56);
    [-0.84, 0.84].forEach((tx) => {
      const tailHousing = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.28, 0.06), tireMat);
      tailHousing.position.set(tx, 0.66, 0.42);
      const tailLens = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.16, 0.07), taillightMat);
      tailLens.position.set(tx, 0.62, 0.43);
      const tailTurn = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.07, 0.07), amberSignalMat);
      tailTurn.position.set(tx, 0.74, 0.43);
      this.favelaVanGroup.add(tailHousing, tailLens, tailTurn);
    });
    this.favelaVanGroup.add(
      cabLower,
      cabUpper,
      cabRoofCap,
      noseSlope,
      windshieldFrame,
      windshield,
      grilleBox,
      badge,
      frontBumper,
      frontBumperStrip,
      rearBumper,
      rearStepPad,
      rearPlate
    );

    // E. 4 Detailed Wheels with Wheel-Arch Fender Flares, Deep Tires, Alloy Hubs & Rubber Chocks
    [
      [-0.95, -0.38],
      [0.95, -0.38],
      [-0.95, -2.92],
      [0.95, -2.92],
    ].forEach(([wx, wz]) => {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.37, 0.37, 0.22, 20), tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(wx, 0.37, wz);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.235, 16), chromeMat);
      rim.rotation.z = Math.PI / 2;
      rim.position.set(wx, 0.37, wz);
      const hubCap = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.25, 12), deepGreenTrimMat);
      hubCap.rotation.z = Math.PI / 2;
      hubCap.position.set(wx, 0.37, wz);
      const fender = new THREE.Mesh(
        new THREE.TorusGeometry(0.41, 0.045, 8, 16, Math.PI),
        tireMat
      );
      fender.rotation.y = Math.PI / 2;
      fender.position.set(wx + Math.sign(wx) * 0.04, 0.38, wz);
      this.favelaVanGroup.add(tire, rim, hubCap, fender);
    });

    // F. Striped Retractable Rear Market Awning + Support Struts + 6 Warm Glowing Festoon Bulbs
    const awningGroup = new THREE.Group();
    awningGroup.position.set(0, 2.38, 0.42);
    awningGroup.rotation.x = 0.26;
    const stripeCount = 7;
    const stripeW = 1.96 / stripeCount;
    for (let i = 0; i < stripeCount; i++) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(stripeW, 0.032, 0.88),
        i % 2 === 0 ? awningFabricMat : awningStripeMat
      );
      strip.position.set(-0.98 + stripeW * (i + 0.5), 0, 0.44);
      awningGroup.add(strip);
    }
    // Scalloped front valance bar + glowing festoon bulbs
    const valance = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.14, 0.03), goldStripeMat);
    valance.position.set(0, -0.07, 0.88);
    awningGroup.add(valance);
    for (let b = 0; b < 6; b++) {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.034, 8, 8), headlightMat);
      bulb.position.set(-0.78 + b * 0.312, -0.16, 0.86);
      awningGroup.add(bulb);
    }
    this.favelaVanGroup.add(awningGroup);
    // Diagonal chrome awning support arms
    [-0.94, 0.94].forEach((ax) => {
      const strut = new THREE.Mesh(new THREE.CylinderGeometry(0.015, 0.015, 0.92, 8), chromeMat);
      strut.rotation.x = -0.92;
      strut.position.set(ax, 1.94, 0.78);
      this.favelaVanGroup.add(strut);
    });

    // G. Twin Rear Cargo Doors Folded Cleanly Back (±152°, staying strictly inside the bay envelope!)
    const feiraMenuTex = createChalkboardTexture(
      'FEIRA DO CAFE',
      ['BEANS -30% OFF', 'FRESH RIO ROAST', 'RARE VAN STOP', '0% FEE TODAY!'],
      '#facc15',
      this.trackTexture
    );
    [-1, 1].forEach((side) => {
      const doorPivot = new THREE.Group();
      doorPivot.position.set(side * 0.94, 1.42, 0.38);
      // 152° fold-back keeps doors neatly tucked parallel along the van sides — ZERO road/sidewalk overhang!
      doorPivot.rotation.y = side * 2.62;
      const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(0.92, 1.82, 0.08), greenBodyMat);
      doorLeaf.position.set(-side * 0.46, 0, 0);
      const doorUpper = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.84, 0.085), creamRoofMat);
      doorUpper.position.set(-side * 0.46, 0.48, 0);
      const seal = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.56, 0.095), tireMat);
      seal.position.set(-side * 0.46, 0.48, 0);
      const doorWindow = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.48, 0.105), glassMat);
      doorWindow.position.set(-side * 0.46, 0.48, 0);
      const doorAccent = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.14, 0.095), goldStripeMat);
      doorAccent.position.set(-side * 0.46, -0.04, 0);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.036, 0.055), chromeMat);
      handle.position.set(-side * 0.78, -0.04, -0.045);
      doorPivot.add(doorLeaf, doorUpper, seal, doorWindow, doorAccent, handle);
      this.favelaVanGroup.add(doorPivot);
    });

    // Dedicated freestanding A-frame Feira Chalkboard perched cleanly inside the bay corner!
    if (feiraMenuTex) {
      const boardFrame = new THREE.Group();
      boardFrame.position.set(-0.74, 0.02, 0.92);
      boardFrame.rotation.y = 0.24;
      const easelFront = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.72, 0.04), darkWoodMat);
      easelFront.position.set(0, 0.4, 0.06);
      easelFront.rotation.x = -0.14;
      const easelBack = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.7, 0.035), darkWoodMat);
      easelBack.position.set(0, 0.4, -0.14);
      easelBack.rotation.x = 0.14;
      const chalkFace = new THREE.Mesh(
        new THREE.PlaneGeometry(0.42, 0.64),
        new THREE.MeshStandardMaterial({ map: feiraMenuTex, roughness: 0.85 })
      );
      chalkFace.position.set(0, 0.4, 0.085);
      chalkFace.rotation.x = -0.14;
      boardFrame.add(easelFront, easelBack, chalkFace);
      this.favelaVanGroup.add(boardFrame);
    }

    // H. Fold-Out Butcher-Block Tailgate Counter with Support Brackets & Striped Market Apron
    const tailgateCounter = new THREE.Mesh(new THREE.BoxGeometry(1.94, 0.08, 0.76), woodShelfMat);
    tailgateCounter.position.set(0, 0.96, 0.24);
    const counterTrim = new THREE.Mesh(new THREE.BoxGeometry(1.98, 0.03, 0.79), darkWoodMat);
    counterTrim.position.set(0, 0.915, 0.24);
    const apronBack = new THREE.Mesh(new THREE.BoxGeometry(1.86, 0.42, 0.05), greenBodyMat);
    apronBack.position.set(0, 0.71, 0.56);
    const apronStripe = new THREE.Mesh(new THREE.BoxGeometry(1.88, 0.1, 0.06), goldStripeMat);
    apronStripe.position.set(0, 0.76, 0.565);
    this.favelaVanGroup.add(tailgateCounter, counterTrim, apronBack, apronStripe);

    // Roof Signboard above open rear doors
    const signTex = this.createSignTexture(
      theme.stallName,
      `${theme.vendorName} · Mobile Roaster Van`,
      '#14532d',
      '#facc15',
      '#fef9c3'
    );
    const roofSign = new THREE.Mesh(
      new THREE.BoxGeometry(1.96, 0.44, 0.075),
      new THREE.MeshStandardMaterial({
        map: signTex ?? undefined,
        emissiveMap: signTex ?? undefined,
        emissive: 0xffffff,
        emissiveIntensity: 0.36,
        roughness: 0.35,
      })
    );
    roofSign.position.set(0, 2.72, 0.36);
    this.favelaVanGroup.add(roofSign);

    // Rich Precision Favela Vendor NPC (Seu Rafael standing inside the open van bay!)
    const vendorRig = buildPrecisionVendorNpc('brazilian_favela');
    vendorRig.root.position.set(0, 0.36, -0.58);
    vendorRig.root.rotation.y = 0;
    this.activeVendorRig = vendorRig;
    this.favelaVanGroup.add(vendorRig.root);

    // Instanced Rio roast coffee tins on interior racks + wooden crates tucked cleanly inside the rear bay apron
    const roastTinInst = new THREE.InstancedMesh(
      new THREE.CylinderGeometry(0.068, 0.068, 0.2, 10),
      new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.34, metalness: 0.45 }),
      12
    );
    const favelaCrateInst = new THREE.InstancedMesh(
      new THREE.BoxGeometry(0.42, 0.26, 0.34),
      new THREE.MeshStandardMaterial({ color: 0x9a6b39, roughness: 0.85 }),
      3
    );
    const favelaDummy = new THREE.Object3D();
    const favelaCol = new THREE.Color();
    const tinPalette = [0xfacc15, 0x15803d, 0x1d4ed8, 0xdc2626];
    for (let i = 0; i < 12; i++) {
      const side = i < 6 ? -0.72 : 0.72;
      const row = Math.floor((i % 6) / 3);
      const col = i % 3;
      favelaDummy.position.set(side, 0.7 + row * 0.24, -1.68 + col * 0.42);
      favelaDummy.rotation.set(0, 0, 0);
      favelaDummy.scale.set(1, 1, 1);
      favelaDummy.updateMatrix();
      roastTinInst.setMatrixAt(i, favelaDummy.matrix);
      favelaCol.setHex(tinPalette[i % tinPalette.length]);
      roastTinInst.setColorAt(i, favelaCol);
    }
    // Tucked inside the bay right corner (+X = +0.72, localZ = +0.86) — never protruding into road or sidewalk!
    const cratePositions: Array<[number, number, number]> = [
      [0.72, 0.15, 0.86],
      [0.72, 0.41, 0.86],
      [0.24, 0.15, 0.82],
    ];
    cratePositions.forEach(([cx, cy, cz], idx) => {
      favelaDummy.position.set(cx, cy, cz);
      favelaDummy.rotation.set(0, idx % 2 === 0 ? 0.08 : -0.06, 0);
      favelaDummy.scale.set(1, 1, 1);
      favelaDummy.updateMatrix();
      favelaCrateInst.setMatrixAt(idx, favelaDummy.matrix);
    });
    roastTinInst.instanceMatrix.needsUpdate = true;
    favelaCrateInst.instanceMatrix.needsUpdate = true;
    if (roastTinInst.instanceColor) roastTinInst.instanceColor.needsUpdate = true;
    this.favelaVanGroup.add(roastTinInst, favelaCrateInst);

    buildPrecisionCounterGoods(
      this.favelaVanGroup,
      1.0,
      0.24,
      0.74,
      this.stallClickableGroups,
      this.trackTexture
    );
  }

  /** Expose indoor room group for automated Fix #6 Box3 collision checks. */
  public getIndoorRoomGroup(): THREE.Group {
    return this.indoorRoomGroup;
  }

  /** Force build a scenery's indoor room (helpful for headless unit testing). */
  public buildSceneryForAudit(sceneryId: SceneryId): THREE.Group {
    this.rebuildForScenery(sceneryId);
    return this.indoorRoomGroup;
  }

  // =========================================================================
  // 7. REBUILD ACTIVE SCENERY PHYSICAL MARKET & COURIER VEHICLE
  // =========================================================================
  private rebuildForScenery(sceneryId: SceneryId): void {
    this.activeBuiltScenery = sceneryId;
    this.activeVendorRig = null;
    this.indoorDioramaHandle = null;
    this.stallClickableGroups.clear();

    this.disposeGroupResources(this.farDoorGroup);
    this.disposeGroupResources(this.indoorRoomGroup);
    this.disposeGroupResources(this.mayonCornerGroup);
    this.disposeGroupResources(this.favelaVanGroup);

    const theme = getMarketTheme(sceneryId);
    if (theme.accessType === 'indoor_store') {
      this.buildFarSideMarketDoor(sceneryId);
      this.buildIndoorMarketRoom(sceneryId);
    } else if (theme.accessType === 'corner_stall') {
      this.buildMayonCornerStall();
    } else if (theme.accessType === 'mobile_van') {
      this.buildFavelaMobileVan();
    }
  }

  private rebuildCourierForStyle(style: MarketCourierStyle): void {
    this.activeCourierStyle = style;
    this.disposeGroupResources(this.courierGroup);
    const rig = buildPrecisionDeliveryRig(style);
    this.activeDeliveryRig = rig;
    this.courierGroup.add(rig.vehicleRoot, rig.courierRoot);
  }

  // =========================================================================
  // 8. PER-FRAME VISUAL, AMBIENT & DELIVERY DISMOUNT UPDATE
  // =========================================================================
  public update(dt: number, elapsed: number, state: MarketPropsUpdateState): void {
    this.rootGroup.visible = state.enabled;
    if (!state.enabled) {
      this.favelaVanCurrentlyActive = false;
      return;
    }

    const theme = getMarketTheme(state.sceneryId);
    if (this.activeBuiltScenery !== state.sceneryId) {
      this.rebuildForScenery(state.sceneryId);
    }
    if (this.activeCourierStyle !== theme.courierStyle) {
      this.rebuildCourierForStyle(theme.courierStyle);
    }

    const isIndoorStoreScenery = theme.accessType === 'indoor_store';
    this.farDoorGroup.visible = isIndoorStoreScenery && !state.isInMarketInterior;
    this.indoorRoomGroup.visible = isIndoorStoreScenery && state.isInMarketInterior;
    this.mayonCornerGroup.visible = theme.accessType === 'corner_stall';
    this.favelaVanCurrentlyActive =
      theme.accessType === 'mobile_van' && Boolean(state.favelaVanPresent);
    this.favelaVanGroup.visible = this.favelaVanCurrentlyActive;

    this.redrawPhoneScreen(
      state.stockRatios,
      state.deliveryProgress !== null || state.awaitingCrateUnpack
    );

    // Animate indoor store ceiling fans, swaying Kyoto lanterns & live exterior street sky/lighting/rain!
    if (this.indoorRoomGroup.visible) {
      for (const fan of this.indoorSpinningFans) {
        fan.rotation.y += dt * 3.8;
      }
      for (let i = 0; i < this.indoorSwayingLanterns.length; i++) {
        this.indoorSwayingLanterns[i].rotation.z = Math.sin(elapsed * 1.4 + i * 1.1) * 0.04;
      }
      if (this.indoorDioramaHandle) {
        const wMode: WeatherMode = state.weatherMode ?? 'morning';
        const nightFlag = state.isNight ?? (wMode === 'night' || wMode === 'rainy-night');
        const rainAmt =
          state.rainIntensity ?? (wMode === 'rainy' || wMode === 'rainy-night' ? 1 : 0);
        this.indoorDioramaHandle.updateAtmosphere(elapsed, wMode, nightFlag, rainAmt);
      }
    }

    // Animate detailed articulated vendor NPC cleanly
    if (this.activeVendorRig) {
      updateArticulatedNpcPose(this.activeVendorRig, dt, {
        mode: 'vendor_tend',
        elapsed,
        phase: 0.4,
      });
    }

    // Bounce feedback on clicked 3D goods
    const baseY =
      this.indoorRoomGroup.visible ? 1.02 : this.favelaVanGroup.visible ? 1.0 : 0.98;
    for (const cat of INVENTORY_CATEGORY_ORDER) {
      const grp = this.stallClickableGroups.get(cat);
      if (!grp) continue;
      const bounce = this.stallItemBounce.get(cat) || 0;
      if (bounce > 0) {
        const nextB = Math.max(0, bounce - dt * 3.4);
        this.stallItemBounce.set(cat, nextB);
        const hop = Math.sin(nextB * Math.PI) * 0.085;
        grp.position.y = baseY + hop;
        grp.scale.setScalar(1 + hop * 1.15);
      } else {
        grp.position.y = baseY;
        const full = (state.stockRatios[cat] ?? 1) >= 0.8;
        grp.scale.setScalar(full ? 0.92 : 1.0);
      }
    }

    // Side Bar Counter Hand-Off Shelf is visible whenever Beta Mode is enabled & outside indoor store room
    this.sideReceivingShelfGroup.visible = !state.isInMarketInterior;
    this.phoneDockGroup.visible = !state.isInMarketInterior;

    // Supply Crate visibility on Side Bar Counter Hand-Off Shelf + subtle breathing ring when waiting for unpack
    this.supplyCrateGroup.visible = state.awaitingCrateUnpack && !state.isInMarketInterior;
    if (this.supplyCrateGroup.visible && this.cratePulseRing) {
      const pulse = 1 + Math.sin(elapsed * 3.0) * 0.07;
      this.cratePulseRing.scale.set(pulse, pulse, 1);
      if (this.crateLidGroup) {
        this.crateLidGroup.position.y = 0.52 + Math.sin(elapsed * 2.2) * 0.008;
      }
    }

    // Bespoke Delivery Vehicle Approach -> Curbside Stop -> Kickstand -> Courier Dismount & Carry to Side Counter Shelf -> Ride Away!
    // Compute silky 60 FPS continuous progress directly from deliveryStartedAtMs & totalEtaSec (eliminates 4Hz React tick lag!)
    let liveProgress: number | null = null;
    if (state.deliveryProgress !== null) {
      if (
        typeof state.deliveryStartedAtMs === 'number' &&
        typeof state.deliveryTotalEtaSec === 'number' &&
        state.deliveryTotalEtaSec > 0
      ) {
        const elapsedSec = Math.max(0, (Date.now() - state.deliveryStartedAtMs) / 1000);
        liveProgress = Math.max(0, Math.min(1, elapsedSec / state.deliveryTotalEtaSec));
      } else {
        liveProgress = Math.max(0, Math.min(1, state.deliveryProgress));
      }
    }

    const epilogueStep = advanceCourierVisualProgress(
      this.courierEpilogue,
      liveProgress,
      dt,
      state.deliveryTotalEtaSec
    );
    this.courierEpilogue = epilogueStep.nextEpilogue;
    const smoothProgress = epilogueStep.visualProgress;

    const delivering = smoothProgress !== null && !state.isInMarketInterior;
    this.courierGroup.visible = delivering;
    if (!delivering) {
      this.courierYawInitialized = false;
      this.courierAvoidOffsetX = 0;
      this.courierAvoidOffsetZ = 0;
    }
    this.doorwayTransitActive = false;
    if (delivering && smoothProgress !== null && this.activeDeliveryRig) {
      const choreo = resolveDeliveryArrivalState(smoothProgress, theme.courierStyle, elapsed);
      this.doorwayTransitActive = choreo.doorwayTransitActive;
      const rig = this.activeDeliveryRig;

      this.courierGroup.position.set(choreo.vehicleX, 0.08, choreo.vehicleZ);
      rig.vehicleRoot.position.set(0, choreo.vehicleBobY, 0);

      // Smoothly deploy/retract kickstand when parked at the curb!
      if (rig.kickstandGroup) {
        const targetStandZ = choreo.kickstandDown ? 0.0 : 1.15;
        rig.kickstandGroup.rotation.z +=
          (targetStandZ - rig.kickstandGroup.rotation.z) * Math.min(1, dt * 10);
      }

      // Spin wheels / hover rotors based on velocity phase
      for (const w of rig.wheels) {
        w.rotation.z -= dt * 9.5 * choreo.wheelSpinFactor;
      }
      for (const r of rig.rotors) {
        r.rotation.y += dt * 28 * choreo.rotorSpinFactor;
      }

      // Hover drone lowers magnetic claw pod during drop-off
      if (rig.droneDropPodGroup) {
        rig.droneDropPodGroup.position.y = 1.88 - choreo.droneDropOffset;
      }

      // Toggle crate between vehicle rack and courier hands
      rig.vehicleCrateGroup.visible = choreo.crateOnVehicle;
      rig.carryCrateGroup.visible = choreo.carryCrateInHands;

      // Position & animate dismountable courier NPC (strictly seated when mounted, live NPC-avoiding when walking!)
      if (rig.courierNpcRig) {
        let targetAvoidX = 0;
        let targetAvoidZ = 0;
        if (
          choreo.courierDismounted &&
          (choreo.phase === 'dismount_carry' || choreo.phase === 'returning') &&
          state.customerNpcPositions &&
          state.customerNpcPositions.length > 0
        ) {
          const baseWorldX = choreo.vehicleX + choreo.courierOffsetX;
          const baseWorldZ = choreo.vehicleZ + choreo.courierOffsetZ;
          const avoid = computeCourierNpcAvoidanceOffset(
            baseWorldX,
            baseWorldZ,
            choreo.courierYaw,
            state.customerNpcPositions
          );
          targetAvoidX = avoid.offsetX;
          targetAvoidZ = avoid.offsetZ;
        }
        const damp = Math.min(1, Math.max(0.12, dt * 7.5));
        this.courierAvoidOffsetX += (targetAvoidX - this.courierAvoidOffsetX) * damp;
        this.courierAvoidOffsetZ += (targetAvoidZ - this.courierAvoidOffsetZ) * damp;

        if (choreo.courierDismounted) {
          rig.courierRoot.position.set(
            choreo.courierOffsetX + this.courierAvoidOffsetX,
            choreo.courierOffsetY,
            choreo.courierOffsetZ + this.courierAvoidOffsetZ
          );
        } else {
          this.courierAvoidOffsetX = 0;
          this.courierAvoidOffsetZ = 0;
          rig.courierRoot.position.copy(rig.courierMountedPos);
        }

        // Smooth shortest-angle yaw damping (with subtle lean toward sidestep when dodging NPCs)
        const avoidMag = Math.hypot(this.courierAvoidOffsetX, this.courierAvoidOffsetZ);
        const targetYaw =
          choreo.courierDismounted && avoidMag > 0.14
            ? choreo.courierYaw +
              shortestAngleDelta(
                choreo.courierYaw,
                Math.atan2(this.courierAvoidOffsetX, this.courierAvoidOffsetZ)
              ) *
                0.28
            : choreo.courierYaw;
        if (!this.courierYawInitialized) {
          rig.courierRoot.rotation.y = targetYaw;
          this.courierYawInitialized = true;
        } else {
          const deltaYaw = shortestAngleDelta(rig.courierRoot.rotation.y, targetYaw);
          rig.courierRoot.rotation.y += deltaYaw * Math.min(1, dt * 9.5);
        }

        updateArticulatedNpcPose(rig.courierNpcRig, dt, {
          mode: choreo.courierPoseMode,
          elapsed,
          phase: 0.7,
          speed: choreo.courierWalkSpeed,
          crankAngle: elapsed * 6.5 * Math.max(0.25, choreo.wheelSpinFactor),
          holdingLeftProp: choreo.carryCrateInHands,
        });

        // Subtle deliberate forward lean & crate lower while placing the crate onto the Side Bar Shelf
        const dip = choreo.crateHandOffDip;
        rig.carryCrateGroup.position.set(0, 0.96 - dip * 0.14, 0.42 + dip * 0.08);
        if (dip > 0.001) {
          rig.courierNpcRig.torsoGroup.rotation.x += dip * 0.22;
        }

        // Raise both arms cleanly forward to cradle the carried supply crate!
        if (choreo.carryCrateInHands) {
          rig.courierNpcRig.leftShoulderPivot.rotation.x = -0.82 - dip * 0.24;
          rig.courierNpcRig.rightShoulderPivot.rotation.x = -0.82 - dip * 0.24;
          rig.courierNpcRig.leftElbowPivot.rotation.x = -0.52 + dip * 0.16;
          rig.courierNpcRig.rightElbowPivot.rotation.x = -0.52 + dip * 0.16;
        }
      }
    }
  }

  public dispose(): void {
    this.phoneScreenTexture?.dispose();
    this.phoneScreenTexture = null;
    this.disposableTextures.forEach((t) => t.dispose());
    this.disposableTextures = [];
  }
}
