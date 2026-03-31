import { gsap, ScrollTrigger } from "../lib/index.js";
import { scrollToTop, stopSmoothScroll, startSmoothScroll } from "../components/smooth-scroll.js";

/* ────────────────────────────────────────────────────────
   Fast Curtain-Wipe Transition

   Sub-1s total. Zero dwell on black. Overlay is a quick wipe,
   not a destination. Only translateY — GPU-composited.

   IN:  Overlay sweeps up (0.5s power3.inOut)
   SWAP: Pages switch behind the opaque overlay (instant)
   OUT: Overlay sweeps out (0.5s power3.inOut) revealing new page
   Total visible transition: ~1.0s

   Key rules:
     • Zero dwell — overlay never sits still
     • No scale, no blur, no page opacity — pure wipe
     • Page backgrounds set on container to prevent body bleed-through
     • Module loads in parallel with enter animation
     • Route text set instantly (no scramble delay)
   ──────────────────────────────────────────────────────── */

/* ── Namespace → human label ── */
const ROUTE_LABELS = {
  home: "INDEX",
  about: "ABOUT",
  capabilities: "CAPABILITIES",
  experiments: "EXPERIMENTS",
  process: "PROCESS",
  archive: "ARCHIVE",
  contact: "CONTACT",
  project: "PROJECT",
};

function _getLabel(ns) {
  return ROUTE_LABELS[ns] || ns?.toUpperCase() || "PAGE";
}

/**
 * Wait only for above-fold images (cover / hero) — max 300ms timeout.
 */
function _preloadCriticalImages(container, timeout = 300) {
  const hero = container.querySelector(
    ".pj-hero-full__img, .pj-cover__img, .case-body__photo, .cs-hero__img, .nd-cover__img"
  );
  if (!hero || hero.complete) return Promise.resolve();

  return Promise.race([
    new Promise((r) => { hero.onload = r; hero.onerror = r; }),
    new Promise((r) => setTimeout(r, timeout)),
  ]);
}

/**
 * Release new container from fixed → normal flow + resume scrolling.
 */
function _releaseAndResume(nextContainer, prevOverflow) {
  window.scrollTo(0, 0);
  document.documentElement.scrollTop = 0;
  ScrollTrigger.getAll().forEach((st) => st.kill());

  gsap.set(nextContainer, {
    clearProps: "position,top,left,width,height,y,zIndex,overflow,willChange,contain,borderRadius",
  });

  document.body.style.overflow = prevOverflow || "";
  scrollToTop();
  startSmoothScroll();
}

/**
 * Deferred cleanup — runs after entrance has established motion.
 */
function _deferCleanup(oldContainer, nextContainer, nextModule, cleanupFn, transitionData) {
  setTimeout(() => {
    if (cleanupFn) {
      try { cleanupFn(); } catch (e) { console.warn("Cleanup:", e); }
    }
    oldContainer.remove();

    requestAnimationFrame(() => {
      if (nextModule.afterTransitionIdle) {
        nextModule.afterTransitionIdle({ container: nextContainer, transitionData });
      }
      ScrollTrigger.refresh();
    });
  }, 50);
}

/* ────────────────────────────────────────────────────────
   MAIN TRANSITION ORCHESTRATOR
   ──────────────────────────────────────────────────────── */
export async function executeTransition({
  currentNamespace,
  nextNamespace,
  modulePromise,
  transitionData = {},
  cleanupFn = null,
}) {
  const currentContainer = document.querySelector('[data-transition="container"]');
  const wrapper = document.querySelector('[data-transition="wrapper"]');
  const overlay = document.querySelector(".nd-transition-overlay");

  /* ── Overlay route text elements ── */
  const overlayFrom = overlay?.querySelector(".nd-transition-overlay__from");
  const overlayTo = overlay?.querySelector(".nd-transition-overlay__to");
  const overlayYear = overlay?.querySelector(".nd-transition-overlay__year");
  const overlayLoading = overlay?.querySelector(".nd-transition-overlay__loading");
  const overlayRoutes = overlay?.querySelectorAll(".nd-transition-overlay__route");

  /* ═══════════════════════════════════════════════════════
     FRAME 0 — Freeze current page + start overlay sweep
     ═══════════════════════════════════════════════════════ */
  stopSmoothScroll();
  const rect = currentContainer.getBoundingClientRect();
  const prevOverflow = document.body.style.overflow;
  document.body.style.overflow = "hidden";

  gsap.set(currentContainer, {
    position: "fixed",
    top: rect.top,
    left: 0,
    width: "100vw",
    zIndex: 8,
  });

  /* ═══════════════════════════════════════════════════════
     ENTER — Overlay sweeps in (0.5s)

     t=0.00  Overlay slides yPercent 100 → 0 (0.5s power3.inOut)
     t=0.25  Route text appears instantly
     No page dim — prevents body-bleed flash.
     ═══════════════════════════════════════════════════════ */

  // Prepare overlay
  if (overlay) {
    gsap.set(overlay, { visibility: "visible", yPercent: 100 });
    if (overlayRoutes) gsap.set(overlayRoutes, { opacity: 0 });
  }

  const enterTl = gsap.timeline();

  // Overlay sweeps in (no page opacity change — clean wipe, no flash)
  if (overlay) {
    enterTl.to(overlay, {
      yPercent: 0,
      duration: 0.5,
      ease: "power3.inOut",
    }, 0);

    // Route text appears instantly once overlay covers ~50% of viewport
    enterTl.call(() => {
      if (overlayFrom) overlayFrom.textContent = _getLabel(currentNamespace);
      if (overlayTo) overlayTo.textContent = _getLabel(nextNamespace);
      if (overlayYear) overlayYear.textContent = "©EL — 2026";
      if (overlayLoading) overlayLoading.textContent = "";
      if (overlayRoutes) gsap.set(overlayRoutes, { opacity: 1 });
    }, null, 0.25);
  }

  /* ═══════════════════════════════════════════════════════
     PARALLEL — Module load (prefetched → instant from cache)
     ═══════════════════════════════════════════════════════ */
  const [nextModule] = await Promise.all([modulePromise, enterTl]);

  // Build next page DOM (behind opaque overlay — invisible)
  const nextContainer = currentContainer.cloneNode(false);
  nextContainer.setAttribute("data-namespace", nextNamespace);

  const app = document.getElementById("app");
  if (app) app.setAttribute("data-page", nextNamespace);

  const content = document.createElement("main");
  content.id = "page_content";
  content.className = "page_content";
  content.innerHTML = nextModule.default();
  nextContainer.appendChild(content);

  if (nextModule.init) {
    nextModule.init({ container: nextContainer, isTransition: true, transitionData });
  }

  _preloadCriticalImages(nextContainer, 300);

  // Determine the correct background for the new page to prevent body bleed-through
  const pageBg = nextNamespace === "project" ? "#f0f0f0"
    : nextNamespace === "home" ? "#000"
    : nextNamespace === "archive" ? "#121212"
    : nextNamespace === "experiments" ? "#0a0a0a"
    : nextNamespace === "contact" ? "#0a0a0a"
    : "#ffffff";

  // Insert new page at full opacity behind overlay, hide old page
  gsap.set(nextContainer, {
    position: "fixed",
    top: 0,
    left: 0,
    width: "100%",
    height: "100vh",
    zIndex: 7,
    background: pageBg,
  });
  wrapper.appendChild(nextContainer);
  currentContainer.style.display = "none";

  /* ═══════════════════════════════════════════════════════
     EXIT — Overlay sweeps out (0.5s), new page already there

     t=0.00  Route text fades (0.15s)
     t=0.05  Overlay slides yPercent 0 → -100 (0.5s power3.inOut)
     t=0.15  Entrance animations fire (page visible from ~0.2s)
     t=0.55  Complete → cleanup
     ═══════════════════════════════════════════════════════ */
  await new Promise((resolve) => {
    const exitTl = gsap.timeline();

    // Route text fades fast
    if (overlayRoutes) {
      exitTl.to(overlayRoutes, {
        opacity: 0,
        duration: 0.15,
        ease: "power2.in",
      }, 0);
    }

    // Overlay sweeps out
    if (overlay) {
      exitTl.to(overlay, {
        yPercent: -100,
        duration: 0.5,
        ease: "power3.inOut",
      }, 0.05);
    }

    // Fire entrance animations as overlay starts revealing content
    exitTl.call(() => {
      if (nextModule.afterTransition) {
        nextModule.afterTransition({ container: nextContainer, transitionData });
      }
    }, null, 0.15);

    // Complete — finalize
    exitTl.call(() => {
      if (overlay) gsap.set(overlay, { visibility: "hidden", yPercent: 100 });
      _releaseAndResume(nextContainer, prevOverflow);
      _deferCleanup(currentContainer, nextContainer, nextModule, cleanupFn, transitionData);
      resolve();
    }, null, 0.55);
  });
}
