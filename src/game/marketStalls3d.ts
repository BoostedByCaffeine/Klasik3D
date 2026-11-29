import * as THREE from 'three';
import type { SceneryId } from './sceneryData';
import {
  INVENTORY_CATEGORY_ORDER,
  InventoryCategoryId,
  MarketCourierStyle,
  getMarketTheme,
} from './marketInventory';

export interface MarketProps3DUpdateState {
  enabled: boolean;
  sceneryId: SceneryId;
  stockRatios: Record<InventoryCategoryId, number>;
  stockFullFlags: Record<InventoryCategoryId, boolean>;
  hasPendingDelivery: boolean;
  deliveryProgress: number; // 0..1 while courier approaches
  hasCrateAtDoor: boolean;
  elapsed: number;
}

/**
 * Procedural 3D Market & Inventory Rig:
 * - 9 scenery-themed Walk-Up Outdoor Market Stalls along the east near sidewalk (x = 7.65, z = -7.85)
 * - Counter Supplier Tablet at Station 2/3 border (clickable to open Online Supplier App)
 * - Entrance Supply Crate beside the glass storefront door (clickable to unpack delivered stock)
 * - Scenery-themed Delivery Courier that rides up during online supply orders
 */
export class MarketProps3DRig {
  public readonly rootGroup = new THREE.Group();
  public readonly stallGroup = new THREE.Group();
  public readonly supplierTabletGroup = new THREE.Group();
  public readonly supplyCrateGroup = new THREE.Group();
  public readonly courierGroup = new THREE.Group();

  private activeSceneryId: SceneryId | null = null;
  private activeCourierStyle: MarketCourierStyle | null = null;
  private stallClickableGroups = new Map<InventoryCategoryId, THREE.Group>();
  private stallItemBaseY = new Map<InventoryCategoryId, number>();
  private stallItemBounce = new Map<InventoryCategoryId, number>();
  private stallSignTexture: THREE.CanvasTexture | null = null;
  private tabletScreenTexture: THREE.CanvasTexture | null = null;
  private crateHaloMesh: THREE.Mesh | null = null;
  private tabletLedMat: THREE.MeshStandardMaterial | null = null;
  private courierHoverRotor: THREE.Group | null = null;
  private courierWheels: THREE.Mesh[] = [];

  constructor() {
    this.rootGroup.name = 'market_inventory_beta_rig';

    // 1. Outdoor Walk-Up Market Stall positioned cleanly in the open east sidewalk bay
    // Clear of the x=6.4 boulevard tree canopy (ends at x=7.35) and x=6.2/10.8 lampposts
    this.stallGroup.name = 'outdoor_market_stall';
    this.stallGroup.position.set(10.35, 0.08, -7.95);
    this.stallGroup.rotation.y = -Math.PI * 0.5; // local +Z front faces west (-X) toward the Market Stall vantage
    this.rootGroup.add(this.stallGroup);

    // 2. Counter Supplier Tablet mounted cleanly beside the POS / Orders bar (Station 2)
    this.supplierTabletGroup.name = 'counter_supplier_tablet';
    this.supplierTabletGroup.position.set(-1.38, 1.045, 0.42);
    this.supplierTabletGroup.rotation.y = 0.28;
    this.buildSupplierTablet();
    this.rootGroup.add(this.supplierTabletGroup);

    // 3. Entrance Supply Crate resting just inside/beside the front doorway visible from the bar
    this.supplyCrateGroup.name = 'entrance_supply_crate';
    this.supplyCrateGroup.position.set(-2.35, 0.08, -4.75);
    this.supplyCrateGroup.rotation.y = 0.24;
    this.buildSupplyCrate();
    this.supplyCrateGroup.visible = false;
    this.rootGroup.add(this.supplyCrateGroup);

    // 4. Scenery-themed Delivery Courier outside the cafe window
    this.courierGroup.name = 'market_delivery_courier';
    this.courierGroup.visible = false;
    this.rootGroup.add(this.courierGroup);

    this.rootGroup.visible = false;
  }

  public getSupplierTabletClickTargets(): THREE.Object3D[] {
    return this.supplierTabletGroup.visible ? [this.supplierTabletGroup] : [];
  }

  public getSupplyCrateClickTargets(): THREE.Object3D[] {
    return this.supplyCrateGroup.visible ? [this.supplyCrateGroup] : [];
  }

  public getStallPropClickTargets(): THREE.Object3D[] {
    if (!this.stallGroup.visible) return [];
    return Array.from(this.stallClickableGroups.values());
  }

  public pulseStallCategory(category: InventoryCategoryId): void {
    this.stallItemBounce.set(category, 1.0);
  }

  private buildSupplierTablet(): void {
    const standMat = new THREE.MeshStandardMaterial({
      color: 0x27272a,
      roughness: 0.35,
      metalness: 0.72,
    });
    const bodyMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.28,
      metalness: 0.65,
    });

    // Weighted aluminum pedestal base
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.14), standMat);
    base.position.set(0, 0.007, 0);
    base.userData.marketAction = 'open_supplier_app';
    this.supplierTabletGroup.add(base);

    // Angled riser neck
    const neck = new THREE.Mesh(new THREE.BoxGeometry(0.036, 0.11, 0.024), standMat);
    neck.position.set(0, 0.06, -0.025);
    neck.rotation.x = -0.24;
    neck.userData.marketAction = 'open_supplier_app';
    this.supplierTabletGroup.add(neck);

    // Tablet housing tilted comfortably toward the barista
    const tabletPivot = new THREE.Group();
    tabletPivot.position.set(0, 0.145, 0.004);
    tabletPivot.rotation.x = -0.46;

    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.165, 0.014), bodyMat);
    frame.userData.marketAction = 'open_supplier_app';
    tabletPivot.add(frame);

    // Crisp procedural screen texture (SRGBColorSpace)
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 176;
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.fillStyle = '#0c0d10';
      ctx.fillRect(0, 0, 256, 176);
      ctx.fillStyle = '#f59e0b';
      ctx.fillRect(14, 14, 72, 16);
      ctx.fillStyle = '#09090b';
      ctx.font = 'bold 11px sans-serif';
      ctx.fillText('SUPPLY BETA', 19, 26);
      ctx.fillStyle = '#f4f4f5';
      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('Supplier App', 14, 58);
      ctx.fillStyle = '#a1a1aa';
      ctx.font = '12px sans-serif';
      ctx.fillText('Tap for rush stock crates', 14, 80);

      // 5 clean stock indicator bars on the tablet screen
      const barColors = ['#d97706', '#e2e8f0', '#10b981', '#f59e0b', '#fb923c'];
      barColors.forEach((col, i) => {
        const y = 98 + i * 13;
        ctx.fillStyle = '#27272a';
        ctx.fillRect(14, y, 228, 7);
        ctx.fillStyle = col;
        ctx.fillRect(14, y, 160 + ((i * 19) % 52), 7);
      });
    }
    this.tabletScreenTexture = new THREE.CanvasTexture(canvas);
    this.tabletScreenTexture.colorSpace = THREE.SRGBColorSpace;

    const screenMat = new THREE.MeshStandardMaterial({
      map: this.tabletScreenTexture,
      emissive: 0xffffff,
      emissiveMap: this.tabletScreenTexture,
      emissiveIntensity: 0.42,
      roughness: 0.18,
      metalness: 0.08,
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.218, 0.144), screenMat);
    screen.position.set(0, 0, 0.008);
    screen.userData.marketAction = 'open_supplier_app';
    tabletPivot.add(screen);

    this.tabletLedMat = new THREE.MeshStandardMaterial({
      color: 0x34d399,
      emissive: 0x34d399,
      emissiveIntensity: 0.65,
      roughness: 0.25,
    });
    const led = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.006, 0.004), this.tabletLedMat);
    led.position.set(0.075, 0.074, 0.008);
    tabletPivot.add(led);

    this.supplierTabletGroup.add(tabletPivot);
  }

  private buildSupplyCrate(): void {
    const woodMat = new THREE.MeshStandardMaterial({
      color: 0xb08252,
      roughness: 0.82,
      metalness: 0.04,
    });
    const slatMat = new THREE.MeshStandardMaterial({
      color: 0x94683b,
      roughness: 0.85,
      metalness: 0.04,
    });
    const bracketMat = new THREE.MeshStandardMaterial({
      color: 0x3f3f46,
      roughness: 0.42,
      metalness: 0.72,
    });
    const labelMat = new THREE.MeshStandardMaterial({
      color: 0xfef3c7,
      roughness: 0.75,
      metalness: 0.02,
    });

    // Core crate box (grounded at y = 0)
    const core = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.46, 0.48), woodMat);
    core.position.set(0, 0.23, 0);
    core.castShadow = true;
    core.receiveShadow = true;
    core.userData.marketAction = 'unpack_supply_crate';
    this.supplyCrateGroup.add(core);

    // Reinforced wooden slats on top & sides
    for (const yOff of [0.09, 0.23, 0.37]) {
      const frontSlat = new THREE.Mesh(new THREE.BoxGeometry(0.65, 0.06, 0.024), slatMat);
      frontSlat.position.set(0, yOff, 0.242);
      frontSlat.userData.marketAction = 'unpack_supply_crate';
      this.supplyCrateGroup.add(frontSlat);

      const backSlat = frontSlat.clone();
      backSlat.position.z = -0.242;
      backSlat.userData.marketAction = 'unpack_supply_crate';
      this.supplyCrateGroup.add(backSlat);
    }

    // 4 Corner steel brackets
    for (const sx of [-0.305, 0.305]) {
      for (const sz of [-0.235, 0.235]) {
        const post = new THREE.Mesh(new THREE.BoxGeometry(0.045, 0.47, 0.045), bracketMat);
        post.position.set(sx, 0.235, sz);
        post.userData.marketAction = 'unpack_supply_crate';
        this.supplyCrateGroup.add(post);
      }
    }

    // Top kraft shipping manifest sticker
    const sticker = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.008, 0.16), labelMat);
    sticker.position.set(0.06, 0.464, 0.04);
    sticker.rotation.y = -0.08;
    sticker.userData.marketAction = 'unpack_supply_crate';
    this.supplyCrateGroup.add(sticker);

    // Subtle ground selection ring around crate (static warm amber highlight)
    const ringGeo = new THREE.RingGeometry(0.42, 0.5, 28);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0xf59e0b,
      transparent: true,
      opacity: 0.72,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.crateHaloMesh = new THREE.Mesh(ringGeo, ringMat);
    this.crateHaloMesh.rotation.x = -Math.PI * 0.5;
    this.crateHaloMesh.position.set(0, 0.015, 0);
    this.supplyCrateGroup.add(this.crateHaloMesh);
  }

  private clearGroup(group: THREE.Group): void {
    while (group.children.length > 0) {
      const child = group.children[0];
      group.remove(child);
    }
  }

  private rebuildMarketStall(sceneryId: SceneryId): void {
    this.clearGroup(this.stallGroup);
    this.stallClickableGroups.clear();
    this.stallItemBaseY.clear();
    if (this.stallSignTexture) {
      this.stallSignTexture.dispose();
      this.stallSignTexture = null;
    }

    const theme = getMarketTheme(sceneryId);
    const isCyber = sceneryId === 'cyberpunk_neon';
    const isSnowy = sceneryId === 'switzerland_hilltop' || sceneryId === 'mt_everest';
    const isEverest = sceneryId === 'mt_everest';
    const isJapan = sceneryId === 'japanese_tranquility';
    const isParis = sceneryId === 'eiffel_tower';

    const frameMat = new THREE.MeshStandardMaterial({
      color: theme.frameWoodHex,
      roughness: isCyber ? 0.25 : 0.78,
      metalness: isCyber ? 0.78 : 0.06,
    });
    const counterTopMat = new THREE.MeshStandardMaterial({
      color: isCyber ? 0x1e293b : isSnowy ? 0xd6cfc7 : 0xdcb98a,
      roughness: isCyber ? 0.3 : 0.65,
      metalness: isCyber ? 0.6 : 0.05,
    });
    const primaryCanopyMat = new THREE.MeshStandardMaterial({
      color: theme.canopyPrimaryHex,
      roughness: isCyber ? 0.2 : 0.76,
      metalness: isCyber ? 0.55 : 0.04,
      emissive: isCyber ? theme.canopySecondaryHex : 0x000000,
      emissiveIntensity: isCyber ? 0.28 : 0,
    });
    const secondaryCanopyMat = new THREE.MeshStandardMaterial({
      color: theme.canopySecondaryHex,
      roughness: isCyber ? 0.18 : 0.74,
      metalness: isCyber ? 0.45 : 0.04,
      emissive: isCyber ? theme.canopySecondaryHex : 0x000000,
      emissiveIntensity: isCyber ? 0.45 : 0,
    });

    // 1. Grounded Stall Plinth & Counter Base (width 2.9m along local X, depth 1.05m along local Z)
    const counterBody = new THREE.Mesh(new THREE.BoxGeometry(2.85, 0.9, 0.96), frameMat);
    counterBody.position.set(0, 0.45, 0);
    counterBody.castShadow = true;
    counterBody.receiveShadow = true;
    this.stallGroup.add(counterBody);

    // Front decorative trim panel
    const apron = new THREE.Mesh(new THREE.BoxGeometry(2.64, 0.64, 0.04), primaryCanopyMat);
    apron.position.set(0, 0.44, 0.49);
    this.stallGroup.add(apron);

    // Tabletop display shelf at y = 0.94
    const tabletop = new THREE.Mesh(new THREE.BoxGeometry(2.98, 0.08, 1.12), counterTopMat);
    tabletop.position.set(0, 0.94, 0.02);
    tabletop.castShadow = true;
    tabletop.receiveShadow = true;
    this.stallGroup.add(tabletop);

    // 4 Corner Support Posts
    const postGeo = new THREE.BoxGeometry(0.09, 2.38, 0.09);
    for (const px of [-1.36, 1.36]) {
      for (const pz of [-0.42, 0.42]) {
        const post = new THREE.Mesh(postGeo, frameMat);
        post.position.set(px, 1.19, pz);
        post.castShadow = true;
        this.stallGroup.add(post);
      }
    }

    // 2. Scenery-Specific Canopy / Roof Silhouette
    if (isEverest) {
      // Base-Camp arched expedition tent canopy + radio antenna
      const tentRoof = new THREE.Mesh(
        new THREE.CylinderGeometry(0.95, 1.08, 3.05, 6, 1, false, 0, Math.PI),
        primaryCanopyMat
      );
      tentRoof.rotation.z = Math.PI * 0.5;
      tentRoof.rotation.y = Math.PI * 0.5;
      tentRoof.position.set(0, 2.15, 0);
      this.stallGroup.add(tentRoof);

      const antenna = new THREE.Mesh(
        new THREE.CylinderGeometry(0.015, 0.02, 1.15, 8),
        new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.8, roughness: 0.25 })
      );
      antenna.position.set(1.25, 2.85, -0.35);
      this.stallGroup.add(antenna);
    } else {
      // Striped market awning (6 alternating ribs) for Parisian, Palengke, Bodega, Feira, Konbini, Alpine, Synth-Kiosk
      const stripeCount = 6;
      const stripeW = 3.12 / stripeCount;
      for (let i = 0; i < stripeCount; i++) {
        const stripe = new THREE.Mesh(
          new THREE.BoxGeometry(stripeW - 0.01, 0.09, 1.48),
          i % 2 === 0 ? primaryCanopyMat : secondaryCanopyMat
        );
        stripe.position.set(-1.56 + stripeW * (i + 0.5), 2.4, 0.14);
        stripe.rotation.x = 0.22;
        stripe.castShadow = true;
        this.stallGroup.add(stripe);
      }

      // Snow cap for Alpine Dairy Chalet
      if (isSnowy) {
        const snowCap = new THREE.Mesh(
          new THREE.BoxGeometry(3.16, 0.07, 1.44),
          new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.9, metalness: 0.02 })
        );
        snowCap.position.set(0, 2.46, 0.12);
        snowCap.rotation.x = 0.22;
        this.stallGroup.add(snowCap);
      }

      // Warm hanging paper lanterns for Shotengai / Mayon Palengke
      if (isJapan || sceneryId === 'mayon_volcano') {
        const lanternMat = new THREE.MeshStandardMaterial({
          color: isJapan ? 0xfda4af : 0xfde047,
          emissive: isJapan ? 0xfb7185 : 0xf59e0b,
          emissiveIntensity: 0.85,
          roughness: 0.4,
        });
        for (const lx of [-1.0, 0, 1.0]) {
          const lantern = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), lanternMat);
          lantern.scale.set(0.95, 1.25, 0.95);
          lantern.position.set(lx, 2.12, 0.68);
          this.stallGroup.add(lantern);
        }
      }

      // Parisian brass cart wheels on Eiffel Tower Patisserie Cart
      if (isParis) {
        const wheelMat = new THREE.MeshStandardMaterial({
          color: 0x3b2a1a,
          roughness: 0.55,
          metalness: 0.35,
        });
        for (const wx of [-1.15, 1.15]) {
          const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.32, 0.038, 8, 18), wheelMat);
          wheel.position.set(wx, 0.34, 0.52);
          this.stallGroup.add(wheel);
        }
      }
    }

    // 3. Crisp Canvas Signboard mounted across the canopy fascia
    const signCanvas = document.createElement('canvas');
    signCanvas.width = 512;
    signCanvas.height = 112;
    const sctx = signCanvas.getContext('2d');
    if (sctx) {
      sctx.fillStyle = isCyber ? '#090d16' : '#181412';
      sctx.fillRect(0, 0, 512, 112);
      sctx.strokeStyle = theme.accentHex;
      sctx.lineWidth = 4;
      sctx.strokeRect(6, 6, 500, 100);
      sctx.fillStyle = '#fafaf9';
      sctx.font = 'bold 34px sans-serif';
      sctx.textAlign = 'center';
      sctx.fillText(theme.stallName.toUpperCase(), 256, 52);
      sctx.fillStyle = theme.accentHex;
      sctx.font = 'bold 18px sans-serif';
      sctx.fillText(theme.vendorSubtitle, 256, 86);
    }
    this.stallSignTexture = new THREE.CanvasTexture(signCanvas);
    this.stallSignTexture.colorSpace = THREE.SRGBColorSpace;
    const signMat = new THREE.MeshStandardMaterial({
      map: this.stallSignTexture,
      emissive: isCyber ? 0xffffff : 0x3f2e1d,
      emissiveMap: this.stallSignTexture,
      emissiveIntensity: isCyber ? 0.65 : 0.2,
      roughness: 0.4,
    });
    const signboard = new THREE.Mesh(new THREE.BoxGeometry(2.55, 0.44, 0.06), signMat);
    signboard.position.set(0, 2.74, 0.46);
    this.stallGroup.add(signboard);

    // 4. Five Tactile Clickable 3D Display Props across the Tabletop (left to right)
    const slotXs: Record<InventoryCategoryId, number> = {
      beans: -1.12,
      milk: -0.56,
      syrup: 0.0,
      cups: 0.56,
      pastries: 1.12,
    };

    for (const cat of INVENTORY_CATEGORY_ORDER) {
      const propGroup = this.buildStallCategoryProp(cat);
      propGroup.position.set(slotXs[cat], 0.98, 0.14);
      propGroup.traverse((obj) => {
        obj.userData.marketCategory = cat;
      });
      this.stallGroup.add(propGroup);
      this.stallClickableGroups.set(cat, propGroup);
      this.stallItemBaseY.set(cat, 0.98);
    }
  }

  private buildStallCategoryProp(category: InventoryCategoryId): THREE.Group {
    const g = new THREE.Group();
    g.name = `stall_prop_${category}`;

    // Invisible forgiving tap hitbox so mobile/mouse clicks always register smoothly
    const hitBox = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.52, 0.52),
      new THREE.MeshBasicMaterial({ visible: false })
    );
    hitBox.position.set(0, 0.22, 0);
    g.add(hitBox);

    if (category === 'beans') {
      // Burlap roast bean sack + open scoop top
      const sackMat = new THREE.MeshStandardMaterial({ color: 0xb68d5c, roughness: 0.92 });
      const beansMat = new THREE.MeshStandardMaterial({ color: 0x3e2212, roughness: 0.55 });
      const sack = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.19, 0.34, 10), sackMat);
      sack.position.set(-0.04, 0.17, 0);
      g.add(sack);
      const beansTop = new THREE.Mesh(new THREE.SphereGeometry(0.13, 10, 8), beansMat);
      beansTop.scale.set(1, 0.42, 1);
      beansTop.position.set(-0.04, 0.33, 0);
      g.add(beansTop);
      const smallBag = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.12), new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.72 }));
      smallBag.position.set(0.13, 0.12, 0.08);
      smallBag.rotation.y = -0.35;
      g.add(smallBag);
    } else if (category === 'milk') {
      // Chilled dairy crate + 4 fresh milk cartons
      const crateMat = new THREE.MeshStandardMaterial({ color: 0x3b82f6, roughness: 0.55 });
      const cartonMat = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.35 });
      const capMat = new THREE.MeshStandardMaterial({ color: 0x2563eb, roughness: 0.4 });
      const crate = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.14, 0.32), crateMat);
      crate.position.set(0, 0.07, 0);
      g.add(crate);
      for (const [cx, cz] of [
        [-0.09, -0.07],
        [0.09, -0.07],
        [-0.09, 0.07],
        [0.09, 0.07],
      ]) {
        const carton = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.26, 0.11), cartonMat);
        carton.position.set(cx, 0.21, cz);
        g.add(carton);
        const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.03, 8), capMat);
        cap.position.set(cx, 0.355, cz);
        g.add(cap);
      }
    } else if (category === 'syrup') {
      // Wooden syrup & matcha caddy with 3 glass bottles + emerald matcha tin
      const tray = new THREE.Mesh(
        new THREE.BoxGeometry(0.4, 0.06, 0.28),
        new THREE.MeshStandardMaterial({ color: 0x6b4423, roughness: 0.78 })
      );
      tray.position.set(0, 0.03, 0);
      g.add(tray);
      const colors = [0xd97706, 0xf59e0b, 0x10b981];
      colors.forEach((hex, idx) => {
        const mat = new THREE.MeshStandardMaterial({
          color: hex,
          roughness: 0.2,
          metalness: 0.12,
        });
        const bottle = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.048, 0.28, 10), mat);
        bottle.position.set(-0.11 + idx * 0.11, 0.19, -0.02);
        g.add(bottle);
        const neck = new THREE.Mesh(
          new THREE.CylinderGeometry(0.018, 0.022, 0.08, 8),
          new THREE.MeshStandardMaterial({ color: 0xe4e4e7, metalness: 0.65, roughness: 0.25 })
        );
        neck.position.set(-0.11 + idx * 0.11, 0.36, -0.02);
        g.add(neck);
      });
    } else if (category === 'cups') {
      // Twin stacked kraft cup sleeves + black lid stack
      const cupMat = new THREE.MeshStandardMaterial({ color: 0xd6b083, roughness: 0.72 });
      const lidMat = new THREE.MeshStandardMaterial({ color: 0x18181b, roughness: 0.45 });
      for (const sx of [-0.09, 0.08]) {
        const stack = new THREE.Mesh(new THREE.CylinderGeometry(0.072, 0.056, 0.34, 12), cupMat);
        stack.position.set(sx, 0.17, -0.02);
        g.add(stack);
      }
      const lids = new THREE.Mesh(new THREE.CylinderGeometry(0.078, 0.078, 0.12, 12), lidMat);
      lids.position.set(0.01, 0.06, 0.12);
      g.add(lids);
    } else {
      // Bakery wicker basket with golden croissants & pink Daisy donuts
      const basket = new THREE.Mesh(
        new THREE.BoxGeometry(0.42, 0.1, 0.32),
        new THREE.MeshStandardMaterial({ color: 0xa16207, roughness: 0.88 })
      );
      basket.position.set(0, 0.05, 0);
      g.add(basket);
      const croissantMat = new THREE.MeshStandardMaterial({ color: 0xd97706, roughness: 0.6 });
      const icingMat = new THREE.MeshStandardMaterial({ color: 0xf472b6, roughness: 0.32 });
      for (const ox of [-0.1, 0.08]) {
        const donut = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.026, 8, 14), icingMat);
        donut.rotation.x = Math.PI * 0.44;
        donut.position.set(ox, 0.13, 0.06);
        g.add(donut);
      }
      const croissant = new THREE.Mesh(new THREE.CapsuleGeometry(0.045, 0.12, 6, 10), croissantMat);
      croissant.rotation.z = Math.PI * 0.5;
      croissant.position.set(0, 0.14, -0.06);
      g.add(croissant);
    }

    return g;
  }

  private rebuildCourier(style: MarketCourierStyle, accentHex: string): void {
    this.clearGroup(this.courierGroup);
    this.courierHoverRotor = null;
    this.courierWheels = [];

    const accentMat = new THREE.MeshStandardMaterial({
      color: new THREE.Color(accentHex),
      roughness: 0.35,
      metalness: 0.35,
    });
    const darkMat = new THREE.MeshStandardMaterial({
      color: 0x18181b,
      roughness: 0.55,
      metalness: 0.35,
    });
    const crateMat = new THREE.MeshStandardMaterial({
      color: 0xc2955e,
      roughness: 0.82,
    });

    if (style === 'hover_drone') {
      // Autonomous Cyberpunk Hover-Drone carrying a glowing supply pod
      const hull = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.24, 0.62), darkMat);
      hull.position.set(0, 1.55, 0);
      this.courierGroup.add(hull);

      const trim = new THREE.Mesh(
        new THREE.BoxGeometry(0.9, 0.06, 0.66),
        new THREE.MeshStandardMaterial({
          color: 0x22d3ee,
          emissive: 0x22d3ee,
          emissiveIntensity: 0.85,
          roughness: 0.2,
        })
      );
      trim.position.set(0, 1.56, 0);
      this.courierGroup.add(trim);

      const pod = new THREE.Mesh(new THREE.BoxGeometry(0.54, 0.38, 0.42), crateMat);
      pod.position.set(0, 1.2, 0);
      this.courierGroup.add(pod);

      this.courierHoverRotor = new THREE.Group();
      this.courierHoverRotor.position.set(0, 1.72, 0);
      for (const [rx, rz] of [
        [-0.48, -0.34],
        [0.48, -0.34],
        [-0.48, 0.34],
        [0.48, 0.34],
      ]) {
        const ring = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.025, 6, 14), accentMat);
        ring.rotation.x = Math.PI * 0.5;
        ring.position.set(rx, 0, rz);
        this.courierHoverRotor.add(ring);
      }
      this.courierGroup.add(this.courierHoverRotor);
      return;
    }

    if (style === 'alpine_sled') {
      // Snow-geared courier sled
      const skiMat = new THREE.MeshStandardMaterial({ color: 0x94a3b8, metalness: 0.72, roughness: 0.25 });
      for (const sz of [-0.28, 0.28]) {
        const ski = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.05, 0.1), skiMat);
        ski.position.set(0, 0.05, sz);
        this.courierGroup.add(ski);
      }
      const bed = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.26, 0.68), accentMat);
      bed.position.set(0, 0.24, 0);
      this.courierGroup.add(bed);
      const box = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.44, 0.5), crateMat);
      box.position.set(-0.18, 0.58, 0);
      this.courierGroup.add(box);
      return;
    }

    if (style === 'expedition_runner') {
      // High-altitude Everest supply runner with orange parka & supply pack
      const parka = new THREE.Mesh(new THREE.CapsuleGeometry(0.24, 0.52, 6, 10), accentMat);
      parka.position.set(0, 0.92, 0);
      this.courierGroup.add(parka);
      const head = new THREE.Mesh(
        new THREE.SphereGeometry(0.18, 10, 8),
        new THREE.MeshStandardMaterial({ color: 0xf1f5f9, roughness: 0.6 })
      );
      head.position.set(0, 1.46, 0);
      this.courierGroup.add(head);
      const pack = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.56, 0.46), crateMat);
      pack.position.set(-0.28, 1.04, 0);
      this.courierGroup.add(pack);
      return;
    }

    // Wheeled scooter / trike / bicycle / street moto courier
    const isBicycle = style === 'parisian_bicycle';
    const isTrike = style === 'local_trike';
    const bodyLen = isBicycle ? 1.25 : 1.42;
    const bodyHeight = isBicycle ? 0.16 : 0.34;
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(bodyLen, bodyHeight, isTrike ? 0.72 : 0.44),
      accentMat
    );
    body.position.set(0, 0.52, 0);
    this.courierGroup.add(body);

    const wheelRadius = isBicycle ? 0.32 : 0.24;
    for (const wx of [-0.52, 0.52]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(wheelRadius, wheelRadius, 0.12, 12),
        darkMat
      );
      wheel.rotation.x = Math.PI * 0.5;
      wheel.position.set(wx, wheelRadius, 0);
      this.courierGroup.add(wheel);
      this.courierWheels.push(wheel);
    }

    // Rider silhouette + rear supply crate / front Parisian wicker basket
    const rider = new THREE.Mesh(new THREE.CapsuleGeometry(0.18, 0.44, 6, 8), darkMat);
    rider.position.set(0.08, 1.05, 0);
    this.courierGroup.add(rider);
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), accentMat);
    helmet.position.set(0.12, 1.48, 0);
    this.courierGroup.add(helmet);

    const cargo = new THREE.Mesh(
      new THREE.BoxGeometry(0.48, 0.38, 0.44),
      isBicycle
        ? new THREE.MeshStandardMaterial({ color: 0xd4a373, roughness: 0.9 })
        : crateMat
    );
    cargo.position.set(isBicycle ? 0.52 : -0.46, 0.88, 0);
    this.courierGroup.add(cargo);
  }

  public sync(state: MarketProps3DUpdateState, dt: number): void {
    this.rootGroup.visible = state.enabled;
    if (!state.enabled) {
      this.courierGroup.visible = false;
      this.supplyCrateGroup.visible = false;
      return;
    }

    // Swap stall geometry & courier mesh whenever active scenery changes
    const theme = getMarketTheme(state.sceneryId);
    if (this.activeSceneryId !== state.sceneryId) {
      this.activeSceneryId = state.sceneryId;
      this.rebuildMarketStall(state.sceneryId);
    }
    if (this.activeCourierStyle !== theme.courierStyle) {
      this.activeCourierStyle = theme.courierStyle;
      this.rebuildCourier(theme.courierStyle, theme.accentHex);
    }

    this.stallGroup.visible = true;
    this.supplierTabletGroup.visible = true;
    this.supplyCrateGroup.visible = state.hasCrateAtDoor;

    // Tablet status LED turns warm amber when any category is low (<20%), emerald otherwise
    if (this.tabletLedMat) {
      const anyLow = INVENTORY_CATEGORY_ORDER.some((cat) => state.stockRatios[cat] < 0.2);
      const ledColor = state.hasCrateAtDoor ? 0xfbbf24 : anyLow ? 0xf97316 : 0x34d399;
      this.tabletLedMat.color.setHex(ledColor);
      this.tabletLedMat.emissive.setHex(ledColor);
    }

    // Dim stall items that are Stock Full (>= 80%) and play spring tap bounce when clicked
    for (const cat of INVENTORY_CATEGORY_ORDER) {
      const group = this.stallClickableGroups.get(cat);
      if (!group) continue;
      const isFull = Boolean(state.stockFullFlags[cat]);
      const baseY = this.stallItemBaseY.get(cat) ?? 0.98;
      let bounce = this.stallItemBounce.get(cat) ?? 0;
      if (bounce > 0) {
        bounce = Math.max(0, bounce - dt * 4.5);
        this.stallItemBounce.set(cat, bounce);
      }
      group.position.y = baseY + Math.sin(bounce * Math.PI) * 0.085;
      const targetScale = isFull ? 0.88 : 1.0 + Math.sin(bounce * Math.PI) * 0.09;
      group.scale.setScalar(targetScale);
    }

    // Courier glides smoothly from the street corner to outside the front window during delivery
    if (state.hasPendingDelivery) {
      this.courierGroup.visible = true;
      const p = Math.max(0, Math.min(1, state.deliveryProgress));
      // Smooth ease-out approach from x = -22 to x = -1.6 (right outside cafe entrance window)
      const eased = 1 - Math.pow(1 - p, 2.4);
      const courierX = -22 + eased * 20.4;
      this.courierGroup.position.set(
        courierX,
        theme.courierStyle === 'hover_drone' ? 0.08 + Math.sin(state.elapsed * 5) * 0.08 : 0.08,
        -8.95
      );
      this.courierGroup.rotation.y = 0; // moving +X
      for (const w of this.courierWheels) {
        w.rotation.z -= dt * 10 * (1 - p * 0.7);
      }
      if (this.courierHoverRotor) {
        this.courierHoverRotor.rotation.y += dt * 14;
      }
    } else {
      this.courierGroup.visible = false;
    }

    // Gentle hover rotation on crate halo ring (no strobe/pulse)
    if (this.crateHaloMesh && this.supplyCrateGroup.visible) {
      this.crateHaloMesh.rotation.z = state.elapsed * 0.6;
    }
  }
}
