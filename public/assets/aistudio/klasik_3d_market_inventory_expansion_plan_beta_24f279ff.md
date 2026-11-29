# Klasik 3D: Market & Inventory Expansion Plan (Beta)

## 1. Overview & Goals
This expansion introduces a **depleting inventory system** and a **hybrid market experience** to **Klasik 3D**. The goal is to deepen the late-game economy, give players a meaningful cash sink, and make the "Go Outside" mechanic and 8 outdoor sceneries feel mechanically distinct—while preserving the cozy, mobile-friendly core loop.

Because this represents a major shift from the original endless-stock barista gameplay, the entire system will launch as an **opt-in Beta feature** controlled from the main/pause menu.

---

## 2. Beta Feature Toggle & Menu Integration
To ensure players can always enjoy the original Klasik 3D experience without friction:

* **Menu Toggle:** Add a **"Market & Inventory Mode"** switch in the Settings / Main Menu with a clear **`[BETA]`** pill badge.
* **Default State:** Toggleable before starting a shift (or via Settings with a quick confirmation if toggled mid-shift).
* **When Toggled OFF (Classic Mode):**
  * Infinite stock behavior is restored (original gameplay).
  * Market stalls, supplier tablet, low-stock alerts, and supply crates are hidden.
  * Existing save data (money, upgrades, cats, unlocked sceneries) remains untouched.
* **When Toggled ON (Beta Mode):**
  * Displays a subtle **`BETA`** indicator in the HUD corner or menu header.
  * Activates stock depletion, the Supplier App, and scenery-themed outdoor market stalls.
  * Initializes player inventory at **100% full** on first activation so new testers aren't immediately soft-locked.

---

## 3. Core Inventory & Depletion Mechanics

### 3.1 Ingredient Categories
To avoid tedious micromanagement on mobile screens, ingredients are grouped into **5 clean categories**:
1. **Coffee Beans** (consumed by espresso/coffee drinks)
2. **Milk** (consumed by lattes, cappuccinos, milk-based drinks)
3. **Syrup Pack** (shared pool for flavored syrups)
4. **Cups & Lids** (consumed by every drink order)
5. **Pastries** (Daisy Donut, Miata Cake, Croissant)

### 3.2 Depletion & Pacing
* **Shift Calibration:** Base starting capacities should comfortably cover **1.2 to 1.5 shifts** (approx. 45–50 orders against the 35-cup daily quota). This encourages regular restocking without forcing multiple trips inside a single shift.
* **Diegetic Visual Cues:** Keep the glassmorphism HUD clean by reflecting stock visually on the counter (dropping bean hopper level, fewer milk cartons, emptying pastry display). Show a subtle pulsing HUD warning only when an item drops below **20%**.

### 3.3 The "Sufficient Stock" Refill Cap
* **Anti-Hoarding Rule:** Players cannot infinitely stockpile cheap ingredients.
* **Top-Up Threshold:** Once an item's stock reaches **80–100% capacity**, its market listing is locked with a **`Stock Full`** badge and cannot be added to the cart.
* **Progression Synergy:** Players can purchase **Storage Upgrades** (e.g., Twin Bean Hopper, Larger Mini-Fridge, Expanded Pastry Case) to raise their maximum capacity over time.

---

## 4. Hybrid Market Player Experience
Players have two ways to restock, creating a natural **save money vs. save time** trade-off. Both modes share the same underlying Cart, Inventory, and `Stock Full` lock logic.

### 4.1 Walk-Up Stall-Front Market (Grocery Style)
* **Best For:** Planned restocks before/after a shift or during quiet lulls.
* **Flow:**
  1. Player uses **Go Outside** and walks up to the scenery's unique market stall, cart, or kiosk.
  2. Interacting smoothly shifts the camera to face the vendor's display.
  3. Player taps physical 3D props on the stall (bean sacks, milk crates, pastry trays) or uses the compact bottom cart bar to add items.
  4. Items at sufficient stock appear dimmed (`Stock Full`).
  5. Checkout plays a scenery-specific sound cue and restocks the café.
* **Advantage:** **No delivery fee** + **Scenery Regional Perk** (discount on a local specialty).

### 4.2 Online Supplier App + Delivery Rider (Emergency Style)
* **Best For:** Mid-shift rushes when customer mood meters (1–2 min) are ticking down and leaving the counter is too risky.
* **Flow:**
  1. Player taps the **Supplier Tablet** on the counter (or HUD icon) to open the glassmorphism market app.
  2. Player adds depleted items to the cart and places the order.
  3. A **delivery rider** arrives outside the shop window after a short 10–15 second timer and drops a supply crate by the door.
  4. Player taps the crate at the entrance to unpack and refill stations.
* **Trade-off:** Includes a **15–25% rush delivery fee**.

---

## 5. Scenery-Specific Market Themes
Each of the 8 outdoor sceneries features a unique stall prop, UI accent, checkout audio cue, delivery courier style, and optional regional perk—all driven by a single config object.

| Scenery | Walk-Up Market Concept | Delivery Courier Style | Regional Perk |
| :--- | :--- | :--- | :--- |
| **Busy Street** | Corner Bodega / Wholesale Van | Standard delivery scooter | Balanced standard pricing |
| **Cyberpunk Neon** | Holographic Synth-Kiosk | Autonomous hover-drone | Random "flash sale" item each shift |
| **Eiffel Tower** | Parisian *Marché* & Patisserie Cart | Classic bicycle with wicker basket | Discount on Pastries |
| **Japanese Tranquility** | Lantern-lit *Shotengai* / *Konbini* Stall | Compact kei-scooter | Discount on Milk & Syrup Packs |
| **Switzerland Hilltop** | Snow-dusted Alpine Dairy Chalet Stand | Snow-geared courier / sled drop | Cheaper Milk with higher yield |
| **Brazilian Favela** | Colorful Street *Feira* Roaster Stall | Nimble street moto courier | Discount on Coffee Beans |
| **Mayon Volcano** | Warm String-Lit *Palengke* / *Sari-Sari* Stall | Local scooter / trike drop-off | Discount on Cups & Lids / bundles |
| **Mt. Everest** | Base-Camp Supply Tent & Radio Manifest | Cold-weather supply runner | Higher supply cost, offset by higher tips |

---

## 6. Technical Architecture & Mobile Optimization
* **Single Exterior Prop per Scenery:** Avoid walkable 3D supermarket interiors to keep draw calls, texture memory, and load times low on mobile WebGL.
* **Config-Driven Design:**
  * `InventoryManager`: Centralized state for `current`, `max`, per-recipe consumption, refill locks, and Beta toggle checks.
  * `MARKET_THEMES`: A single dictionary keyed by scenery ID that swaps the 3D stall prop, glassmorphism accent colors, checkout SFX, courier mesh, and regional price multipliers.
* **Save Compatibility:** Store inventory state under a separate namespace (e.g., `betaInventory`) in `localStorage` so toggling Beta mode on/off never corrupts classic save data.

---

## 7. Phased Rollout Roadmap
* **Phase 1 (Beta v0.1 — Core Loop & Delivery):**
  * Add the **`[BETA]`** toggle in Settings/Menu.
  * Implement `InventoryManager`, stock depletion, `Stock Full` cap, and low-stock cues.
  * Launch the **Online Supplier App** reusing the existing delivery rider system.
* **Phase 2 (Beta v0.2 — Scenery Stalls & Perks):**
  * Add the 8 lightweight procedural walk-up stalls along each scenery's outdoor path.
  * Wire up `MARKET_THEMES` regional discounts, custom checkout SFX, and scenery-specific courier variations.
* **Phase 3 (Polish & Progression):**
  * Add Storage Upgrades and optional cat passive bonuses (e.g., bean efficiency or vendor discounts).
  * Gather player feedback before deciding whether to graduate the feature out of Beta.