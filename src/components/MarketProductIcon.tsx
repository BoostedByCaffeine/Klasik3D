import React from 'react';
import { Croissant, Milk } from 'lucide-react';
import type { InventoryCategoryId } from '../game/marketInventory';

interface MarketProductIconProps {
  category: InventoryCategoryId;
  size?: 'sm' | 'md';
  dimmed?: boolean;
}

const CATEGORY_TILE_STYLES: Record<
  InventoryCategoryId,
  { bg: string; border: string; iconColor: string }
> = {
  beans: {
    bg: 'bg-amber-500/15',
    border: 'border-amber-400/30',
    iconColor: 'text-amber-300',
  },
  milk: {
    bg: 'bg-sky-400/15',
    border: 'border-sky-300/30',
    iconColor: 'text-sky-200',
  },
  syrup: {
    bg: 'bg-emerald-500/15',
    border: 'border-emerald-400/30',
    iconColor: 'text-emerald-300',
  },
  cups: {
    bg: 'bg-orange-400/15',
    border: 'border-orange-300/30',
    iconColor: 'text-amber-200',
  },
  pastries: {
    bg: 'bg-rose-400/15',
    border: 'border-rose-300/30',
    iconColor: 'text-orange-300',
  },
};

function renderGlyph(category: InventoryCategoryId, glyphClass: string) {
  switch (category) {
    case 'beans':
      // Bespoke roasted coffee bean SVG with central cleft
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={glyphClass}
        >
          <ellipse
            cx="12"
            cy="12"
            rx="6.8"
            ry="9.2"
            transform="rotate(-24 12 12)"
            stroke="currentColor"
            strokeWidth="2.1"
          />
          <path
            d="M8.5 5.2C10.8 8.3 10.6 11.4 12 12.2C13.4 13 13.2 15.8 15.5 18.8"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'milk':
      return <Milk className={glyphClass} strokeWidth={2.1} aria-hidden="true" />;
    case 'syrup':
      // Bespoke barista syrup pump bottle SVG
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={glyphClass}
        >
          <path
            d="M12 6.5V3.5M12 3.5H16.5L18 4.8M10 6.5H14"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M10 6.5V9.2L7.6 11.5C7.2 11.9 7 12.4 7 13V19.2C7 20.2 7.8 21 8.8 21H15.2C16.2 21 17 20.2 17 19.2V13C17 12.4 16.8 11.9 16.4 11.5L14 9.2V6.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M7.5 14.2H16.5"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'cups':
      // Bespoke café takeaway cup with lid & kraft sleeve
      return (
        <svg
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
          className={glyphClass}
        >
          <path
            d="M5.5 7.5H18.5L17.6 4.8C17.4 4.3 17 4 16.5 4H7.5C7 4 6.6 4.3 6.4 4.8L5.5 7.5Z"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path
            d="M6.8 7.5L8.2 20H15.8L17.2 7.5"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <path
            d="M7.4 11.8H16.6M7.9 15.8H16.1"
            stroke="currentColor"
            strokeWidth="1.7"
            strokeLinecap="round"
          />
        </svg>
      );
    case 'pastries':
      return <Croissant className={glyphClass} strokeWidth={2.1} aria-hidden="true" />;
  }
}

/**
 * Unified, domain-authentic product icon tile shared across Walk-Up Markets
 * (Indoor Bodega/Mart/Machiya, Mayon Corner, Favela Van) and the Barista Supply Phone.
 */
export const MarketProductIcon: React.FC<MarketProductIconProps> = ({
  category,
  size = 'sm',
  dimmed = false,
}) => {
  const style = CATEGORY_TILE_STYLES[category];
  const boxClass =
    size === 'md'
      ? 'w-9 h-9 rounded-xl border flex items-center justify-center shrink-0'
      : 'w-6 h-6 rounded-lg border flex items-center justify-center shrink-0';
  const glyphClass = size === 'md' ? 'w-4.5 h-4.5' : 'w-3.5 h-3.5';

  return (
    <span
      data-testid={`market-icon-${category}`}
      className={`${boxClass} ${
        dimmed
          ? 'bg-white/[0.04] border-white/10 text-zinc-500'
          : `${style.bg} ${style.border} ${style.iconColor}`
      }`}
    >
      {renderGlyph(category, glyphClass)}
    </span>
  );
};
