/**
 * Preloader — CWM (Creative Web Manual) exact reproduction
 *
 * Exact easing: CustomEase "ease-preloader" → ".64,.04,.42,.99"
 * Exact sequence from CWM source (Slater 49467.js):
 *
 *   1. Reveal loader elements (autoAlpha: 1, duration: 0.5)
 *   2. SplitText chars flicker-in (on→off→on, random stagger within 0.3s)
 *   3. Counter 0→100 over 2s with ease-preloader
 *   4. Percent-wrap expands height: "100%" over 1.8s
 *   5. ScrambleText-style reveal of detail text (stagger: 0.14)
 *   6. Dials slide right (xPercent: 100, stagger: 0.07, ease-preloader)
 *   7. Detail text scrambles back to blank (delay: 3, stagger: 0.03)
 *   8. Chars glitch-out (stagger: random 0.1, steps(4))
 *   9. Wrapper fades (autoAlpha: 0, steps(7))
 */

import { gsap, SplitText } from "../lib";
import { CustomEase } from "gsap/CustomEase";

// Register and create CWM exact eases
gsap.registerPlugin(CustomEase);
CustomEase.create("ease-preloader", ".64,.04,.42,.99");

const SCRAMBLE_CHARS = "-_x0$9+<>*^!~`";

export class Preloader {
  constructor() {
    this.el = document.querySelector(".loader");
    this.bg = this.el?.querySelector(".loader__bg");
    this.percentEl = this.el?.querySelector("[data-loader-percent]");
    this.percentWrap = this.el?.querySelector("[data-loader-div]");
    this.loaderTexts = this.el
      ? [...this.el.querySelectorAll("[data-loader-text]")]
      : [];
    this._blinkChars = [];
    this._originalTexts = [];
    this._resolve = null;
  }

  start() {
    return new Promise((resolve) => {
      this._resolve = resolve;

      if (!this.el) {
        resolve();
        return;
      }

      // Store original text for scramble simulation
      this._originalTexts = this.loaderTexts.map((el) => el.textContent);

      // SplitText all [data-loader-blink] into chars
      const blinkEls = [...this.el.querySelectorAll("[data-loader-blink]")];
      this._splitInstances = blinkEls.map(
        (el) => new SplitText(el, { type: "chars" })
      );
      this._blinkChars = this._splitInstances.flatMap((s) => s.chars);

      // Initial: all blink chars hidden
      gsap.set(this._blinkChars, { opacity: 0 });

      // Percent wrap starts from autoAlpha: 0 with steps(2)
      gsap.from(this.percentWrap, { autoAlpha: 0, duration: 0.3, ease: "steps(2)" });

      requestAnimationFrame(() => this._play());
    });
  }

  _play() {
    const tl = gsap.timeline({ defaults: { force3D: true } });
    const isMobile = window.matchMedia("(max-width: 768px)").matches;

    // ── 1. REVEAL: fade in all loader UI elements ─────────
    // CWM exact: autoAlpha: 1, duration: 0.5
    tl.to(
      ".loader__mid-wrap, .loader__dials, .loader__percentt, .loader__details-wrap, .loader__status",
      { autoAlpha: 1, duration: 0.5 },
      0
    );

    // ── 2. FLICKER: blink chars digital CRT effect ────────
    // CWM exact pattern per char, random offset within 0.3s window
    const flickerTl = gsap.timeline();
    this._blinkChars.forEach((char) => {
      const sub = gsap.timeline();
      sub.to(char, { delay: 0.4, opacity: 1, duration: 0.04 });
      sub.to(char, { delay: 0.02, opacity: 0, duration: 0.03 });
      sub.to(char, { opacity: 1, duration: 0.04 });
      sub.to(char, { opacity: 1, duration: 0.05, ease: "power4.out" });
      flickerTl.add(sub, Math.random() * 0.3);
    });
    tl.call(() => flickerTl.play(), null, 0);

    // ── 3. COUNTER: 0 → 100, ease-preloader, 2s ──────────
    // CWM exact: delay: 1.2, ease: "ease-preloader", value: 100, duration: 2
    const counter = { value: 0 };
    tl.to(
      counter,
      {
        delay: 1.2,
        value: 100,
        duration: 2,
        ease: "ease-preloader",
        onUpdate: () => {
          if (this.percentEl) {
            this.percentEl.textContent = Math.round(counter.value);
          }
        },
      },
      0
    );

    // ── 4. PERCENT-WRAP expands ───────────────────────────
    // CWM exact: delay: 1.2, duration: 1.8, ease: "ease-preloader"
    if (isMobile) {
      tl.to(
        this.percentWrap,
        { delay: 1.2, duration: 1.8, ease: "ease-preloader", y: "-88dvh" },
        0
      );
    } else {
      tl.to(
        this.percentWrap,
        { delay: 1.2, duration: 1.8, ease: "ease-preloader", height: "100%" },
        0
      );
    }

    // ── 5. SCRAMBLE TEXT: detail text reveals ──────────────
    // CWM exact: first blank everything, then reveal with stagger 0.14
    // We simulate ScrambleTextPlugin with manual scramble

    // Phase A: blank everything instantly
    tl.call(
      () => {
        this.loaderTexts.forEach((el) => {
          el.textContent = " ";
        });
      },
      null,
      0
    );

    // Phase B: reveal each text with scramble effect (delay: 0.6, stagger: 0.14)
    this.loaderTexts.forEach((el, i) => {
      const finalText = this._originalTexts[i];
      const obj = { progress: 0 };
      tl.to(
        obj,
        {
          progress: 1,
          duration: 0.2 + finalText.length * 0.015,
          ease: "none",
          onUpdate: () => {
            const len = Math.floor(obj.progress * finalText.length);
            let result = "";
            for (let j = 0; j < finalText.length; j++) {
              if (j < len) {
                result += finalText[j];
              } else if (obj.progress > 0) {
                result +=
                  SCRAMBLE_CHARS[
                    Math.floor(Math.random() * SCRAMBLE_CHARS.length)
                  ];
              } else {
                result += " ";
              }
            }
            el.textContent = result;
          },
          onComplete: () => {
            el.textContent = finalText;
          },
        },
        0.6 + i * 0.14
      );
    });

    // ── 6. DIALS slide out right ──────────────────────────
    // CWM exact: duration: 0.4, xPercent: 100, stagger: 0.07, ease: "ease-preloader"
    tl.to(
      ".loader__dial",
      {
        duration: 0.4,
        xPercent: 100,
        stagger: 0.07,
        ease: "ease-preloader",
      },
      ">"
    );

    // ── 7. EXIT: scramble text back to blank ──────────────
    // CWM exact: delay: 3, duration: 0.1, stagger: 0.03, rightToLeft simulation
    this.loaderTexts.forEach((el, i) => {
      const text = this._originalTexts[i];
      const obj = { progress: 0 };
      tl.to(
        obj,
        {
          progress: 1,
          duration: 0.1,
          ease: "none",
          onUpdate: () => {
            const keep = Math.floor((1 - obj.progress) * text.length);
            let result = "";
            for (let j = text.length - 1; j >= 0; j--) {
              if (j < keep) {
                result = text[j] + result;
              } else {
                result = " " + result;
              }
            }
            el.textContent = result;
          },
          onComplete: () => {
            el.textContent = "";
          },
        },
        `3+=${i * 0.03}`
      );
    });

    // ── 8. CHARS glitch-out ───────────────────────────────
    tl.to(
      this._blinkChars,
      {
        stagger: { amount: 0.1, from: "random" },
        duration: 0.4,
        ease: "steps(4)",
        opacity: 0,
      },
      "<.2"
    );

    // ── 9. RESOLVE EARLY → page enters while loader dissolves ──
    // Fires as chars begin glitching — cinematic overlap with page entrance.
    // The page content starts animating underneath before the loader fully fades.
    tl.call(
      () => {
        this._resolve?.();
      },
      null,
      "<"
    );

    // ── 10. CINEMATIC DISSOLVE ────────────────────────────
    // Smooth power3 crossfade replaces the harsh stepped opacity.
    // Both backgrounds are dark (#070707) — the dissolve is subtle,
    // all visual drama comes from the page content entering underneath.
    tl.to(
      this.el,
      {
        autoAlpha: 0,
        duration: 0.9,
        ease: "power3.inOut",
      },
      "<.25"
    );

    // ── 11. Cleanup ───────────────────────────────────────
    tl.call(
      () => {
        this._cleanup();
        this.el?.classList.add("is-done");
      },
      null,
      ">"
    );
  }

  _cleanup() {
    this._splitInstances?.forEach((s) => s.revert());
    this._splitInstances = [];
    this._blinkChars = [];
  }
}
