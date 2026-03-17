import template from "./home.html?raw";
import { gsap } from "../../lib/index";
import ENTER from "../../animations/Enter";
import { SliderBackground } from "../../components/slider-bg";
import { router } from "../../router";
import projects from "../../data/projects";

let sliderInstance = null;
let _pendingContainer = null;

// ── Custom cursor state ──────────────────────────────────
let _cursorEl = null;
let _cursorQX = null;
let _cursorQY = null;
let _cursorCleanup = null;
let _canvasClickHandler = null;

export default function HomePage() {
  return template;
}

export function init(options = {}) {
  const container =
    options.container ||
    document.querySelector('[data-transition="container"]');

  const isTransition = options.isTransition || false;
  const isPreloaderActive = options.isPreloaderActive || false;

  if (isTransition) {
    // During a page transition: do ZERO heavy work.
    // The clip-path will reveal the dark #0a0a0a background — clean & cinematic.
    // All WebGL + SplitText init happens in afterTransition() below.
    _pendingContainer = container;
    return;
  }

  if (isPreloaderActive) {
    // Preloader is running: init slider behind dark overlay.
    // All visual entrance happens in afterPreloader() → _cinematicEntrance().
    _pendingContainer = container;
    sliderInstance = new SliderBackground();
    sliderInstance.init(container, { fadeIn: false });
    return;
  }

  // No preloader, no transition — init everything immediately
  _initSliderAndEnter(container, 0.32);
}

// Called by router AFTER the preloader overlay is gone.
// Orchestrates a full awwwards-style staggered entrance.
export function afterPreloader(options = {}) {
  const container = options.container || _pendingContainer;
  _pendingContainer = null;
  if (!container) return;

  _cinematicEntrance(container);
}

/**
 * SOTD / CSSDA cinematic entrance — v4
 *
 * TRUE CROSSFADE: The preloader resolves early — its light bg is still
 * dissolving. We fade in the dark slider-bg simultaneously → a seamless
 * light-to-dark transition with meshes materializing through it.
 *
 * Phase 0 (t=0.0):  Slider-bg crossfades with dissolving preloader
 * Phase 1 (t=0.05): Mesh cinematic intro (scale 0.3→1, camera 3.2→5,
 *                    chromatic burst, center-out stagger, rotation settle)
 * Phase 2 (t=0.35): ENTER: h1 chars rotate in + manifesto line reveals
 * Phase 3 (t=0.50): Nav left blur-in from above
 * Phase 4 (t=0.60): Nav right items stagger from end
 * Phase 5 (t=0.70): Manifesto focus-pull (blur→sharp + y→0)
 * Phase 6 (t=0.85): Hero bottom-left title
 * Phase 7 (t=1.05): Project selector cinematic cascade
 *
 * Everything overlaps — meshes are still scaling when text enters,
 * nav is still blurring in when manifesto materializes.
 */
function _cinematicEntrance(container) {
  // ── Gather elements ────────────────────────────────────
  const loader = document.querySelector(".loader");
  const content =
    container.querySelector(".hero_content") ||
    document.querySelector(".hero_content");
  const sliderBg =
    container.querySelector(".slider-bg") ||
    document.querySelector(".slider-bg");
  const nav =
    container.querySelector(".links_codrops") ||
    document.querySelector(".links_codrops");
  const navLeft = nav?.querySelector(".links_left");
  const navRight = nav?.querySelectorAll(".links_right link-c, .links_right a");
  const manifesto =
    container.querySelectorAll(".anim_p") ||
    document.querySelectorAll(".anim_p");
  const projectItems =
    container.querySelectorAll(".project-selector__item") ||
    document.querySelectorAll(".project-selector__item");
  const heroBottomLeft =
    container.querySelector(".hero__bottom-left") ||
    document.querySelector(".hero__bottom-left");

  // ── Prepare hidden states (all synchronous, same frame) ─
  gsap.set(content, { opacity: 1 });

  // Slider BG: start invisible for crossfade
  if (sliderBg) gsap.set(sliderBg, { opacity: 0 });

  // Nav: y offset + blur (deeper offsets for premium feel)
  if (navLeft) {
    gsap.set(navLeft, { y: 40, opacity: 0, filter: "blur(6px)" });
  }
  if (navRight?.length) {
    gsap.set(navRight, { y: 30, opacity: 0, filter: "blur(4px)" });
  }

  // Manifesto: strong blur + y for focus-pull effect
  if (manifesto?.length) {
    gsap.set(manifesto, { opacity: 0, y: 50, filter: "blur(12px)" });
  }

  // Project selector: x + y + scale + blur for cinematic cascade
  if (projectItems?.length) {
    gsap.set(projectItems, {
      y: 35, x: 25, opacity: 0, scale: 0.96, filter: "blur(4px)",
    });
  }

  // Hero bottom left (title zone)
  if (heroBottomLeft) {
    gsap.set(heroBottomLeft, { y: 40, opacity: 0, filter: "blur(5px)" });
  }

  // ── Text animation (ENTER: h1 chars + manifesto lines + separators) ──
  const enterData = ENTER(container, 0.35);
  if (enterData?.splitInstance) {
    container._splitInstance = enterData.splitInstance;
  }

  // ── Single master timeline — deeply overlapping phases ─────
  const tl = gsap.timeline({ defaults: { force3D: true } });

  // ── PHASE 0: CROSSFADE — slider-bg fades in while preloader bg dissolves
  // The preloader bg is still at ~90% opacity and about to start its 0.6s fade.
  // We ramp slider-bg up simultaneously → true light-to-dark crossfade.
  if (sliderBg) {
    tl.to(
      sliderBg,
      { opacity: 1, duration: 1.2, ease: "power2.inOut" },
      0
    );
  }

  // ── PHASE 1: Mesh cinematic intro ─────────────────────
  // Camera 3.2→5, scale 0.3→1, chromatic burst 0.05→0,
  // center-out stagger, rotation settle — all in shader/JS land
  if (sliderInstance) {
    sliderInstance.playCinematicIntro(0.05);
  }

  // ── PHASE 3: Navigation — blur-in + y slide ───────────
  if (navLeft) {
    tl.to(
      navLeft,
      {
        y: 0, opacity: 1, filter: "blur(0px)",
        duration: 1.8, ease: "expo.out",
      },
      0.50
    );
  }
  if (navRight?.length) {
    tl.to(
      navRight,
      {
        y: 0, opacity: 1, filter: "blur(0px)",
        duration: 1.8, ease: "expo.out",
        stagger: { amount: 0.2, from: "end" },
      },
      0.60
    );
  }

  // ── PHASE 4: Manifesto — cinematic focus-pull ─────────
  // Heavy blur dissolves to sharp while text slides up — like a camera
  // racking focus from the background to the subject
  if (manifesto?.length) {
    tl.to(
      manifesto,
      {
        opacity: 1, y: 0, filter: "blur(0px)",
        duration: 2.2, ease: "expo.out",
        stagger: { amount: 0.25, from: "start" },
      },
      0.70
    );
  }

  // ── PHASE 5: Hero bottom-left title zone ──────────────
  if (heroBottomLeft) {
    tl.to(
      heroBottomLeft,
      {
        y: 0, opacity: 1, filter: "blur(0px)",
        duration: 2.0, ease: "expo.out",
      },
      0.85
    );
    tl.set(heroBottomLeft, { clearProps: "filter" }, 2.9);
  }

  // ── PHASE 6: Project selector — cinematic cascade ─────
  // Each button slides from right+below with a scale bump, like cards
  // being dealt onto a table
  if (projectItems?.length) {
    tl.to(
      projectItems,
      {
        y: 0, x: 0, opacity: 1, scale: 1, filter: "blur(0px)",
        duration: 1.8, ease: "expo.out",
        stagger: { each: 0.07, from: "start", ease: "power2.in" },
      },
      1.05
    );
  }

  // ── Ensure preloader is properly hidden after crossfade ──
  if (loader) {
    tl.call(
      () => {
        if (!loader.classList.contains("is-done")) {
          loader.classList.add("is-done");
        }
      },
      null,
      1.2
    );
  }

  // ── Custom cursor ──────────────────────────────────────
  _initCursor(container);
}

// Called by pageTransition.js AFTER the clip-path animation finishes
export function afterTransition(options = {}) {
  const container = options.container || _pendingContainer;
  _pendingContainer = null;
  if (!container) return;

  // Small breathing room after clip completes, then init everything
  requestAnimationFrame(() => {
    _initSliderAndEnter(container, 0.1, true);
  });
}

function _initSliderAndEnter(container, enterDelay, fadeIn = false) {
  // Initialize Three.js slider background
  sliderInstance = new SliderBackground();
  sliderInstance.init(container, { fadeIn });

  // If transitioning in, trigger mesh-level cinematic intro
  if (fadeIn) {
    sliderInstance.playCinematicIntro(0.05);

    const projectItems =
      container.querySelectorAll(".project-selector__item") ||
      document.querySelectorAll(".project-selector__item");
    const navLeft =
      container.querySelector(".links_left") ||
      document.querySelector(".links_left");
    const navRight =
      container.querySelectorAll(".links_right link-c, .links_right a") ||
      document.querySelectorAll(".links_right link-c, .links_right a");

    // Quick blur-in for project items
    if (projectItems?.length) {
      gsap.set(projectItems, { x: 12, opacity: 0, filter: "blur(2px)" });
      gsap.to(projectItems, {
        x: 0, opacity: 1, filter: "blur(0px)",
        duration: 1.2, ease: "power3.out",
        stagger: { each: 0.04, from: "start" },
        delay: 0.3,
      });
    }

    // Quick blur-in for nav
    if (navLeft) {
      gsap.set(navLeft, { y: 16, opacity: 0, filter: "blur(3px)" });
      gsap.to(navLeft, {
        y: 0, opacity: 1, filter: "blur(0px)",
        duration: 1.2, ease: "power3.out", delay: 0.2,
      });
    }
    if (navRight?.length) {
      gsap.set(navRight, { y: 12, opacity: 0, filter: "blur(2px)" });
      gsap.to(navRight, {
        y: 0, opacity: 1, filter: "blur(0px)",
        duration: 1.2, ease: "power3.out",
        stagger: { amount: 0.1, from: "end" },
        delay: 0.25,
      });
    }
  }

  // Run the ENTER text animation
  const enterData = ENTER(container, enterDelay);

  if (enterData?.splitInstance) {
    container._splitInstance = enterData.splitInstance;
  }

  // ── Custom cursor ──────────────────────────────────────
  _initCursor(container);
}

// ── Custom Cursor ────────────────────────────────────────
function _initCursor(container) {
  if (_cursorEl) return; // already active

  _cursorEl = document.createElement('div');
  _cursorEl.className = 'custom-cursor';
  _cursorEl.setAttribute('aria-hidden', 'true');
  _cursorEl.innerHTML =
    '<div class="custom-cursor__label">' +
    '<span class="custom-cursor__square"></span>' +
    '<span class="custom-cursor__text">Scroll to discover</span>' +
    '</div>';
  document.body.appendChild(_cursorEl);

  const square = _cursorEl.querySelector('.custom-cursor__square');
  const text = _cursorEl.querySelector('.custom-cursor__text');

  // Hidden by default
  gsap.set(_cursorEl, { opacity: 0 });
  gsap.set(square, { scale: 0 });
  gsap.set(text, { opacity: 0, x: -4 });

  // Smooth follow
  _cursorQX = gsap.quickTo(_cursorEl, 'x', { duration: 0.25, ease: 'power3.out' });
  _cursorQY = gsap.quickTo(_cursorEl, 'y', { duration: 0.25, ease: 'power3.out' });

  const sliderBg =
    container.querySelector('.slider-bg') || document.querySelector('.slider-bg');
  if (!sliderBg) return;

  // ── Click on slide mesh → navigate to project page ──────────
  const canvas = sliderBg.querySelector('.slider-canvas');
  if (canvas && !_canvasClickHandler) {
    let _dragDistance = 0;
    let _pointerStart = { x: 0, y: 0 };

    const onPointerDown = (e) => {
      _pointerStart = { x: e.clientX, y: e.clientY };
      _dragDistance = 0;
    };

    const onPointerUp = (e) => {
      _dragDistance = Math.hypot(e.clientX - _pointerStart.x, e.clientY - _pointerStart.y);
    };

    _canvasClickHandler = (e) => {
      // Ignore if it was a drag (scroll gesture)
      if (_dragDistance > 6) return;
      if (!sliderInstance) return;

      const idx = sliderInstance.getClickedSlideIndex(e);
      if (idx === -1) return;

      // Map slider index to project slug (only first 5 have detail pages)
      const project = projects.find((p) => p.index === idx);
      if (!project) return;

      router.navigate(`/project/${project.slug}`);
    };

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('click', _canvasClickHandler);

    const prevCleanup = _cursorCleanup;
    _cursorCleanup = () => {
      if (prevCleanup) prevCleanup();
      canvas.removeEventListener('pointerdown', onPointerDown);
      canvas.removeEventListener('pointerup', onPointerUp);
      canvas.removeEventListener('click', _canvasClickHandler);
      _canvasClickHandler = null;
    };
  }

  let _isOverMesh = false; // tracks current hover state

  const onMove = (e) => {
    _cursorQX(e.clientX);
    _cursorQY(e.clientY);

    // Check if pointer is over a slide mesh via raycaster
    if (sliderInstance) {
      const hovering = sliderInstance.isHoveringMesh();
      if (hovering !== _isOverMesh) {
        _isOverMesh = hovering;
        text.textContent = hovering ? 'Open case' : 'Scroll to discover';
      }
    }
  };

  const onEnter = (e) => {
    sliderBg.classList.add('cursor-active');
    gsap.set(_cursorEl, { x: e.clientX, y: e.clientY });
    _cursorQX(e.clientX);
    _cursorQY(e.clientY);
    gsap.to(_cursorEl, { opacity: 1, duration: 0.25, ease: 'power2.out' });
    gsap.to(square, { scale: 1, duration: 0.35, ease: 'back.out(3)' });
    gsap.to(text, { opacity: 1, x: 0, duration: 0.4, ease: 'power3.out', delay: 0.05 });
  };

  const onLeave = () => {
    _isOverMesh = false;
    sliderBg.classList.remove('cursor-active');
    gsap.to(text, { opacity: 0, x: -4, duration: 0.2, ease: 'power2.in' });
    gsap.to(square, { scale: 0, duration: 0.2, ease: 'power2.in' });
    gsap.to(_cursorEl, { opacity: 0, duration: 0.25, ease: 'power2.in', delay: 0.05 });
  };

  document.addEventListener('mousemove', onMove);
  sliderBg.addEventListener('mouseenter', onEnter);
  sliderBg.addEventListener('mouseleave', onLeave);

  const prevCleanup2 = _cursorCleanup;
  _cursorCleanup = () => {
    if (prevCleanup2) prevCleanup2();
    document.removeEventListener('mousemove', onMove);
    sliderBg.removeEventListener('mouseenter', onEnter);
    sliderBg.removeEventListener('mouseleave', onLeave);
    sliderBg.classList.remove('cursor-active');
  };
}

function _destroyCursor() {
  if (_cursorCleanup) {
    _cursorCleanup();
    _cursorCleanup = null;
  }
  if (_cursorEl) {
    _cursorEl.remove();
    _cursorEl = null;
  }
  _cursorQX = _cursorQY = null;
}

export function cleanup() {
  _destroyCursor();
  _pendingContainer = null;

  // Destroy the slider before leaving the page
  if (sliderInstance) {
    sliderInstance.destroy();
    sliderInstance = null;
  }

  const container = document.querySelector('[data-transition="container"]');

  // ── Clear cinematic animation inline styles ────────────
  if (container) {
    const sliderBg = container.querySelector(".slider-bg");
    const heroBottomLeft = container.querySelector(".hero__bottom-left");
    const manifesto = container.querySelectorAll(".anim_p");
    const projectItems = container.querySelectorAll(".project-selector__item");
    const navLeft = container.querySelector(".links_left");
    const navRight = container.querySelectorAll(
      ".links_right link-c, .links_right a"
    );
    const heroContent = container.querySelector(".hero_content");

    [sliderBg, heroBottomLeft, heroContent].forEach((el) => {
      if (el) gsap.set(el, { clearProps: "all" });
    });
    [manifesto, projectItems, navRight].forEach((nodeList) => {
      if (nodeList?.length) gsap.set(nodeList, { clearProps: "all" });
    });
    if (navLeft) gsap.set(navLeft, { clearProps: "all" });
  }

  // ── Revert SplitText ──────────────────────────────────
  if (container?._splitInstance) {
    const h1 = container.querySelector("h1");

    if (h1) {
      gsap.set(h1.querySelectorAll(".char-wrapper > *"), { clearProps: "all" });
    }

    container._splitInstance = null;

    if (h1) {
      const wrappers = h1.querySelectorAll(".char-wrapper");
      wrappers.forEach((wrapper) => {
        const char = wrapper.firstChild;
        wrapper.parentNode.insertBefore(char, wrapper);
      });
    }
  }
}
