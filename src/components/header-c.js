import { gsap } from "../lib";

class Header extends HTMLElement {
  constructor() {
    super();
    this._rendered = false;
    this._mobileOpen = false;
    this._onResize = this._onResize.bind(this);
  }

  connectedCallback() {
    if (!this._rendered) {
      this.render();
      this._rendered = true;
      this._initMobileMenu();
    }
  }

  disconnectedCallback() {
    this._rendered = false;
    window.removeEventListener("resize", this._onResize);
  }

  _initMobileMenu() {
    const toggle = this.querySelector("[data-gnav-toggle]");
    const menu = this.querySelector("[data-gnav-menu]");
    const nav = this.querySelector("[data-gnav]");
    if (!toggle || !menu) return;

    toggle.addEventListener("click", () => {
      this._mobileOpen = !this._mobileOpen;
      toggle.classList.toggle("gnav__toggle--open", this._mobileOpen);
      menu.classList.toggle("gnav__menu--open", this._mobileOpen);
      toggle.setAttribute("aria-expanded", this._mobileOpen);

      if (this._mobileOpen) {
        const items = menu.querySelectorAll(".gnav__menu-item");
        gsap.fromTo(items,
          { y: 12, opacity: 0 },
          { y: 0, opacity: 1, duration: 0.3, stagger: 0.04, ease: "power3.out", delay: 0.05 }
        );
      }
    });

    menu.querySelectorAll("a, link-c").forEach((link) => {
      link.addEventListener("click", () => {
        if (this._mobileOpen) {
          this._mobileOpen = false;
          toggle.classList.remove("gnav__toggle--open");
          menu.classList.remove("gnav__menu--open");
          toggle.setAttribute("aria-expanded", "false");
        }
      });
    });

    window.addEventListener("resize", this._onResize);
  }

  _onResize() {
    if (window.innerWidth > 768 && this._mobileOpen) {
      this._mobileOpen = false;
      const toggle = this.querySelector("[data-gnav-toggle]");
      const menu = this.querySelector("[data-gnav-menu]");
      if (toggle) toggle.classList.remove("gnav__toggle--open");
      if (menu) menu.classList.remove("gnav__menu--open");
      if (toggle) toggle.setAttribute("aria-expanded", "false");
    }
  }

  render() {
    this.innerHTML = /*html*/ `
      <div class="gnav-wrap" data-gnav>
        <a href="/" class="gnav__wordmark" data-link>E—L</a>

        <!-- Floating pill bar -->
        <nav class="gnav">

          <!-- Center: links -->
          <div class="gnav__links">
            <link-c href="/experiments">Experiments</link-c>
            <link-c href="/archive">Archive</link-c>
            <link-c href="/contact">Contact</link-c>
          </div>

          <!-- Right: CTA -->
          <a href="/contact" class="gnav__cta" data-link>Get in touch</a>

          <!-- Mobile toggle (inside pill) -->
          <button class="gnav__toggle" data-gnav-toggle aria-label="Toggle menu" aria-expanded="false">
            <span class="gnav__toggle-line"></span>
            <span class="gnav__toggle-line"></span>
          </button>

        </nav>

        <!-- Mobile fullscreen menu (outside pill) -->
        <div class="gnav__menu" data-gnav-menu>
          <div class="gnav__menu-inner">
            <div class="gnav__menu-item"><a href="/" data-link>Index</a></div>
            <div class="gnav__menu-item"><a href="/experiments" data-link>Experiments</a></div>
            <div class="gnav__menu-item"><a href="/archive" data-link>Archive</a></div>
            <div class="gnav__menu-item"><a href="/contact" data-link>Contact</a></div>
          </div>
          <div class="gnav__menu-footer">
            <span>© 2026</span>
            <span>Senior Product Designer</span>
          </div>
        </div>

      </div>
    `;
  }
}

customElements.define("header-c", Header);
