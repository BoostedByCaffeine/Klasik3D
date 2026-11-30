import * as THREE from 'three';
import type { SceneryId } from './sceneryData';
import {
  INVENTORY_CATEGORY_ORDER,
  InventoryCategoryId,
  MarketCourierStyle,
  getMarketTheme,
} from './marketInventory';
import {
  ArticulatedOutdoorNpcRig,
  createArticulatedOutdoorNpc,
  updateArticulatedNpcPose,
} from './outdoorNpcRig';
import type { StaticObstacleCircle } from './npcPhysicsAndSteering';

export interface MarketPropsUpdateState {
  enabled: boolean;
  sceneryId: SceneryId;
  stockRatios: Record<InventoryCategoryId, number>;
  deliveryProgress: number | null; // 0..1 while courier is en route, null otherwise
  awaitingCrateUnpack: boolean;
  isOutdoorMode: boolean;
  isInMarketInterior: boolean;
  favelaVanPresent: boolean;
}

const INDOOR_ROOM_ORIGIN = new THREE.Vector3(0, -18, 0);
const FAVELA_VAN_POS = new THREE.Vector3(10.8, 0.08, -9.2);
const MAYON_STALL_POS = new THREE.Vector3(16.4, 0.08, -19.8);
const FAR_SHOP_DOOR_BY_SCENERY: Partial<Record<SceneryId, [number, number, number]>> = {
  busy_street: [0.95, 0.08, -17.92],
  japanese_tranquility: [5.4, 0.08, -17.65],
  cyberpunk_neon: [2.2, 0.08, -17.85],
};
const DEFAULT_FAR_SHOP_DOOR_POS = new THREE.Vector3(0.95, 0.08, -17.92);

/**
 * Market & Inventory Beta 3D Rig (V2 — Dedicated Scenery Markets, Barista Smartphone Dock & Articulated NPCs):
 *  - Sleek 3D Barista Smartphone on angled charging stand lined up beside the Audio Deck (serving tray 100% clear!)
 *  - Across-the-road clickable Storefront Doorways for Busy Street, Japanese Tranquility & Cyberpunk Neon
 *  - 3 dedicated 3D Indoor Grocery / Machiya / Neo-Mart Counter Rooms (zero sidewalk passerby clipping!)
 *  - Mayon Volcano dedicated Palengke Stall tucked into the far corner of the souvenir plaza
 *  - Brazilian Favela rare open-back Mobile Market Van (~40% shifts) with live pedestrian obstacle registration
 *  - Entrance Supply Crate beside the front cafe doorway when an online rush order lands
 *  - 9 bespoke Delivery Vehicles & full articulated Couriers (highlighting Hilltop, Eiffel, Switzerland, Everest)
 */
export class MarketProps3DRig {
  public readonly rootGroup = new THREE.Group();

  private readonly phoneDockGroup = new THREE.Group();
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
  private activeCourierNpcRig: ArticulatedOutdoorNpcRig | null = null;
  private courierWheels: THREE.Mesh[] = [];
  private courierRotors: THREE.Mesh[] = [];
  private favelaVanCurrentlyActive = false;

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

    // 3. Dedicated off-street 3D Indoor Grocery / Machiya / Neo-Mart Counter Room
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
    this.favelaVanGroup.rotation.y = -Math.PI * 0.5; // Rear cargo doors face west (-X) along curb
    this.favelaVanGroup.visible = false;
    this.rootGroup.add(this.favelaVanGroup);

    // 6. Entrance Supply Crate resting just inside the front doorway visible from the bar
    this.supplyCrateGroup.name = 'entrance_supply_crate';
    this.supplyCrateGroup.position.set(-2.35, 0.08, -4.75);
    this.supplyCrateGroup.rotation.y = 0.24;
    this.buildSupplyCrate();
    this.supplyCrateGroup.visible = false;
    this.rootGroup.add(this.supplyCrateGroup);

    // 7. Bespoke Scenery-Themed Delivery Vehicle & Articulated Courier
    this.courierGroup.name = 'market_delivery_courier';
    this.courierGroup.visible = false;
    this.rootGroup.add(this.courierGroup);

    this.rootGroup.visible = false;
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
   * roadside mobile market van is parked outside so passersby steer cleanly around it.
   */
  public getActiveStreetObstacles(): StaticObstacleCircle[] {
    if (!this.favelaVanCurrentlyActive || !this.favelaVanGroup.visible) return [];
    return [
      {
        id: 'favela-market-van-rear',
        x: FAVELA_VAN_POS.x - 0.75,
        z: FAVELA_VAN_POS.z,
        radius: 1.35,
        preferredSide: 1,
      },
      {
        id: 'favela-market-van-front',
        x: FAVELA_VAN_POS.x + 1.05,
        z: FAVELA_VAN_POS.z,
        radius: 1.35,
        preferredSide: 1,
      },
    ];
  }

  public pulseStallCategory(category: InventoryCategoryId): void {
    this.stallItemBounce.set(category, 1.0);
  }

  private trackTexture(tex: THREE.Texture | null): THREE.Texture | null {
    if (tex) this.disposableTextures.push(tex);
    return tex;
  }

  // =========================================================================
  // 1. SLEEK 3D BARISTA SMARTPHONE DOCK (LINED UP WITH AUDIO GADGETS)
  // =========================================================================
  private buildBaristaPhoneDock(): void {
    const dockMetalMat = new THREE.MeshStandardMaterial({
      color: 0x3f3f46,
      roughness: 0.28,
      metalness: 0.82,
    });
    const rubberPadMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.85,
      metalness: 0.05,
    });
    const chassisMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.24,
      metalness: 0.78,
    });
    const lensMat = new THREE.MeshStandardMaterial({
      color: 0x09090b,
      roughness: 0.1,
      metalness: 0.9,
    });

    // Weighted circular aluminum MagSafe dock base
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.068, 0.012, 20), dockMetalMat);
    base.position.set(0, 0.006, 0);
    base.userData.marketAction = 'open_supplier_app';
    this.phoneDockGroup.add(base);

    const rubberRing = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.004, 18), rubberPadMat);
    rubberRing.position.set(0, 0.013, 0);
    this.phoneDockGroup.add(rubberRing);

    // Angled anodized aluminum stem
    const stem = new THREE.Mesh(new THREE.BoxGeometry(0.028, 0.105, 0.014), dockMetalMat);
    stem.position.set(0, 0.06, -0.022);
    stem.rotation.x = -0.26;
    stem.userData.marketAction = 'open_supplier_app';
    this.phoneDockGroup.add(stem);

    // Portrait Smartphone Chassis angled toward the barista
    const phonePivot = new THREE.Group();
    phonePivot.position.set(0, 0.125, 0.008);
    phonePivot.rotation.x = -0.34;

    const phoneBody = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.184, 0.011), chassisMat);
    phoneBody.userData.marketAction = 'open_supplier_app';
    phonePivot.add(phoneBody);

    // Subtle machined side power button & rear triple-camera island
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

    // Live procedural smartphone UI canvas texture (SRGBColorSpace)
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

    // Generous invisible touch hitbox around the docked phone so it's effortless to tap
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

    // Top Dynamic Island + Status Bar
    ctx.fillStyle = '#18181b';
    ctx.fillRect(w * 0.34, 10, w * 0.32, 12);
    ctx.fillStyle = '#e4e4e7';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('9:41', 14, 21);
    ctx.fillStyle = '#34d399';
    ctx.fillRect(w - 30, 12, 16, 8);

    // App Header
    ctx.fillStyle = '#f59e0b';
    ctx.font = 'bold 11px sans-serif';
    ctx.fillText('KLASIK EXPRESS', 14, 48);
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 17px sans-serif';
    ctx.fillText('Supply App', 14, 70);

    // 5 live miniature stock meters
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

    // Bottom Order CTA button
    ctx.fillStyle = hasCrateOrCourier ? '#10b981' : '#f59e0b';
    ctx.fillRect(14, h - 58, w - 28, 32);
    ctx.fillStyle = '#09090b';
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(hasCrateOrCourier ? 'DELIVERY ACTIVE' : 'TAP TO ORDER', w * 0.5, h - 38);
    ctx.textAlign = 'left';

    // Home bar
    ctx.fillStyle = '#71717a';
    ctx.fillRect(w * 0.34, h - 14, w * 0.32, 4);

    this.phoneScreenTexture.needsUpdate = true;
  }

  // =========================================================================
  // 2. ENTRANCE SUPPLY CRATE (ONLINE ORDER DROP-OFF)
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

  // =========================================================================
  // 3. SHARED INTERACTIVE 5-CATEGORY PRODUCT PROPS
  // =========================================================================
  private populateClickableCounterGoods(
    parent: THREE.Group,
    counterTopY: number,
    counterZ: number,
    spreadScale = 1.0
  ): void {
    this.stallClickableGroups.clear();

    const makeInteractive = (
      category: InventoryCategoryId,
      xOffset: number,
      builder: (g: THREE.Group) => void
    ) => {
      const g = new THREE.Group();
      g.position.set(xOffset * spreadScale, counterTopY, counterZ);
      g.userData.marketCategory = category;
      builder(g);
      // Generous invisible tap box for effortless 3D shopping
      const hitBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.44 * spreadScale, 0.44, 0.44),
        new THREE.MeshBasicMaterial({ visible: false })
      );
      hitBox.position.set(0, 0.2, 0);
      hitBox.userData.marketCategory = category;
      g.add(hitBox);
      g.traverse((obj) => {
        obj.userData.marketCategory = category;
      });
      parent.add(g);
      this.stallClickableGroups.set(category, g);
    };

    // 1. Beans (Burlap roast sack + specialty roast bag)
    makeInteractive('beans', -0.96, (g) => {
      const sackMat = new THREE.MeshStandardMaterial({ color: 0xc29b6c, roughness: 0.92 });
      const beanMat = new THREE.MeshStandardMaterial({ color: 0x3b1f12, roughness: 0.65 });
      const sack = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.17, 0.3, 12), sackMat);
      sack.position.set(-0.04, 0.15, 0);
      const mouth = new THREE.Mesh(new THREE.SphereGeometry(0.135, 10, 6), beanMat);
      mouth.scale.set(1, 0.32, 1);
      mouth.position.set(-0.04, 0.295, 0);
      const bag = new THREE.Mesh(
        new THREE.BoxGeometry(0.13, 0.22, 0.085),
        new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.7 })
      );
      bag.position.set(0.13, 0.11, 0.06);
      bag.rotation.y = -0.25;
      g.add(sack, mouth, bag);
    });

    // 2. Milk (Blue dairy crate + 4 chilled milk cartons)
    makeInteractive('milk', -0.48, (g) => {
      const crateMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.55 });
      const cartonMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 });
      const capMat = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.4 });
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.12, 0.28), crateMat);
      crate.position.set(0, 0.06, 0);
      g.add(crate);
      [
        [-0.08, -0.05],
        [0.08, -0.05],
        [-0.08, 0.05],
        [0.08, 0.05],
      ].forEach(([cx, cz]) => {
        const carton = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.22, 0.085), cartonMat);
        carton.position.set(cx, 0.16, cz);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.026, 8), capMat);
        cap.position.set(cx, 0.28, cz);
        g.add(carton, cap);
      });
    });

    // 3. Syrups & Matcha (Wood caddy + vanilla/caramel/matcha pump bottles)
    makeInteractive('syrup', 0.0, (g) => {
      const caddy = new THREE.Mesh(
        new THREE.BoxGeometry(0.38, 0.06, 0.22),
        new THREE.MeshStandardMaterial({ color: 0x5c3d28, roughness: 0.8 })
      );
      caddy.position.set(0, 0.03, 0);
      g.add(caddy);
      const colors = [0xd97706, 0xf59e0b, 0x10b981];
      colors.forEach((hex, idx) => {
        const bottle = new THREE.Mesh(
          new THREE.CylinderGeometry(0.042, 0.045, 0.25, 10),
          new THREE.MeshStandardMaterial({ color: hex, roughness: 0.24, metalness: 0.12 })
        );
        bottle.position.set(-0.11 + idx * 0.11, 0.16, 0);
        const pump = new THREE.Mesh(
          new THREE.CylinderGeometry(0.012, 0.012, 0.055, 8),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
        );
        pump.position.set(-0.11 + idx * 0.11, 0.31, 0);
        g.add(bottle, pump);
      });
    });

    // 4. Cups & Lids (Double kraft cup sleeves + matte black lid stack)
    makeInteractive('cups', 0.48, (g) => {
      const cupMat = new THREE.MeshStandardMaterial({ color: 0xd6b588, roughness: 0.72 });
      const lidMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45 });
      [-0.08, 0.08].forEach((cx, idx) => {
        const stack = new THREE.Mesh(
          new THREE.CylinderGeometry(0.06, 0.048, 0.26 + idx * 0.04, 12),
          cupMat
        );
        stack.position.set(cx, 0.13 + idx * 0.02, -0.02);
        g.add(stack);
      });
      const lids = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, 0.12, 12), lidMat);
      lids.position.set(0.02, 0.06, 0.11);
      g.add(lids);
    });

    // 5. Pastries (Bakery wooden tray + croissants & glazed donuts)
    makeInteractive('pastries', 0.96, (g) => {
      const tray = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.055, 0.28),
        new THREE.MeshStandardMaterial({ color: 0x92400e, roughness: 0.76 })
      );
      tray.position.set(0, 0.028, 0);
      g.add(tray);
      const crustMat = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.56 });
      const glazeMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.35 });
      [-0.1, 0.08].forEach((px) => {
        const croissant = new THREE.Mesh(new THREE.CapsuleGeometry(0.038, 0.09, 5, 8), crustMat);
        croissant.rotation.z = Math.PI / 2;
        croissant.position.set(px, 0.09, -0.05);
        g.add(croissant);
      });
      [-0.09, 0.09].forEach((px) => {
        const donut = new THREE.Mesh(new THREE.TorusGeometry(0.045, 0.018, 7, 14), glazeMat);
        donut.rotation.x = Math.PI / 2;
        donut.position.set(px, 0.075, 0.06);
        g.add(donut);
      });
    });
  }

  // =========================================================================
  // 4. RICH ARTICULATED MARKET VENDOR NPC BUILDER (ZERO STICKMEN!)
  // =========================================================================
  private buildDetailedVendorNpc(sceneryId: SceneryId): ArticulatedOutdoorNpcRig {
    if (sceneryId === 'japanese_tranquility') {
      const rig = createArticulatedOutdoorNpc({
        shirtHex: 0x1e3a5f,
        pantsHex: 0x1e293b,
        skinHex: 0xebc6a8,
        hairHex: 0x262626,
        hairStyle: 'short',
        isKimono: true,
        obiHex: 0xb91c1c,
        seed: 41,
      });
      // Crisp white traditional hachimaki headband around forehead (headwear slot sits at y=0.24 crown)
      const headband = new THREE.Mesh(
        new THREE.TorusGeometry(0.146, 0.018, 6, 16),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.72 })
      );
      headband.rotation.x = Math.PI / 2;
      headband.position.set(0, -0.045, 0);
      rig.slots.headwear.add(headband);
      return rig;
    }

    if (sceneryId === 'cyberpunk_neon') {
      const rig = createArticulatedOutdoorNpc({
        shirtHex: 0x0f172a,
        pantsHex: 0x18181b,
        skinHex: 0xe6be9e,
        hairHex: 0x6d28d9,
        hairStyle: 'bob',
        collarNeonHex: 0x22d3ee,
        seed: 77,
      });
      // Glowing holographic cyber-visor mounted cleanly over the eyes
      const visor = new THREE.Mesh(
        new THREE.BoxGeometry(0.22, 0.052, 0.08),
        new THREE.MeshStandardMaterial({
          color: 0x67e8f9,
          emissive: 0x06b6d4,
          emissiveIntensity: 1.45,
          roughness: 0.14,
          metalness: 0.65,
        })
      );
      visor.position.set(0, -0.105, 0.125);
      rig.slots.headwear.add(visor);
      return rig;
    }

    if (sceneryId === 'mayon_volcano') {
      const rig = createArticulatedOutdoorNpc({
        shirtHex: 0xf97316,
        pantsHex: 0x334155,
        skinHex: 0xd69f7e,
        hairHex: 0x1c1917,
        hairStyle: 'bun',
        apronHex: 0xfef3c7,
        seed: 22,
      });
      // Traditional woven Bicol salakot hat resting snugly on the crown
      const salakot = new THREE.Mesh(
        new THREE.ConeGeometry(0.28, 0.16, 12),
        new THREE.MeshStandardMaterial({ color: 0xc29252, roughness: 0.85 })
      );
      salakot.position.set(0, 0.06, 0);
      const brimBand = new THREE.Mesh(
        new THREE.TorusGeometry(0.15, 0.015, 6, 14),
        new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.7 })
      );
      brimBand.rotation.x = Math.PI / 2;
      brimBand.position.set(0, -0.015, 0);
      rig.slots.headwear.add(salakot, brimBand);
      return rig;
    }

    if (sceneryId === 'brazilian_favela') {
      const rig = createArticulatedOutdoorNpc({
        shirtHex: 0xf8fafc,
        pantsHex: 0x1e3a5f,
        skinHex: 0xb97c58,
        hairHex: 0x1c1917,
        hairStyle: 'short',
        apronHex: 0x15803d,
        seed: 55,
      });
      // Sun-gold woven Panama street-roaster hat with green ribbon resting snugly on the crown
      const hatBrim = new THREE.Mesh(
        new THREE.CylinderGeometry(0.24, 0.24, 0.018, 16),
        new THREE.MeshStandardMaterial({ color: 0xe7d2a8, roughness: 0.85 })
      );
      hatBrim.position.set(0, -0.01, 0);
      const hatCrown = new THREE.Mesh(
        new THREE.CylinderGeometry(0.135, 0.155, 0.11, 14),
        new THREE.MeshStandardMaterial({ color: 0xe7d2a8, roughness: 0.85 })
      );
      hatCrown.position.set(0, 0.05, 0);
      const hatRibbon = new THREE.Mesh(
        new THREE.CylinderGeometry(0.152, 0.156, 0.028, 14),
        new THREE.MeshStandardMaterial({ color: 0x15803d, roughness: 0.65 })
      );
      hatRibbon.position.set(0, 0.015, 0);
      rig.slots.headwear.add(hatBrim, hatCrown, hatRibbon);
      return rig;
    }

    // Busy Street: Neighborhood Grocer Tito Marco (burgundy shirt, green grocer apron, flat cap)
    const rig = createArticulatedOutdoorNpc({
      shirtHex: 0x991b1b,
      pantsHex: 0x27272a,
      skinHex: 0xdca785,
      hairHex: 0x3b2618,
      hairStyle: 'short',
      apronHex: 0x166534,
      seed: 12,
    });
    const capCrown = new THREE.Mesh(
      new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.52),
      new THREE.MeshStandardMaterial({ color: 0x3f2e21, roughness: 0.78 })
    );
    capCrown.position.set(0, -0.095, 0);
    const capVisor = new THREE.Mesh(
      new THREE.BoxGeometry(0.19, 0.018, 0.11),
      new THREE.MeshStandardMaterial({ color: 0x2b1e15, roughness: 0.72 })
    );
    capVisor.position.set(0, -0.062, 0.13);
    capVisor.rotation.x = 0.12;
    rig.slots.headwear.add(capCrown, capVisor);
    return rig;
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
  // 5. ACROSS-THE-ROAD CLICKABLE STOREFRONT DOOR (Busy Street / Japanese / Cyberpunk)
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

    // Architectural door surround projecting slightly onto the far promenade edge
    const surround = new THREE.Mesh(new THREE.BoxGeometry(2.7, 3.0, 0.34), frameMat);
    surround.position.set(0, 1.5, -0.05);
    this.farDoorGroup.add(surround);

    // Warm backlit entrance door panel (double grocery glass / shoji sliding / neon glass)
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(1.78, 2.34, 0.14), doorGlassMat);
    doorPanel.position.set(0, 1.18, 0.1);
    this.farDoorGroup.add(doorPanel);

    if (isJapan) {
      // Shoji lattice crossbars + hanging indigo Noren split curtain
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
      // Glowing hanging paper lantern beside entrance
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
      // Neon perimeter frame + magenta accent bar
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
      // Busy Street striped grocery awning + brass door handles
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

    // Crisp glowing "CLICK TO ENTER" transom signboard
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

    // Generous click proxy over the doorway so clicking from across the road is effortless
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
  // 6. DEDICATED 3D INDOOR GROCERY / MACHIYA / NEO-MART COUNTER ROOMS
  // =========================================================================
  private buildIndoorMarketRoom(sceneryId: SceneryId): void {
    this.indoorRoomGroup.clear();
    const theme = getMarketTheme(sceneryId);
    const isCyber = sceneryId === 'cyberpunk_neon';
    const isJapan = sceneryId === 'japanese_tranquility';

    const wallMat = new THREE.MeshStandardMaterial({
      color: isCyber ? 0x0b101b : isJapan ? 0x3e2a1d : 0x3b2f28,
      roughness: isCyber ? 0.48 : 0.86,
      metalness: isCyber ? 0.5 : 0.04,
    });
    const floorMat = new THREE.MeshStandardMaterial({
      color: isCyber ? 0x111827 : isJapan ? 0x8b6743 : 0xd6c7b2,
      roughness: isCyber ? 0.35 : 0.78,
      metalness: isCyber ? 0.4 : 0.02,
    });
    const counterBaseMat = new THREE.MeshStandardMaterial({
      color: isCyber ? 0x111827 : isJapan ? 0x5c3c24 : 0x7f1d1d,
      roughness: isCyber ? 0.36 : 0.74,
      metalness: isCyber ? 0.65 : 0.08,
    });
    const counterTopMat = new THREE.MeshStandardMaterial({
      color: isCyber ? 0x1e293b : isJapan ? 0xd9b382 : 0xf5efe6,
      roughness: isCyber ? 0.25 : 0.55,
      metalness: isCyber ? 0.55 : 0.05,
    });
    const shelfWoodMat = new THREE.MeshStandardMaterial({
      color: isCyber ? 0x1e293b : isJapan ? 0x6b472b : 0x6c4c34,
      roughness: isCyber ? 0.35 : 0.8,
      metalness: isCyber ? 0.6 : 0.05,
    });

    // Enclosed room shell (6.4m wide x 3.6m tall x 6.2m deep)
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 6.4), floorMat);
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, 0, 0.2);
    const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(6.6, 6.4), wallMat);
    ceiling.rotation.x = Math.PI / 2;
    ceiling.position.set(0, 3.55, 0.2);
    const backWall = new THREE.Mesh(new THREE.BoxGeometry(6.6, 3.6, 0.16), wallMat);
    backWall.position.set(0, 1.8, -2.55);
    const leftWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 6.4), wallMat);
    leftWall.position.set(-3.25, 1.8, 0.2);
    const rightWall = new THREE.Mesh(new THREE.BoxGeometry(0.16, 3.6, 6.4), wallMat);
    rightWall.position.set(3.25, 1.8, 0.2);
    this.indoorRoomGroup.add(floor, ceiling, backWall, leftWall, rightWall);

    // Interior dedicated lighting (overhead counter key light + crisp front face fill for vendor & goods)
    const roomLight = new THREE.PointLight(
      isCyber ? 0x67e8f9 : isJapan ? 0xffd29d : 0xfff3d6,
      isCyber ? 4.2 : 3.8,
      14,
      1.3
    );
    roomLight.position.set(0, 2.85, 0.65);
    this.indoorRoomGroup.add(roomLight);

    // Back Wall Signboard
    const signTex = this.createSignTexture(
      theme.stallName,
      `${theme.vendorName} · ${theme.vendorRoleLabel}`,
      isCyber ? '#070a14' : isJapan ? '#241811' : '#1c1917',
      theme.accentHex,
      isCyber ? '#67e8f9' : '#fef3c7'
    );
    const backSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.6, 0.64, 0.08),
      new THREE.MeshStandardMaterial({
        map: signTex ?? undefined,
        emissiveMap: signTex ?? undefined,
        emissive: 0xffffff,
        emissiveIntensity: isCyber ? 0.85 : 0.45,
        roughness: 0.3,
      })
    );
    backSign.position.set(0, 2.58, -2.42);
    this.indoorRoomGroup.add(backSign);

    // Open-Front Stocked Grocery Shelving Units along back left & right flanks
    [-2.05, 2.05].forEach((sx, sideIdx) => {
      // Slim back panel + twin side uprights + top cap so stocked items sit clearly in open cubbies!
      const backPanel = new THREE.Mesh(new THREE.BoxGeometry(1.48, 2.18, 0.06), shelfWoodMat);
      backPanel.position.set(sx, 1.09, -2.4);
      const topCap = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.06, 0.42), shelfWoodMat);
      topCap.position.set(sx, 2.18, -2.21);
      [-0.71, 0.71].forEach((ux) => {
        const upright = new THREE.Mesh(new THREE.BoxGeometry(0.06, 2.18, 0.42), shelfWoodMat);
        upright.position.set(sx + ux, 1.09, -2.21);
        this.indoorRoomGroup.add(upright);
      });
      this.indoorRoomGroup.add(backPanel, topCap);

      // 3 rows of colorful stocked grocery jars/boxes/beverage cans
      const palette = isCyber
        ? [0x22d3ee, 0xe879f9, 0x38bdf8, 0xfbbf24]
        : isJapan
        ? [0x15803d, 0xb91c1c, 0xd97706, 0xfef3c7]
        : [0xd97706, 0x16a34a, 0xdc2626, 0x2563eb];
      for (let row = 0; row < 3; row++) {
        const y = 0.62 + row * 0.56;
        const shelf = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.045, 0.4), counterTopMat);
        shelf.position.set(sx, y - 0.02, -2.2);
        this.indoorRoomGroup.add(shelf);
        for (let col = 0; col < 4; col++) {
          const itemMat = new THREE.MeshStandardMaterial({
            color: palette[(row + col + sideIdx) % palette.length],
            emissive: isCyber ? palette[(row + col) % palette.length] : 0x000000,
            emissiveIntensity: isCyber ? 0.35 : 0,
            roughness: isCyber ? 0.28 : 0.65,
          });
          const item = new THREE.Mesh(
            col % 2 === 0
              ? new THREE.BoxGeometry(0.22, 0.3, 0.18)
              : new THREE.CylinderGeometry(0.09, 0.09, 0.28, 10),
            itemMat
          );
          item.position.set(sx - 0.45 + col * 0.3, y + 0.15, -2.14);
          this.indoorRoomGroup.add(item);
        }
      }
    });

    // Scenery-specific architectural flourishes inside the store
    if (isCyber) {
      const cyanStrip = new THREE.MeshStandardMaterial({
        color: 0x67e8f9,
        emissive: 0x06b6d4,
        emissiveIntensity: 1.85,
      });
      const magStrip = new THREE.MeshStandardMaterial({
        color: 0xf5d0fe,
        emissive: 0xd946ef,
        emissiveIntensity: 1.6,
      });
      [-2.8, 2.8].forEach((nx, i) => {
        const vBar = new THREE.Mesh(new THREE.BoxGeometry(0.05, 3.2, 0.05), i === 0 ? cyanStrip : magStrip);
        vBar.position.set(nx, 1.65, -2.42);
        this.indoorRoomGroup.add(vBar);
      });
      const counterEdge = new THREE.Mesh(new THREE.BoxGeometry(3.05, 0.045, 0.04), cyanStrip);
      counterEdge.position.set(0, 0.96, 0.26);
      this.indoorRoomGroup.add(counterEdge);
    } else if (isJapan) {
      // Backlit shoji center panel + warm hanging paper lanterns
      const shojiMat = new THREE.MeshStandardMaterial({
        color: 0xfef3c7,
        emissive: 0xfbbf24,
        emissiveIntensity: 0.45,
        roughness: 0.8,
      });
      const shoji = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 2.0), shojiMat);
      shoji.position.set(0, 1.25, -2.44);
      this.indoorRoomGroup.add(shoji);
      [-1.0, 1.0].forEach((lx) => {
        const lantern = new THREE.Mesh(
          new THREE.SphereGeometry(0.22, 12, 10),
          new THREE.MeshStandardMaterial({
            color: 0xffedd5,
            emissive: 0xf59e0b,
            emissiveIntensity: 1.15,
          })
        );
        lantern.scale.set(0.85, 1.25, 0.85);
        lantern.position.set(lx, 2.52, -0.35);
        this.indoorRoomGroup.add(lantern);
      });
    } else {
      // Busy Street warm grocery pendant lamps + red fascia molding
      const brassMat = new THREE.MeshStandardMaterial({
        color: 0xd97706,
        roughness: 0.3,
        metalness: 0.78,
      });
      [-0.95, 0.95].forEach((lx) => {
        const shade = new THREE.Mesh(new THREE.ConeGeometry(0.24, 0.16, 14), brassMat);
        shade.position.set(lx, 2.52, -0.2);
        const bulb = new THREE.Mesh(
          new THREE.SphereGeometry(0.07, 8, 8),
          new THREE.MeshStandardMaterial({
            color: 0xfffbeb,
            emissive: 0xfbbf24,
            emissiveIntensity: 1.5,
          })
        );
        bulb.position.set(lx, 2.42, -0.2);
        this.indoorRoomGroup.add(shade, bulb);
      });
    }

    // Main Grocery Checkout Counter (z = -0.25, facing +Z straight toward the player camera!)
    const counterBody = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.94, 0.94), counterBaseMat);
    counterBody.position.set(0, 0.47, -0.25);
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(3.14, 0.08, 1.04), counterTopMat);
    counterTop.position.set(0, 0.98, -0.25);
    this.indoorRoomGroup.add(counterBody, counterTop);

    // Rich Articulated Vendor NPC stationed behind the grocery counter facing the player (+Z)
    const vendorRig = this.buildDetailedVendorNpc(sceneryId);
    vendorRig.root.position.set(0, 0, -1.18);
    vendorRig.root.rotation.y = 0; // Faces +Z directly at player
    this.activeVendorRig = vendorRig;
    this.indoorRoomGroup.add(vendorRig.root);

    // All 5 Clickable 3D Product Clusters arrayed cleanly along the grocery counter
    this.populateClickableCounterGoods(this.indoorRoomGroup, 1.02, -0.14, 1.04);
  }

  // =========================================================================
  // 7. MAYON VOLCANO DEDICATED FAR-CORNER SOUVENIR STALL
  // =========================================================================
  private buildMayonCornerStall(): void {
    this.mayonCornerGroup.clear();
    const theme = getMarketTheme('mayon_volcano');

    const bambooMat = new THREE.MeshStandardMaterial({ color: 0xa47c48, roughness: 0.82 });
    const woodMat = new THREE.MeshStandardMaterial({ color: 0x6f4728, roughness: 0.78 });
    const counterTopMat = new THREE.MeshStandardMaterial({ color: 0xf0e1c6, roughness: 0.58 });
    const canopyMat = new THREE.MeshStandardMaterial({ color: theme.canopyPrimaryHex, roughness: 0.75 });
    const stripeMat = new THREE.MeshStandardMaterial({ color: theme.canopySecondaryHex, roughness: 0.75 });

    // Bamboo posts + warm slatted base counter
    const counterBase = new THREE.Mesh(new THREE.BoxGeometry(2.75, 0.9, 0.92), woodMat);
    counterBase.position.set(0, 0.45, 0);
    const counterTop = new THREE.Mesh(new THREE.BoxGeometry(2.92, 0.075, 1.02), counterTopMat);
    counterTop.position.set(0, 0.935, 0);
    const frontApron = new THREE.Mesh(new THREE.BoxGeometry(2.58, 0.66, 0.04), canopyMat);
    frontApron.position.set(0, 0.44, 0.47);
    this.mayonCornerGroup.add(counterBase, counterTop, frontApron);

    [
      [-1.32, -0.42],
      [1.32, -0.42],
      [-1.32, 0.42],
      [1.32, 0.42],
    ].forEach(([px, pz]) => {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.068, 2.38, 8), bambooMat);
      post.position.set(px, 1.19, pz);
      this.mayonCornerGroup.add(post);
    });

    // Striped Bicol Palengke Awning + Warm Festoon Bulbs
    for (let s = 0; s < 5; s++) {
      const strip = new THREE.Mesh(
        new THREE.BoxGeometry(0.62, 0.08, 1.65),
        s % 2 === 0 ? canopyMat : stripeMat
      );
      strip.position.set(-1.24 + s * 0.62, 2.42, 0.08);
      strip.rotation.x = 0.14;
      this.mayonCornerGroup.add(strip);
    }

    const bulbMat = new THREE.MeshStandardMaterial({
      color: 0xffedd5,
      emissive: 0xf59e0b,
      emissiveIntensity: 1.25,
    });
    [-0.95, 0, 0.95].forEach((bx) => {
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.065, 8, 6), bulbMat);
      bulb.position.set(bx, 2.24, 0.72);
      this.mayonCornerGroup.add(bulb);
    });

    // Signboard
    const signTex = this.createSignTexture(
      theme.stallName,
      `${theme.vendorName} · Souvenir Plaza Corner`,
      '#1c1917',
      theme.accentHex,
      '#fde68a'
    );
    const sign = new THREE.Mesh(
      new THREE.BoxGeometry(2.2, 0.5, 0.08),
      new THREE.MeshStandardMaterial({
        map: signTex ?? undefined,
        emissiveMap: signTex ?? undefined,
        emissive: 0xffffff,
        emissiveIntensity: 0.35,
        roughness: 0.4,
      })
    );
    sign.position.set(0, 2.74, 0.36);
    this.mayonCornerGroup.add(sign);

    // Rich Articulated Bicol Vendor NPC (Ate Marisol with woven salakot hat)
    const vendorRig = this.buildDetailedVendorNpc('mayon_volcano');
    vendorRig.root.position.set(0, 0, -0.78);
    vendorRig.root.rotation.y = 0;
    this.activeVendorRig = vendorRig;
    this.mayonCornerGroup.add(vendorRig.root);

    this.populateClickableCounterGoods(this.mayonCornerGroup, 0.975, 0.04, 0.98);
  }

  // =========================================================================
  // 8. BRAZILIAN FAVELA RARE OPEN-BACK MOBILE MARKET VAN (~40% SHIFTS)
  // =========================================================================
  private buildFavelaMobileVan(): void {
    this.favelaVanGroup.clear();
    const theme = getMarketTheme('brazilian_favela');

    const greenBodyMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.42,
      metalness: 0.25,
    });
    const goldStripeMat = new THREE.MeshStandardMaterial({
      color: 0xfacc15,
      roughness: 0.38,
      metalness: 0.2,
    });
    const creamRoofMat = new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 });
    const darkInteriorMat = new THREE.MeshStandardMaterial({ color: 0x292524, roughness: 0.85 });
    const tireMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.9 });
    const rimMat = new THREE.MeshStandardMaterial({ color: 0xd4d4d8, roughness: 0.3, metalness: 0.8 });
    const glassMat = new THREE.MeshStandardMaterial({
      color: 0x38bdf8,
      roughness: 0.14,
      metalness: 0.72,
    });
    const woodShelfMat = new THREE.MeshStandardMaterial({ color: 0x8d6233, roughness: 0.78 });

    // Local coordinates: van front extends toward -Z, open rear cargo bay faces +Z (toward the camera!)
    // Rear cargo box shell (open on the +Z face!)
    const floorDeck = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.14, 2.8), darkInteriorMat);
    floorDeck.position.set(0, 0.48, -0.95);
    const roofDeck = new THREE.Mesh(new THREE.BoxGeometry(2.24, 0.14, 2.9), creamRoofMat);
    roofDeck.position.set(0, 2.38, -0.95);
    const sideL = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.85, 2.8), greenBodyMat);
    sideL.position.set(-1.06, 1.44, -0.95);
    const sideR = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.85, 2.8), greenBodyMat);
    sideR.position.set(1.06, 1.44, -0.95);
    const bulkhead = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.85, 0.12), darkInteriorMat);
    bulkhead.position.set(0, 1.44, -2.3);
    this.favelaVanGroup.add(floorDeck, roofDeck, sideL, sideR, bulkhead);

    // Gold racing/street accent stripes along both flanks
    [-1.13, 1.13].forEach((sx) => {
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.22, 2.76), goldStripeMat);
      stripe.position.set(sx, 1.18, -0.95);
      this.favelaVanGroup.add(stripe);
    });

    // Front Van Cab (towards -Z)
    const cab = new THREE.Mesh(new THREE.BoxGeometry(2.14, 1.72, 1.35), greenBodyMat);
    cab.position.set(0, 1.34, -2.98);
    const windshield = new THREE.Mesh(new THREE.BoxGeometry(1.9, 0.68, 0.08), glassMat);
    windshield.position.set(0, 1.72, -3.66);
    windshield.rotation.x = -0.18;
    const frontBumper = new THREE.Mesh(new THREE.BoxGeometry(2.22, 0.22, 0.18), tireMat);
    frontBumper.position.set(0, 0.45, -3.68);
    const rearBumper = new THREE.Mesh(new THREE.BoxGeometry(2.26, 0.16, 0.2), tireMat);
    rearBumper.position.set(0, 0.36, 0.5);
    this.favelaVanGroup.add(cab, windshield, frontBumper, rearBumper);

    // 4 Chunky Rubber Tires + Alloy Rims
    [
      [-1.08, -0.35],
      [1.08, -0.35],
      [-1.08, -2.85],
      [1.08, -2.85],
    ].forEach(([wx, wz]) => {
      const tire = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.38, 0.24, 16), tireMat);
      tire.rotation.z = Math.PI / 2;
      tire.position.set(wx, 0.38, wz);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.26, 12), rimMat);
      rim.rotation.z = Math.PI / 2;
      rim.position.set(wx, 0.38, wz);
      this.favelaVanGroup.add(tire, rim);
    });

    // Twin Rear Cargo Doors Swung Wide Open (±118°) revealing the mobile store!
    [-1, 1].forEach((side) => {
      const doorPivot = new THREE.Group();
      doorPivot.position.set(side * 1.05, 1.44, 0.44);
      doorPivot.rotation.y = side * 2.02;
      const doorLeaf = new THREE.Mesh(new THREE.BoxGeometry(1.02, 1.82, 0.09), greenBodyMat);
      doorLeaf.position.set(-side * 0.51, 0, 0);
      const doorWindow = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.56, 0.11), glassMat);
      doorWindow.position.set(-side * 0.51, 0.42, 0);
      const doorAccent = new THREE.Mesh(new THREE.BoxGeometry(0.96, 0.18, 0.11), goldStripeMat);
      doorAccent.position.set(-side * 0.51, -0.25, 0);
      doorPivot.add(doorLeaf, doorWindow, doorAccent);
      this.favelaVanGroup.add(doorPivot);
    });

    // Fold-out timber market counter right across the open rear tailgate
    const tailgateCounter = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.08, 0.72), woodShelfMat);
    tailgateCounter.position.set(0, 0.96, 0.24);
    const counterApron = new THREE.Mesh(new THREE.BoxGeometry(2.04, 0.44, 0.06), goldStripeMat);
    counterApron.position.set(0, 0.72, 0.56);
    this.favelaVanGroup.add(tailgateCounter, counterApron);

    // Roof Rack Signboard above open rear doors
    const signTex = this.createSignTexture(
      theme.stallName,
      `${theme.vendorName} · Mobile Roaster Van`,
      '#14532d',
      '#facc15',
      '#fef9c3'
    );
    const roofSign = new THREE.Mesh(
      new THREE.BoxGeometry(2.15, 0.46, 0.08),
      new THREE.MeshStandardMaterial({
        map: signTex ?? undefined,
        emissiveMap: signTex ?? undefined,
        emissive: 0xffffff,
        emissiveIntensity: 0.35,
        roughness: 0.35,
      })
    );
    roofSign.position.set(0, 2.72, 0.42);
    this.favelaVanGroup.add(roofSign);

    // Rich Articulated Favela Mobile Vendor NPC (Seu Rafael standing right inside the open van bay!)
    const vendorRig = this.buildDetailedVendorNpc('brazilian_favela');
    vendorRig.root.position.set(0, 0.35, -0.58);
    vendorRig.root.rotation.y = 0;
    this.activeVendorRig = vendorRig;
    this.favelaVanGroup.add(vendorRig.root);

    // All 5 Clickable 3D Supply Goods displayed along the fold-out rear van counter
    this.populateClickableCounterGoods(this.favelaVanGroup, 1.0, 0.24, 0.78);
  }

  // =========================================================================
  // 9. REBUILD ACTIVE SCENERY PHYSICAL MARKET (ZERO GENERIC SIDEWALK STALL!)
  // =========================================================================
  private rebuildForScenery(sceneryId: SceneryId): void {
    this.activeBuiltScenery = sceneryId;
    this.activeVendorRig = null;
    this.stallClickableGroups.clear();

    this.farDoorGroup.clear();
    this.indoorRoomGroup.clear();
    this.mayonCornerGroup.clear();
    this.favelaVanGroup.clear();

    const theme = getMarketTheme(sceneryId);
    if (theme.accessType === 'indoor_store') {
      this.buildFarSideMarketDoor(sceneryId);
      this.buildIndoorMarketRoom(sceneryId);
    } else if (theme.accessType === 'corner_stall') {
      this.buildMayonCornerStall();
    } else if (theme.accessType === 'mobile_van') {
      this.buildFavelaMobileVan();
    }
    // Online-only sceneries (hilltop_city_lights, eiffel_tower, switzerland_hilltop, mt_everest)
    // intentionally build ZERO physical sidewalk/road stalls!
  }

  // =========================================================================
  // 10. 9 BESPOKE DETAILED DELIVERY VEHICLES & FULL ARTICULATED COURIERS
  // =========================================================================
  private rebuildCourierForStyle(style: MarketCourierStyle): void {
    this.activeCourierStyle = style;
    this.courierGroup.clear();
    this.courierWheels = [];
    this.courierRotors = [];
    this.activeCourierNpcRig = null;

    const darkMetal = new THREE.MeshStandardMaterial({
      color: 0x1e293b,
      roughness: 0.38,
      metalness: 0.65,
    });
    const chromeMat = new THREE.MeshStandardMaterial({
      color: 0xe2e8f0,
      roughness: 0.2,
      metalness: 0.88,
    });
    const rubberMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.88 });
    const crateMat = new THREE.MeshStandardMaterial({ color: 0xb6844b, roughness: 0.74 });
    const headlightMat = new THREE.MeshStandardMaterial({
      color: 0xfffbeb,
      emissive: 0xfde68a,
      emissiveIntensity: 1.7,
    });

    // A. Cyberpunk Autonomous Twin-Rotor Hover-Drone
    if (style === 'hover_drone') {
      const hull = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.24, 0.72),
        new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.25, metalness: 0.78 })
      );
      hull.position.set(0, 2.25, 0);
      const neonRing = new THREE.Mesh(
        new THREE.BoxGeometry(0.96, 0.06, 0.78),
        new THREE.MeshStandardMaterial({
          color: 0x22d3ee,
          emissive: 0x06b6d4,
          emissiveIntensity: 1.9,
        })
      );
      neonRing.position.set(0, 2.25, 0);
      const cargoPod = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.48), crateMat);
      cargoPod.position.set(0, 1.84, 0);
      this.courierGroup.add(hull, neonRing, cargoPod);

      [
        [-0.58, -0.44],
        [0.58, -0.44],
        [-0.58, 0.44],
        [0.58, 0.44],
      ].forEach(([rx, rz]) => {
        const arm = new THREE.Mesh(new THREE.BoxGeometry(0.45, 0.05, 0.06), darkMetal);
        arm.position.set(rx * 0.55, 2.28, rz * 0.55);
        const rotor = new THREE.Mesh(
          new THREE.CylinderGeometry(0.24, 0.24, 0.025, 14),
          new THREE.MeshStandardMaterial({ color: 0x67e8f9, emissive: 0x0891b2, emissiveIntensity: 0.9 })
        );
        rotor.position.set(rx, 2.36, rz);
        this.courierRotors.push(rotor);
        this.courierGroup.add(arm, rotor);
      });
      return;
    }

    // B. Mt. Everest High-Altitude Sherpa Expedition Runner (Detailed articulated Sherpa + framed pack!)
    if (style === 'expedition_runner') {
      const sherpa = createArticulatedOutdoorNpc({
        shirtHex: 0xea580c,
        pantsHex: 0x1e293b,
        skinHex: 0xc98f6b,
        hairHex: 0x18181b,
        shoeHex: 0x451a03,
        seed: 91,
      });
      // Insulated snow goggles + knitted sherpa beanie
      const beanie = new THREE.Mesh(
        new THREE.SphereGeometry(0.158, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
        new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.9 })
      );
      beanie.position.set(0, -0.095, 0);
      const goggles = new THREE.Mesh(
        new THREE.BoxGeometry(0.21, 0.065, 0.075),
        new THREE.MeshStandardMaterial({
          color: 0xfacc15,
          emissive: 0xf59e0b,
          emissiveIntensity: 0.45,
          roughness: 0.16,
          metalness: 0.72,
        })
      );
      goggles.position.set(0, -0.105, 0.125);
      sherpa.slots.headwear.add(beanie, goggles);

      // Towering aluminum-framed expedition supply backpack + coiled rope + radio whip antenna
      const frame = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.74, 0.36), darkMetal);
      frame.position.set(0, 0.14, -0.26);
      const packCrate = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.62, 0.32), crateMat);
      packCrate.position.set(0, 0.16, -0.28);
      const canister = new THREE.Mesh(
        new THREE.CylinderGeometry(0.08, 0.08, 0.42, 10),
        new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.45 })
      );
      canister.position.set(0.22, 0.22, -0.32);
      const antenna = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 0.62, 6), chromeMat);
      antenna.position.set(-0.18, 0.68, -0.3);
      sherpa.slots.backProp.add(frame, packCrate, canister, antenna);

      // Trekking pole in right hand
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.012, 1.05, 8), chromeMat);
      pole.position.set(0, -0.28, 0.06);
      sherpa.slots.rightHandProp.add(pole);

      sherpa.root.rotation.y = Math.PI * 0.5; // faces +X direction of travel
      this.activeCourierNpcRig = sherpa;
      this.courierGroup.add(sherpa.root);
      return;
    }

    // C. Switzerland Hilltop Alpine Tracked Snow-Scooter / Utility Sled + Detailed Alpine Courier
    if (style === 'alpine_sled') {
      const sledRed = new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.36, metalness: 0.28 });
      const cowling = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.56, 0.78), sledRed);
      cowling.position.set(0.12, 0.54, 0);
      const noseHood = new THREE.Mesh(new THREE.BoxGeometry(0.56, 0.42, 0.7), sledRed);
      noseHood.position.set(0.95, 0.48, 0);
      noseHood.rotation.z = -0.22;
      const windshield = new THREE.Mesh(
        new THREE.BoxGeometry(0.08, 0.36, 0.62),
        new THREE.MeshStandardMaterial({ color: 0xbae6fd, roughness: 0.14, metalness: 0.65 })
      );
      windshield.position.set(0.68, 0.94, 0);
      windshield.rotation.z = 0.42;
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), headlightMat);
      lamp.position.set(1.22, 0.6, 0);

      // Twin curved front skis + rear caterpillar track
      [-0.36, 0.36].forEach((sz) => {
        const ski = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.055, 0.15), darkMetal);
        ski.position.set(0.76, 0.04, sz);
        const skiTip = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.055, 0.15), darkMetal);
        skiTip.position.set(1.32, 0.11, sz);
        skiTip.rotation.z = 0.48;
        this.courierGroup.add(ski, skiTip);
      });
      const track = new THREE.Mesh(new THREE.BoxGeometry(1.05, 0.24, 0.56), rubberMat);
      track.position.set(-0.42, 0.14, 0);

      // Rear timber milk-crate rack
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.48, 0.62), crateMat);
      crate.position.set(-0.56, 0.98, 0);
      this.courierGroup.add(cowling, noseHood, windshield, lamp, track, crate);

      // Detailed Alpine Courier Lukas (red parka + white pom-pom beanie)
      const rider = createArticulatedOutdoorNpc({
        shirtHex: 0x991b1b,
        pantsHex: 0x1e293b,
        skinHex: 0xf1ccb0,
        hairHex: 0x6b4423,
        seed: 84,
      });
      const beanie = new THREE.Mesh(
        new THREE.SphereGeometry(0.156, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.56),
        new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9 })
      );
      beanie.position.set(0, -0.095, 0);
      const pom = new THREE.Mesh(
        new THREE.SphereGeometry(0.045, 8, 6),
        new THREE.MeshStandardMaterial({ color: 0xb91c1c, roughness: 0.9 })
      );
      pom.position.set(0, 0.07, 0);
      rider.slots.headwear.add(beanie, pom);
      rider.root.position.set(0.16, 0.22, 0);
      rider.root.rotation.y = Math.PI * 0.5;
      this.activeCourierNpcRig = rider;
      this.courierGroup.add(rider.root);
      return;
    }

    // D. Eiffel Tower Parisian Porteur Cargo Bicycle + Detailed Beret Courier Henri
    if (style === 'parisian_bicycle') {
      const frameBlue = new THREE.MeshStandardMaterial({ color: 0x1d4ed8, roughness: 0.34, metalness: 0.55 });
      const wickerMat = new THREE.MeshStandardMaterial({ color: 0xc29252, roughness: 0.88 });
      const breadMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.62 });

      // Two slim bicycle wheels + curved chrome fenders
      [-0.64, 0.64].forEach((wx) => {
        const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.042, 8, 18), rubberMat);
        wheel.position.set(wx, 0.36, 0);
        const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.08, 8), chromeMat);
        hub.rotation.x = Math.PI / 2;
        hub.position.set(wx, 0.36, 0);
        this.courierWheels.push(wheel);
        this.courierGroup.add(wheel, hub);
      });

      // Step-through diamond steel frame + swept handlebars
      const downTube = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 1.08, 8), frameBlue);
      downTube.rotation.z = Math.PI * 0.42;
      downTube.position.set(0.05, 0.56, 0);
      const seatPost = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.72, 8), frameBlue);
      seatPost.position.set(-0.22, 0.68, 0);
      const fork = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, 0.78, 8), frameBlue);
      fork.position.set(0.56, 0.72, 0);
      fork.rotation.z = 0.16;
      const handlebar = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.018, 0.56, 8), chromeMat);
      handlebar.rotation.x = Math.PI / 2;
      handlebar.position.set(0.48, 1.08, 0);
      this.courierGroup.add(downTube, seatPost, fork, handlebar);

      // Front Porteur Wicker Supply Basket + French Baguettes & Pastry Box!
      const basket = new THREE.Mesh(new THREE.BoxGeometry(0.46, 0.3, 0.48), wickerMat);
      basket.position.set(0.76, 0.94, 0);
      const pastryBox = new THREE.Mesh(
        new THREE.BoxGeometry(0.32, 0.2, 0.34),
        new THREE.MeshStandardMaterial({ color: 0xfef3c7, roughness: 0.65 })
      );
      pastryBox.position.set(0.74, 1.15, 0);
      const baguette = new THREE.Mesh(new THREE.CapsuleGeometry(0.042, 0.36, 5, 8), breadMat);
      baguette.rotation.z = -0.35;
      baguette.position.set(0.84, 1.24, 0.14);
      this.courierGroup.add(basket, pastryBox, baguette);

      // Detailed Parisian Cyclist Henri (navy striped sweater + crimson scarf + French beret)
      const cyclist = createArticulatedOutdoorNpc({
        shirtHex: 0x1e3a8a,
        pantsHex: 0x334155,
        skinHex: 0xefd0b8,
        hairHex: 0x3f2718,
        seed: 71,
      });
      const beret = new THREE.Mesh(
        new THREE.CylinderGeometry(0.16, 0.12, 0.055, 14),
        new THREE.MeshStandardMaterial({ color: 0x1e1b4b, roughness: 0.88 })
      );
      beret.position.set(-0.02, -0.01, 0);
      beret.rotation.z = 0.22;
      cyclist.slots.headwear.add(beret);
      cyclist.root.position.set(-0.16, 0.22, 0);
      cyclist.root.rotation.y = Math.PI * 0.5;
      this.activeCourierNpcRig = cyclist;
      this.courierGroup.add(cyclist.root);
      return;
    }

    // E. Hilltop City Lights Café-Racer Motorcycle + Leather-Jacket Rider Kuya Dex (and other motorized couriers)
    const bodyColorMap: Record<string, number> = {
      ridge_moto: 0x0ea5e9,
      standard_scooter: 0xdc2626,
      local_trike: 0xf97316,
      kei_scooter: 0x334155,
      street_moto: 0x16a34a,
    };
    const bodyMat = new THREE.MeshStandardMaterial({
      color: bodyColorMap[style] ?? 0xdc2626,
      roughness: 0.3,
      metalness: 0.45,
    });

    const isCafeRacer = style === 'ridge_moto';
    const chassis = new THREE.Mesh(
      new THREE.BoxGeometry(isCafeRacer ? 1.52 : 1.38, isCafeRacer ? 0.36 : 0.44, 0.56),
      bodyMat
    );
    chassis.position.set(0, 0.54, 0);
    this.courierGroup.add(chassis);

    if (isCafeRacer) {
      // Sculpted café-racer fuel tank, twin chrome exhaust & glowing round LED headlight halo
      const tank = new THREE.Mesh(new THREE.CapsuleGeometry(0.16, 0.34, 6, 12), bodyMat);
      tank.rotation.z = Math.PI / 2;
      tank.position.set(0.32, 0.84, 0);
      const exhaust = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.92, 10), chromeMat);
      exhaust.rotation.z = Math.PI / 2;
      exhaust.position.set(-0.34, 0.34, 0.32);
      const headlight = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.09, 0.14, 14), headlightMat);
      headlight.rotation.z = Math.PI / 2;
      headlight.position.set(0.86, 0.86, 0);
      this.courierGroup.add(tank, exhaust, headlight);
    } else {
      const frontShield = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.68, 0.54), bodyMat);
      frontShield.position.set(0.56, 0.86, 0);
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.08, 10, 8), headlightMat);
      lamp.position.set(0.7, 0.92, 0);
      this.courierGroup.add(frontShield, lamp);
    }

    // Rear thermal delivery crate
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.46, 0.52), crateMat);
    crate.position.set(-0.52, 0.98, 0);
    this.courierGroup.add(crate);

    // Local Trike sidecar for Mayon Volcano
    if (style === 'local_trike') {
      const sidecar = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.52, 0.68), bodyMat);
      sidecar.position.set(0.05, 0.56, 0.72);
      const sideRoof = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.07, 0.76), chromeMat);
      sideRoof.position.set(0.05, 1.56, 0.72);
      this.courierGroup.add(sidecar, sideRoof);
    }

    // Wheels
    [-0.58, 0.62].forEach((wx) => {
      const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.28, 0.18, 14), rubberMat);
      wheel.rotation.x = Math.PI / 2;
      wheel.position.set(wx, 0.28, 0);
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.2, 10), chromeMat);
      rim.rotation.x = Math.PI / 2;
      rim.position.set(wx, 0.28, 0);
      this.courierWheels.push(wheel);
      this.courierGroup.add(wheel, rim);
    });

    // Detailed Articulated Rider NPC with visored helmet
    const rider = createArticulatedOutdoorNpc({
      shirtHex: isCafeRacer ? 0x18181b : bodyColorMap[style] ?? 0x334155,
      pantsHex: 0x1e293b,
      skinHex: 0xdba786,
      hairHex: 0x1c1917,
      collarNeonHex: isCafeRacer ? 0x38bdf8 : undefined,
      seed: 63,
    });
    const helmet = new THREE.Mesh(
      new THREE.SphereGeometry(0.175, 14, 12),
      new THREE.MeshStandardMaterial({
        color: isCafeRacer ? 0x0f172a : 0xf8fafc,
        roughness: 0.22,
        metalness: 0.45,
      })
    );
    helmet.position.set(0, -0.115, 0);
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 0.08, 0.12),
      new THREE.MeshStandardMaterial({
        color: isCafeRacer ? 0x38bdf8 : 0x0f172a,
        emissive: isCafeRacer ? 0x0284c7 : 0x000000,
        emissiveIntensity: isCafeRacer ? 0.55 : 0,
        roughness: 0.12,
        metalness: 0.82,
      })
    );
    visor.position.set(0, -0.105, 0.12);
    rider.slots.headwear.add(helmet, visor);
    rider.root.position.set(0.06, 0.24, 0);
    rider.root.rotation.y = Math.PI * 0.5;
    this.activeCourierNpcRig = rider;
    this.courierGroup.add(rider.root);
  }

  // =========================================================================
  // 11. PER-FRAME VISUAL & ANIMATION UPDATE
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

    // Toggle dedicated scenery market groups cleanly
    const isIndoorStoreScenery = theme.accessType === 'indoor_store';
    this.farDoorGroup.visible = isIndoorStoreScenery && !state.isInMarketInterior;
    this.indoorRoomGroup.visible = isIndoorStoreScenery && state.isInMarketInterior;
    this.mayonCornerGroup.visible = theme.accessType === 'corner_stall';
    this.favelaVanCurrentlyActive =
      theme.accessType === 'mobile_van' && Boolean(state.favelaVanPresent);
    this.favelaVanGroup.visible = this.favelaVanCurrentlyActive;

    // Live phone screen refresh (throttled by string key)
    this.redrawPhoneScreen(
      state.stockRatios,
      state.deliveryProgress !== null || state.awaitingCrateUnpack
    );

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
      this.indoorRoomGroup.visible ? 1.02 : this.favelaVanGroup.visible ? 1.0 : 0.975;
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

    // Supply Crate visibility + subtle breathing ring when waiting for unpack
    this.supplyCrateGroup.visible = state.awaitingCrateUnpack;
    if (state.awaitingCrateUnpack && this.cratePulseRing) {
      const pulse = 1 + Math.sin(elapsed * 3.0) * 0.07;
      this.cratePulseRing.scale.set(pulse, pulse, 1);
      if (this.crateLidGroup) {
        this.crateLidGroup.position.y = 0.52 + Math.sin(elapsed * 2.2) * 0.008;
      }
    }

    // Bespoke Delivery Courier arrival along the curb outside the cafe window
    const delivering = state.deliveryProgress !== null;
    this.courierGroup.visible = delivering;
    if (delivering && state.deliveryProgress !== null) {
      const t = Math.max(0, Math.min(1, state.deliveryProgress));
      const eased = 1 - Math.pow(1 - t, 3);
      const startX = -15.5;
      const stopX = -2.2;
      const x = THREE.MathUtils.lerp(startX, stopX, eased);
      const bob =
        theme.courierStyle === 'hover_drone'
          ? Math.sin(elapsed * 4.5) * 0.14
          : Math.sin(elapsed * 9.0) * 0.025 * (1 - t);
      this.courierGroup.position.set(x, 0.08 + bob, -10.5);
      this.courierGroup.rotation.y = 0;

      for (const w of this.courierWheels) {
        w.rotation.z -= dt * 8.5 * (1 - t * 0.85);
      }
      for (const r of this.courierRotors) {
        r.rotation.y += dt * 26;
      }
      if (this.activeCourierNpcRig) {
        updateArticulatedNpcPose(this.activeCourierNpcRig, dt, {
          mode:
            theme.courierStyle === 'expedition_runner'
              ? 'walk'
              : theme.courierStyle === 'parisian_bicycle'
              ? 'cycling'
              : 'idle_browse',
          elapsed,
          phase: 0.7,
          speed: 1.45 * (1 - t * 0.85),
          crankAngle: elapsed * 6.5,
        });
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
