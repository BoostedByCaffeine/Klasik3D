import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Camera,
  ChevronDown,
  ChevronUp,
  CloudSnow,
  Compass,
  Eye,
  EyeOff,
  Home,
  Mountain,
  ShoppingBag,
  Store,
} from 'lucide-react';
import {
  CafeCatId,
  ClimateState,
  SceneryId,
  getScenerySpec,
  isAlwaysWinterScenery,
} from '../game/rules';
import {
  OUTDOOR_VANTAGE_LIST,
  OutdoorVantageKey,
} from '../game/OutdoorOverlookController';
import {
  BetaInventoryState,
  InventoryCategoryId,
  MarketCart,
  getMarketTheme,
  isPhysicalMarketAvailable,
  quoteMarketCart,
} from '../game/marketInventory';
import { WalkupMarketBar } from './WalkupMarketBar';

interface OutdoorOverlookOverlayProps {
  activeScenery: SceneryId;
  activeVantage: OutdoorVantageKey;
  isSnowing: boolean;
  climateState: ClimateState;
  waitingOrdersCount: number;
  betaInventory?: BetaInventoryState;
  cash?: number;
  equippedCatId?: CafeCatId;
  walkupCart?: MarketCart;
  onAddWalkupPack?: (category: InventoryCategoryId) => void;
  onClearWalkupCart?: () => void;
  onCheckoutWalkupCart?: () => void;
  freeRestockVouchers?: number;
  onRedeemFreeRestockVoucher?: () => void;
  onSelectVantage: (vantage: OutdoorVantageKey) => void;
  onBackInside: () => void;
}

export const OutdoorOverlookOverlay: React.FC<OutdoorOverlookOverlayProps> = ({
  activeScenery,
  activeVantage,
  isSnowing,
  climateState,
  waitingOrdersCount,
  betaInventory,
  cash = 0,
  equippedCatId = 'champy',
  walkupCart = {},
  onAddWalkupPack,
  onClearWalkupCart,
  onCheckoutWalkupCart,
  freeRestockVouchers = 0,
  onRedeemFreeRestockVoucher,
  onSelectVantage,
  onBackInside,
}) => {
  const [photoModeHidden, setPhotoModeHidden] = useState(false);
  const [isCompactMobile, setIsCompactMobile] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.innerHeight <= 540 || window.innerWidth < 768
      : false
  );
  const [cartCollapsed, setCartCollapsed] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.innerHeight <= 540 || window.innerWidth < 768
      : false
  );

  useEffect(() => {
    const onResize = () => {
      const compact = window.innerHeight <= 540 || window.innerWidth < 768;
      setIsCompactMobile((prev) => {
        if (prev !== compact) {
          setCartCollapsed(compact);
        }
        return compact;
      });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const scenerySpec = getScenerySpec(activeScenery);
  const alwaysWinter = isAlwaysWinterScenery(activeScenery);
  const betaEnabled = Boolean(betaInventory?.enabled);
  const marketTheme = getMarketTheme(activeScenery);
  const physicalMarketOpen = Boolean(
    betaInventory && isPhysicalMarketAvailable(betaInventory, activeScenery)
  );
  const isInsideMarketStore =
    betaEnabled &&
    activeVantage === 'market' &&
    marketTheme.accessType === 'indoor_store';
  const showWalkupMarketControls = Boolean(
    betaEnabled &&
      activeVantage === 'market' &&
      physicalMarketOpen &&
      betaInventory &&
      onAddWalkupPack &&
      onClearWalkupCart &&
      onCheckoutWalkupCart
  );
  const walkupQuote =
    showWalkupMarketControls && betaInventory
      ? quoteMarketCart(
          walkupCart,
          'walkup',
          activeScenery,
          equippedCatId,
          betaInventory.flashSaleCategory
        )
      : null;

  const renderVantageIcon = (key: OutdoorVantageKey) => {
    if (key === 'porch') return <Home className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />;
    if (key === 'overlook') return <Mountain className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />;
    if (key === 'market') return <ShoppingBag className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />;
    return <Store className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />;
  };

  const hintText = (() => {
    if (betaEnabled && activeVantage === 'market' && physicalMarketOpen) {
      return marketTheme.accessType === 'indoor_store'
        ? `Inside ${marketTheme.stallName} (${marketTheme.vendorName}) · Drag 360° to look around · Tap 3D goods · 0% fee`
        : `${marketTheme.stallName} (${marketTheme.vendorName}) · Tap 3D goods or use the cart bar · 0% fee`;
    }
    if (betaEnabled && marketTheme.accessType === 'indoor_store') {
      return `Click the ${marketTheme.stallName} door across the road or tap ${marketTheme.marketEntryLabel}`;
    }
    if (betaEnabled && marketTheme.accessType === 'mobile_van' && !physicalMarketOpen) {
      return 'Mobile Market Van is away this shift · Order online via your Barista Phone';
    }
    if (betaEnabled && marketTheme.accessType === 'online_only') {
      return `Online-only supply zone · Order on your Barista Phone (${marketTheme.courierDetailLabel})`;
    }
    return 'Drag 360° to pan & look · Pinch / scroll to zoom';
  })();

  if (photoModeHidden) {
    return (
      <div
        className="absolute inset-0 z-30 pointer-events-none hud-safe-frame flex items-start justify-end p-3"
        data-testid="outdoor-photo-mode-overlay"
      >
        <button
          type="button"
          data-testid="btn-outdoor-show-hud"
          onClick={() => setPhotoModeHidden(false)}
          className="pointer-events-auto px-3 py-1.5 rounded-full bg-[#09090B]/85 hover:bg-[#18181B]/95 border border-white/20 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-lg transition-all"
          aria-label="Restore Outdoor HUD"
        >
          <Eye className="w-3.5 h-3.5 text-[#E4E4E7] shrink-0" strokeWidth={2.3} />
          <span>Show HUD</span>
        </button>
      </div>
    );
  }

  return (
    <div
      className={`absolute inset-0 z-30 pointer-events-none hud-safe-frame flex flex-col justify-between overflow-hidden ${
        isCompactMobile ? 'p-2' : 'p-2.5 sm:p-4'
      }`}
      data-testid="outdoor-overlook-overlay"
      data-compact-mobile={isCompactMobile ? 'true' : 'false'}
    >
      {/* TOP BAR: Back Inside (+ Exit Store when inside Grocery) | Scenery Header | Mood Paused + Hide HUD */}
      <div className="flex items-start justify-between gap-2 pointer-events-none">
        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            data-testid="btn-outdoor-back-inside"
            onClick={onBackInside}
            className="px-3 py-1.5 rounded-xl bg-[#09090B]/92 hover:bg-[#18181B] border border-white/15 hover:border-white/35 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-lg transition-colors whitespace-nowrap"
          >
            <ArrowLeft className="w-3.5 h-3.5 text-[#E4E4E7] shrink-0" strokeWidth={2.4} />
            <span>Back Inside</span>
          </button>

          {isInsideMarketStore && (
            <button
              type="button"
              data-testid="btn-outdoor-exit-store"
              onClick={() => onSelectVantage('porch')}
              className="px-3 py-1.5 rounded-xl bg-[#09090B]/92 hover:bg-[#18181B] border border-amber-400/60 text-amber-300 hover:text-amber-200 text-xs font-bold flex items-center gap-1.5 cursor-pointer shadow-lg transition-colors whitespace-nowrap"
            >
              <Store className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
              <span>Exit Store</span>
            </button>
          )}
        </div>

        {/* Active Scenery Header */}
        <div
          data-testid="outdoor-scenery-badge"
          className={`pointer-events-auto bg-[#09090B]/88 border border-white/15 shadow-lg text-center max-w-[44%] sm:max-w-md ${
            isCompactMobile ? 'px-3 py-1 rounded-xl' : 'px-3.5 py-1.5 rounded-2xl'
          }`}
        >
          <div className="flex items-center justify-center gap-1.5 text-xs sm:text-sm font-bold text-white glass-text-crisp truncate">
            <Compass className="w-3.5 h-3.5 text-[#E4E4E7] shrink-0" strokeWidth={2.2} />
            <span className="truncate">
              {isInsideMarketStore ? marketTheme.stallName : scenerySpec.name}
            </span>
            {(alwaysWinter || isSnowing) && !isInsideMarketStore && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-mono text-[#BAE6FD] shrink-0">
                <CloudSnow className="w-3 h-3 shrink-0" strokeWidth={2.2} />
                <span>{alwaysWinter ? 'Winter' : 'Snow'}</span>
              </span>
            )}
          </div>
          {!isCompactMobile && (
            <div className="text-[10px] text-[#A1A1AA] truncate">
              {isInsideMarketStore
                ? `${marketTheme.vendorName} · ${marketTheme.vendorRoleLabel} · 0% Walk-In Fee`
                : `${scenerySpec.subtitle} · ${scenerySpec.badgeText}${
                    !alwaysWinter && climateState === 'winter' ? ' · Winter' : ''
                  }`}
            </div>
          )}
        </div>

        {/* Right Controls: Mood Paused + Hide HUD */}
        <div className="pointer-events-auto flex items-center gap-1.5 shrink-0">
          <span
            data-testid="outdoor-mood-paused-badge"
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-[#09090B]/90 border border-white/15 text-[10px] sm:text-[11px] font-mono font-semibold text-white shadow whitespace-nowrap"
            title={
              waitingOrdersCount > 0
                ? `${waitingOrdersCount} customer(s) waiting safely inside — mood timers paused`
                : 'Customer mood timers safely paused while outside'
            }
          >
            <span>Mood Paused</span>
          </span>

          <button
            type="button"
            data-testid="btn-outdoor-hide-hud"
            onClick={() => setPhotoModeHidden(true)}
            className="px-2.5 py-1.5 rounded-xl bg-[#09090B]/92 hover:bg-[#18181B] border border-white/15 hover:border-white/35 text-white text-xs font-semibold flex items-center gap-1.5 cursor-pointer shadow-lg transition-colors whitespace-nowrap"
            title="Hide HUD for clean panoramic photo view"
          >
            <Camera className="w-3.5 h-3.5 text-[#E4E4E7] shrink-0" strokeWidth={2.2} />
            <span className="hidden sm:inline">Hide HUD</span>
            <EyeOff className="w-3 h-3 sm:hidden text-[#E4E4E7]" strokeWidth={2.2} />
          </button>
        </div>
      </div>

      {/* BOTTOM BAR: Expanded Walk-Up Cart (when open) + Slim Single-Row Vantage & Cart Dock */}
      <div className="flex flex-col items-center gap-1.5 pointer-events-none">
        {showWalkupMarketControls && betaInventory && onAddWalkupPack && onClearWalkupCart && onCheckoutWalkupCart && (
          <WalkupMarketBar
            betaInventory={betaInventory}
            cash={cash}
            activeScenery={activeScenery}
            equippedCatId={equippedCatId}
            cart={walkupCart}
            onAddPack={onAddWalkupPack}
            onClearCart={onClearWalkupCart}
            onCheckout={onCheckoutWalkupCart}
            freeRestockVouchers={freeRestockVouchers}
            onRedeemFreeRestockVoucher={onRedeemFreeRestockVoucher}
            collapsed={cartCollapsed}
            onCollapsedChange={setCartCollapsed}
            hideCollapsedPill={isCompactMobile}
            compact={isCompactMobile}
          />
        )}

        {!isCompactMobile && (
          <div className="px-3 py-0.5 rounded-full bg-[#09090B]/85 border border-white/12 text-[10px] text-[#D4D4D8] text-center">
            {hintText}
          </div>
        )}

        <div
          className={`pointer-events-auto flex items-center gap-1.5 rounded-2xl bg-[#09090B]/92 border border-white/15 shadow-2xl overflow-x-auto max-w-full no-scrollbar ${
            isCompactMobile ? 'p-1' : 'p-1.5'
          }`}
          role="group"
          aria-label="Outdoor Scenic Vantage Spots"
        >
          {OUTDOOR_VANTAGE_LIST.filter((vantage) => {
            if (vantage.key === 'overlook' && !scenerySpec.hasScenicOverlook) return false;
            if (vantage.key === 'market' && !physicalMarketOpen) return false;
            return true;
          }).map((vantage) => {
            const active = activeVantage === vantage.key;
            const buttonLabel =
              vantage.key === 'market' ? marketTheme.marketEntryLabel : vantage.label;
            return (
              <button
                key={vantage.key}
                type="button"
                data-testid={`btn-vantage-${vantage.key}`}
                onClick={() => onSelectVantage(vantage.key)}
                className={`rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-transform whitespace-nowrap shrink-0 ${
                  isCompactMobile ? 'px-2.5 py-1.5' : 'px-3 py-1.5'
                } ${
                  active
                    ? 'hud-platinum-pill'
                    : vantage.key === 'market'
                    ? 'bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 border border-amber-400/35'
                    : 'bg-white/[0.05] hover:bg-white/[0.12] text-[#E4E4E7] hover:text-white border border-transparent hover:border-white/25'
                }`}
              >
                {renderVantageIcon(vantage.key)}
                <span>{buttonLabel}</span>
              </button>
            );
          })}

          {isCompactMobile && showWalkupMarketControls && (
            <>
              <span aria-hidden="true" className="w-px h-5 bg-white/15 shrink-0" />
              <button
                type="button"
                data-testid={cartCollapsed ? 'btn-expand-walkup-cart' : 'btn-collapse-walkup-cart-inline'}
                onClick={() => setCartCollapsed((c) => !c)}
                className={`px-2.5 py-1.5 rounded-xl text-xs font-bold flex items-center gap-1.5 cursor-pointer transition-colors whitespace-nowrap shrink-0 ${
                  !cartCollapsed
                    ? 'bg-amber-500 text-zinc-950'
                    : walkupQuote && walkupQuote.totalPacks > 0
                    ? 'bg-amber-500/20 border border-amber-400/55 text-amber-200'
                    : 'bg-white/[0.08] hover:bg-white/[0.15] border border-white/15 text-white'
                }`}
              >
                <ShoppingBag className="w-3.5 h-3.5 shrink-0" strokeWidth={2.2} />
                <span className="tabular-nums">
                  {walkupQuote && walkupQuote.totalPacks > 0
                    ? `Cart (${walkupQuote.totalPacks}) · $${walkupQuote.totalCost}`
                    : 'Cart'}
                </span>
                {cartCollapsed ? (
                  <ChevronUp className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 shrink-0" strokeWidth={2.3} />
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
};


