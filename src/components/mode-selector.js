/**
 * Mode Selector — Awwwards-style color theme toggle
 *
 * Three modes cycling through dot clicks:
 *   dark  → default (dark bg, white text)
 *   light → inverted (light bg, dark text)
 *   warm  → editorial (warm tinted bg, cream text)
 *
 * Persisted in localStorage. Applied via data-theme on <html>.
 */

import { gsap } from "../lib";

const THEMES = ["dark", "light", "warm"];

class ModeSelector extends HTMLElement {
  constructor() {
    super();
    this._index = 0;
  }

  connectedCallback() {
    // Restore saved theme
    const saved = localStorage.getItem("theme");
    if (saved && THEMES.includes(saved)) {
      this._index = THEMES.indexOf(saved);
    }

    this.render();
    this._apply();

    this._dots = this.querySelectorAll(".mode-dot");
    this._dots.forEach((dot, i) => {
      dot.addEventListener("click", () => this._setTheme(i));
    });
  }

  _setTheme(index) {
    this._index = index;
    this._apply();

    // Animate active dot
    this._dots.forEach((dot, i) => {
      gsap.to(dot, {
        scale: i === index ? 1.3 : 1,
        opacity: i === index ? 1 : 0.4,
        duration: 0.3,
        ease: "power2.out",
      });
    });
  }

  _apply() {
    const theme = THEMES[this._index];
    document.documentElement.setAttribute("data-theme", theme);
    localStorage.setItem("theme", theme);
  }

  render() {
    this.innerHTML = `
      <div class="mode-selector" aria-label="Color theme">
        <button class="mode-dot mode-dot--dark" data-theme="dark" aria-label="Dark mode"></button>
        <button class="mode-dot mode-dot--light" data-theme="light" aria-label="Light mode"></button>
        <button class="mode-dot mode-dot--warm" data-theme="warm" aria-label="Warm mode"></button>
      </div>
    `;
  }
}

customElements.define("mode-selector", ModeSelector);
