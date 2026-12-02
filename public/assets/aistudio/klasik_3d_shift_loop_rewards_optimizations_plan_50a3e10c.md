# Klasik 3D — Shift Loop Overhaul, 7-Day Welcome Rewards & Polish Master Plan

This master implementation plan unifies the **Virtual Shift Loop (9:00 AM–5:00 PM)**, **Rescaled Market Inventory (10–20)**, **7-Day Welcome Check-In Track**, and **7 Targeted Gameplay, 3D World, and Animation Fixes** into a single cohesive release for `boostedbycaffeine/klasik3d`.

---

## 1. Virtual Shift Loop (9:00 AM–5:00 PM) & Dynamic Weather

### Dual-Clock Separation
Decouple active gameplay sessions from real-world retention so HUD labels and save timers never conflict.

| Loop | HUD Label | Clock Type | Duration / Cycle | Reset Condition |
| :--- | :--- | :--- | :--- | :--- |
| **Active Gameplay** | `Shift Goal (0/10)` | Virtual workday (`9:00 AM – 5:00 PM`) | **5m 20s (320s)** or **6m 00s (360s)** | Player clicks **Start Next Shift** |
| **Retention** | `Daily Check-In (24h)` | Real-world timestamp (untouched) | **24 hours** | Real-world calendar / 24h cooldown |

### Shift Clock, Pause Gating & State Machine
* **Tick Rate:** At **320s** total shift length, 1 virtual hour = **40 real seconds**, updating the HUD clock every **15 virtual minutes** (10 real seconds). At **360s**, 1 virtual hour = **45 real seconds**.
* **Pause Gating:** Freeze `shiftElapsedSec` whenever any full-screen overlay or station modal is open (`BizUpgradesModal.tsx`, `SupplierAppModal.tsx`, `CustomizeModal.tsx`, `RecipeMenuModal.tsx`, `CatStationOverlay.tsx`, `WalkupMarketBar.tsx`, `UnifiedAudioModal.tsx`, or the Quota/Summary modals).
* **Active Phase (`9:00 AM – 4:59 PM`):** Standard customer spawning, patience timers, and `Shift Goal (0/10)` tracking.
* **Early Quota Reached (`orders === 10` before `5:00 PM`):**
  * Pause the virtual clock and active customer patience meters, then display the **Shift Goal Complete** prompt with two choices:
    1. **Start Next Shift:** Awards the Shift Complete Bonus immediately, displays the Shift Summary, and resets the clock to `9:00 AM`.
    2. **Keep Playing Current Shift:** Dismisses the prompt and resumes the clock naturally toward `5:00 PM`. Additional orders (11+) award normal drink revenue and tips (no duplicate Quota Bonus).
* **Soft Close (`5:00 PM`):**
  * Clamp the virtual clock at `5:00 PM` and toggle the shop state to **Closing**.
  * Halt *new* customer spawns while allowing the player to finish serving any patrons already inside or in queue.
  * Once the last patron exits, trigger the **Shift Summary** modal showing orders served, revenue, tips, and **Shift Complete Bonus** (awarded if `orders >= 10`; omitted with a cozy *"Close one! Try again next shift"* message if `< 10`), followed by **Start Next Shift**.

### Auto Time-of-Day Lighting & Dynamic Weather
* **Normalized Sky Arc (`t = 0.0 → 1.0`):** Map `9:00 AM` (`0.0`) → `12:00 PM` (`0.375`) → `3:00 PM` (`0.75`) → `5:00 PM` (`1.0`) in `src/game/scene3d.ts` to continuously interpolate directional sun elevation, sky gradient, shadow warmth, and interior café warm-lamp intensity (turning interior fixtures on softly around `t >= 0.72`).
* **Per-Shift Dynamic Weather Roll:** On every shift start (`9:00 AM`), roll a weather profile respecting scenery weather rules (e.g., snow allowed on Eiffel Tower & Switzerland sceneries):
  * **Clear & Sunny:** Default baseline.
  * **Partly Cloudy / Breezy:** Increased cloud drift, softer shadows.
  * **Passing Afternoon Shower:** Starts clear, cross-fades rain particles and `rainsfx_e32cb49b.wav` between `t = 0.45` and `t = 0.80`, then clears for Golden Hour.
  * **Cozy Rainy Shift:** Steady light rain and moody reflections from `9:00 AM` to `5:00 PM`.
* **Manual Override Option:** Add a subtle **Lock Custom Vibe** toggle in `CustomizeModal.tsx` so players who explicitly pick Night Mode or a fixed weather preset keep their visual mood while the virtual shift clock continues running on the HUD.

### Core State Interface
```ts
export type ShiftPhase = 'active' | 'quota_prompt' | 'closing' | 'summary';
export type ShiftWeatherProfile = 'clear' | 'overcast' | 'afternoon_shower' | 'rainy' | 'snowy';

export interface VirtualShiftState {
  shiftNumber: number;
  elapsedSec: number;
  durationSec: number; // 320 (5m20s) or 360 (6m00s)
  phase: ShiftPhase;
  ordersCompleted: number;
  quotaTarget: number; // 10
  quotaPromptShown: boolean;
  quotaBonusClaimed: boolean;
  weatherProfile: ShiftWeatherProfile;
  lockCustomVibe: boolean;
}
```

---

## 2. Economy, Rescaled Inventory (10–20) & 7-Day Welcome Rewards

### Shift Bonus & Rescaled Inventory (`src/game/marketInventory.ts`)
* **Modest Shift Complete Bonus:** Award a flat bonus once per shift upon hitting 10 orders (tuned to ~2–3 standard drinks, scaling gently with café rank/upgrades) so multi-shift play feels rewarding without invalidating mid-game prices in `BizUpgradesModal.tsx`.
* **Continuous Cross-Shift Stock:** Inventory carries seamlessly across shifts with no forced reset between `5:00 PM` and the next `9:00 AM`.
* **Storage Capacity Rebalance (10 Min → 20 Max):**

| Storage Tier | Max Capacity / Category | Low-Stock Alert Threshold | Estimated Restock Cadence |
| :--- | :--- | :--- | :--- |
| **Base (Lv. 0)** | **10** | ≤ 3 units | ~1 shift |
| **Tier 1 (Lv. 1)** | **12** | ≤ 3 units | ~1.2 shifts |
| **Tier 2 (Lv. 2)** | **15** | ≤ 4 units | ~1.5 shifts |
| **Tier 3 (Lv. 3)** | **18** | ≤ 4 units | ~1.8 shifts |
| **Max (Lv. 4)** | **20** | ≤ 5 units | ~2+ shifts |

* **Safe Save Migration:** If an existing player's saved stock exceeds their new rescaled cap, preserve their current units and only clamp *new purchases* until stock naturally drains below the cap.

### 7-Day New Player Welcome Track → 24h Daily Check-In
* **Track Handoff:** Replaces Days 1–7 for both new players and existing saves (one-time grandfathering via `welcomeTrackCompleted: false`). After Day 7 is claimed, the next 24-hour check-in transitions automatically into the untouched repeating 24-hour Daily Check-In loop.
* **Forgiving Progression:** Cumulative check-ins—missing a real-world day never resets progress.
* **Duplicate Protection:** If a returning player already owns the Day 3, Day 5, or Day 7 unlock, automatically convert that reward into an equivalent Cash + Restock Voucher bundle.

| Day | Reward | Integration Target |
| :--- | :--- | :--- |
| **Day 1** | **Starter Cash Boost** | Immediate currency grant in `rules.ts` |
| **Day 2** | **Free Full Market Restock Voucher** (cash fallback if Market Beta is disabled) | `marketInventory.ts` / `SupplierAppModal.tsx` |
| **Day 3** | **Exclusive Welcome Cat Accessory** | `catCosmeticsData.ts` |
| **Day 4** | **Cash + 2-Shift Booster** (+50% Tips or +25% Customer Patience for next 2 shifts) | `rules.ts` (`activeShiftBoosters`) |
| **Day 5** | **Free Cafe Interior Decor Unlock** | `interiorDecorThemes3d.ts` / `CustomizeModal.tsx` |
| **Day 6** | **Mid-Tier Cash + Free Market Restock Voucher** | `rules.ts` + `marketInventory.ts` |
| **Day 7** | **Grand Prize:** Exclusive Welcome Cat Cosmetic Set *or* Starter Premium Scenery Unlock + Cash Bonus | `catCosmeticsData.ts` / `sceneryData.ts` |

---

## 3. Barista Craft Mechanics & Visual Fixes (Fixes #2, #4, #5)

### Fix #4 — Manual Selection of Cups for Every Order Type
Replace automatic cup spawning with an explicit, tactile **Step 0: Pick Cup** interaction for every drink order.

* **Supported Cup Variants:**
  * `hot_dine_in` — Ceramic Café Mug (with saucer)
  * `cold_dine_in` — Clear Tall Glass
  * `hot_takeout` — Kraft/Paper Takeout Cup with lid & sleeve
  * `cold_takeout` — Clear Iced Takeout Cup with dome/flat lid & straw
* **Interaction Flow:**
  * Place clickable/tappable cup stacks on the minimalist bar counter in `src/game/minimalistBarEquipment.ts` / `src/game/scene3d.ts` **and** expose a compact Cup Selector strip in `src/components/HudOverlay.tsx` for fast mobile tapping.
  * When an order arrives, the player selects the matching vessel before adding ice, espresso, tea, milk, or syrups.
  * **Validation (`src/game/rules.ts`):** Selecting the wrong cup triggers an immediate non-blocking barista hint (e.g., *"Order is Iced Takeout — swap cup?"*) with a one-tap **Swap Cup** option before pouring, or reduces order accuracy/tip if served in the wrong vessel.
  * Update `src/game/onboarding.ts`, `src/components/TutorialCoachOverlay.tsx`, and `src/game/baristaChoreography.ts` so the tutorial teaches cup selection first and the barista hand picks from the corresponding cup stack.

### Fix #2 — Steep Tea Full-Cup Fill Calibration (Dine-In & Takeout)
* **Root Cause:** Steep tea orders contain fewer discrete volume layers (tea base + optional milk/add-ons) than multi-stage espresso drinks, causing the additive liquid-height calculation to stop at ~45–55% of the vessel's interior height.
* **Fix Implementation (`src/game/rules.ts` & `src/game/scene3d.ts`):**
  * Replace raw additive unit heights with **recipe-normalized fill mapping**: compute each recipe's required liquid step weights (`totalExpectedWeight`) and map `currentWeight / totalExpectedWeight` to the vessel's full visual range (`minFillY` → `maxFillY`, targeting **90%–95%** full upon completion for all 4 cup geometries).
  * Specifically for **Steep Tea** recipes:
    * Pure Steep Tea (no milk): Tea steep fills to **92%** of the cup height.
    * Steep Tea + Milk / Add-ons: Tea steep fills to **70%**, and milk/add-ons bring the final level cleanly to **92%–95%** without clipping through takeout lids or overflowing dine-in mugs.

### Fix #5 — Tea Pouring Stream Color Synchronization
* **Root Cause:** The animated liquid stream mesh/particles during pouring use a static coffee-brown hex material, while the receiving cup's liquid surface updates to the tea's green/amber shader only after the pour resolves.
* **Fix Implementation (`src/game/scene3d.ts` & `src/game/baristaChoreography.ts`):**
  * Introduce a single source of truth helper `getIngredientLiquidColor(ingredientId, recipeContext)` used by **both** the pouring stream mesh/particle emitter and the cup's liquid cylinder material.
  * Set the stream material color at **pour start (frame 0)**:
    * Matcha / Green Tea → Warm Matcha Green (`#6E9F4A`)
    * Classic Black / Steeped Tea → Rich Amber Tea (`#B56324`)
    * Espresso / Coffee → Deep Espresso Brown (`#3B2114`)
    * Milk / Oat Milk → Creamy Ivory (`#F6F1E7`)
  * When pouring a second ingredient (e.g., milk into green tea), lerp the cup's target liquid color continuously across the pour duration rather than snapping at the end.

---

## 4. 3D World, Market Stalls & Secret NPC Fixes (Fixes #1, #3, #6)

### Fix #1 — Market Stall "Souvenir Corner" Void Isolation Bug
* **Root Cause:** Entering the "Souvenir Corner" stall either hides the parent outdoor scenery/surrounding context group or teleports the camera/player rig to an isolated interior coordinate offset where surrounding terrain, skybox, and street assets are culled or out of view.
* **Fix Implementation (`src/game/marketStalls3d.ts`, `src/game/sceneries/SceneryManager.ts`, `src/game/sceneries/surroundingContext.ts`, `src/game/scene3d.ts`):**
  * **Never hide outdoor world groups** when entering Souvenir Corner (or any market stall). Keep the active scenery, sky dome, ground plane, horizon mountains/buildings, and ambient street NPCs mounted and visible.
  * **World-Space Anchoring:** Position the Souvenir Corner stall directly on the live scenery's sidewalk/plaza footprint with a grounded foundation slab and seamless floor junction.
  * **Player Placement & Bounds:** Place the player camera/controller inside the stall's verified interior walkable/viewing bounds (facing inward toward the shelves with unobstructed views back out the open storefront/windows to the live scenery), and verify `camera.far` and LOD culling (`src/game/outdoorLod.ts`) do not clip nearby outdoor assets while inside the stall.

### Fix #3 — Secret NPC ("Anton / Beb / Duminiki") Default Variant Hood Removal
* **Scope:** Remove the hood **only** on the default variant (`secretnpc.js` / default rig built in `src/game/secretNpc3d.ts`), preserving the distinct silhouettes of the alternate variants (`secretnpchat.js`, `secretnpchelmet.js`, `secretnpchike.js`).
* **Fix Implementation (`src/game/secretNpc3d.ts` & `secretnpc.js`):**
  * Identify and remove (or permanently hide & exclude from bounding/shadow passes) the hood sub-mesh/group attached to the default variant's jacket/head assembly.
  * Verify the exposed collar, neck, and hair/head geometry render cleanly from all 360° angles (front, back, and three-quarter walk cycle) with no holes, floating triangles, or z-fighting around the shoulders.

### Fix #6 — Indoor Market 3D Collision Audit & Rich Detail Overhaul (All 8 Sceneries)
Audit and upgrade all 8 scenery-themed indoor markets in `src/game/marketStalls3d.ts`, `src/game/marketDetailAssets3d.ts`, and `src/game/sceneries/cyberpunkAssets.ts` so zero meshes overlap while significantly raising visual density and theme character.

* **Critical Collision Fix (Cyberpunk Neon — Neo Mart):**
  * Reposition and resize the **Neo Mart beverage/supply fridge** so its back sits flush against the wall trim with explicit lateral clearance from adjacent neon shelving, counter edges, and wall conduits—eliminating all mesh intersection and z-fighting.
* **All-8-Markets Layout Audit & Spatial Rules:**
  * Define a deterministic **interior slot grid** per stall (`backWallSlots`, `leftWallSlots`, `rightWallSlots`, `counterZone`, `walkableCenter`) with a minimum **0.04m–0.08m clearance margin** between solid fixtures.
  * Add an automated `THREE.Box3` overlap check in `src/game/worldAndCafePolish.test.ts` (or `src/game/marketInventory.test.ts`) that instantiates every indoor market theme and flags any unintended fixture-to-fixture or fixture-to-wall intersections.
* **Rich, Mobile-Friendly Detail Pass (Instanced / Merged Low-Draw-Call Props):**
  * **Cyberpunk Neon (Neo Mart):** Glowing price ticker strips, stacked energy cans & cold-brew bottles behind transparent fridge glass, holograph shelf tags, cable trays, and tiled wet-sheen floor trim.
  * **Busy Street / Local Market:** Wooden produce crates, woven baskets, hanging paper price tags, glass jar counters, and chalkboard daily specials.
  * **Japanese Tranquility:** Cedar slatted shelving, matcha tins, ceramic tea canisters, warm paper lantern glow, and noren curtain fabric at the entry.
  * **Eiffel Tower / Parisian:** Brass-trimmed pastry & syrup racks, striped awning interior valance, glass apothecary bottles, and checkered bistro floor tiles.
  * **Switzerland Hilltop:** Timber-beam display racks, alpine milk jugs, copper accents, and warm chalet wall sconces.
  * **Brazilian Favela:** Vibrant painted shelving, colorful fruit/coffee sacks, string lights, and hand-lettered signage.
  * **Mayon Volcano / Local Bicol:** Rattan/bamboo woven trays, roasted coffee burlap sacks, capiz-inspired warm window panels, and local handicraft accents.
  * **Mt. Everest / Basecamp:** Insulated supply crates, metal shelving, hanging thermos flasks, prayer-flag accent trim, and warm camp lantern lighting.

---

## 5. Unified Delivery Pathfinding & Anti-Clipping Choreography (Fix #7)

Applies universally to **all delivery flows**—outgoing customer delivery riders (scooters/bikes picking up orders) and incoming market supplier deliveries (`src/game/marketDeliveryChoreography.ts`). No vehicle or pedestrian may ever pass through walls, glass panes, tables, chairs, or counters.

### Two-Stage Physically Grounded Pipeline

```text
[Road Spawn] ──▶ [Road Lane Spline] ──▶ [Curbside Parking Pad]
                                                │ (Vehicle stops & idles; Rider dismounts)
                                                ▼
[Counter Drop-Off Corner] ◀── [Interior Nav Waypoints] ◀── [Cafe Doorway Portal] ◀── [Sidewalk Approach]
         │
         ▼ (Box placed on counter anchor / Order picked up)
[Interior Nav Waypoints] ──▶ [Cafe Doorway Portal] ──▶ [Sidewalk Return] ──▶ [Remount & Depart on Road]
```

* **Stage 1 — Vehicles Stay Strictly on the Road:**
  * Constrain all delivery scooters, vans, and e-bikes to the active scenery's road lane coordinates (`src/game/sceneries/surroundingContext.ts`), braking smoothly into a dedicated **Curbside Delivery Pad** clear of the Miata parking spot and pedestrian crosswalks.
  * Never interpolate vehicle positions toward interior coordinates.
* **Stage 2 — Doorway-Routed Pedestrian Navigation:**
  * Spawn/dismount the delivery person on the sidewalk side of the parked vehicle.
  * Route the delivery person through the exact same collision & doorway pipeline used by customers:
    1. **Sidewalk → Door Entry Node:** Use `src/game/sidewalkAvoidance.ts` to walk cleanly around outdoor planters, signs, and passing pedestrians.
    2. **Doorway Transit:** Register the delivery NPC with `src/game/doorwayTraffic.ts` so they queue politely if a customer is exiting, trigger the doorway open animation, and cross strictly through the door frame aperture.
    3. **Interior Navigation → Counter Corner Anchor:** Traverse an explicit interior waypoint chain (`doorInteriorNode → aisleNode → counterDeliveryCornerNode`) with active obstacle avoidance (`src/game/npcPhysicsAndSteering.ts`) against every table, chair, cat station, and bar counter AABB.
    4. **Box Handoff & Exit:** At `counterDeliveryCornerNode`, play the box placement (or order pickup) animation snapping the parcel cleanly onto the counter corner pad without clipping the pastry box or bell, then reverse the waypoint chain back out the doorway to the parked vehicle.

---

## 6. File-by-File Touchpoint & Verification Plan

| Workstream | Primary Files to Modify | Automated & Visual Verification |
| :--- | :--- | :--- |
| **Virtual Shift Loop & 7-Day Rewards** | `src/game/rules.ts`, `src/game/rules.test.ts`, `src/components/DailyGoalProgressBar.tsx`, `src/components/HudOverlay.tsx`, `src/App.tsx` | Unit tests for 320s/360s clock, modal pause gating, early 10-order prompt, 5 PM soft close, cumulative 7-day check-in & grandfathering migration, and 24h handoff. |
| **Inventory Rescale (10–20)** | `src/game/marketInventory.ts`, `src/game/marketInventory.test.ts`, `src/components/BizUpgradesModal.tsx`, `src/components/SupplierAppModal.tsx` | Unit tests verifying tier caps (`10/12/15/18/20`), over-cap save preservation, and Day 2/Day 6 Free Restock Voucher redemption. |
| **Manual Cups, Steep Tea Fill & Pour Color** | `src/game/rules.ts`, `src/game/scene3d.ts`, `src/game/baristaChoreography.ts`, `src/game/baristaChoreography.test.ts`, `src/game/minimalistBarEquipment.ts`, `src/components/HudOverlay.tsx`, `src/game/onboarding.ts` | Test all 4 cup types across dine-in & takeout; verify Steep Tea (with & without milk) reaches ~92% cup height; visually verify green/amber pour stream matches cup liquid from frame 0. |
| **Souvenir Corner, Secret NPC & 8 Markets** | `src/game/marketStalls3d.ts`, `src/game/marketDetailAssets3d.ts`, `src/game/sceneries/SceneryManager.ts`, `src/game/sceneries/cyberpunkAssets.ts`, `src/game/secretNpc3d.ts`, `secretnpc.js`, `src/game/worldAndCafePolish.test.ts` | Enter Souvenir Corner and confirm full outdoor scenery remains visible; inspect default Anton/Beb/Duminiki 360° with no hood; run `THREE.Box3` non-overlap tests across all 8 indoor markets (including Neo Mart fridge). |
| **Delivery Pathfinding & Anti-Clipping** | `src/game/marketDeliveryChoreography.ts`, `src/game/doorwayTraffic.ts`, `src/game/npcPhysicsAndSteering.ts`, `src/game/sidewalkAvoidance.ts`, `src/game/scene3d.ts` | Run both supplier delivery and outgoing order delivery under rush traffic; confirm vehicles stop at curb, riders enter/exit strictly through the doorway, zero clipping through walls/tables, and clean counter-corner parcel placement. |