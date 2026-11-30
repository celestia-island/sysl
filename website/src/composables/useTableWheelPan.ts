// Horizontal wheel panning for the compare page tables.
//
// The compare page renders markdown tables inside `.table-scroll` wrappers
// (see CompareView.scss): the wrapper has no vertical box of its own, so
// vertical scrolling rides the page scrollbar, and only tables wider than
// the column scroll horizontally. This composable adds the missing muscle:
// a plain vertical wheel over an overflowing wrapper pans it sideways —
// smoothly, RTL-aware. At either horizontal edge the wheel is chained to
// the page explicitly (preventDefault + scrollBy): Chrome ≥121 latches
// vertical wheels onto horizontal scrollers, so passive edge handling would
// leave the wheel dead over a fully-scrolled table.
//
// Listeners are delegated onto one persistent root element (the prose
// container), so language switches that rebuild the table DOM need no
// rebinding.
import { onMounted, onUnmounted } from "vue";

/** Pixels per wheel "line" (deltaMode 1, e.g. Firefox notched wheels). */
const LINE_PX = 40;

/** Fraction of the remaining distance consumed per animation frame. */
const GLIDE_FACTOR = 0.25;

export function useTableWheelPan(root: () => HTMLElement | null): void {
  let host: HTMLElement | null = null;
  let rafId = 0;
  let gliding: { el: HTMLElement; target: number } | null = null;

  function stopGlide() {
    if (rafId) cancelAnimationFrame(rafId);
    rafId = 0;
    gliding = null;
  }

  function glideFrame() {
    rafId = 0;
    if (!gliding || !gliding.el.isConnected) {
      gliding = null;
      return;
    }
    const { el, target } = gliding;
    const rest = target - el.scrollLeft;
    if (Math.abs(rest) < 1) {
      gliding = null;
      return;
    }
    el.scrollLeft += rest * GLIDE_FACTOR;
    gliding = { el, target };
    rafId = requestAnimationFrame(glideFrame);
  }

  /**
   * Scrollable range of `el`. In LTR scrollLeft runs [0, +max]; in RTL
   * (spec scroll origin at the inline start) it runs [-max, 0].
   */
  function panRange(el: HTMLElement): { lo: number; hi: number } {
    const max = el.scrollWidth - el.clientWidth;
    if (max <= 0) return { lo: 0, hi: 0 };
    return getComputedStyle(el).direction === "rtl"
      ? { lo: -max, hi: 0 }
      : { lo: 0, hi: max };
  }

  function onWheel(e: WheelEvent) {
    if (e.ctrlKey || e.defaultPrevented) return; // pinch-zoom / already consumed
    const hit =
      e.target instanceof Element
        ? e.target.closest<HTMLElement>(".table-scroll")
        : null;
    if (!hit) return;
    const { lo, hi } = panRange(hit);
    if (lo === hi) return; // table fits — nothing to pan
    // Pure horizontal input (trackpad swipe, shift+wheel) is native already.
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const scale = e.deltaMode === 1 ? LINE_PX : e.deltaMode === 2 ? window.innerHeight : 1;
    const dy = e.deltaY * scale;
    if (dy === 0) return;
    // Wheel-down advances the content: rightwards in LTR, leftwards in RTL.
    const step = (lo < 0 ? -1 : 1) * (dy + e.deltaX * scale);
    const target = Math.min(hi, Math.max(lo, hit.scrollLeft + step));
    const pan = Math.abs(target - hit.scrollLeft) >= 0.5;
    // Chrome ≥121 latches vertical wheels onto horizontal scrollers — the
    // default action would never reach the page, so both the pan and the
    // edge-chained page scroll are driven by hand here.
    e.preventDefault();
    if (!pan) {
      window.scrollBy(0, dy); // at the horizontal edge → read on down the page
      return;
    }
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      stopGlide();
      hit.scrollLeft = target;
      return;
    }
    gliding = { el: hit, target };
    if (!rafId) rafId = requestAnimationFrame(glideFrame);
  }

  onMounted(() => {
    host = root();
    if (!host) return;
    host.addEventListener("wheel", onWheel, { passive: false });
  });

  onUnmounted(() => {
    host?.removeEventListener("wheel", onWheel);
    host = null;
    stopGlide();
  });
}
