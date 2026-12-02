import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  BatteryFull,
  Coffee,
  Croissant,
  CupSoda,
  LifeBuoy,
  MapPin,
  Milk,
  Minus,
  PackageCheck,
  Plus,
  ShoppingBag,
  Signal,
  Sparkles,
  Store,
  Truck,
  Wifi,
  X,
} from 'lucide-react';
import {
  BetaInventoryState,
  INVENTORY_CATEGORIES,
  INVENTORY_CATEGORY_ORDER,
  InventoryCategoryId,
  MarketCart,
  canClaimEmergencyCarePack,
  getCatMarketPerk,
  getCategoryStockRatio,
  getMarketTheme,
  getMaxCapacity,
  isPhysicalMarketAvailable,
  isStockFull,
  isStockLow,
  quoteCategoryPack,
  quoteMarketCart,
} from '../game/marketInventory';
import { CafeCatId, SceneryId, getCafeCatSpec } from '../game/rules';

interface SupplierAppModalProps {
  betaInventory: BetaInventoryState;
  cash: number;
  activeScenery: SceneryId;
  equippedCatId: CafeCatId;
  cafeClockLabel?: string;
  highlightedCategory?: InventoryCategoryId | null;
  onPlaceOnlineOrder: (cart: MarketCart) => void;
  onUnpackSupplyCrate: () => void;
  onClaimEmergencyCarePack: () => void;
  onGoOutsideToStall: () => void;
  freeRestockVouchers?: number;
  onRedeemFreeRestockVoucher?: () => void;
  onClose: () => void;
}

const renderCategoryIcon = (cat: InventoryCategoryId) => {
  switch (cat) {
    case 'beans':
      return <Coffee className="w-4 h-4 text-amber-400 shrink-0" strokeWidth={2.1} />;
    case 'milk':
      return <Milk className="w-4 h-4 text-sky-200 shrink-0" strokeWidth={2.1} />;
    case 'syrup':
      return <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" strokeWidth={2.1} />;
    case 'cups':
      return <CupSoda className="w-4 h-4 text-amber-300 shrink-0" strokeWidth={2.1} />;
    case 'pastries':
      return <Croissant className="w-4 h-4 text-orange-300 shrink-0" strokeWidth={2.1} />;
  }
};

export const SupplierAppModal: React.FC<SupplierAppModalProps> = ({
  betaInventory,
  cash,
  activeScenery,
  equippedCatId,
  cafeClockLabel = '9:41 AM',
  highlightedCategory = null,
  onPlaceOnlineOrder,
  onUnpackSupplyCrate,
  onClaimEmergencyCarePack,
  onGoOutsideToStall,
  freeRestockVouchers = 0,
  onRedeemFreeRestockVoucher,
  onClose,
}) => {
  const [cart, setCart] = useState<MarketCart>(() => {
    if (highlightedCategory && !isStockFull(betaInventory, highlightedCategory, 0, activeScenery)) {
      return { [highlightedCategory]: 1 };
    }
    return {};
  });

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const theme = getMarketTheme(activeScenery);
  const catSpec = getCafeCatSpec(equippedCatId);
  const catPerk = getCatMarketPerk(equippedCatId);
  const physicalMarketOpen = isPhysicalMarketAvailable(betaInventory, activeScenery);
  const quote = quoteMarketCart(
    cart,
    'online',
    activeScenery,
    equippedCatId,
    betaInventory.flashSaleCategory
  );
  const deliveryActive = Boolean(betaInventory.pendingDelivery);
  const crateWaiting = Boolean(betaInventory.awaitingCrateUnpack);
  const carePackEligible = canClaimEmergencyCarePack(
    betaInventory,
    cash,
    activeScenery,
    equippedCatId
  );

  const adjustCart = (cat: InventoryCategoryId, delta: number) => {
    setCart((prev) => {
      const currentQty = prev[cat] || 0;
      const nextQty = Math.max(0, currentQty + delta);
      if (delta > 0 && isStockFull(betaInventory, cat, currentQty, activeScenery)) {
        return prev;
      }
      const copy = { ...prev };
      if (nextQty <= 0) delete copy[cat];
      else copy[cat] = nextQty;
      return copy;
    });
  };

  const canAfford = quote.totalPacks > 0 && cash >= quote.totalCost;

  return (
    <div
      data-testid="supplier-app-modal"
      className="absolute inset-0 hud-safe-frame z-50 flex items-center justify-end sm:justify-center sm:pl-[20%] bg-black/52 p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="supplier-app-title"
      onClick={onClose}
    >
      {/* Realistic Matte-Titanium Smartphone Hardware Chassis */}
      <div
        className="relative w-full max-w-[392px] h-full max-h-[680px] rounded-[40px] p-[9px] bg-gradient-to-b from-[#3f3f46] via-[#27272a] to-[#18181b] shadow-[0_32px_72px_-12px_rgba(0,0,0,0.92),inset_0_1px_1px_rgba(255,255,255,0.22)] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Side machined volume & power buttons */}
        <div
          aria-hidden="true"
          className="hidden sm:block absolute -left-[3px] top-24 w-[3px] h-9 rounded-l bg-[#52525b]"
        />
        <div
          aria-hidden="true"
          className="hidden sm:block absolute -left-[3px] top-36 w-[3px] h-11 rounded-l bg-[#52525b]"
        />
        <div
          aria-hidden="true"
          className="hidden sm:block absolute -right-[3px] top-32 w-[3px] h-14 rounded-r bg-[#52525b]"
        />

        {/* Inner OLED Smartphone Display */}
        <div className="flex-1 min-h-0 rounded-[32px] bg-[#0B0C10] border border-white/10 text-zinc-100 flex flex-col overflow-hidden">
          {/* Phone Status Bar + Dynamic Island */}
          <div className="px-5 pt-2.5 pb-1.5 flex items-center justify-between text-[11px] font-mono font-semibold text-zinc-200 shrink-0 select-none">
            <span className="tabular-nums tracking-tight">{cafeClockLabel}</span>
            <div
              aria-hidden="true"
              className="w-24 h-5 rounded-full bg-black border border-white/10 flex items-center justify-end pr-2"
            >
              <span className="w-2 h-2 rounded-full bg-[#1e293b] border border-[#38bdf8]/40" />
            </div>
            <div className="flex items-center gap-1.5 text-zinc-200">
              <Signal className="w-3 h-3" strokeWidth={2.3} />
              <Wifi className="w-3 h-3" strokeWidth={2.3} />
              <BatteryFull className="w-3.5 h-3.5 text-emerald-400" strokeWidth={2.2} />
            </div>
          </div>

          {/* Klasik Express App Top Bar */}
          <div className="px-4 py-2.5 border-b border-white/10 flex items-center justify-between gap-2 bg-[#111319] shrink-0">
            <div className="min-w-0">
              <div className="text-[10px] font-mono uppercase tracking-wider text-amber-300 truncate">
                Barista Supply Phone · Beta
              </div>
              <h2
                id="supplier-app-title"
                className="text-sm sm:text-base font-bold tracking-tight text-white truncate"
              >
                Klasik Express
              </h2>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              <span
                data-testid="supplier-cash-readout"
                className="text-xs font-mono font-bold tabular-nums text-emerald-300 px-2 py-1 rounded-lg bg-emerald-950/70 border border-emerald-500/35"
              >
                ${Math.round(cash).toLocaleString()}
              </span>
              <button
                type="button"
                data-testid="btn-close-supplier-app"
                onClick={onClose}
                aria-label="Put Down Barista Phone"
                className="w-8 h-8 rounded-full bg-white/[0.08] hover:bg-white/[0.16] border border-white/12 flex items-center justify-center text-zinc-200 cursor-pointer transition-colors"
              >
                <X className="w-4 h-4" strokeWidth={2.2} />
              </button>
            </div>
          </div>

          {/* Scrollable Phone App Body */}
          <div className="flex-1 min-h-0 overflow-y-auto no-scrollbar px-3.5 py-3 space-y-2.5">
            {/* Regional Dispatch Card: Unique Courier & Vehicle + Cat Perk */}
            <div className="p-2.5 rounded-2xl bg-[#151821] border border-white/10 space-y-1.5">
              <div className="flex items-start justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  <div className="w-8 h-8 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-300 shrink-0">
                    <Truck className="w-4 h-4" strokeWidth={2.2} />
                  </div>
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-white truncate">
                      {theme.courierLabel}
                    </div>
                    <div className="text-[11px] text-zinc-400 truncate">
                      {theme.courierDetailLabel}
                    </div>
                  </div>
                </div>
                <span className="text-[10px] font-mono font-semibold text-amber-300 whitespace-nowrap shrink-0">
                  +{Math.round(quote.deliveryFeeRate * 100)}% fee
                </span>
              </div>

              <div className="pt-1.5 border-t border-white/8 space-y-0.5 text-[11px]">
                <div className="text-zinc-300 truncate">{theme.regionalPerkLabel}</div>
                <div className="text-zinc-400 truncate">
                  {catSpec.name}: <strong className="text-zinc-200">{catPerk.summary}</strong>
                </div>
              </div>
            </div>

            {/* Live Courier ETA Tracking Card */}
            {deliveryActive && betaInventory.pendingDelivery && (
              <div
                data-testid="supplier-delivery-progress"
                className="p-2.5 rounded-2xl bg-amber-500/14 border border-amber-400/40 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <MapPin className="w-4 h-4 text-amber-300 shrink-0" strokeWidth={2.2} />
                    <div className="min-w-0">
                      <div className="text-xs font-bold text-amber-200 truncate">
                        {betaInventory.pendingDelivery.courierLabel} en route
                      </div>
                      <div className="text-[11px] text-zinc-300 truncate">
                        Dropping crate by your front doorway
                      </div>
                    </div>
                  </div>
                  <span className="text-sm font-mono font-bold tabular-nums text-amber-300 shrink-0">
                    {Math.ceil(betaInventory.pendingDelivery.etaSec)}s
                  </span>
                </div>
                <div className="w-full h-1.5 rounded-full bg-black/45 overflow-hidden">
                  <div
                    className="h-full bg-amber-400 transition-all duration-200"
                    style={{
                      width: `${Math.max(
                        6,
                        Math.min(
                          100,
                          Math.round(
                            (1 -
                              betaInventory.pendingDelivery.etaSec /
                                Math.max(1, betaInventory.pendingDelivery.totalEtaSec)) *
                              100
                          )
                        )
                      )}%`,
                    }}
                  />
                </div>
              </div>
            )}

            {/* Delivered Supply Crate Unpack Card */}
            {crateWaiting && (
              <div
                data-testid="supplier-crate-ready-banner"
                className="p-2.5 rounded-2xl bg-emerald-500/14 border border-emerald-400/40 flex items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <PackageCheck className="w-4 h-4 text-emerald-300 shrink-0" strokeWidth={2.2} />
                  <div className="text-xs min-w-0">
                    <div className="font-bold text-emerald-200">Crate At Front Door</div>
                    <div className="text-[11px] text-zinc-300 truncate">
                      Unpack to refill bar stations
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="btn-supplier-unpack-crate"
                  onClick={() => {
                    onUnpackSupplyCrate();
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-zinc-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  Unpack
                </button>
              </div>
            )}

            {/* Broke Safety Net: Emergency Care Pack */}
            {carePackEligible && (
              <div
                data-testid="supplier-emergency-care-pack"
                className="p-2.5 rounded-2xl bg-rose-500/14 border border-rose-400/40 flex items-center justify-between gap-2.5"
              >
                <div className="flex items-center gap-2 min-w-0">
                  <LifeBuoy className="w-4 h-4 text-rose-300 shrink-0" strokeWidth={2.2} />
                  <div className="text-xs min-w-0">
                    <div className="font-bold text-rose-200">Emergency Care Pack</div>
                    <div className="text-[11px] text-zinc-300">
                      Free +8 refill for empty essentials
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="btn-claim-emergency-care-pack"
                  onClick={() => {
                    onClaimEmergencyCarePack();
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-rose-400 hover:bg-rose-300 text-zinc-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  Claim Free
                </button>
              </div>
            )}

            {/* 7-Day Welcome Track: Free Full Market Restock Voucher ($0) */}
            {freeRestockVouchers > 0 && onRedeemFreeRestockVoucher && (
              <div
                data-testid="supplier-free-restock-voucher"
                className="p-2.5 rounded-2xl bg-emerald-500/14 border border-emerald-400/45 flex items-center justify-between gap-2.5"
              >
                <div className="min-w-0">
                  <div className="text-xs font-bold text-emerald-200">
                    Free Full Restock Voucher ({freeRestockVouchers}x)
                  </div>
                  <div className="text-[11px] text-zinc-300">
                    Instantly fills all 5 pantry bins &amp; grinder hopper for $0
                  </div>
                </div>
                <button
                  type="button"
                  data-testid="btn-supplier-redeem-voucher"
                  onClick={() => {
                    onRedeemFreeRestockVoucher();
                    onClose();
                  }}
                  className="px-3 py-1.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-zinc-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
                >
                  Redeem $0
                </button>
              </div>
            )}

            {/* 5 Ingredient Category Stock Cards */}
            <div className="space-y-2">
              {INVENTORY_CATEGORY_ORDER.map((cat) => {
                const spec = INVENTORY_CATEGORIES[cat];
                const cur = betaInventory.stock[cat] ?? 0;
                const max = getMaxCapacity(cat, betaInventory.storageUpgrades);
                const ratio = getCategoryStockRatio(betaInventory, cat);
                const pct = Math.round(ratio * 100);
                const qty = cart[cat] || 0;
                const lockedFull = isStockFull(betaInventory, cat, 0, activeScenery);
                const capReachedWithCart = isStockFull(betaInventory, cat, qty, activeScenery);
                const low = isStockLow(betaInventory, cat);
                const priceInfo = quoteCategoryPack(
                  cat,
                  activeScenery,
                  equippedCatId,
                  betaInventory.flashSaleCategory
                );
                const isHighlighted = highlightedCategory === cat;

                return (
                  <div
                    key={cat}
                    data-testid={`supplier-row-${cat}`}
                    className={`p-2.5 rounded-2xl border flex items-center justify-between gap-2.5 transition-colors ${
                      isHighlighted
                        ? 'bg-amber-500/12 border-amber-400/45'
                        : 'bg-[#141720] border-white/8'
                    }`}
                  >
                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex items-center gap-1.5">
                        {renderCategoryIcon(cat)}
                        <span className="text-xs font-bold text-white truncate">
                          {spec.shortLabel}
                        </span>
                        {low && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] font-semibold text-rose-300 shrink-0">
                            <AlertTriangle className="w-3 h-3" strokeWidth={2.2} />
                            <span>{cur === 0 ? 'Empty' : 'Low'}</span>
                          </span>
                        )}
                        {priceInfo.isFlashSale ? (
                          <span className="text-[10px] font-mono font-bold text-cyan-300 shrink-0">
                            -{priceInfo.discountPct}%
                          </span>
                        ) : priceInfo.discountPct > 0 ? (
                          <span className="text-[10px] font-mono font-semibold text-emerald-300 shrink-0">
                            -{priceInfo.discountPct}%
                          </span>
                        ) : null}
                      </div>

                      <div className="flex items-center gap-2">
                        <div className="flex-1 h-1.5 rounded-full bg-zinc-800 overflow-hidden">
                          <div
                            className={`h-full transition-all duration-200 ${
                              cur === 0
                                ? 'bg-rose-500'
                                : low
                                ? 'bg-amber-400'
                                : lockedFull
                                ? 'bg-emerald-400'
                                : 'bg-zinc-200'
                            }`}
                            style={{ width: `${Math.max(0, Math.min(100, pct))}%` }}
                          />
                        </div>
                        <span className="text-[10px] font-mono tabular-nums text-zinc-300 shrink-0">
                          {cur}/{max}
                        </span>
                      </div>

                      <div className="text-[10px] text-zinc-400 font-mono tabular-nums">
                        +{priceInfo.packUnits} {spec.unitLabel} · ${priceInfo.unitCost}
                      </div>
                    </div>

                    <div className="shrink-0">
                      {lockedFull ? (
                        <span
                          data-testid={`supplier-stock-full-${cat}`}
                          className="px-2.5 py-1.5 rounded-xl bg-zinc-800/90 border border-white/10 text-[11px] font-semibold text-zinc-400 whitespace-nowrap"
                        >
                          Stock Full
                        </span>
                      ) : (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            aria-label={`Remove 1 ${spec.label} pack`}
                            disabled={qty <= 0 || deliveryActive || crateWaiting}
                            onClick={() => adjustCart(cat, -1)}
                            className="w-8 h-8 rounded-xl bg-white/[0.07] hover:bg-white/[0.15] disabled:opacity-35 border border-white/10 flex items-center justify-center text-white cursor-pointer transition-colors"
                          >
                            <Minus className="w-3.5 h-3.5" strokeWidth={2.4} />
                          </button>
                          <span
                            data-testid={`supplier-qty-${cat}`}
                            className="w-5 text-center text-xs font-mono font-bold tabular-nums text-white"
                          >
                            {qty}
                          </span>
                          <button
                            type="button"
                            data-testid={`btn-supplier-add-${cat}`}
                            aria-label={`Add 1 ${spec.label} pack`}
                            disabled={capReachedWithCart || deliveryActive || crateWaiting}
                            onClick={() => adjustCart(cat, 1)}
                            className="w-8 h-8 rounded-xl bg-amber-400 hover:bg-amber-300 disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 font-bold flex items-center justify-center cursor-pointer transition-colors"
                          >
                            <Plus className="w-3.5 h-3.5" strokeWidth={2.6} />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Phone Bottom Checkout Dock + Home Indicator */}
          <div className="px-3.5 pt-2.5 pb-2 border-t border-white/10 bg-[#111319] space-y-2 shrink-0">
            <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-zinc-400">
              <span>
                Sub <strong className="text-zinc-100">${quote.subtotal}</strong> · Fee{' '}
                <strong className="text-amber-300">${quote.deliveryFee}</strong>
              </span>
              {physicalMarketOpen ? (
                <button
                  type="button"
                  data-testid="btn-supplier-visit-market"
                  onClick={() => {
                    onClose();
                    onGoOutsideToStall();
                  }}
                  className="inline-flex items-center gap-1 text-emerald-300 hover:text-emerald-200 font-sans font-semibold cursor-pointer"
                >
                  <Store className="w-3 h-3 shrink-0" strokeWidth={2.2} />
                  <span>{theme.marketEntryLabel} (0%)</span>
                </button>
              ) : (
                <span className="text-[10px] font-sans text-zinc-400 truncate">
                  {theme.accessType === 'mobile_van'
                    ? 'Market van away this shift'
                    : 'Online delivery zone'}
                </span>
              )}
            </div>

            <button
              type="button"
              data-testid="btn-supplier-place-order"
              disabled={!canAfford || deliveryActive || crateWaiting}
              onClick={() => {
                onPlaceOnlineOrder(cart);
                onClose();
              }}
              className="w-full py-2.5 px-4 rounded-2xl bg-amber-400 hover:bg-amber-300 disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 text-xs font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors"
            >
              <ShoppingBag className="w-4 h-4 shrink-0" strokeWidth={2.3} />
              <span className="tabular-nums">
                {quote.totalPacks > 0
                  ? `Dispatch ${theme.courierLabel} · $${quote.totalCost}`
                  : 'Tap + to Build Supply Order'}
              </span>
            </button>

            {/* Realistic smartphone bottom home bar */}
            <div className="pt-0.5 flex justify-center" aria-hidden="true">
              <div className="w-28 h-1 rounded-full bg-white/25" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
