import React, { useState } from 'react';
import { ChevronDown, ChevronUp, ShoppingBag, Trash2 } from 'lucide-react';
import {
  BetaInventoryState,
  INVENTORY_CATEGORIES,
  INVENTORY_CATEGORY_ORDER,
  InventoryCategoryId,
  MarketCart,
  getMarketTheme,
  getMaxCapacity,
  isStockFull,
  quoteCategoryPack,
  quoteMarketCart,
} from '../game/marketInventory';
import { CafeCatId, SceneryId } from '../game/rules';
import { MarketProductIcon } from './MarketProductIcon';

interface WalkupMarketBarProps {
  betaInventory: BetaInventoryState;
  cash: number;
  activeScenery: SceneryId;
  equippedCatId: CafeCatId;
  cart: MarketCart;
  onAddPack: (category: InventoryCategoryId) => void;
  onClearCart: () => void;
  onCheckout: () => void;
  freeRestockVouchers?: number;
  onRedeemFreeRestockVoucher?: () => void;
  collapsed?: boolean;
  onCollapsedChange?: (next: boolean) => void;
  hideCollapsedPill?: boolean;
  compact?: boolean;
}

/**
 * Compact collapsible bottom cart dock for Walk-Up Outdoor & Indoor Market Stalls.
 * Keeps <= 15% mobile height so the 3D stall and clickable physical goods remain unobstructed.
 */
export const WalkupMarketBar: React.FC<WalkupMarketBarProps> = ({
  betaInventory,
  cash,
  activeScenery,
  equippedCatId,
  cart,
  onAddPack,
  onClearCart,
  onCheckout,
  freeRestockVouchers = 0,
  onRedeemFreeRestockVoucher,
  collapsed: controlledCollapsed,
  onCollapsedChange,
  hideCollapsedPill = false,
  compact = false,
}) => {
  const [internalCollapsed, setInternalCollapsed] = useState(false);
  const collapsed = controlledCollapsed !== undefined ? controlledCollapsed : internalCollapsed;
  const setCollapsed = (next: boolean) => {
    if (onCollapsedChange) onCollapsedChange(next);
    else setInternalCollapsed(next);
  };
  const theme = getMarketTheme(activeScenery);
  const quote = quoteMarketCart(
    cart,
    'walkup',
    activeScenery,
    equippedCatId,
    betaInventory.flashSaleCategory
  );
  const canCheckout = quote.totalPacks > 0 && cash >= quote.totalCost;

  if (collapsed) {
    if (hideCollapsedPill) return null;
    return (
      <div className="pointer-events-auto flex items-center gap-2">
        <button
          type="button"
          data-testid="btn-expand-walkup-cart"
          onClick={() => setCollapsed(false)}
          className="px-3.5 py-2 rounded-xl bg-[#09090B]/90 border border-white/15 text-xs font-semibold text-white flex items-center gap-2 cursor-pointer shadow-xl whitespace-nowrap"
        >
          <ChevronUp className="w-3.5 h-3.5 text-amber-300" strokeWidth={2.3} />
          <span>{theme.stallName}</span>
          {quote.totalPacks > 0 && (
            <span className="font-mono tabular-nums text-amber-300">
              · {quote.totalPacks} pack(s) · ${quote.totalCost}
            </span>
          )}
        </button>
      </div>
    );
  }

  return (
    <div
      data-testid="walkup-market-bar"
      className={`pointer-events-auto w-full max-w-3xl bg-[#09090B]/92 border border-white/15 shadow-2xl ${
        compact ? 'rounded-xl px-2.5 py-1.5 space-y-1.5' : 'rounded-2xl px-3 py-2 space-y-2'
      }`}
    >
      {/* Slim Header Line: Stall Name · 0% Delivery Fee · Regional Perk · Cash & Collapse */}
      <div className="flex items-center justify-between gap-2 text-[11px]">
        <div className="flex items-center gap-1.5 min-w-0 text-zinc-300 truncate">
          <span className="font-bold text-white whitespace-nowrap">{theme.stallName}</span>
          <span className="text-zinc-600">·</span>
          <span className="text-emerald-300 font-medium whitespace-nowrap">0% Fee</span>
          {!compact && (
            <>
              <span className="hidden sm:inline text-zinc-600">·</span>
              <span className="hidden sm:inline truncate text-zinc-400">
                {theme.regionalPerkLabel}
              </span>
            </>
          )}
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <span className="font-mono font-bold tabular-nums text-emerald-300">
            ${Math.round(cash).toLocaleString()}
          </span>
          <button
            type="button"
            data-testid="btn-collapse-walkup-cart"
            onClick={() => setCollapsed(true)}
            aria-label="Hide market cart bar"
            className="w-7 h-7 rounded-lg bg-white/[0.06] hover:bg-white/[0.14] text-zinc-300 flex items-center justify-center cursor-pointer"
          >
            <ChevronDown className="w-3.5 h-3.5" strokeWidth={2.3} />
          </button>
        </div>
      </div>

      {/* Single-Row Goods Strip + Checkout CTA */}
      <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
        {INVENTORY_CATEGORY_ORDER.map((cat) => {
          const spec = INVENTORY_CATEGORIES[cat];
          const qty = cart[cat] || 0;
          const cur = betaInventory.stock[cat] ?? 0;
          const max = getMaxCapacity(cat, betaInventory.storageUpgrades);
          const locked = isStockFull(betaInventory, cat, qty, activeScenery);
          const price = quoteCategoryPack(
            cat,
            activeScenery,
            equippedCatId,
            betaInventory.flashSaleCategory
          );

          return (
            <button
              key={cat}
              type="button"
              data-testid={`btn-walkup-add-${cat}`}
              disabled={locked}
              onClick={() => onAddPack(cat)}
              title={
                locked
                  ? `${spec.label} is at sufficient stock (${cur}/${max})`
                  : `Add +${price.packUnits} ${spec.label} ($${price.unitCost})`
              }
              className={`px-2 py-1.5 rounded-xl border text-left transition-colors whitespace-nowrap shrink-0 flex items-center gap-2 cursor-pointer ${
                locked
                  ? 'bg-zinc-900/75 border-white/8 text-zinc-500 cursor-not-allowed'
                  : qty > 0
                  ? 'bg-amber-500/18 border-amber-400/50 text-white'
                  : 'bg-white/[0.06] hover:bg-white/[0.14] border-white/12 text-zinc-100'
              }`}
            >
              <MarketProductIcon category={cat} size="sm" dimmed={locked} />
              <div className="min-w-0">
                <div className="flex items-center justify-between gap-2 text-[11px] font-semibold leading-tight">
                  <span>{spec.shortLabel}</span>
                  <span className="font-mono tabular-nums text-[10px] text-amber-300">
                    {locked ? 'Full' : `$${price.unitCost}`}
                  </span>
                </div>
                <div className="text-[10px] font-mono tabular-nums text-zinc-400 leading-tight mt-0.5">
                  {cur}/{max}
                  {qty > 0 ? ` (+${qty})` : ''}
                </div>
              </div>
            </button>
          );
        })}

        {quote.totalPacks > 0 && (
          <button
            type="button"
            data-testid="btn-walkup-clear"
            onClick={onClearCart}
            aria-label="Clear market cart"
            className="w-9 h-9 rounded-xl bg-white/[0.06] hover:bg-white/[0.14] border border-white/12 text-zinc-300 flex items-center justify-center shrink-0 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" strokeWidth={2.2} />
          </button>
        )}

        {freeRestockVouchers > 0 && onRedeemFreeRestockVoucher && (
          <button
            type="button"
            data-testid="btn-walkup-redeem-voucher"
            onClick={onRedeemFreeRestockVoucher}
            className="px-3 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-zinc-950 text-xs font-bold whitespace-nowrap shrink-0 cursor-pointer transition-colors"
          >
            Free Full Restock ({freeRestockVouchers}x · $0)
          </button>
        )}

        <button
          type="button"
          data-testid="btn-walkup-checkout"
          disabled={!canCheckout}
          onClick={onCheckout}
          className="ml-auto px-3.5 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 disabled:bg-zinc-800 disabled:text-zinc-500 text-zinc-950 text-xs font-bold flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
        >
          <ShoppingBag className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
          <span className="tabular-nums">
            {quote.totalPacks > 0 ? `Buy · $${quote.totalCost}` : 'Tap Stall Goods'}
          </span>
        </button>
      </div>
    </div>
  );
};
