# Klasik 3D — Shift Loop, Welcome Rewards & 3D Fidelity Upgrade Plan

This upgrade introduces a structured **6-minute virtual coffee shop workday (9:00 AM–5:00 PM)** with continuous lighting, dynamic weather, a **7-Day Cumulative Welcome Check-In** track, and rescaled **10–20 unit inventory pacing** that decouples shift goals from the 24-hour real-world clock. Alongside the new core loop, it resolves seven targeted 3D world, barista craft, market geometry, and delivery pathfinding bugs so every physical interaction in the café feels grounded, legible, and glitch-free.

---

## User Review & Critical Decisions

> [!IMPORTANT]
> The four scope decisions below were confirmed during discovery and govern the entire architecture. Two minor behavioral defaults are also noted for your awareness before implementation begins.

- **Confirmed Decision 1 — Virtual Shift Length (`6m 00s`)**: Each virtual 9:00 AM–5:00 PM shift spans **360 active seconds** (**45 seconds per virtual hour**), advancing the HUD clock cleanly every 15 virtual minutes (11.25s) and pausing automatically whenever any blocking modal is open.
- **Confirmed Decision 2 — Physical Market Architecture (3 Indoor Stores + 2 Upgraded Outdoor Stalls)**: Retain the **3 enclosed 360° indoor markets** (*Busy Street Bodega*, *Kyoto Machiya*, *Cyberpunk Neo Mart*), upgrade **Mayon Volcano's Souvenir Corner** and **Brazilian Favela's Mobile Van** as richly detailed outdoor markets with world visibility restored, and keep the remaining 4 sceneries online-only.
- **Confirmed Decision 3 — Always-On Manual Step 0 Cup Selection**: Every drink order across both standard and Realism play modes begins with manually picking one of the 4 physical cup vessels (Ceramic Café Mug, Clear Iced Glass, Hot Kraft Takeout Cup, or Iced Clear Takeout Cup) via clickable 3D counter stacks or the compact mobile HUD Cup Selector.
- **Confirmed Decision 4 — Day 7 Welcome Grand Prize**: Concluding the 7-Day Cumulative Welcome Track grants the **Exclusive Welcome Cat Cosmetic Set + Cash Bonus** (with automatic Cash + Free Full Market Restock Voucher conversion if already owned).
- **Recommended Default A — Non-Destructive Inventory Migration**: Rescaling storage capacity to **10 / 12 / 15 / 18 / 20** (Levels 0–4) will **never delete** excess stock from existing saves; players keep over-cap items and simply have new purchases clamped until stock naturally drains below their tier cap.
- **Recommended Default B — Wrong-Cup Soft Guardrail**: Selecting a vessel that disagrees with the active order displays a gentle inline badge (*"Order calls for Iced Takeout — Swap Cup?"*) with a one-tap free swap before any liquid is poured, preventing accidental wasted ingredients while preserving authentic tactile ownership.

---

## 1. Overview & Core Concept

- **What It Does**: Transforms Klasik 3D from an open-ended sandbox with a 24-hour cup counter into a rhythmic, cozy **barista shift simulator**. Players open the café at 9:00 AM under fresh morning light, select authentic vessels, brew calibrated espresso and full-bodied artisanal teas, navigate dynamic afternoon weather, hit their 10-order Shift Goal, wrap up lingering patrons at 5:00 PM, and review their Shift Summary before rolling seamlessly into the next workday.
- **Target Audience / Persona**: Cozy simulation and tactile barista-craft players on both desktop and landscape mobile who enjoy short, rewarding 6-minute gameplay sessions, visible café atmosphere shifts, and reliable daily check-in milestones without punishing streak resets.
- **Key Value**: Tightens moment-to-moment craft (manual cup picking, true-color tea pours, full tea cups), harmonizes the Market restock loop with the 10-order shift cadence, rewards returning players across their first seven days, and eliminates immersion-breaking 3D glitches (void markets, Neo Mart fridge clipping, straight-through-wall delivery couriers, and the default Secret NPC hood).

---

## 2. User Experience & Visual Design

### Key User Flows

1. **Opening a Virtual Shift (9:00 AM → 5:00 PM)**:
   - On shift start, the virtual clock reads `9:00 AM`, a fresh weather profile rolls (respecting regional climate constraints and the player's *Lock Custom Vibe* setting), and the top HUD displays a crisp single-line status strip: **Shift Goal `0/10`**, **Shift #**, **Virtual Clock (`9:00 AM`)**, and a subtle weather glyph.
   - Opening any full-screen or modal overlay (*Customize*, *Market*, *Upgrades*, *Recipes*, *Daily Rewards*, *What's New*, *Shift Summary*, *Quota Prompt*) immediately suspends virtual shift time so browsing never penalizes the workday.
2. **Manual Step 0 Barista Craft Flow**:
   - After accepting an order, the diegetic station halo highlights the counter **Cup Stacks** (and surfaces the compact 4-vessel **Cup Selector Strip** above the mobile action bar).
   - Tapping the matching vessel snaps the 3D cup onto the Assembly Coaster (`hot-mug` with saucer, `iced-glass`, `hot-takeout` with lid/sleeve, or `iced-takeout` with dome lid & straw) and advances the halo to Grind/Tamp/Pull or Steep Tea.
   - During **Steep Tea**, the pouring stream immediately matches the tea's true recipe pigment from frame 0 (rich amber black/chai, ruby hibiscus, vibrant Uji matcha, pale green jasmine) and fills the cup to a full, inviting ~92% level (~70% base rising to ~94% when paired with steamed milk).
3. **10-Order Quota Choice & 5:00 PM Soft-Close**:
   - Reaching **10 orders** before 5:00 PM awards the modest Shift Completion Bonus and opens a calm, focused **Shift Quota Reached** modal offering two clear actions: **Start Next Shift** (fast-forward to a fresh 9:00 AM shift with new weather) or **Keep Playing Current Shift** (continue earning tips and enjoying golden-hour lighting until 5:00 PM).
   - At **5:00 PM**, the shift enters **Closing** phase: a discreet *"Closing Soon — Finishing Current Patrons"* banner appears, new customer spawns halt, and the **Shift Summary** modal opens automatically as soon as the final patron exits through the front door.
4. **7-Day Cumulative Welcome Track → Daily Check-In Handoff**:
   - Returning players (including grandfathered existing saves) open **Daily Rewards** to a clear 7-tile cumulative ribbon where missed days never wipe progress. Days 1–6 deliver cash, Free Full Market Restock Vouchers, equipment skins, a 2-Shift Tip/Patience Booster, and premium unlocks; Day 7 unlocks the **Exclusive Welcome Cat Cosmetic Set + Cash Bonus** and smoothly hands the panel off to the recurring 24-hour Daily Check-In cycle.
5. **Grounded Markets & Zero-Clip Deliveries**:
   - Stepping into Mayon Volcano's *Souvenir Corner* or Brazilian Favela's *Mobile Van* keeps the surrounding volcano, tropical skyline, and street diorama fully alive rather than isolating into a void.
   - Inside *Cyberpunk Neo Mart*, *Kyoto Machiya*, and *Busy Street Bodega*, every reach-in fridge, neon conduit, counter, and stocked shelf sits with crisp architectural clearance.
   - When a market supply order or customer delivery order triggers, the delivery vehicle parks strictly on the street curb bay; the courier dismounts onto the sidewalk, enters cleanly through the swinging front café glass door (respecting the doorway airlock queue), walks the open aisle around all lounge tables and chairs to the **Side Bar Counter Hand-Off Shelf** / pickup pad, and exits cleanly back out the doorway to their vehicle.

### Visual Identity & Theme

- **Aesthetic Direction**: Warm tactile artisan café paired with crisp, low-footprint spatial HUD overlays that keep the 3D counter, steam, and sunlit windows as the undisputed focal point.
- **Color Palette & Mood (60-30-10 Balance)**:
  - *60% Neutral Atmosphere*: Deep espresso obsidian translucent HUD glass (`bg-stone-950/75 backdrop-blur-md`), warm ceramic ivory (`#FAF6F0`), and dark slate borders (`border-white/12`) that read effortlessly against morning blue, golden-hour amber, rainy indigo, and neon cyberpunk backdrops.
  - *30% Structural Surfaces*: Toasted walnut (`#3B2314`), brushed brass (`#D9A13B`), and frosted slate cards (`bg-stone-900/85`) with hairline dividers.
  - *10% Purposeful Accents*: Roasted amber (`#F59E0B`) for active shift progress & golden-hour highlights, ceremonial matcha (`#84CC16`) for ready/claimable check-in states, and crisp coral-rose (`#F43F5E`) reserved strictly for low-stock warnings and wrong-cup alerts.
- **Typography & Hierarchy**:
  - Display & Shift Clocks: Geometric, legible tabular display numerals (`font-semibold tabular-nums tracking-tight`) so the virtual clock (`9:15 AM`) and quota (`7/10`) never jitter horizontally during updates.
  - Body & Labels: Clean sans-serif (`Plus Jakarta Sans` / system geometric sans) with strict single-line clamping (`whitespace-nowrap truncate`) on all top-bar readouts, action buttons, and cup selector tiles.
- **Component Styling & Viewport Discipline**:
  - Full-bleed `w-full h-full` 3D canvas with semantic DOM overlays (`z-10 pointer-events-auto`) positioned strictly along perimeter edges so the center sightline to the espresso machine, tea siphon, counter cup stacks, and front café doorway remains completely unobstructed.
  - **Zero-Pill Discipline**: Metadata in the Shift Summary, Quota Prompt, and Daily Welcome tiles uses structured tabular stat cells and crisp hairline rows rather than cluttered floating pill badges.
  - **Lighting & Atmospheric Realism**: Continuous `t = 0.0 → 1.0` solar arc driving calibrated directional key light, sky/ground hemisphere fill, soft distance fog, and interior warm pendant glow ramp-up between 3:30 PM and 5:00 PM—never blowing out highlights or flattening PBR roughness.

### Interactive Feedback & Motion

- **Micro-Interactions**: Subtle 160ms scale-and-border spring on the 4-cup selector tiles; synchronized emissive rim-pulse on the target 3D counter cup stack during Step 0; gentle chime + progress fill pulse when an order increments the Shift Goal.
- **Weather Transitions**: Smooth 2.5-second cross-fade when an *Afternoon Shower* rolls in mid-shift (sky desaturates, raindrops ramp smoothly, interior café lamps brighten softly).
- **Modal Transitions & Recovery**: Clean backdrop fade + 12px upward settle for Shift Quota, Shift Summary, and 7-Day Welcome modals; safe WebGL context-loss guard preserved; zero dead-end states if a player swaps cups mid-order or closes a modal mid-closing sequence.

---

## 3. Key Product Decisions & Trade-Offs

- **Decision 1 — Decoupled Dual-Clock Engine (Virtual Shift vs. 24h Real-World Clock)**
  - *Chosen Approach*: Keep `Daily Check-In` and the new 7-Day Welcome Track keyed strictly to real-world calendar days (`YYYY-MM-DD`), while moving operational gameplay (`Shift Goal 0/10`, lighting progression, per-shift weather, and 2-shift boosters) onto an independent `VirtualShiftState` ticking at 360 active seconds per workday.
  - *Why*: Eliminates confusion between a 24-hour grind quota and a cozy playable day, lets players experience morning-to-golden-hour immersion inside a single coffee-break session, and guarantees modal menus never drain shift time.
  - *Alternatives Considered*: Compressing real-world 24h rewards into virtual shifts (rejected—would allow trivial farming of daily streaks in minutes).

- **Decision 2 — Inventory Storage Rescaled to 10–20 with Non-Destructive Legacy Migration**
  - *Chosen Approach*: Rebalance Storage Levels 0–4 to exact capacities **`[10, 12, 15, 18, 20]`** (`MAX_STORAGE_CAP = 20`) and align the grinder bean hopper to **10 shots** (one full Shift Goal). When hydrating older saves that hold more than 20 units, preserve existing stock untouched and clamp only new Market purchases to the active cap.
  - *Why*: A 10-order shift consumes ~8–10 units of core ingredients, making Level 0 cover roughly one tight shift and Level 4 cover two full shifts—turning the Market and Side Bar Hand-Off Shelf deliveries into a meaningful, rhythmic ritual without ever deleting hard-earned player stock.
  - *Alternatives Considered*: Clamping and truncating legacy stock on load (rejected—feels punitive to existing players) or keeping the 35-unit cap (rejected—makes restocking too infrequent for a 10-order shift loop).

- **Decision 3 — Indoor-Only World Isolation for Physical Markets (Fix #1 & Fix #6)**
  - *Chosen Approach*: Trigger full outdoor-world hiding and scenery-pause **strictly** when `MARKET_THEMES[activeScenery].accessType === 'indoor_store'` (*Busy Street*, *Japanese Tranquility*, *Cyberpunk Neon*). Keep *Mayon Volcano* (`corner_stall`) and *Brazilian Favela* (`mobile_van`) rendered live inside their open-air 3D worlds, while shifting all indoor market fixtures onto a deterministic clearance slot grid (`>= 0.06m` clearance from walls/trim/counter) verified by an automated `THREE.Box3` overlap suite.
  - *Why*: Directly fixes the Souvenir Corner void bug at its exact conditional root cause, resolves Cyberpunk Neo Mart's reach-in fridge wall/trim penetration mathematically rather than by eye, and upgrades all 5 physical markets with rich low-draw-call `InstancedMesh` props without bloating GPU frame cost.
  - *Alternatives Considered*: Converting Mayon and Favela into enclosed indoor rooms (rejected—breaks their authentic open-air Palengke and Favela street identity and contradicts confirmed Phase 1 scope).

- **Decision 4 — Unified Single-Source Liquid Color & Recipe-Normalized Fill Calibration (Fixes #2 & #5)**
  - *Chosen Approach*: Create one pure color resolver (`getIngredientLiquidColor(ingredient, recipe)`) consumed simultaneously by the tea pour stream, milk pour stream, espresso streams, and cup liquid shader uniforms from animation frame 0, paired with a recipe-normalized fill table (pure Steep Tea → `0.92`; Tea + Milk → `0.70 → 0.94`; pure Espresso → `0.56`; Espresso + Milk → `0.95`) calibrated per vessel height (`hot-mug`, `iced-glass`, `hot-takeout`, `iced-takeout`).
  - *Why*: Permanently eliminates the hardcoded green tea-stream mismatch and half-empty steeped tea cups because stream meshes and cup shaders can never drift out of sync.
  - *Alternatives Considered*: Hand-tuning separate hex constants in each animation branch (rejected—fragile and already caused the mismatch).

- **Decision 5 — Non-Destructive Default-Only Secret NPC Hood Surgery (Fix #3)**
  - *Chosen Approach*: Inspect the exact mesh bounding boxes and geometry of the default Secret NPC asset during partitioning and strip **only** the rear/head hood sub-mesh(es) when `variant === 'default'` (and hide the procedural fallback's down-hood group), leaving `hat`, `helmet`, and `hike` variants 100% untouched.
  - *Why*: Cleanly removes the unwanted hood silhouette on the default Secret NPC without disturbing the 11-joint articulated humanoid rig or any seasonal/rider costume variants.
  - *Alternatives Considered*: Swapping the default Secret NPC to a different variant asset (rejected—loses the authentic default outfit).

- **Decision 6 — Unified Doorway-Routed Two-Stage Delivery Choreography (Fix #7)**
  - *Chosen Approach*: Standardize **both** incoming Market supply couriers and outgoing customer delivery riders on a single physically grounded two-stage contract:
    1. **Vehicle Stage**: Trucks, vans, scooters, bicycles, and hover-bikes stay strictly on the street lane and curb parking pad (`z <= -7.65`)—never crossing curbs or sidewalks.
    2. **Courier Foot Stage**: Dismounted couriers navigate via sidewalk avoidance → the real front café entrance doorway (`x = -1.15, z = -6.2`) using the existing FIFO doorway airlock & swinging door trigger → explicit interior open-aisle corridor waypoints clearing all 4 lounge tables and chairs → **Side Bar Counter Hand-Off Shelf** (`x = 3.29, z = 0.20`) or pickup pad → reverse egress back out the front doorway to their parked vehicle.
  - *Why*: Eliminates straight-line clipping through the café's front glass window wall, planters, and lounge furniture across all sceneries, backed by a deterministic AABB trajectory unit test.
  - *Alternatives Considered*: Teleporting crates onto the shelf or spawning couriers inside the shop (rejected—loses the cozy street-to-counter delivery spectacle).

---

## 4. Technical Architecture & Data Strategy *(Technical Reference)*

### Architecture & Component Diagram

```text
┌────────────────────────────────────────────────────────────────────────────┐
│                        PERSISTED CLIENT GAME STATE                         │
│  (localStorage Save + Non-Destructive Legacy Schema Migration on Hydrate)  │
│  • VirtualShiftState (9AM–5PM, 360s, phase, 0/10 quota, weather, boosters) │
│  • Real-World 24h Check-In + 7-Day Welcome Track (cumulative, dup-safe)    │
│  • Rescaled Inventory (Lv.0–4 caps: 10/12/15/18/20) + Restock Vouchers     │
│  • CupBuildState (selectedVessel: Vessel | null, ingredients, prep guards) │
└───────────────────────────────┬──────────────────────────────┬─────────────┘
                                │                              │
                 ┌──────────────▼──────────────┐  ┌────────────▼──────────────┐
                 │  REACT HUD & MODAL LAYER    │  │  PURE SIMULATION & RULES  │
                 │  (z-10 Frosted Overlays)    │  │  (Deterministic + Tested) │
                 ├─────────────────────────────┤  ├───────────────────────────┤
                 │ • Shift Clock & 0/10 HUD    │  │ • Shift Clock & Modal     │
                 │ • Step 0 Cup Selector Strip │  │   Pause Accumulator       │
                 │ • Shift Quota & Summary     │  │ • Weather & Sky Arc Eval  │
                 │   Modals (pause clock)      │  │ • Welcome Track & Dup     │
                 │ • 7-Day Welcome -> Daily    │  │   Voucher Resolver        │
                 │   Check-In Modal            │  │ • Vessel & Recipe Validator│
                 │ • Customize (Lock Vibe)     │  │ • Unified Liquid Color &  │
                 │ • Market Modal (10–20 cap + │  │   Normalized Fill Engine  │
                 │   Free Restock Voucher btn) │  │ • Box3 & Path AABB Tests  │
                 └──────────────┬──────────────┘  └────────────┬──────────────┘
                                │                              │
                                └──────────────┬───────────────┘
                                               ▼
┌────────────────────────────────────────────────────────────────────────────┐
│                     THREE.JS 3D CAFE & WORLD ENGINE                        │
├─────────────────────────────┬──────────────────────────────┬───────────────┤
│ ATMOSPHERE & BARISTA CRAFT  │ PHYSICAL MARKETS (5 ACTIVE)  │ NPC & DELIVERY│
│ • Continuous t=0→1 Sky/Sun  │ • Indoor World Isolation     │ • Secret NPC  │
│   & Interior Lamp Arc       │   strictly for 3 indoor      │   Default Hood│
│ • Per-Shift Weather +       │   stores (Bodega, Machiya,   │   Strip Only  │
│   Afternoon Shower Ramp     │   Neo Mart)                  │ • Road-Only   │
│ • Clickable 3D Cup Stacks   │ • Open-Air World Preserved   │   Curb Pads   │
│   (4 Vessel Geometries)     │   for Mayon & Favela Stalls  │ • Doorway     │
│ • Synced Stream + Cup       │ • Deterministic Clearance    │   Airlock +   │
│   Shader Fill & Pigment     │   Slot Grid (Neo Mart Fridge │   Chair-Safe  │
│                             │   & All Fixtures Box3-Clean) │   Aisle Router│
└─────────────────────────────┴──────────────────────────────┴───────────────┘
```

### Data Model & State

1. **Virtual Shift State (`VirtualShiftState`)**:
   - `shiftNumber: number` (starts at 1, increments on each new workday)
   - `elapsedSec: number` (`0 .. 360`, paused whenever any blocking modal is open or during `quota_prompt`/`summary`)
   - `durationSec: 360` (`45s` per virtual hour, 9:00 AM–5:00 PM)
   - `phase: 'active' | 'quota_prompt' | 'closing' | 'summary'`
   - `ordersCompleted: number` & `quotaTarget: 10`
   - `quotaPromptShown: boolean` & `quotaBonusClaimed: boolean`
   - `weatherProfile: 'clear' | 'overcast' | 'afternoon_shower' | 'rainy' | 'snowy'`
   - `lockCustomVibe: boolean` (user toggle in Customize; locks time/weather visuals while shift clock keeps running)
   - `shiftStats`: `{ revenue: number; tips: number; quotaBonus: number; perfectOrders: number }`
   - `activeShiftBoosters`: `{ tipAndPatienceRemainingShifts: number }` (supports Day 4's 2-Shift Tip & Patience Booster)
2. **Real-World 7-Day Welcome & Daily Check-In State**:
   - Extends existing 24-hour check-in state with `welcomeTrackCompleted: boolean`, `welcomeDaysClaimed: number` (`0..7`), `lastWelcomeClaimDate: string | null`, and `freeRestockVouchers: number`.
   - Grandfathering rule: saves without `welcomeTrackCompleted` initialize to `false` so existing players receive the full 7-day track without losing prior daily streak history.
   - 7-Day Reward Table:
     - **Day 1**: `$120` Welcome Cash Bonus
     - **Day 2**: `1×` Free Full Market Restock Voucher + `$50`
     - **Day 3**: Equipment Cosmetic Unlock (or `$180` + `1×` Restock Voucher if already owned)
     - **Day 4**: 2-Shift Tip & Patience Booster (+20% tips & calmer patience decay for next 2 shifts)
     - **Day 5**: `$250` Cash + `1×` Free Full Market Restock Voucher
     - **Day 6**: Signature Outfit/Decor Unlock (or `$280` + `1×` Restock Voucher if already owned)
     - **Day 7 (Grand Prize)**: **Exclusive Welcome Cat Cosmetic Set + `$400` Cash Bonus** (duplicate-safe → `$550` + `2×` Restock Vouchers), automatically flipping `welcomeTrackCompleted = true` for the next calendar day's standard 24h Check-In.
3. **Rescaled Market Storage & Cup Selection State**:
   - `STORAGE_TIER_CAPS = [10, 12, 15, 18, 20]` (Levels 0–4, `MAX_STORAGE_CAP = 20`); `GRINDER_HOPPER_MAX = 10`.
   - `CupBuildState` adds `selectedVessel: CupVesselType | null` (`'hot-mug' | 'iced-glass' | 'hot-takeout' | 'iced-takeout' | null`), reset to `null` after serve/rinse.

### Interactive Component & State Mapping

| User Interaction / Trigger | State Mutation & Validation | 3D Scene & UI Side Effects |
| :--- | :--- | :--- |
| **Game Loop Tick (Active Play)** | Advances `shift.elapsedSec += dt` only when `phase` is `'active'` and zero blocking modals are open. At `360s`, transitions `active → closing`. | Updates virtual HUD clock every 15m (`9:00 AM`..`5:00 PM`); interpolates sun arc, sky/fog tint, interior warm lamps, and afternoon shower onset (`t >= 0.55`). |
| **Tap 3D Cup Stack or HUD Cup Tile** | Sets `currentCup.selectedVessel` (blocks ingredient pours if `null`). Compares against `getOrderVesselType(activeOrder)`; flags mismatch warning if different. | Snaps chosen 3D vessel onto Assembly Coaster; shows one-tap **Swap Cup** chip if mismatched; advances diegetic halo to Grind or Steep Tea. |
| **Tap Steep Tea / Steam Milk / Pull Shot** | Validates `selectedVessel !== null`, deducts 1 ingredient unit (or hopper bean), executes timed step, commits cup state. | Queries shared `getIngredientLiquidColor()` to tint stream + shader simultaneously from frame 0; animates recipe-normalized fill height (`~0.92` pure tea, `0.70→0.94` tea+milk). |
| **Complete 10th Shift Order** | Sets `quotaBonusClaimed = true`, adds modest Shift Completion Bonus to cash & `shiftStats`, opens `quota_prompt` (pausing shift timer). | Displays **Shift Quota Reached** modal: *Start Next Shift* resets shift & rolls new weather; *Keep Playing* resumes `active` until 5:00 PM. |
| **5:00 PM Last Patron Exits** | While `phase === 'closing'`, suppresses new spawns; once `customers.length === 0`, transitions to `phase = 'summary'`. | Opens **Shift Summary** modal with revenue/tips/quota bonus, current stock readiness, and next shift weather preview + *Open Next Shift* CTA. |
| **Toggle "Lock Custom Vibe" in Customize** | Sets `shift.lockCustomVibe = true/false`. | Freezes user's selected time-of-day & weather lighting while keeping virtual shift clock, quota, and closing sequence active. |
| **Claim Welcome Day / Redeem Voucher** | Verifies calendar date (`today !== lastWelcomeClaimDate`), applies duplicate-safe reward or increments `freeRestockVouchers`; in Market, redeeming a voucher fills all 5 stocks to active tier cap for `$0`. | Celebrates reward claim, equips or unlocks Welcome Cat Cosmetic Set on Day 7, triggers grounded delivery van + doorway courier hand-off on Market restock. |
| **Enter Market Vantage (`vantageKey === 'market'`)** | Checks `MARKET_THEMES[activeScenery].accessType === 'indoor_store'`. | Isolates outdoor world **only** for the 3 indoor rooms; keeps full Mayon Volcano / Favela world visible for outdoor stalls; renders Box3-clean Neo Mart fridge & upgraded stalls. |

### Verification & Automated Test Invariants

Before completion, all deterministic rules and 3D spatial fixes will be verified via automated unit tests (`node:test`) plus full compilation, linting, and real-browser visual checks:
1. **Virtual Shift & Dual-Clock Tests**: Verifies 360s clock formatting (`9:00 AM` → `5:00 PM`), modal pause gating, 10-order early quota prompt, 5:00 PM closing spawn lock → summary transition, `lockCustomVibe` override, and independence from 24h Daily Check-In dates.
2. **Inventory & Welcome Track Tests**: Verifies Lv. 0–4 caps (`10, 12, 15, 18, 20`), non-destructive over-cap legacy save hydration, Free Full Market Restock Voucher redemption, 7-Day cumulative non-reset behavior, duplicate protection conversion, and Day 7 → standard Daily Check-In handoff.
3. **Barista Craft Tests (Fixes #2, #4, #5)**: Verifies mandatory Step 0 `selectedVessel` requirement across standard & Realism modes, wrong-cup warning + free swap, recipe-normalized tea fill (`>= 0.90` pure tea across all 4 vessels), and identical hex color between tea pour stream and cup liquid shader for every tea recipe.
4. **3D World, Secret NPC, Market Box3 & Delivery Path Tests (Fixes #1, #3, #6, #7)**:
   - Verifies indoor world isolation returns `false` for `mayon_volcano` & `brazilian_favela` and `true` only for the 3 indoor stores.
   - Verifies default Secret NPC rig strips the default hood mesh while `hat`, `helmet`, and `hike` retain their exact full geometry.
   - Runs a headless `THREE.Box3` collision audit across all 3 indoor markets (including Neo Mart fridge vs. walls/trim/counter) and Mayon/Favela stalls asserting zero unintended overlaps.
   - Samples both incoming supplier courier and outgoing delivery rider paths at fine intervals asserting zero AABB intersections with café walls, glass panes, planters, lounge tables, chairs, or counters, and verified passage through the front entrance doorway (`x = -1.15, z = -6.2`) to the Side Bar Counter Hand-Off Shelf.
