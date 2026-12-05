import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { formatAppVersionBadge } from '../game/appVersion';
import { WHATS_NEW_RELEASES } from '../game/whatsNew';

interface WhatsNewModalProps {
  betaMarketEnabled: boolean;
  onEnableBetaMarket?: () => void;
  onClose: () => void;
}

export const WhatsNewModal: React.FC<WhatsNewModalProps> = ({
  betaMarketEnabled,
  onEnableBetaMarket,
  onClose,
}) => {
  const [selectedVersion, setSelectedVersion] = useState<string>(
    WHATS_NEW_RELEASES[0].version
  );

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

  const activeRelease =
    WHATS_NEW_RELEASES.find((r) => r.version === selectedVersion) || WHATS_NEW_RELEASES[0];

  return (
    <div
      data-testid="whats-new-modal"
      className="absolute inset-0 hud-safe-frame z-50 flex items-center justify-center bg-[#0d0b09]/74 p-3 sm:p-6 [@media(max-height:520px)_and_(orientation:landscape)]:p-1.5"
      role="dialog"
      aria-modal="true"
      aria-labelledby="whats-new-title"
      onClick={onClose}
    >
      {/* Warm archival cafe release-notes sheet; switches to a compact 2-column reader on short phone landscape screens */}
      <div
        className="relative w-full max-w-[540px] [@media(max-height:520px)_and_(orientation:landscape)]:max-w-[780px] max-h-full flex flex-col rounded-sm bg-[#F6F1E7] text-[#241E1A] shadow-[0_24px_60px_-14px_rgba(0,0,0,0.75)] border border-[#D8CEBC] p-2 sm:p-2.5 [@media(max-height:520px)_and_(orientation:landscape)]:p-1.5"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="relative border border-[#DFD6C5] px-4 py-4 sm:px-6 sm:py-5 flex flex-col flex-1 min-h-0 max-h-full overflow-hidden [@media(max-height:520px)_and_(orientation:landscape)]:grid [@media(max-height:520px)_and_(orientation:landscape)]:grid-cols-[minmax(195px,33%)_1fr] [@media(max-height:520px)_and_(orientation:landscape)]:grid-rows-[auto_1fr_auto] [@media(max-height:520px)_and_(orientation:landscape)]:gap-x-3.5 [@media(max-height:520px)_and_(orientation:landscape)]:h-[min(92dvh,356px)] [@media(max-height:520px)_and_(orientation:landscape)]:max-h-full [@media(max-height:520px)_and_(orientation:landscape)]:px-3.5 [@media(max-height:520px)_and_(orientation:landscape)]:py-2.5">
          {/* Header */}
          <div className="flex items-start justify-between gap-4 border-b border-[#E4DCCA] pb-3 shrink-0 [@media(max-height:520px)_and_(orientation:landscape)]:col-start-1 [@media(max-height:520px)_and_(orientation:landscape)]:row-start-1 [@media(max-height:520px)_and_(orientation:landscape)]:border-b-0 [@media(max-height:520px)_and_(orientation:landscape)]:pb-1.5 [@media(max-height:520px)_and_(orientation:landscape)]:gap-1">
            <div className="min-w-0">
              <div className="text-[11px] [@media(max-height:520px)_and_(orientation:landscape)]:text-[10px] text-[#7D6E5D] tracking-[0.03em] tabular-nums">
                What&apos;s New · v{activeRelease.version} · Build {activeRelease.buildCode}
              </div>
              <h2
                id="whats-new-title"
                className="mt-0.5 text-lg sm:text-[21px] [@media(max-height:520px)_and_(orientation:landscape)]:text-[14.5px] [@media(max-height:520px)_and_(orientation:landscape)]:leading-tight font-serif font-semibold tracking-tight text-[#1E1815] leading-snug text-balance"
              >
                {activeRelease.headline}
              </h2>
            </div>

            <button
              type="button"
              data-testid="btn-close-whats-new"
              onClick={onClose}
              aria-label="Close What's New"
              className="w-8 h-8 -mr-1 -mt-0.5 rounded-md flex items-center justify-center text-[#786A5B] hover:text-[#1E1815] hover:bg-[#EAE1D0] transition-colors cursor-pointer shrink-0 [@media(max-height:520px)_and_(orientation:landscape)]:absolute [@media(max-height:520px)_and_(orientation:landscape)]:top-2 [@media(max-height:520px)_and_(orientation:landscape)]:right-2 [@media(max-height:520px)_and_(orientation:landscape)]:m-0 [@media(max-height:520px)_and_(orientation:landscape)]:w-7 [@media(max-height:520px)_and_(orientation:landscape)]:h-7 [@media(max-height:520px)_and_(orientation:landscape)]:z-10"
            >
              <X className="w-4 h-4" strokeWidth={1.9} />
            </button>
          </div>

          {/* Version Switcher Tabs (functional segmented controls) */}
          {WHATS_NEW_RELEASES.length > 1 && (
            <div
              className="flex flex-wrap items-center gap-1.5 pt-3 pb-2 shrink-0 [@media(max-height:520px)_and_(orientation:landscape)]:col-start-1 [@media(max-height:520px)_and_(orientation:landscape)]:row-start-2 [@media(max-height:520px)_and_(orientation:landscape)]:self-start [@media(max-height:520px)_and_(orientation:landscape)]:pt-1 [@media(max-height:520px)_and_(orientation:landscape)]:pb-1 [@media(max-height:520px)_and_(orientation:landscape)]:gap-1"
              role="tablist"
              aria-label="Release versions"
            >
              {WHATS_NEW_RELEASES.map((rel) => {
                const isSelected = rel.version === activeRelease.version;
                return (
                  <button
                    key={rel.version}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    onClick={() => setSelectedVersion(rel.version)}
                    className={`px-3 py-1.5 [@media(max-height:520px)_and_(orientation:landscape)]:px-2.5 [@media(max-height:520px)_and_(orientation:landscape)]:py-1 rounded-md text-xs [@media(max-height:520px)_and_(orientation:landscape)]:text-[11px] font-medium tabular-nums whitespace-nowrap shrink-0 cursor-pointer transition-colors ${
                      isSelected
                        ? 'bg-[#231C17] text-[#F6F1E7]'
                        : 'bg-[#EDE5D5] text-[#5B4F43] hover:bg-[#E4D9C4] hover:text-[#1E1815]'
                    }`}
                  >
                    v{rel.version}
                  </button>
                );
              })}
            </div>
          )}

          {/* Scrollable Editorial Highlights (full-height right reading pane on short landscape screens) */}
          <div
            data-testid="whats-new-body"
            className="overflow-y-auto no-scrollbar py-2 space-y-3.5 pr-0.5 min-h-0 [@media(max-height:520px)_and_(orientation:landscape)]:col-start-2 [@media(max-height:520px)_and_(orientation:landscape)]:row-start-1 [@media(max-height:520px)_and_(orientation:landscape)]:row-span-3 [@media(max-height:520px)_and_(orientation:landscape)]:border-l [@media(max-height:520px)_and_(orientation:landscape)]:border-[#E4DCCA] [@media(max-height:520px)_and_(orientation:landscape)]:pl-3.5 [@media(max-height:520px)_and_(orientation:landscape)]:pr-7 [@media(max-height:520px)_and_(orientation:landscape)]:py-0.5 [@media(max-height:520px)_and_(orientation:landscape)]:space-y-2.5"
          >
            <p className="text-[13px] sm:text-[14px] [@media(max-height:520px)_and_(orientation:landscape)]:text-[12.5px] leading-[1.6] [@media(max-height:520px)_and_(orientation:landscape)]:leading-[1.5] text-[#453A32]">
              {activeRelease.summary}
            </p>

            <div className="divide-y divide-[#E4DCCA] border-t border-[#E4DCCA]">
              {activeRelease.highlights.map((item, idx) => (
                <div
                  key={`${activeRelease.version}-${idx}`}
                  className="py-3 [@media(max-height:520px)_and_(orientation:landscape)]:py-2 space-y-1 [@media(max-height:520px)_and_(orientation:landscape)]:space-y-0.5"
                >
                  <div className="flex items-baseline justify-between gap-3">
                    <h3 className="text-[13.5px] sm:text-[14px] [@media(max-height:520px)_and_(orientation:landscape)]:text-[13px] font-semibold text-[#1E1815]">
                      {item.title}
                    </h3>
                    <span className="text-[11px] [@media(max-height:520px)_and_(orientation:landscape)]:text-[10px] text-[#7D6E5D] whitespace-nowrap shrink-0">
                      {item.category}
                    </span>
                  </div>
                  <p className="text-[12.5px] sm:text-[13px] [@media(max-height:520px)_and_(orientation:landscape)]:text-[12px] leading-[1.55] [@media(max-height:520px)_and_(orientation:landscape)]:leading-[1.45] text-[#4B3F36]">
                    {item.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* Footer Actions (pinned cleanly at bottom of left rail in phone landscape) */}
          <div className="pt-3.5 mt-1 border-t border-[#E4DCCA] flex flex-wrap items-center justify-between gap-2.5 shrink-0 [@media(max-height:520px)_and_(orientation:landscape)]:col-start-1 [@media(max-height:520px)_and_(orientation:landscape)]:row-start-3 [@media(max-height:520px)_and_(orientation:landscape)]:pt-2 [@media(max-height:520px)_and_(orientation:landscape)]:mt-0 [@media(max-height:520px)_and_(orientation:landscape)]:flex-col [@media(max-height:520px)_and_(orientation:landscape)]:items-stretch [@media(max-height:520px)_and_(orientation:landscape)]:gap-1.5">
            <div className="text-[11px] [@media(max-height:520px)_and_(orientation:landscape)]:text-[10px] text-[#857666] tabular-nums">
              Klasik 3D · {formatAppVersionBadge()}
            </div>

            <div className="flex items-center gap-2 ml-auto [@media(max-height:520px)_and_(orientation:landscape)]:ml-0 [@media(max-height:520px)_and_(orientation:landscape)]:w-full [@media(max-height:520px)_and_(orientation:landscape)]:flex-wrap">
              {activeRelease.promotesMarketBeta && !betaMarketEnabled && onEnableBetaMarket && (
                <button
                  type="button"
                  data-testid="btn-whats-new-enable-beta"
                  onClick={() => {
                    onEnableBetaMarket();
                    onClose();
                  }}
                  className="px-3.5 py-2 [@media(max-height:520px)_and_(orientation:landscape)]:px-2.5 [@media(max-height:520px)_and_(orientation:landscape)]:py-1.5 [@media(max-height:520px)_and_(orientation:landscape)]:flex-1 rounded-md border border-[#C5B79F] bg-[#EFE7D8] hover:bg-[#E6DAC4] text-[#1E1815] text-xs [@media(max-height:520px)_and_(orientation:landscape)]:text-[11px] font-semibold whitespace-nowrap shrink-0 transition-colors cursor-pointer"
                >
                  Enable Market Beta
                </button>
              )}

              <button
                type="button"
                data-testid="btn-whats-new-dismiss"
                onClick={onClose}
                className="px-4 py-2 [@media(max-height:520px)_and_(orientation:landscape)]:px-3 [@media(max-height:520px)_and_(orientation:landscape)]:py-1.5 [@media(max-height:520px)_and_(orientation:landscape)]:flex-1 rounded-md bg-[#231C17] hover:bg-[#362B23] text-[#F6F1E7] text-xs [@media(max-height:520px)_and_(orientation:landscape)]:text-[11px] font-medium whitespace-nowrap shrink-0 transition-colors cursor-pointer"
              >
                Got it
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
