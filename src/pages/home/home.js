import template from "./home.html?raw";
import { gsap, ScrollTrigger, SplitText, CustomEase } from "../../lib/index";
import ENTER, { setEntranceHidden } from "../../animations/Enter";
import { SliderBackground } from "../../components/slider-bg";
import { startSmoothScroll } from "../../components/smooth-scroll";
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

// ── Scroll-pin + expand state ─────────────────────────
let _pinST = null;             // ScrollTrigger: pin the hero
let _heroFadeST = null;        // ScrollTrigger: hero parallax fade-out after pin

// ── Overview section (layrid style) ─────────────────────
let _overviewSplits = [];      // SplitText instances for overview
let _overviewSTs = [];         // ScrollTrigger instances for overview

// ── Works section (sirnik.co style) ─────────────────────
let _worksSTs = [];            // ScrollTrigger instances for works section
let _worksRAF = null;          // RAF id for distance-based opacity

// ── MWG_031 card stacker ────────────────────────────────
let _mwgSTs = [];              // ScrollTrigger instances for card stacker

export default function HomePage() {
  return template;
}

export function init(options = {}) {
  const container =
    options.container ||
    document.querySelector('[data-transition="container"]');

  const isTransition = options.isTransition || false;
  const isPreloaderActive = options.isPreloaderActive || false;

  // Global Lenis stays active — ScrollTrigger pin needs native scroll.

  if (isTransition) {
    // Pre-init the Three.js slider NOW — while the slide-up animation
    // is still running (~1.2s of free time). By the time the transition
    // finishes, WebGL context, shaders and textures are ready.
    // Entrance animations happen later in afterTransition().
    _pendingContainer = container;
    sliderInstance = new SliderBackground();
    sliderInstance.init(container, { fadeIn: true, externalScroll: true });
    return;
  }

  if (isPreloaderActive) {
    // Preloader is running: init slider behind dark overlay.
    // All visual entrance happens in afterPreloader() → _cinematicEntrance().
    _pendingContainer = container;
    sliderInstance = new SliderBackground();
    sliderInstance.init(container, { fadeIn: false, externalScroll: true });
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
 * SOTD / CSSDA cinematic entrance — v5
 *
 * CINEMATIC CROSSFADE: The preloader resolves early — its dark bg is still
 * dissolving (smooth power3 fade). The page content starts entering underneath,
 * creating a seamless overlap. All drama comes from the content choreography.
 *
 * Phase 0 (t=0.0):  Slider-bg depth reveal (scale 1.08→1, 1.8s expo.out)
 * Phase 1 (t=0.1):  Mesh cinematic intro (scale, camera, chromatic burst)
 * Phase 2 (t=0.40): ENTER: h1 chars rotate in
 * Phase 3 (t=0.40): Nav left fade-in from above
 * Phase 4 (t=0.50): Info strip cascading wave
 * Phase 5 (t=0.50): Hero bottom-left title
 * Phase 6 (t=0.60): Project selector dramatic cascade
 *
 * Only transform+opacity — GPU-composited, 60fps.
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
    document.querySelector("[data-gnav]");
  const navLeft = nav;
  const navCenter = null;
  const navRight = null;
  const navDiscover =
    container.querySelector(".quicknav__discover") ||
    document.querySelector(".quicknav__discover");
  const manifesto =
    container.querySelectorAll(".anim_p") ||
    document.querySelectorAll(".anim_p");
  const projectItems =
    container.querySelectorAll(".project-selector__item") ||
    document.querySelectorAll(".project-selector__item");
  const heroBottomLeft =
    container.querySelector(".hero__bottom-left") ||
    document.querySelector(".hero__bottom-left");
  const infoItems =
    container.querySelectorAll(".home_info-strip .anim_p2") ||
    document.querySelectorAll(".home_info-strip .anim_p2");

  // ── Prepare hidden states (all synchronous, same frame) ─
  gsap.set(content, { opacity: 1 });

  // Slider BG: start invisible + slightly zoomed for depth reveal
  if (sliderBg) gsap.set(sliderBg, { opacity: 0, scale: 1.08 });

  // Nav: offset + fade for dramatic post-dissolve reveal
  if (navLeft) {
    gsap.set(navLeft, { y: 25, opacity: 0 });
  }
  if (navCenter) {
    gsap.set(navCenter, { y: 25, opacity: 0 });
  }
  if (navRight) {
    gsap.set(navRight, { y: 25, opacity: 0 });
  }
  if (navDiscover) {
    gsap.set(navDiscover, { y: 20, opacity: 0 });
  }

  // Info strip items: y offset for cascading reveal
  if (infoItems?.length) {
    gsap.set(infoItems, { opacity: 0, y: 25 });
  }

  // Project selector: dramatic offsets for punchy cascade
  if (projectItems?.length) {
    gsap.set(projectItems, {
      y: 35, x: 20, opacity: 0, scale: 0.92,
    });
  }

  // Hero bottom left (title zone)
  if (heroBottomLeft) {
    gsap.set(heroBottomLeft, { y: 35, opacity: 0 });
  }

  // ── Text animation (ENTER: h1 chars) — delayed for dramatic post-dissolve reveal ──
  const enterData = ENTER(container, 0.40);
  if (enterData?.splitInstance) {
    container._splitInstance = enterData.splitInstance;
  }

  // ── Single master timeline — deeply overlapping phases ─────
  const tl = gsap.timeline({ defaults: { force3D: true } });

  // ── PHASE 0: DEPTH REVEAL — slider-bg zooms out from 1.08 while fading in
  // Creates a cinematic "pulling back" effect as the page materializes.
  if (sliderBg) {
    tl.to(
      sliderBg,
      { opacity: 1, scale: 1, duration: 0.9, ease: "power2.out" },
      0
    );
  }

  // ── PHASE 1: Mesh cinematic intro ─────────────────────
  // Camera 3.2→5, scale 0.3→1, chromatic burst 0.05→0,
  // center-out stagger, rotation settle — all in shader/JS land
  if (sliderInstance) {
    sliderInstance.playCinematicIntro(0.1);
  }

  // ── PHASE 3: Navigation — staggered fade-in ─────
  if (navLeft) {
    tl.to(
      navLeft,
      {
        y: 0, opacity: 1,
        duration: 0.8, ease: "power3.out",
      },
      0.3
    );
  }
  if (navCenter) {
    tl.to(
      navCenter,
      {
        y: 0, opacity: 1,
        duration: 0.8, ease: "power3.out",
      },
      0.35
    );
  }
  if (navRight) {
    tl.to(
      navRight,
      {
        y: 0, opacity: 1,
        duration: 0.8, ease: "power3.out",
      },
      0.4
    );
  }
  if (navDiscover) {
    tl.to(
      navDiscover,
      {
        y: 0, opacity: 1,
        duration: 0.8, ease: "power3.out",
      },
      0.45
    );
  }

  // ── PHASE 4: Info strip — cascading wave ──────────
  if (infoItems?.length) {
    tl.to(
      infoItems,
      {
        opacity: 1, y: 0,
        duration: 0.8, ease: "power3.out",
        stagger: { each: 0.04, from: "start" },
      },
      0.40
    );
  }

  // ── PHASE 5: Hero bottom-left title zone ──────────────
  if (heroBottomLeft) {
    tl.to(
      heroBottomLeft,
      {
        y: 0, opacity: 1,
        duration: 0.9, ease: "power3.out",
      },
      0.40
    );
    // Clear inline styles after animation so mix-blend-mode: difference works
    tl.set(heroBottomLeft, { clearProps: "all" }, 1.6);
  }

  // ── PHASE 6: Project selector — dramatic staggered cascade ────────
  if (projectItems?.length) {
    tl.to(
      projectItems,
      {
        y: 0, x: 0, opacity: 1, scale: 1,
        duration: 0.9, ease: "power3.out",
        stagger: { each: 0.05, from: "start", ease: "power2.in" },
      },
      0.45
    );
  }

  // ── Ensure preloader is properly hidden after dissolve ─────
  if (loader) {
    tl.call(
      () => {
        if (!loader.classList.contains("is-done")) {
          loader.classList.add("is-done");
        }
      },
      null,
      1.5
    );
  }

  // ── Custom cursor ──────────────────────────────────────
  _initCursor(container);

  // ── Pin hero + expand section ScrollTrigger ───────────
  _initScrollPin(container);
}

// Called by pageTransition.js AFTER the slide-up animation finishes.
// Slider is ALREADY initialized (from init phase) — only entrance here.
export function afterTransition(options = {}) {
  const container = options.container || _pendingContainer;
  _pendingContainer = null;
  if (!container) return;

  // Slider already running — trigger cinematic intro on existing meshes
  if (sliderInstance) {
    sliderInstance.playCinematicIntro(0.05);
  }

  // Entrance element animations
  const projectItems = container.querySelectorAll(".project-selector__item");
  const nav = document.querySelector("[data-gnav]");
  const navLeft = nav;
  const navCenter = null;
  const navRight = null;
  const navDiscover = container.querySelector(".quicknav__discover") || document.querySelector(".quicknav__discover");
  const infoItems = container.querySelectorAll(".home_info-strip .anim_p2");

  if (projectItems?.length) {
    gsap.set(projectItems, { x: 12, opacity: 0 });
    gsap.to(projectItems, {
      x: 0, opacity: 1,
      duration: 0.8, ease: "power3.out",
      stagger: { each: 0.04, from: "start" },
      delay: 0.2,
    });
  }
  if (navLeft) {
    gsap.set(navLeft, { y: 16, opacity: 0 });
    gsap.to(navLeft, { y: 0, opacity: 1, duration: 0.8, ease: "power3.out", delay: 0.15 });
  }
  if (navCenter) {
    gsap.set(navCenter, { y: 12, opacity: 0 });
    gsap.to(navCenter, { y: 0, opacity: 1, duration: 0.8, ease: "power3.out", delay: 0.2 });
  }
  if (navRight) {
    gsap.set(navRight, { y: 12, opacity: 0 });
    gsap.to(navRight, { y: 0, opacity: 1, duration: 0.8, ease: "power3.out", delay: 0.25 });
  }
  if (infoItems?.length) {
    gsap.set(infoItems, { y: 10, opacity: 0 });
    gsap.to(infoItems, {
      y: 0, opacity: 1,
      duration: 0.8, ease: "power3.out",
      stagger: { each: 0.03, from: "start" },
      delay: 0.2,
    });
  }

  // Run the ENTER text animation (h1 word clip reveals)
  const enterData = ENTER(container, 0.1);
  if (enterData?.splitInstance) {
    container._splitInstance = enterData.splitInstance;
  }
}

// Called ~50ms later — deferred heavy layout work.
export function afterTransitionIdle(options = {}) {
  const container = options.container || document.querySelector('[data-transition="container"]');
  if (!container) return;

  _initCursor(container);
  _initScrollPin(container);
}

function _initSliderAndEnter(container, enterDelay, fadeIn = false) {
  // Initialize Three.js slider background (external scroll — no slider Lenis)
  sliderInstance = new SliderBackground();
  sliderInstance.init(container, { fadeIn, externalScroll: true });

  // If transitioning in, trigger mesh-level cinematic intro
  if (fadeIn) {
    sliderInstance.playCinematicIntro(0.05);

    const projectItems =
      container.querySelectorAll(".project-selector__item") ||
      document.querySelectorAll(".project-selector__item");
    const nav =
      document.querySelector("[data-gnav]");
    const navLeft = nav;
    const navCenter = null;
    const navRight = null;
    const navDiscover =
      container.querySelector(".quicknav__discover") ||
      document.querySelector(".quicknav__discover");

    // Quick fade-in for project items
    if (projectItems?.length) {
      gsap.set(projectItems, { x: 12, opacity: 0 });
      gsap.to(projectItems, {
        x: 0, opacity: 1,
        duration: 0.8, ease: "power3.out",
        stagger: { each: 0.04, from: "start" },
        delay: 0.2,
      });
    }

    // Quick fade-in for nav
    if (navLeft) {
      gsap.set(navLeft, { y: 16, opacity: 0 });
      gsap.to(navLeft, {
        y: 0, opacity: 1,
        duration: 0.8, ease: "power3.out", delay: 0.15,
      });
    }
    if (navCenter) {
      gsap.set(navCenter, { y: 12, opacity: 0 });
      gsap.to(navCenter, {
        y: 0, opacity: 1,
        duration: 0.8, ease: "power3.out", delay: 0.2,
      });
    }
    if (navRight) {
      gsap.set(navRight, { y: 12, opacity: 0 });
      gsap.to(navRight, {
        y: 0, opacity: 1,
        duration: 0.8, ease: "power3.out",
        delay: 0.25,
      });
    }

    // Quick fade-in for info strip
    const infoItems =
      container.querySelectorAll(".home_info-strip .anim_p2") ||
      document.querySelectorAll(".home_info-strip .anim_p2");
    if (infoItems?.length) {
      gsap.set(infoItems, { y: 10, opacity: 0 });
      gsap.to(infoItems, {
        y: 0, opacity: 1,
        duration: 0.8, ease: "power3.out",
        stagger: { each: 0.03, from: "start" },
        delay: 0.2,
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

  // ── Pin hero + expand section ScrollTrigger ───────────
  _initScrollPin(container);
}

// ═════════════════════════════════════════════════════════════════════
// Scroll Pin + Expand Section
// ═══════════════════════════════════════════════════════════════════════

/**
 * Pin the hero while the user scrolls through all carousel slides,
 * then release into the expand section.
 *
 * Flow:
 * 1. GSAP ScrollTrigger pins .hero--slider for `totalSlides × 0.4 × vh`.
 * 2. As the user scrolls through the pin, progress (0→1) drives
 *    sliderInstance.setScrollProgress() — slides advance naturally.
 * 3. After the pin releases, native scroll enters the mwg_031 card stacker.
 */
function _initScrollPin(container) {
  const heroSection =
    container.querySelector('.hero--slider') ||
    document.querySelector('.hero--slider');

  if (!heroSection || !sliderInstance) return;

  // ── Pin the hero section ────────────────────────────────────────
  const pinDistance = window.innerHeight * sliderInstance.totalSlides * 0.4;

  _pinST = ScrollTrigger.create({
    trigger: heroSection,
    start: 'top top',
    end: `+=${pinDistance}`,
    pin: true,
    pinSpacing: true,
    pinType: 'transform',          // ← use transform pin so ancestor translateZ(0) doesn't break it
    onUpdate: (self) => {
      sliderInstance.setScrollProgress(self.progress);
    },
  });

  // ── Studio DADO–style hero parallax exit ──────────────────────────
  // Use the NEXT section as trigger (not the pinned hero — that conflicts
  // with ScrollTrigger's pin transform). When the next section scrolls into
  // view, the hero content lags behind + bg zooms. overflow:clip clips it.
  const heroContent = heroSection.querySelector('.hero_content');
  const sliderBg = heroSection.querySelector('.slider-bg');
  const nextSection =
    container.querySelector('[data-home-overview]');

  if ((heroContent || sliderBg) && nextSection) {
    _heroFadeST = ScrollTrigger.create({
      trigger: nextSection,
      start: 'top bottom',               // next section enters viewport = hero starts exiting
      end: 'top top',                     // next section reaches top = hero fully gone
      scrub: true,                         // 1:1 with scroll — DADO uses scrub:true
      onUpdate: (self) => {
        const p = self.progress;           // 0→1 as hero scrolls out

        // Content shifts down within hero → appears to lag behind the scroll
        // NOTE: force3D:false to preserve mix-blend-mode:difference on the title
        if (heroContent) {
          gsap.set(heroContent, {
            yPercent: p * 25,
            force3D: false,
          });
        }

        // Slider background: same parallax lag + subtle zoom-in (DADO: scale 1→1.1)
        if (sliderBg) {
          gsap.set(sliderBg, {
            yPercent: p * 25,
            scale: 1 + p * 0.1,
            force3D: false,
          });
        }
      },
    });
  }

  // ── Project-selector clicks → scroll to the right pin position ───
  sliderInstance.onScrollToRequest((progress) => {
    if (!_pinST) return;
    const scrollY = _pinST.start + progress * (_pinST.end - _pinST.start);
    gsap.to(window, {
      scrollTo: { y: scrollY },
      duration: 1.2,
      ease: 'power3.inOut',
    });
  });

  // ── Overview section (layrid.tomoyaokada.com style) ──────────────────────
  const overviewSection = container.querySelector('[data-home-overview]');
  if (overviewSection) {
    // SplitText setup — split all [data-split-target] into lines & words
    const splitTargets = overviewSection.querySelectorAll('[data-split-target]');
    splitTargets.forEach((el) => {
      const split = new SplitText(el, {
        type: 'lines,words',
        linesClass: 'split-line',
        wordsClass: 'split-words',
      });
      _overviewSplits.push(split);
    });

    // Text reveal — buttery smooth staggered word reveal
    // Title words
    const titleWords = overviewSection.querySelectorAll('.home-overview__title .split-words');
    // Content words (en + ja)
    const contentWords = overviewSection.querySelectorAll('.home-overview__contents .split-words');
    const overviewHead = overviewSection.querySelector('.home-overview__head');

    if (titleWords.length) {
      gsap.set(titleWords, { y: '100%' });
      const titleST = gsap.to(titleWords, {
        y: 0,
        duration: 1,
        ease: 'power4.out',
        stagger: { from: 'start', each: 0.02 },
        scrollTrigger: {
          trigger: overviewHead,
          start: 'top 60%',
        },
      });
      _overviewSTs.push(titleST.scrollTrigger || titleST);
    }

    if (contentWords.length) {
      gsap.set(contentWords, { y: '100%' });
      const contentST = gsap.to(contentWords, {
        y: 0,
        duration: 1,
        ease: 'power4.out',
        stagger: { from: 'start', each: 0.01 },
        delay: 0.1,
        scrollTrigger: {
          trigger: overviewHead,
          start: 'top 60%',
        },
      });
      _overviewSTs.push(contentST.scrollTrigger || contentST);
    }

    // Image parallax — clean layrid style (simple y shift, scrub)
    const largeImg = overviewSection.querySelector('.home-overview__large img');
    const smallImg = overviewSection.querySelector('.home-overview__small img');
    const largeTrigger = overviewSection.querySelector('.home-overview__large');

    if (largeImg) {
      const largeST = gsap.fromTo(largeImg,
        { y: -50 },
        {
          y: 50,
          ease: 'none',
          scrollTrigger: {
            trigger: largeTrigger,
            start: 'top bottom',
            end: '+=1000',
            scrub: true,
          },
        }
      );
      _overviewSTs.push(largeST.scrollTrigger || largeST);
    }

    if (smallImg) {
      const smallST = gsap.fromTo(smallImg,
        { y: -50 },
        {
          y: 50,
          ease: 'none',
          scrollTrigger: {
            trigger: largeTrigger,
            start: 'top bottom',
            end: '+=1000',
            scrub: true,
          },
        }
      );
      _overviewSTs.push(smallST.scrollTrigger || smallST);
    }
  }

  // ── Works section (sirnik.co style) ─────────────────────────────
  const worksSection = container.querySelector('[data-works-section]');
  if (worksSection) {
    const nameEls = worksSection.querySelectorAll('[data-works-name]');
    const panelEls = worksSection.querySelectorAll('[data-works-panel]');
    let currentActive = 0;
    let hoveredIdx = -1; // track hover override

    // Helper: switch active skill (panel crossfade)
    function setActiveProject(idx) {
      if (idx === currentActive) return;
      panelEls.forEach((el, i) => {
        if (i === idx) {
          el.classList.add('is-active');
          // Number entrance
          const num = el.querySelector('.works__panel-number');
          if (num) {
            gsap.fromTo(num,
              { y: 20, opacity: 0 },
              { y: 0, opacity: 1, duration: 0.6, ease: 'power3.out' }
            );
          }
          // Body text entrance
          const descs = el.querySelectorAll('.works__panel-desc');
          gsap.fromTo(descs,
            { y: 14, opacity: 0 },
            { y: 0, opacity: 1, duration: 0.5, ease: 'power3.out', stagger: 0.06, delay: 0.08 }
          );
          const cta = el.querySelector('.works__panel-cta');
          if (cta) {
            gsap.fromTo(cta,
              { y: 10, opacity: 0 },
              { y: 0, opacity: 1, duration: 0.5, ease: 'power3.out', delay: 0.18 }
            );
          }
        } else {
          el.classList.remove('is-active');
        }
      });
      currentActive = idx;
    }

    // ── Distance-based opacity: each name's opacity depends on
    //    how close it is to the vertical center of the viewport ──
    const namesContainer = worksSection.querySelector('[data-works-names]');
    function updateNameOpacities() {
      const viewH = window.innerHeight;
      const center = viewH * 0.5;
      const fadeZone = viewH * 0.45; // how far from center before fully dim
      let closestIdx = 0;
      let closestDist = Infinity;

      nameEls.forEach((el, i) => {
        const rect = el.getBoundingClientRect();
        const elCenter = rect.top + rect.height * 0.5;
        const dist = Math.abs(elCenter - center);

        // Opacity: 1 at center → 0.08 at fadeZone distance
        let opa = 1 - (dist / fadeZone);
        opa = Math.max(0.08, Math.min(1, opa));
        // Ease: apply a curve for smoother falloff
        opa = 0.08 + (opa - 0.08) * Math.pow((opa - 0.08) / (1 - 0.08), 0.3);
        opa = Math.max(0.08, Math.min(1, opa));

        el.style.opacity = opa;

        if (dist < closestDist) {
          closestDist = dist;
          closestIdx = i;
        }
      });

      // If not hovering, switch panel based on closest name to center
      if (hoveredIdx === -1) {
        nameEls.forEach((el, i) => el.classList.toggle('is-active', i === closestIdx));
        setActiveProject(closestIdx);
      }

      _worksRAF = requestAnimationFrame(updateNameOpacities);
    }

    // Create a master ScrollTrigger that starts/stops the RAF loop
    const masterST = ScrollTrigger.create({
      trigger: worksSection,
      start: 'top bottom',
      end: 'bottom top',
      onEnter: () => { _worksRAF = requestAnimationFrame(updateNameOpacities); },
      onEnterBack: () => { _worksRAF = requestAnimationFrame(updateNameOpacities); },
      onLeave: () => { if (_worksRAF) { cancelAnimationFrame(_worksRAF); _worksRAF = null; } },
      onLeaveBack: () => { if (_worksRAF) { cancelAnimationFrame(_worksRAF); _worksRAF = null; } },
    });
    _worksSTs.push(masterST);

    // Hover on names: override active project + boost opacity
    nameEls.forEach((nameEl, idx) => {
      nameEl.addEventListener('mouseenter', () => {
        hoveredIdx = idx;
        setActiveProject(idx);
        nameEls.forEach((el, i) => el.classList.toggle('is-active', i === idx));
      });
      nameEl.addEventListener('mouseleave', () => {
        hoveredIdx = -1;
      });
    });

    // Entrance animation: stagger names from bottom
    gsap.set(nameEls, { y: 60, opacity: 0 });
    const namesST = gsap.to(nameEls, {
      y: 0,
      opacity: (i) => 0.08, // start dim, the RAF loop will refine
      duration: 1,
      ease: 'power4.out',
      stagger: { each: 0.06, from: 'start' },
      scrollTrigger: {
        trigger: worksSection,
        start: 'top 70%',
        onComplete: () => {
          // After entrance, let the RAF loop take over opacity
          nameEls.forEach(el => el.style.removeProperty('opacity'));
        },
      },
    });
    _worksSTs.push(namesST.scrollTrigger || namesST);

    // Heading entrance
    const headingEl = worksSection.querySelector('.works__heading-title');
    if (headingEl) {
      gsap.set(headingEl, { y: 30, opacity: 0 });
      const headingST = gsap.to(headingEl, {
        y: 0,
        opacity: 1,
        duration: 1,
        ease: 'power3.out',
        scrollTrigger: {
          trigger: worksSection,
          start: 'top 75%',
        },
      });
      _worksSTs.push(headingST.scrollTrigger || headingST);
    }

    // Detail panel entrance for the first active panel
    const firstPanel = worksSection.querySelector('.works__detail-panel.is-active');
    if (firstPanel) {
      gsap.set(firstPanel, { opacity: 0 });
      const panelST = gsap.to(firstPanel, {
        opacity: 1,
        duration: 0.8,
        ease: 'power2.out',
        scrollTrigger: {
          trigger: worksSection,
          start: 'top 60%',
        },
      });
      _worksSTs.push(panelST.scrollTrigger || panelST);
    }
  }

  // ── MWG_031: Card stacker (values section) ─────────────────────
  const mwgSection = container.querySelector('.mwg_effect031');
  if (mwgSection) {
    // "Scroll" hint fades out on first scroll
    const scrollHint = mwgSection.querySelector('.mwg__scroll-hint');
    if (scrollHint) {
      const hintST = gsap.to(scrollHint, {
        autoAlpha: 0,
        duration: 0.2,
        scrollTrigger: {
          trigger: mwgSection,
          start: 'top top',
          end: 'top top-=1',
          toggleActions: 'play none reverse none',
        },
      });
      _mwgSTs.push(hintST.scrollTrigger || hintST);
    }

    // Each card: pin → 3D tilt + scale → fade out
    const slides = mwgSection.querySelectorAll('.mwg__slide');
    slides.forEach((slide) => {
      const contentWrapper = slide.querySelector('.mwg__content-wrapper');
      const content = slide.querySelector('.mwg__content');
      if (!contentWrapper || !content) return;

      // Card 3D rotation + shrink (pinned while in view)
      const tiltST = gsap.to(content, {
        rotationZ: (Math.random() - 0.5) * 10,
        scale: 0.7,
        rotationX: 40,
        ease: 'power1.in',
        scrollTrigger: {
          pin: contentWrapper,
          pinType: 'transform',
          trigger: slide,
          start: 'top 0%',
          end: '+=' + window.innerHeight,
          scrub: true,
        },
      });
      _mwgSTs.push(tiltST.scrollTrigger || tiltST);

      // Card fade-out after passing
      const fadeST = gsap.to(content, {
        autoAlpha: 0,
        ease: 'power1.in',
        scrollTrigger: {
          trigger: content,
          start: 'top -80%',
          end: '+=' + 0.2 * window.innerHeight,
          scrub: true,
        },
      });
      _mwgSTs.push(fadeST.scrollTrigger || fadeST);
    });
  }

  // Ensure ScrollTrigger picks up all dynamic layout
  ScrollTrigger.refresh();
}

function _destroyScrollPin() {
  // Safe to call even if ScrollTrigger.getAll().forEach(st => st.kill())
  // already ran — kill() on a dead trigger is a no-op.
  if (_pinST) {
    try { _pinST.kill(); } catch (_) {}
    _pinST = null;
  }
  if (_heroFadeST) {
    try { _heroFadeST.kill(); } catch (_) {}
    _heroFadeST = null;
  }

  // ── Works section cleanup ──
  if (_worksRAF) {
    cancelAnimationFrame(_worksRAF);
    _worksRAF = null;
  }
  if (_worksSTs.length) {
    _worksSTs.forEach((st) => {
      try { if (st && st.kill) st.kill(); } catch (_) {}
    });
    _worksSTs = [];
  }

  // ── MWG_031 card stacker cleanup ──
  if (_mwgSTs.length) {
    _mwgSTs.forEach((st) => {
      try { if (st && st.kill) st.kill(); } catch (_) {}
    });
    _mwgSTs = [];
  }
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

      // Prefetch the project module on pointer down so it's ready by click
      if (sliderInstance) {
        const idx = sliderInstance.getClickedSlideIndex(e);
        if (idx !== -1) {
          const project = projects.find((p) => p.index === idx);
          if (project) router.prefetch(`/project/${project.slug}`);
        }
      }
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

      // Capture the mesh's screen position + project info for cinematic zoom
      const meshRect = sliderInstance.getMeshScreenRect(idx);

      // ── IMMEDIATELY stop the Three.js render loop ──
      // Frees GPU/CPU budget for the transition animation.
      // Full disposal happens later in cleanup().
      if (sliderInstance.animationId) {
        cancelAnimationFrame(sliderInstance.animationId);
        sliderInstance.animationId = null;
      }

      router.navigate(`/project/${project.slug}`, {
        meshRect,
        projectName: project.name,
        projectTagline: project.tagline,
      });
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
  _destroyScrollPin();
  _pendingContainer = null;

  // NOTE: do NOT call startSmoothScroll() here — the transition
  // handler re-enables Lenis after the scroll position is reset (step 14).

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
    const infoItems = container.querySelectorAll(".home_info-strip .anim_p2");
    const projectItems = container.querySelectorAll(".project-selector__item");
    const navLeft = document.querySelector(".gnav__left");
    const navCenter = document.querySelector(".gnav__center");
    const navRight = document.querySelector(".gnav__right");
    const navDiscover = container.querySelector(".quicknav__discover");
    const heroContent = container.querySelector(".hero_content");
    const heroSection = container.querySelector(".hero--slider");

    [sliderBg, heroBottomLeft, heroContent, heroSection].forEach((el) => {
      if (el) gsap.set(el, { clearProps: "all" });
    });
    [infoItems, projectItems].forEach((nodeList) => {
      if (nodeList?.length) gsap.set(nodeList, { clearProps: "all" });
    });
    if (navLeft) gsap.set(navLeft, { clearProps: "all" });
    if (navCenter) gsap.set(navCenter, { clearProps: "all" });
    if (navRight) gsap.set(navRight, { clearProps: "all" });
    if (navDiscover) gsap.set(navDiscover, { clearProps: "all" });

  }

  // ── Revert overview section (layrid style) ──
  if (_overviewSplits.length) {
    _overviewSplits.forEach((s) => s.revert && s.revert());
    _overviewSplits = [];
  }
  if (_overviewSTs.length) {
    _overviewSTs.forEach((st) => {
      try { if (st && st.kill) st.kill(); } catch (_) {}
    });
    _overviewSTs = [];
  }

  // ── Revert SplitText ──────────────────────────────────
  ENTER.revertSplits();
  if (container?._splitInstance) {
    container._splitInstance = null;
  }
}
