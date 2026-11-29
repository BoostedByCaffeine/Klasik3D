import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  Coffee,
  Croissant,
  CupSoda,
  LifeBuoy,
  Milk,
  Minus,
  PackageCheck,
  Plus,
  ShoppingBag,
  Sparkles,
  Truck,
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
  highlightedCategory?: InventoryCategoryId | null;
  onPlaceOnlineOrder: (cart: MarketCart) => void;
  onUnpackSupplyCrate: () => void;
  onClaimEmergencyCarePack: () => void;
  onGoOutsideToStall: () => void;
  onClose: () => void;
}

const renderCategoryIcon = (cat: InventoryCategoryId) => {
  switch (cat) {
    case 'beans':
      return <Coffee className="w-4 h-4 text-amber-400 shrink-0" strokeWidth={2.1} />;
    case 'milk':
      return <Milk className="w-4 h-4 text-slate-200 shrink-0" strokeWidth={2.1} />;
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
  highlightedCategory = null,
  onPlaceOnlineOrder,
  onUnpackSupplyCrate,
  onClaimEmergencyCarePack,
  onGoOutsideToStall,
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
      className="absolute inset-0 hud-safe-frame z-50 flex items-center justify-center bg-black/72 p-2.5 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="supplier-app-title"
      onClick={onClose}
    >
      <div
        className="w-full max-w-2xl max-h-full flex flex-col rounded-2xl bg-[#111114] border border-white/14 text-zinc-100 shadow-[0_24px_64px_-12px_rgba(0,0,0,0.88)] overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between gap-3 px-4 py-3.5 border-b border-white/10 shrink-0">
          <div className="min-w-0">
            <div className="text-[11px] text-zinc-400 truncate">
              Online Supplier · Beta · {theme.courierLabel}
            </div>
            <h2
              id="supplier-app-title"
              className="text-base sm:text-lg font-bold tracking-tight text-white truncate"
            >
              Klasik Express Supply
            </h2>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <span
              data-testid="supplier-cash-readout"
              className="text-xs sm:text-sm font-mono font-bold tabular-nums text-emerald-300 px-2.5 py-1 rounded-lg bg-emerald-950/60 border border-emerald-500/30"
            >
              ${Math.round(cash).toLocaleString()}
            </span>
            <button
              type="button"
              data-testid="btn-close-supplier-app"
              onClick={onClose}
              aria-label="Close Supplier App"
              className="w-9 h-9 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 flex items-center justify-center text-zinc-200 cursor-pointer transition-colors"
            >
              <X className="w-4 h-4" strokeWidth={2.2} />
            </button>
          </div>
        </div>

        {/* Regional Perk + Cat Bonus Summary Strip */}
        <div className="px-4 py-2.5 bg-white/[0.03] border-b border-white/10 flex flex-wrap items-center justify-between gap-2 text-xs shrink-0">
          <div className="text-zinc-300">
            <span className="font-semibold text-amber-300">{theme.stallName}</span>
            <span className="mx-1.5 text-zinc-600">·</span>
            <span>{theme.regionalPerkLabel}</span>
          </div>
          <div className="text-zinc-400">
            <span>{catSpec.name}:</span>{' '}
            <span className="text-zinc-200">{catPerk.summary}</span>
          </div>
        </div>

        {/* Pending Courier / Waiting Crate / Broke Care-Pack Action Banners */}
        <div className="overflow-y-auto no-scrollbar p-4 space-y-3">
          {deliveryActive && betaInventory.pendingDelivery && (
            <div
              data-testid="supplier-delivery-progress"
              className="p-3 rounded-xl bg-amber-500/12 border border-amber-400/35 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <Truck className="w-4 h-4 text-amber-300 shrink-0" strokeWidth={2.2} />
                <div className="text-xs min-w-0">
                  <div className="font-semibold text-amber-200">
                    {betaInventory.pendingDelivery.courierLabel} en route
                  </div>
                  <div className="text-zinc-300">
                    Supply crate arrives at your front door shortly.
                  </div>
                </div>
              </div>
              <span className="text-sm font-mono font-bold tabular-nums text-amber-300 shrink-0">
                {Math.ceil(betaInventory.pendingDelivery.etaSec)}s
              </span>
            </div>
          )}

          {crateWaiting && (
            <div
              data-testid="supplier-crate-ready-banner"
              className="p-3 rounded-xl bg-emerald-500/12 border border-emerald-400/35 flex items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <PackageCheck className="w-4 h-4 text-emerald-300 shrink-0" strokeWidth={2.2} />
                <div className="text-xs">
                  <div className="font-semibold text-emerald-200">Supply Crate Delivered</div>
                  <div className="text-zinc-300">Unpack now to refill your counter stations.</div>
                </div>
              </div>
              <button
                type="button"
                data-testid="btn-supplier-unpack-crate"
                onClick={() => {
                  onUnpackSupplyCrate();
                  onClose();
                }}
                className="px-3.5 py-2 rounded-lg bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                Unpack Crate
              </button>
            </div>
          )}

          {carePackEligible && (
            <div
              data-testid="supplier-emergency-care-pack"
              className="p-3 rounded-xl bg-rose-500/12 border border-rose-400/35 flex flex-wrap items-center justify-between gap-3"
            >
              <div className="flex items-center gap-2.5 min-w-0">
                <LifeBuoy className="w-4 h-4 text-rose-300 shrink-0" strokeWidth={2.2} />
                <div className="text-xs">
                  <div className="font-semibold text-rose-200">Low Funds Protection Available</div>
                  <div className="text-zinc-300">
                    Claim a free Emergency Care Pack (+8 units for empty essentials) to keep brewing.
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
                className="px-3.5 py-2 rounded-lg bg-rose-400 hover:bg-rose-300 text-zinc-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
              >
                Claim Free Care Pack
              </button>
            </div>
          )}

          {/* 5 Ingredient Category Rows */}
          <div className="divide-y divide-white/10 border border-white/10 rounded-xl bg-[#16161A]">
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
                  className={`p-3 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3 ${
                    isHighlighted ? 'bg-amber-500/[0.07]' : ''
                  }`}
                >
                  {/* Left: Category Name & Stock Meter */}
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex items-center gap-2">
                      {renderCategoryIcon(cat)}
                      <span className="text-sm font-semibold text-white truncate">
                        {spec.label}
                      </span>
                      {low && (
                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-300">
                          <AlertTriangle className="w-3 h-3 shrink-0" strokeWidth={2.2} />
                          <span>{cur === 0 ? 'Empty' : 'Low Stock'}</span>
                        </span>
                      )}
                      {priceInfo.isFlashSale && (
                        <span className="text-[11px] font-semibold text-cyan-300">
                          · Flash Sale -{priceInfo.discountPct}%
                        </span>
                      )}
                      {!priceInfo.isFlashSale && priceInfo.discountPct > 0 && (
                        <span className="text-[11px] font-medium text-emerald-300">
                          · -{priceInfo.discountPct}%
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="flex-1 h-2 rounded-full bg-zinc-800 overflow-hidden max-w-[200px]">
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
                      <span className="text-xs font-mono tabular-nums text-zinc-300 whitespace-nowrap">
                        {cur}/{max} ({pct}%)
                      </span>
                    </div>

                    <div className="text-[11px] text-zinc-400 tabular-nums">
                      Pack: +{priceInfo.packUnits} {spec.unitLabel} · ${priceInfo.unitCost}
                    </div>
                  </div>

                  {/* Right: Stock Full Lock OR Stepper Controls */}
                  <div className="flex items-center gap-2 shrink-0">
                    {lockedFull ? (
                      <span
                        data-testid={`supplier-stock-full-${cat}`}
                        className="px-3 py-1.5 rounded-lg bg-zinc-800/90 border border-white/10 text-xs font-semibold text-zinc-400 whitespace-nowrap"
                      >
                        Stock Full
                      </span>
                    ) : (
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          aria-label={`Remove 1 ${spec.label} pack`}
                          disabled={qty <= 0 || deliveryActive || crateWaiting}
                          onClick={() => adjustCart(cat, -1)}
                          className="w-9 h-9 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] disabled:opacity-35 border border-white/12 flex items-center justify-center text-white cursor-pointer transition-colors"
                        >
                          <Minus className="w-3.5 h-3.5" strokeWidth={2.4} />
                        </button>
                        <span
                          data-testid={`supplier-qty-${cat}`}
                          className="w-7 text-center text-sm font-mono font-bold tabular-nums text-white"
                        >
                          {qty}
                        </span>
                        <button
                          type="button"
                          data-testid={`btn-supplier-add-${cat}`}
                          aria-label={`Add 1 ${spec.label} pack`}
                          disabled={capReachedWithCart || deliveryActive || crateWaiting}
                          onClick={() => adjustCart(cat, 1)}
                          className="w-9 h-9 rounded-lg bg-amber-500 hover:bg-amber-400 disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 font-bold flex items-center justify-center cursor-pointer transition-colors"
                        >
                          <Plus className="w-3.5 h-3.5" strokeWidth={2.5} />
                        </button>
                      </div>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Footer Checkout Bar */}
        <div className="px-4 py-3 border-t border-white/10 bg-[#0D0D10] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-xs text-zinc-300 space-y-0.5 tabular-nums">
            <div>
              Subtotal: <span className="font-mono text-white">${quote.subtotal}</span>
              <span className="mx-1.5 text-zinc-600">·</span>
              Rush Fee ({Math.round(quote.deliveryFeeRate * 100)}%):{' '}
              <span className="font-mono text-amber-300">${quote.deliveryFee}</span>
            </div>
            <button
              type="button"
              onClick={() => {
                onClose();
                onGoOutsideToStall();
              }}
              className="text-[11px] text-emerald-300 hover:text-emerald-200 underline underline-offset-2 cursor-pointer"
            >
              Skip rush fee — walk outside to {theme.stallName} (0% fee)
            </button>
          </div>

          <button
            type="button"
            data-testid="btn-supplier-place-order"
            disabled={!canAfford || deliveryActive || crateWaiting}
            onClick={() => {
              onPlaceOnlineOrder(cart);
              onClose();
            }}
            className="px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 text-xs sm:text-sm font-bold flex items-center gap-2 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            <ShoppingBag className="w-4 h-4 shrink-0" strokeWidth={2.3} />
            <span className="tabular-nums">
              {quote.totalPacks > 0
                ? `Order Rush Crate · $${quote.totalCost}`
                : 'Select Items to Order'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
