// Pure Version-Aware "What's New" Changelog Registry & Unread Tracker.
// Zero DOM or Three.js dependencies so all unread & auto-open logic is unit-testable in node:test.

import { APP_VERSION } from './appVersion';

export const WHATS_NEW_SEEN_VERSION_KEY = 'klasik3d_whats_new_seen_version_v1';

export type ChangelogCategory = 'Expansion' | 'Gameplay' | 'Visuals' | 'Polish';

export interface ChangelogHighlight {
  readonly category: ChangelogCategory;
  readonly title: string;
  readonly detail: string;
}

export interface WhatsNewReleaseEntry {
  readonly version: string;
  readonly buildCode: number;
  readonly headline: string;
  readonly summary: string;
  readonly highlights: readonly ChangelogHighlight[];
  readonly promotesMarketBeta?: boolean;
}

export const WHATS_NEW_RELEASES: readonly WhatsNewReleaseEntry[] = [
  {
    version: '2.6.0',
    buildCode: 260,
    headline: 'Market & Inventory Beta + Barista Craft Polish',
    summary:
      'Try an opt-in depleting inventory mode with outdoor scenery markets and rush courier deliveries—or stay in Classic infinite-stock mode anytime.',
    promotesMarketBeta: true,
    highlights: [
      {
        category: 'Expansion',
        title: 'Market & Inventory Mode (Opt-In Beta)',
        detail:
          'Toggle Beta Mode in Settings or the in-game Menu to manage 5 core supply pools (Beans, Milk, Syrups, Cups & Pastries) with diegetic counter visuals and an 80% Stock Full refill cap.',
      },
      {
        category: 'Expansion',
        title: '9 Outdoor Walk-Up Stalls & Online Supplier App',
        detail:
          'Step outside to each scenery’s themed market stall for 0% delivery fees and local discounts, or order emergency mid-shift crates from your counter Supplier Tablet.',
      },
      {
        category: 'Gameplay',
        title: 'Storage Upgrades & Cafe Cat Market Perks',
        detail:
          'Expand bean hoppers, mini-fridges, racks, and pastry cases in Upgrades, and enjoy unique efficiency or vendor-discount passives from every Cafe Cat.',
      },
      {
        category: 'Visuals',
        title: 'Ceremonial 3-Stage Matcha & Counter Fixes',
        detail:
          'Matcha now scoops from the tin, whisks to emerald foam in the bowl, and pours cleanly into the cup. Orders also wait until guests physically reach the indoor counter.',
      },
      {
        category: 'Polish',
        title: 'Cookie Jar Vault & Secret NPC Variants',
        detail:
          'Secret NPC Anton now strictly uses all four dedicated outfits with smooth street-corner turns, and the Cookie Jar vault prompts for its secret password after 7 taps.',
      },
    ],
  },
  {
    version: '2.5.0',
    buildCode: 250,
    headline: 'Interactive Tutorial, Developer Note & In-Place Updates',
    summary:
      'Added a guided first-drink tutorial with Skip, a personal note from the maker, in-place Android APK versioning, and inspired-by landmark descriptions.',
    highlights: [
      {
        category: 'Gameplay',
        title: 'Interactive First-Drink Tutorial',
        detail:
          'Step-by-step live coaching for your opening drink with a compact mobile badge and a one-tap Skip option.',
      },
      {
        category: 'Visuals',
        title: 'Overlook NPC & Cafe Lounge Upgrades',
        detail:
          'Higher-detail outdoor overlook visitors, grounded held props, smarter indoor lounge seating, and collision-free table exits.',
      },
      {
        category: 'Polish',
        title: 'Seamless App Versioning',
        detail:
          'Unified semantic version & build code tracking so Android APK builds update cleanly in place.',
      },
    ],
  },
];

export function getLatestWhatsNewRelease(): WhatsNewReleaseEntry {
  return WHATS_NEW_RELEASES[0];
}

export function readLastSeenWhatsNewVersion(): string | null {
  if (typeof window === 'undefined') return null;
  try {
    return window.localStorage.getItem(WHATS_NEW_SEEN_VERSION_KEY);
  } catch {
    return null;
  }
}

export function markWhatsNewVersionSeen(version: string = APP_VERSION.versionName): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(WHATS_NEW_SEEN_VERSION_KEY, version);
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Returns true whenever the player has not yet viewed the changelog for the active build version.
 */
export function hasUnreadWhatsNew(
  seenVersion: string | null,
  currentVersion: string = APP_VERSION.versionName
): boolean {
  return seenVersion !== currentVersion;
}

/**
 * Auto-opens "What's New" once per new version on launch, while politely deferring
 * when the first-launch Developer Note is currently pending so two modals never stack.
 */
export function shouldAutoOpenWhatsNewOnLaunch(params: {
  seenVersion: string | null;
  currentVersion?: string;
  isAutostart: boolean;
  isDevNotePending: boolean;
}): boolean {
  const currentVersion = params.currentVersion ?? APP_VERSION.versionName;
  if (params.isAutostart) return false;
  if (params.isDevNotePending) return false;
  return hasUnreadWhatsNew(params.seenVersion, currentVersion);
}
