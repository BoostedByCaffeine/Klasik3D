/**
 * Safari / WebKit Touch-Scroll & Rotated-Stage Scroll Assist Engine.
 *
 * Solves three notorious WebKit / Safari bugs in full-bleed fixed-viewport web games:
 * 1. Portrait-rotated stages (`transform: rotate(90deg)`) map physical screen axes 90deg away from
 *    logical scroll axes, breaking native Safari vertical/horizontal touch scrolling.
 * 2. iOS Safari frequently locks or rubber-bands `position: fixed` + `backdrop-filter` modals instead
 *    of scrolling inner `.touch-scroll-y` / `.overflow-y-auto` lists.
 * 3. WebKit flexbox sometimes fails to clamp `flex: 1; min-height: 0` inside `max-height`-only parents.
 */

export interface TouchDeltaInput {
  rawDx: number;
  rawDy: number;
  isPortraitRotated: boolean;
}

export interface ScrollDeltaOutput {
  scrollDeltaX: number;
  scrollDeltaY: number;
}

/**
 * Detects Safari & iOS WebKit browsers (iPhone/iPad Safari, iOS Chrome/Brave/Edge which all run WebKit,
 * and macOS Safari) while excluding desktop Chromium/Firefox.
 */
export function isSafariOrIosWebKit(userAgent: string, maxTouchPoints = 0): boolean {
  const ua = userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua)) return true;
  if (/Macintosh/i.test(ua) && maxTouchPoints > 1) return true;
  // macOS desktop Safari: contains Safari/ and AppleWebKit/ without Chrome/Chromium/Edg/OPR/Firefox
  if (
    /AppleWebKit/i.test(ua) &&
    /Safari/i.test(ua) &&
    !/Chrome|CriOS|Chromium|Edg|OPR|Firefox|FxiOS|Android/i.test(ua)
  ) {
    return true;
  }
  return false;
}

/**
 * Converts physical touch delta (clientX/clientY movement between touch events) into
 * logical `scrollLeft` / `scrollTop` deltas, accounting for the +90deg portrait-rotated stage.
 *
 * In `.klasik-root-portrait-rotated` (`rotate(90deg)` around top-left, shifted right by `vw`):
 *   localX = clientY  => dLocalX = +rawDy  => scrollDeltaX = -rawDy
 *   localY = vw - clientX => dLocalY = -rawDx => scrollDeltaY = +rawDx
 */
export function mapTouchDeltaToScrollDelta(input: TouchDeltaInput): ScrollDeltaOutput {
  const rawDx = Number.isFinite(input.rawDx) ? input.rawDx : 0;
  const rawDy = Number.isFinite(input.rawDy) ? input.rawDy : 0;
  if (input.isPortraitRotated) {
    return {
      scrollDeltaX: -rawDy || 0,
      scrollDeltaY: rawDx || 0,
    };
  }
  return {
    scrollDeltaX: -rawDx || 0,
    scrollDeltaY: -rawDy || 0,
  };
}

/**
 * Computes a guaranteed safe pixel max-height for a scrollable menu body inside a bounded stage,
 * avoiding WebKit's `max-height` flex-child collapse bug.
 */
export function computeSafariScrollBodyMaxHeight(
  stageHeightPx: number,
  reservedChromePx: number,
  minBodyPx = 140
): number {
  const safeStage = Number.isFinite(stageHeightPx) && stageHeightPx > 0 ? stageHeightPx : 600;
  const safeChrome = Number.isFinite(reservedChromePx) && reservedChromePx > 0 ? reservedChromePx : 0;
  return Math.max(minBodyPx, Math.floor(safeStage - safeChrome));
}

function isInteractiveInputTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || tag === 'OPTION') {
    return true;
  }
  return Boolean(target.closest('input, textarea, select, [data-no-scroll-assist="true"]'));
}

function findScrollableAncestor(
  startEl: EventTarget | null
): { el: HTMLElement; canY: boolean; canX: boolean } | null {
  let node: HTMLElement | null = startEl instanceof HTMLElement ? startEl : null;
  while (node && node !== document.body && node !== document.documentElement) {
    const style = window.getComputedStyle(node);
    const oy = style.overflowY;
    const ox = style.overflowX;
    const scrollableY =
      (oy === 'auto' || oy === 'scroll' || oy === 'overlay') &&
      node.scrollHeight > node.clientHeight + 2;
    const scrollableX =
      (ox === 'auto' || ox === 'scroll' || ox === 'overlay') &&
      node.scrollWidth > node.clientWidth + 2;
    if (scrollableY || scrollableX) {
      return { el: node, canY: scrollableY, canX: scrollableX };
    }
    node = node.parentElement;
  }
  return null;
}

/**
 * Installs a lightweight, tap-safe global touch-scroll assist for Safari / iOS WebKit and
 * portrait-rotated mobile stages. Never swallows button clicks (engages only after 6px drag)
 * and smoothly glides with momentum after finger release.
 */
export function installSafariTouchScrollAssist(): () => void {
  if (typeof window === 'undefined' || typeof document === 'undefined') {
    return () => {};
  }

  const ua = typeof navigator !== 'undefined' ? navigator.userAgent || '' : '';
  const touchPts = typeof navigator !== 'undefined' ? navigator.maxTouchPoints || 0 : 0;
  const isSafari = isSafariOrIosWebKit(ua, touchPts);

  let activeEl: HTMLElement | null = null;
  let activeCanY = false;
  let activeCanX = false;
  let activeTouchId: number | null = null;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let dragging = false;
  let velX = 0;
  let velY = 0;
  let lastMoveTime = 0;
  let momentumRaf: number | null = null;

  const stopMomentum = () => {
    if (momentumRaf !== null) {
      window.cancelAnimationFrame(momentumRaf);
      momentumRaf = null;
    }
  };

  const isStagePortraitRotated = (): boolean =>
    Boolean(document.querySelector('.klasik-root-portrait-rotated'));

  const onTouchStart = (e: TouchEvent) => {
    stopMomentum();
    if (e.touches.length !== 1) {
      activeEl = null;
      activeTouchId = null;
      dragging = false;
      return;
    }
    const rotated = isStagePortraitRotated();
    if (!isSafari && !rotated) {
      activeEl = null;
      activeTouchId = null;
      dragging = false;
      return;
    }
    if (
      isInteractiveInputTarget(e.target) ||
      (e.target instanceof HTMLElement && e.target.tagName === 'CANVAS')
    ) {
      activeEl = null;
      activeTouchId = null;
      dragging = false;
      return;
    }

    const found = findScrollableAncestor(e.target);
    if (!found) {
      activeEl = null;
      activeTouchId = null;
      dragging = false;
      return;
    }

    const t = e.touches[0];
    activeEl = found.el;
    activeCanY = found.canY;
    activeCanX = found.canX;
    activeTouchId = t.identifier;
    startX = t.clientX;
    startY = t.clientY;
    lastX = t.clientX;
    lastY = t.clientY;
    dragging = false;
    velX = 0;
    velY = 0;
    lastMoveTime = performance.now();
  };

  const onTouchMove = (e: TouchEvent) => {
    if (!activeEl || activeTouchId === null) return;
    if (e.touches.length !== 1) {
      activeEl = null;
      activeTouchId = null;
      dragging = false;
      return;
    }

    let touch: Touch | null = null;
    for (let i = 0; i < e.touches.length; i++) {
      if (e.touches[i].identifier === activeTouchId) {
        touch = e.touches[i];
        break;
      }
    }
    if (!touch) return;

    const totalDx = touch.clientX - startX;
    const totalDy = touch.clientY - startY;
    if (!dragging && Math.hypot(totalDx, totalDy) < 6) {
      return;
    }

    const rawDx = touch.clientX - lastX;
    const rawDy = touch.clientY - lastY;
    lastX = touch.clientX;
    lastY = touch.clientY;

    const rotated = isStagePortraitRotated();
    const { scrollDeltaX, scrollDeltaY } = mapTouchDeltaToScrollDelta({
      rawDx,
      rawDy,
      isPortraitRotated: rotated,
    });

    const wantsY = activeCanY && Math.abs(scrollDeltaY) >= Math.abs(scrollDeltaX) * 0.65;
    const wantsX = activeCanX && Math.abs(scrollDeltaX) > Math.abs(scrollDeltaY) * 0.65;

    if (!wantsY && !wantsX) {
      return;
    }

    dragging = true;
    const now = performance.now();
    const dtMs = Math.max(8, now - lastMoveTime);
    lastMoveTime = now;

    if (wantsY) {
      activeEl.scrollTop += scrollDeltaY;
      velY = (scrollDeltaY / dtMs) * 16;
    }
    if (wantsX) {
      activeEl.scrollLeft += scrollDeltaX;
      velX = (scrollDeltaX / dtMs) * 16;
    }

    // Prevent Safari from rubber-banding the outer fixed document or cancelling the scroll gesture
    if (e.cancelable) {
      e.preventDefault();
    }
  };

  const onTouchEndOrCancel = () => {
    const targetEl = activeEl;
    const wasDragging = dragging;
    const canY = activeCanY;
    const canX = activeCanX;
    let vx = velX;
    let vy = velY;

    activeEl = null;
    activeTouchId = null;
    dragging = false;

    if (!wasDragging || !targetEl) return;
    if (Math.abs(vx) < 0.8 && Math.abs(vy) < 0.8) return;

    const stepMomentum = () => {
      if (!targetEl.isConnected) {
        momentumRaf = null;
        return;
      }
      let moved = false;
      if (canY && Math.abs(vy) >= 0.45) {
        const before = targetEl.scrollTop;
        targetEl.scrollTop += vy;
        vy *= 0.91;
        if (Math.abs(targetEl.scrollTop - before) > 0.1) moved = true;
      } else {
        vy = 0;
      }
      if (canX && Math.abs(vx) >= 0.45) {
        const before = targetEl.scrollLeft;
        targetEl.scrollLeft += vx;
        vx *= 0.91;
        if (Math.abs(targetEl.scrollLeft - before) > 0.1) moved = true;
      } else {
        vx = 0;
      }
      if (moved && (Math.abs(vx) >= 0.45 || Math.abs(vy) >= 0.45)) {
        momentumRaf = window.requestAnimationFrame(stepMomentum);
      } else {
        momentumRaf = null;
      }
    };
    momentumRaf = window.requestAnimationFrame(stepMomentum);
  };

  document.addEventListener('touchstart', onTouchStart, { passive: true, capture: true });
  document.addEventListener('touchmove', onTouchMove, { passive: false, capture: true });
  document.addEventListener('touchend', onTouchEndOrCancel, { passive: true, capture: true });
  document.addEventListener('touchcancel', onTouchEndOrCancel, { passive: true, capture: true });

  return () => {
    stopMomentum();
    document.removeEventListener('touchstart', onTouchStart, { capture: true });
    document.removeEventListener('touchmove', onTouchMove, { capture: true });
    document.removeEventListener('touchend', onTouchEndOrCancel, { capture: true });
    document.removeEventListener('touchcancel', onTouchEndOrCancel, { capture: true });
  };
}
