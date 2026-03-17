/**
 * Preloader — Jonas Reymondin style
 *
 * Light bg, vertically centered, left-half layout.
 * "Design Folio" text left, rolling slot-machine "26" right.
 *
 * Sequence:
 *   1. Text slides up from below
 *   2. Digit containers slide up from below
 *   3. Digit tracks roll to target number (2, 6)
 *   4. Hold…
 *   5. Exit: content fades, then background fades
 */

import { gsap } from "../lib";

const HOLD = 0.8;
const TARGET_DIGITS = [2, 6]; // → "26"

export class Preloader {
  constructor() {
    this.el = document.querySelector(".loader");
    this.bg = this.el?.querySelector(".loader__bg");
    this.inner = this.el?.querySelector(".loader__inner");
    this.textSpan = this.el?.querySelector(".loader__text span");
    this.digits = this.el
      ? [...this.el.querySelectorAll(".loader__digit")]
      : [];
    this.tracks = this.el
      ? [...this.el.querySelectorAll(".loader__digit-track")]
      : [];
    this._resolve = null;
  }

  start() {
    return new Promise((resolve) => {
      this._resolve = resolve;

      if (!this.el) {
        resolve();
        return;
      }

      // Initial states
      gsap.set(this.textSpan, { yPercent: 100 });
      gsap.set(this.digits, { yPercent: 100 });
      gsap.set(this.tracks, { y: 0 });

      requestAnimationFrame(() => this._play());
    });
  }

  _play() {
    const tl = gsap.timeline({
      defaults: { force3D: true },
    });

    // ── 1. TEXT reveals from below ────────────────────────
    tl.to(
      this.textSpan,
      {
        yPercent: 0,
        duration: 0.4,
        ease: "power2.out",
      },
      0.3
    );

    // ── 2. DIGITS reveal from below (staggered) ──────────
    tl.to(
      this.digits,
      {
        yPercent: 0,
        duration: 0.6,
        stagger: 0.06,
        ease: "power2.out",
      },
      0.5
    );

    // ── 3. ROLL digit tracks to target ───────────────────
    this.tracks.forEach((track, i) => {
      tl.to(
        track,
        {
          y: `-${TARGET_DIGITS[i]}em`,
          duration: 1.0 + i * 0.4,
          ease: "power3.inOut",
        },
        0.8
      );
    });

    // ── 4. HOLD ───────────────────────────────────────────
    tl.addLabel("exit", `>+=${HOLD}`);

    // ── 5. EXIT: fade content, resolve early for crossfade, bg dissolves ─
    tl.to(
      this.inner,
      {
        opacity: 0,
        duration: 0.25,
        ease: "power2.inOut",
      },
      "exit"
    );

    // Resolve early — _cinematicEntrance starts while bg still dissolves
    tl.call(() => {
      this._resolve?.();
    }, null, "exit+=0.1");

    tl.to(
      this.bg,
      {
        opacity: 0,
        duration: 0.6,
        ease: "power2.inOut",
        onComplete: () => this.el?.classList.add("is-done"),
      },
      "exit+=0.15"
    );
  }

  _cleanup() {
    // No SplitText to clean up
  }
}
