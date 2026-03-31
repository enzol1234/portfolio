import template from "./contact.html?raw";
import { gsap, SplitText } from "../../lib/index";

let _tl = null;
let _splits = [];
let _hoverCleanups = [];

export default function ContactPage() {
  return template;
}

/* ════════════════════════════════════════════════
   PRE-HIDE — called from init(isTransition:true)
   so the slide-up transition shows blank content
   ════════════════════════════════════════════════ */
function _setHiddenStates(container) {
  const content = container.querySelector(".hero_content");
  const left = container.querySelector(".contact__left");
  const right = container.querySelector(".contact__right");
  const footer = container.querySelector(".contact__footer");

  if (content) gsap.set(content, { opacity: 1 });
  if (left) gsap.set(left, { opacity: 0 });
  if (right) gsap.set(right, { opacity: 0 });
  if (footer) gsap.set(footer, { opacity: 0 });
}

export function init(options = {}) {
  const container =
    options.container ||
    document.querySelector('[data-transition="container"]');

  if (options.isTransition) {
    _setHiddenStates(container);
    return;
  }

  const content = container.querySelector(".hero_content");
  if (content) gsap.set(content, { opacity: 1 });

  _animateIn(container);
  _initHovers(container);
}

export function afterTransition(options = {}) {
  const container =
    options.container ||
    document.querySelector('[data-transition="container"]');

  const content = container.querySelector(".hero_content");
  if (content) gsap.set(content, { opacity: 1 });

  _animateIn(container);
}

export function afterTransitionIdle(options = {}) {
  const container =
    options.container ||
    document.querySelector('[data-transition="container"]');
  _initHovers(container);
}

export function afterPreloader({ container }) {
  _animateIn(container);
  _initHovers(container);
}

/* ════════════════════════════════════════════════
   ENTRANCE ANIMATION — SOTD word-by-word clip reveal
   ════════════════════════════════════════════════ */
function _animateIn(container) {
  const title = container.querySelector(".contact__title");
  const monogram = container.querySelector(".contact__monogram");
  const dividers = container.querySelectorAll("[data-contact-divider]");
  const rows = container.querySelectorAll("[data-contact-row]");
  const badges = container.querySelectorAll("[data-contact-badge]");
  const badgeImgs = container.querySelectorAll("[data-badge-img]");
  const socials = container.querySelectorAll("[data-contact-social]");
  const left = container.querySelector(".contact__left");
  const right = container.querySelector(".contact__right");
  const footer = container.querySelector(".contact__footer");

  if (!title) return;

  /* ── SplitText: title → lines + words (clip reveal) ── */
  const titleSplit = new SplitText(title, {
    type: "lines,words",
    linesClass: "sotd-split-line",
    wordsClass: "sotd-split-word",
  });
  _splits.push(titleSplit);

  /* ── Initial states ── */
  gsap.set(titleSplit.words, { yPercent: 105 });
  gsap.set(monogram, { opacity: 0, yPercent: 100 });
  gsap.set(dividers, { scaleX: 0, transformOrigin: "left center" });
  gsap.set(rows, { opacity: 0, y: 40 });
  gsap.set(badges, { opacity: 0, y: 30, scale: 0.95 });
  gsap.set(badgeImgs, { scale: 1.3 });
  gsap.set(socials, { opacity: 0, y: 20 });

  /* ── Master timeline ── */
  _tl = gsap.timeline({
    defaults: { force3D: true },
    delay: 0.15,
  });

  /* 0 — Fade in columns */
  _tl.to(
    [left, right, footer].filter(Boolean),
    { opacity: 1, duration: 0.01 },
    0,
  );

  /* 1 — Title words: staggered clip reveal */
  _tl.to(titleSplit.words, {
    yPercent: 0,
    duration: 0.7,
    stagger: { from: "start", each: 0.04 },
    ease: "power3.out",
  }, 0.1);

  /* 2 — Monogram slides up */
  _tl.to(
    monogram,
    {
      opacity: 1,
      yPercent: 0,
      duration: 0.8,
      ease: "power3.out",
    },
    0.3,
  );

  /* 3 — Divider lines draw in from left */
  _tl.to(
    dividers,
    {
      scaleX: 1,
      duration: 0.8,
      stagger: 0.05,
      ease: "power3.out",
    },
    0.2,
  );

  /* 4 — Contact rows rise + fade */
  _tl.to(
    rows,
    {
      opacity: 1,
      y: 0,
      duration: 0.7,
      stagger: 0.06,
      ease: "power3.out",
    },
    0.35,
  );

  /* 5 — Badge cards: scale up + fade */
  _tl.to(
    badges,
    {
      opacity: 1,
      y: 0,
      scale: 1,
      duration: 0.8,
      stagger: 0.08,
      ease: "power3.out",
    },
    0.45,
  );

  /* 6 — Badge images subtle zoom settle */
  _tl.to(
    badgeImgs,
    {
      scale: 1,
      duration: 0.9,
      stagger: 0.08,
      ease: "power2.out",
    },
    0.45,
  );

  /* 7 — Footer socials */
  _tl.to(
    socials,
    {
      opacity: 1,
      y: 0,
      duration: 0.7,
      stagger: 0.04,
      ease: "power3.out",
    },
    0.55,
  );
}

/* ════════════════════════════════════════════════
   ROW HOVER — magnetic arrow shift
   ════════════════════════════════════════════════ */
function _initHovers(container) {
  const rows = container.querySelectorAll("[data-contact-row]");

  rows.forEach((row) => {
    const arrow = row.querySelector(".contact__arrow");
    if (!arrow) return;

    const onEnter = () => {
      gsap.to(arrow, {
        x: 6,
        duration: 0.5,
        ease: "power3.out",
      });
    };
    const onLeave = () => {
      gsap.to(arrow, {
        x: 0,
        duration: 0.5,
        ease: "power3.out",
      });
    };

    row.addEventListener("mouseenter", onEnter);
    row.addEventListener("mouseleave", onLeave);

    _hoverCleanups.push(() => {
      row.removeEventListener("mouseenter", onEnter);
      row.removeEventListener("mouseleave", onLeave);
    });
  });
}

/* ════════════════════════════════════════════════
   CLEANUP
   ════════════════════════════════════════════════ */
export function cleanup() {
  if (_tl) {
    _tl.kill();
    _tl = null;
  }

  _splits.forEach((s) => {
    try { s.revert(); } catch (_) { /* already reverted */ }
  });
  _splits = [];

  _hoverCleanups.forEach((fn) => fn());
  _hoverCleanups = [];

  /* Remove any leftover mask wrappers from previous code */
  document.querySelectorAll(".contact__line-mask").forEach((mask) => {
    const child = mask.firstElementChild;
    if (child) mask.parentNode.insertBefore(child, mask);
    mask.remove();
  });
}
