import type { BaristaStationId } from './rules';

/**
 * Visual left-to-right station order in the horizontal bottom station navigation bar:
 * Orders (2) -> Pastry (1) -> Cup (3) -> Brew (4) -> Milk (5) -> Serve (6)
 */
export const BOTTOM_STATION_SEQUENCE: readonly BaristaStationId[] = [2, 1, 3, 4, 5, 6] as const;

/**
 * Full keyboard A/D & ArrowLeft/ArrowRight cycling sequence matching the bottom bar
 * followed by the Audio Deck station (7).
 */
export const KEYBOARD_STATION_CYCLE_SEQUENCE: readonly BaristaStationId[] = [
  2, 1, 3, 4, 5, 6, 7,
] as const;

/**
 * Returns the next or previous BaristaStationId in visual workflow order.
 */
export function getAdjacentStationInSequence(
  current: BaristaStationId,
  direction: -1 | 1,
  sequence: readonly BaristaStationId[] = KEYBOARD_STATION_CYCLE_SEQUENCE
): BaristaStationId {
  const idx = sequence.indexOf(current);
  if (idx === -1) return sequence[0];
  const nextIdx = (idx + direction + sequence.length) % sequence.length;
  return sequence[nextIdx];
}

export interface ScrollFadeState {
  isScrollable: boolean;
  canScrollUp: boolean;
  canScrollDown: boolean;
}

/**
 * Pure scroll-overflow evaluator for the Top Cafe Menu drawer and mobile scrollable panels.
 * Drives the subtle bottom fade gradient and "Scroll for more" hint so players on
 * short Android/iOS/PWA/APK screens immediately know more menu items exist below.
 */
export function computeScrollFadeState(
  scrollTop: number,
  clientHeight: number,
  scrollHeight: number,
  thresholdPx: number = 6
): ScrollFadeState {
  const safeClient = Math.max(0, clientHeight);
  const safeScroll = Math.max(0, scrollHeight);
  const safeTop = Math.max(0, scrollTop);
  const isScrollable = safeScroll - safeClient > thresholdPx;
  const canScrollUp = isScrollable && safeTop > thresholdPx;
  const canScrollDown = isScrollable && safeScroll - (safeTop + safeClient) > thresholdPx;
  return { isScrollable, canScrollUp, canScrollDown };
}

export interface PinnedOrderGuideMeta {
  temperature: 'iced' | 'hot';
  temperatureLabel: 'ICED' | 'HOT';
  requestedPastryId: string | null;
  requestedPastryName: string | null;
  requestedPastryPrice: number;
  isPastryPlated: boolean;
}

/**
 * Pure metadata resolver for the floating Pinned Customer Order Guide modal so both the expanded
 * card and minimized pill always surface an unmistakable Hot/Iced indicator and requested pastry row.
 */
export function resolvePinnedOrderGuideMeta(params: {
  recipeNeedsIce: boolean;
  requestedPastryId?: string | null;
  requestedPastryName?: string | null;
  requestedPastryPrice?: number;
  preparedPastryId?: string | null;
}): PinnedOrderGuideMeta {
  const temperature: 'iced' | 'hot' = params.recipeNeedsIce ? 'iced' : 'hot';
  const requestedPastryId = params.requestedPastryId ?? null;
  const requestedPastryName = requestedPastryId ? params.requestedPastryName ?? null : null;
  const requestedPastryPrice =
    requestedPastryId && typeof params.requestedPastryPrice === 'number'
      ? Math.max(0, params.requestedPastryPrice)
      : 0;
  const isPastryPlated = Boolean(
    requestedPastryId && params.preparedPastryId && params.preparedPastryId === requestedPastryId
  );
  return {
    temperature,
    temperatureLabel: temperature === 'iced' ? 'ICED' : 'HOT',
    requestedPastryId,
    requestedPastryName,
    requestedPastryPrice,
    isPastryPlated,
  };
}

