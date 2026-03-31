/**
 * Global Smooth Scroll — Lenis (landonorris.com config)
 *
 * lerp: 0.1 — each frame closes 10% of the remaining distance
 *              = long buttery deceleration tail
 * syncTouch: true — smooth touch scrolling (not just wheel)
 * touchMultiplier: 1.25 — slightly amplified touch sensitivity
 * GSAP ticker drives Lenis RAF + lagSmoothing(0) = zero jank
 */
import Lenis from "lenis";
import { gsap, ScrollTrigger } from "../lib/index";

let lenis = null;

/** Initialise the global Lenis instance. Call once on boot. */
export function initSmoothScroll() {
  if (lenis) return lenis;

  lenis = new Lenis({
    lerp: 0.1,
    smoothWheel: true,
    syncTouch: true,
    syncTouchLerp: 0.075,
    touchInertiaMultiplier: 35,
    touchMultiplier: 1.25,
    autoResize: true,
  });

  // Bridge: Lenis → ScrollTrigger
  lenis.on("scroll", ScrollTrigger.update);

  // GSAP ticker drives Lenis (single RAF — no double loop)
  gsap.ticker.add((time) => {
    lenis.raf(time * 1000);
  });

  // Kill GSAP lag smoothing — prevents scroll stutter
  gsap.ticker.lagSmoothing(0);

  return lenis;
}

/** Pause smooth scroll (e.g. home page has its own slider Lenis) */
export function stopSmoothScroll() {
  if (lenis) lenis.stop();
}

/** Resume smooth scroll */
export function startSmoothScroll() {
  if (lenis) lenis.start();
}

/** Instant scroll to top */
export function scrollToTop() {
  if (lenis) {
    lenis.scrollTo(0, { immediate: true });
  } else {
    window.scrollTo(0, 0);
  }
}

/**
 * Smooth scroll to a target (element, number, or CSS selector).
 * Uses easeInOutQuad like landonorris.com anchor scrolls.
 */
export function scrollTo(target, opts = {}) {
  if (!lenis) return;
  lenis.scrollTo(target, {
    duration: 1.2,
    easing: (t) =>
      t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2,
    ...opts,
  });
}

/** Get the raw Lenis instance (for velocity, etc.) */
export function getLenis() {
  return lenis;
}

/** Tear down — only needed if you hot-reload the entire app */
export function destroySmoothScroll() {
  if (!lenis) return;
  gsap.ticker.remove(lenis.raf);
  lenis.destroy();
  lenis = null;
}
