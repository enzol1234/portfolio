/**
 * ENTER — NaughtyDuk-tier entrance animation
 *
 * Matched to NaughtyDuk's exact animation DNA:
 * • SplitText lines+words — lines have overflow:hidden (via CSS .sotd-split-line)
 * • Words rise from yPercent:105→0 with power3.out 0.7s stagger 0.04
 * • Separator lines wipe in with power3.out
 * • Content fades in before text starts (no flash)
 *
 * NaughtyDuk timing reference:
 *   Duration: 0.7s (not 1.2s)
 *   Easing: power3.out (not power4.out)
 *   Stagger: 0.04 (not 0.035)
 *   yPercent: 105 (not 110)
 *
 * Used by: about, capabilities, process, home (pages with .hero_content)
 */
import { gsap, SplitText } from "../lib";

let _splits = [];

/**
 * Pre-hide all entrance elements so the slide-up transition
 * shows a blank page instead of flashing visible content.
 * Called from init(isTransition:true).
 */
export function setEntranceHidden(container) {
  const content =
    container?.querySelector(".hero_content") ||
    document.querySelector(".hero_content");
  const h1 = container?.querySelector("h1") || document.querySelector("h1");
  const linesRight =
    container?.querySelectorAll(".inner_linesright") ||
    document.querySelectorAll(".inner_linesright");
  const linesLeft =
    container?.querySelectorAll(".inner_linesleft") ||
    document.querySelectorAll(".inner_linesleft");
  const ps =
    container?.querySelectorAll(".anim_p") ||
    document.querySelectorAll(".anim_p");
  const ps2 =
    container?.querySelectorAll(".anim_p2") ||
    document.querySelectorAll(".anim_p2");

  /* Content visible but children hidden — no layout flash */
  if (content) gsap.set(content, { opacity: 1 });
  if (h1) gsap.set(h1, { opacity: 0 });
  if (ps.length) gsap.set(ps, { opacity: 0 });
  if (ps2.length) gsap.set(ps2, { opacity: 0 });
  if (linesRight.length) gsap.set(linesRight, { x: "-100%", force3D: true });
  if (linesLeft.length) gsap.set(linesLeft, { x: "-100%", force3D: true });
}

const ENTER = (nextContainer, delay = 0) => {
  const h1 =
    nextContainer?.querySelector("h1") || document.querySelector("h1");
  const content =
    nextContainer?.querySelector(".hero_content") ||
    document.querySelector(".hero_content");
  const linesRight =
    nextContainer?.querySelectorAll(".inner_linesright") ||
    document.querySelectorAll(".inner_linesright");
  const linesLeft =
    nextContainer?.querySelectorAll(".inner_linesleft") ||
    document.querySelectorAll(".inner_linesleft");
  const ps =
    nextContainer?.querySelectorAll(".anim_p") ||
    document.querySelectorAll(".anim_p");
  const ps2 =
    nextContainer?.querySelectorAll(".anim_p2") ||
    document.querySelectorAll(".anim_p2");

  if (!h1) return null;

  /* ── Make content visible — children handle their own reveal ── */
  gsap.set(content, { opacity: 1 });

  /* ── SplitText: h1 → lines + words (clip reveal) ── */
  const titleSplit = new SplitText(h1, {
    type: "lines,words",
    linesClass: "sotd-split-line",
    wordsClass: "sotd-split-word",
  });
  _splits.push(titleSplit);

  /* ── SplitText: .anim_p paragraphs → lines + words ── */
  let pSplit = null;
  if (ps.length) {
    gsap.set(ps, { opacity: 1 });
    pSplit = new SplitText(ps, {
      type: "lines,words",
      linesClass: "sotd-split-line",
      wordsClass: "sotd-split-word",
    });
    _splits.push(pSplit);
  }

  /* ── SplitText: .anim_p2 paragraphs → lines + words ── */
  let p2Split = null;
  if (ps2.length) {
    gsap.set(ps2, { opacity: 1 });
    p2Split = new SplitText(ps2, {
      type: "lines,words",
      linesClass: "sotd-split-line",
      wordsClass: "sotd-split-word",
    });
    _splits.push(p2Split);
  }

  /* ── Set initial hidden states ── */
  gsap.set(h1, { opacity: 1 });
  gsap.set(titleSplit.words, { yPercent: 105 });
  if (pSplit) gsap.set(pSplit.words, { yPercent: 105 });
  if (p2Split) gsap.set(p2Split.words, { yPercent: 105 });
  gsap.set(linesRight, { x: "-100%", force3D: true });
  gsap.set(linesLeft, { x: "-100%", force3D: true });

  /* ── Master timeline ── */
  const tl = gsap.timeline({
    defaults: { force3D: true },
  });

  /* H1 words: staggered clip reveal — NaughtyDuk signature */
  tl.to(
    titleSplit.words,
    {
      yPercent: 0,
      duration: 0.7,
      ease: "power3.out",
      stagger: { from: "start", each: 0.04 },
    },
    delay,
  );

  /* Left column paragraphs: words rise from clip */
  if (pSplit) {
    tl.to(
      pSplit.words,
      {
        yPercent: 0,
        duration: 0.7,
        ease: "power3.out",
        stagger: { from: "start", each: 0.04 },
      },
      delay + 0.1,
    );
  }

  /* Right column paragraphs: words rise from clip */
  if (p2Split) {
    tl.to(
      p2Split.words,
      {
        yPercent: 0,
        duration: 0.7,
        ease: "power3.out",
        stagger: { from: "start", each: 0.04 },
      },
      delay + 0.15,
    );
  }

  /* Separator lines: wipe in from left */
  if (linesRight.length) {
    tl.to(
      linesRight,
      {
        x: 0,
        duration: 0.8,
        ease: "power3.out",
        stagger: { amount: 0.15, from: "start" },
      },
      delay + 0.05,
    );
  }
  if (linesLeft.length) {
    tl.to(
      linesLeft,
      {
        x: 0,
        duration: 0.8,
        ease: "power3.out",
        stagger: { amount: 0.15, from: "start" },
      },
      delay + 0.05,
    );
  }

  return { timeline: tl, splitInstance: titleSplit, allSplits: _splits.slice() };
};

/**
 * Revert all SplitText instances created by ENTER.
 * Call this in page cleanup().
 */
ENTER.revertSplits = () => {
  _splits.forEach((s) => {
    try {
      s.revert();
    } catch (_) {
      /* already reverted */
    }
  });
  _splits = [];
};

export default ENTER;
