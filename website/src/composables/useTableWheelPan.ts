// Horizontal wheel panning for the compare page tables.
//
// The compare page renders markdown through the upstream HkMarkdownRenderer,
// which wraps every table in `.hk-md-table-wrap` and gives that wrapper an
// inner `.hk-md-table-scroll` layer that actually scrolls. Vertical scrolling
// rides the page scrollbar; only tables wider than the column scroll
// horizontally, and this composable adds the plain wheel as a pan input:
// a plain vertical wheel over an overflowing wrapper pans it sideways —
// smoothly, RTL-aware. At either horizontal edge the wheel is chained to
// the page explicitly (preventDefault + scrollBy): Chrome ≥121 latches
// vertical wheels onto horizontal scrollers, so passive edge handling would
// leave the wheel dead over a fully-scrolled table.
//
// Panning uses the browser-native smooth `scrollBy` rather than a hand-rolled
// rAF glide: rAF stalls in occluded tabs, which used to strand the pan short
// of the edge and make chaining unreachable. Native smooth scrolling lands
// exactly on the clamped edge, so the next wheel reliably sees no room left
// and chains; under prefers-reduced-motion the global reset turns `auto`
// into an instant jump.
//
// Listeners are delegated onto one persistent root element (the view's
// markdown container — `compare-prose`), so language switches that rebuild
// the table DOM need no rebinding.
import { onMounted, onUnmounted } from "vue";

/** Pixels per wheel "line" (deltaMode 1, e.g. Firefox notched wheels). */
const LINE_PX = 40;

export function useTableWheelPan(root: () => HTMLElement | null): void {
  let host: HTMLElement | null = null;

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
        ? e.target.closest<HTMLElement>(".hk-md-table-scroll")
        : null;
    if (!hit) return;
    const { lo, hi } = panRange(hit);
    if (lo === hi) return; // table fits — nothing to pan
    // Horizontal-dominant input (e.g. a trackpad swipe) scrolls sideways
    // natively already — never hijack it here. (Shift+wheel does NOT take
    // this branch: its residual deltaY fails the strict-dominance guard,
    // so it is intentionally panned by hand like a plain wheel.)
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
    const scale = e.deltaMode === 1 ? LINE_PX : e.deltaMode === 2 ? window.innerHeight : 1;
    const dy = e.deltaY * scale;
    if (dy === 0) return;
    // Wheel-down advances the content: rightwards in LTR, leftwards in RTL.
    const step = (lo < 0 ? -1 : 1) * (dy + e.deltaX * scale);
    const room = step > 0 ? hi - hit.scrollLeft : hit.scrollLeft - lo;
    // Chrome ≥121 latches vertical wheels onto horizontal scrollers — the
    // default action would never reach the page, so both the pan and the
    // edge-chained page scroll are driven by hand here.
    e.preventDefault();
    // 1.5px, not 0.5px: fractional layout widths leave scrollLeft a
    // fraction of a pixel from the true edge, and a notch landing inside
    // that band must count as "at the edge" — otherwise it gets
    // preventDefaulted with a sub-pixel pan that clamps to zero and the
    // wheel dead-ends (measured live on the RTL forward edge).
    if (room < 1.5) {
      // Note: this inherits the global `html { scroll-behavior: smooth }`
      // (see _reset.scss; that reset drops it under prefers-reduced-motion),
      // so edge-chain notches animate rather than jump.
      window.scrollBy(0, dy); // at the horizontal edge → read on down the page
      return;
    }
    // Pre-clamp the delta to the remaining room: the pan's landing is then
    // the edge itself, so the next wheel sees room < 1.5 and chains. The
    // clamp is the load-bearing half — landing precision is not intrinsic
    // to native smooth scrolling, only its gradual approach is.
    const delta = Math.abs(step) > room ? Math.sign(step) * room : step;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    hit.scrollBy({ left: delta, top: 0, behavior: reduced ? "auto" : "smooth" });
  }

  onMounted(() => {
    host = root();
    if (!host) return;
    host.addEventListener("wheel", onWheel, { passive: false });
  });

  onUnmounted(() => {
    host?.removeEventListener("wheel", onWheel);
    host = null;
  });
}
