import template from "./experiments.html?raw";
import { gsap, SplitText, ScrollTrigger } from "../../lib/index";

/* ─────────────────────────────────────────────
   PLAYGROUND IMAGES
   Same image set used for both thumbnails and
   the fixed center preview (src swap on scroll).
   ───────────────────────────────────────────── */
const images = [
  "/images/slider/img1.jpg",
  "/images/slider/img2.jpg",
  "/images/slider/img3.jpg",
  "/images/slider/img4.jpg",
  "/images/slider/img5.jpg",
  "/images/slider/img6.jpg",
  "/images/slider/img7.jpg",
  "/images/slider/img8.jpg",
  "/images/slider/img9.jpg",
  "/images/slider/img10.jpg",
];

/* ─────────────────────────────────────────────
   STATE
   ───────────────────────────────────────────── */
let _scrollTriggers = [];
let _splits = [];
let _mainImg = null;

/* ─────────────────────────────────────────────
   TEMPLATE
   ───────────────────────────────────────────── */
export default function ExperimentsPage() {
  return template;
}

/* ─────────────────────────────────────────────
   BUILD THUMBNAILS
   Populates the right-side thumb column.
   ───────────────────────────────────────────── */
function _buildThumbs(container) {
  const wrap = container.querySelector("[data-pg-thumbs]");
  if (!wrap) return;

  images.forEach((src) => {
    const div = document.createElement("div");
    div.className = "pg__thumb";

    const img = document.createElement("img");
    img.src = src;
    img.alt = "playground image";

    div.appendChild(img);
    wrap.appendChild(div);
  });
}

/* ─────────────────────────────────────────────
   SPLIT TEXT ON COVER
   SplitText → lines + words, lines clip overflow
   so words can rise from below. Matches project
   page SOTD pattern exactly.
   ───────────────────────────────────────────── */
function _splitCover(container) {
  const targets = container.querySelectorAll("[data-pg-title], [data-pg-text]");
  targets.forEach((el) => {
    const split = SplitText.create(el, {
      type: "lines, words",
      linesClass: "sotd-split-line",
      wordsClass: "sotd-split-word",
    });
    _splits.push(split);
  });
}

/* ─────────────────────────────────────────────
   GALLERY SCROLL
   Exact Tomoya logic:
   • gsap.to(mainImg, { opacity: 1, duration: 1.4 })
   • Per thumb img: gsap.to(img, { opacity: 1,
     duration: 1.4, delay: i * 0.1 })
   • ScrollTrigger per thumb:
     trigger: thumb, start: "top center",
     end: "bottom center",
     onEnter  → mainImg.src = thumb img src
     onEnterBack → mainImg.src = thumb img src
   ───────────────────────────────────────────── */
function _initGallery(container) {
  const thumbImgs = container.querySelectorAll(".pg__thumb img");
  const mainImg = container.querySelector("[data-pg-main-img]");
  if (!mainImg || !thumbImgs.length) return;

  _mainImg = mainImg;

  /* Set initial main image src (first thumb) */
  mainImg.src = images[0];

  /* Fade in main image */
  gsap.to(mainImg, { opacity: 1, duration: 0.9 });

  /* Fade in each thumb image with staggered delay */
  thumbImgs.forEach((img, i) => {
    gsap.to(img, { opacity: 1, duration: 0.9, delay: i * 0.08 });

    /* ScrollTrigger per thumbnail — swaps the main image */
    const st = ScrollTrigger.create({
      trigger: img.parentElement,
      start: "top center",
      end: "bottom center",
      onEnter: () => {
        mainImg.src = img.src;
      },
      onEnterBack: () => {
        mainImg.src = img.src;
      },
    });
    _scrollTriggers.push(st);
  });
}

/* ─────────────────────────────────────────────
   ENTRANCE — SplitText word reveal
   Animates .pg__split-word from translateY(105%)
   to translateY(0) after page transition.
   ───────────────────────────────────────────── */
function _setHiddenStates(container) {
  const words = container.querySelectorAll(".sotd-split-word");
  const mainImg = container.querySelector("[data-pg-main-img]");
  const thumbs = container.querySelectorAll(".pg__thumb");
  const ball = container.querySelector("[data-pg-ball]");

  if (words.length) gsap.set(words, { yPercent: 105 });
  if (mainImg) gsap.set(mainImg, { opacity: 0, scale: 1.05 });
  if (thumbs.length) gsap.set(thumbs, { opacity: 0, y: 40 });
  if (ball) gsap.set(ball, { opacity: 0 });
}

function _entrance(container, baseDelay = 0.1) {
  const titleWords = container.querySelectorAll("[data-pg-title] .sotd-split-word");
  const textWords = container.querySelectorAll("[data-pg-text] .sotd-split-word");
  const mainImg = container.querySelector("[data-pg-main-img]");
  const thumbs = container.querySelectorAll(".pg__thumb");
  const ball = container.querySelector("[data-pg-ball]");

  /* Set hidden states */
  _setHiddenStates(container);

  const tl = gsap.timeline({ defaults: { force3D: true } });

  /* Title: SplitText word-by-word clip reveal */
  if (titleWords.length) {
    tl.to(titleWords, {
      yPercent: 0,
      duration: 0.7,
      ease: "power3.out",
      stagger: { from: "start", each: 0.04 },
    }, baseDelay);
  }

  /* Body text: words rise from clip — staggered after title */
  if (textWords.length) {
    tl.to(textWords, {
      yPercent: 0,
      duration: 0.7,
      ease: "power3.out",
      stagger: { from: "start", each: 0.04 },
    }, baseDelay + 0.1);
  }

  /* Main image: cinematic scale reveal */
  if (mainImg) {
    tl.to(mainImg, {
      opacity: 1, scale: 1,
      duration: 0.9,
      ease: "power2.out",
    }, baseDelay + 0.15);
  }

  /* Thumbs: cascade reveal */
  if (thumbs.length) {
    tl.to(thumbs, {
      opacity: 1, y: 0,
      duration: 0.8,
      ease: "power3.out",
      stagger: { from: "start", each: 0.05 },
    }, baseDelay + 0.2);
  }

  /* Ball: fade in */
  if (ball) {
    tl.to(ball, {
      opacity: 1,
      duration: 0.7,
      ease: "power2.out",
    }, baseDelay + 0.3);
  }

  return tl;
}

/* ─────────────────────────────────────────────
   LIFECYCLE
   ───────────────────────────────────────────── */
export function init(options = {}) {
  const container =
    options.container ||
    document.querySelector('[data-transition="container"]');

  _buildThumbs(container);
  _splitCover(container);

  /* Delay gallery init slightly so DOM is painted
     and Lenis is running (matches Tomoya's setTimeout 100) */
  setTimeout(() => {
    _initGallery(container);
  }, 100);

  if (options.isTransition) {
    _setHiddenStates(container);
    return;
  }

  _entrance(container, 0.2);
}

export function afterPreloader(options = {}) {
  const container =
    options.container ||
    document.querySelector('[data-transition="container"]');
  _entrance(container, 0.3);
}

export function afterTransition(options = {}) {
  const container =
    options.container ||
    document.querySelector('[data-transition="container"]');
  _entrance(container, 0.05);
}

export function afterTransitionIdle(options = {}) {
  /* Gallery ScrollTriggers are below-fold — safe to defer */
}

export function cleanup() {
  /* Kill ScrollTriggers */
  _scrollTriggers.forEach((st) => st.kill());
  _scrollTriggers = [];

  /* Revert SplitText */
  _splits.forEach((s) => {
    try { s.revert(); } catch (_) { /* already reverted */ }
  });
  _splits = [];

  _mainImg = null;

  /* Kill all GSAP tweens on playground elements */
  const container = document.querySelector('[data-transition="container"]');
  if (container) {
    container
      .querySelectorAll(
        ".sotd-split-word, .pg__thumb, .pg__thumb img, [data-pg-main-img], [data-pg-ball]",
      )
      .forEach((el) => gsap.killTweensOf(el));
  }
}
