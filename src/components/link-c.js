import { gsap } from "../lib";

class Link extends HTMLElement {
  constructor() {
    super();
    this._originalText = null;
    this.handleClick = this.handleClick.bind(this);
    this.handleHoverIn = this.handleHoverIn.bind(this);
    this.handleHoverOut = this.handleHoverOut.bind(this);
  }

  connectedCallback() {
    // Cache original text BEFORE first render (subsequent reads would return duplicated chars)
    if (!this._originalText) {
      this._originalText = this.textContent.trim();
    }
    this.render();
    if (this.link) {
      this.link.addEventListener("click", this.handleClick);
      this.link.addEventListener("mouseenter", this.handleHoverIn);
      this.link.addEventListener("mouseleave", this.handleHoverOut);
    }
  }

  disconnectedCallback() {
    if (this.link) {
      this.link.removeEventListener("click", this.handleClick);
      this.link.removeEventListener("mouseenter", this.handleHoverIn);
      this.link.removeEventListener("mouseleave", this.handleHoverOut);
    }
  }

  isSamePage() {
    const href = this.link.getAttribute("href");
    const currentPath = window.location.pathname;

    const normalize = (path) => {
      let normalized = path.replace(/\/+/g, "/").replace(/\/$/, "");

      if (!normalized.startsWith("/") && !normalized.startsWith("http")) {
        const base = currentPath.substring(0, currentPath.lastIndexOf("/") + 1);
        normalized = base + normalized;
      }

      normalized = normalized
        .replace(/\/index\.html$/, "")
        .replace(/^index\.html$/, "/");

      return normalized || "/";
    };

    const current = normalize(currentPath);
    const target = normalize(href);

    if (current.startsWith("mail:to") || current.startsWith("https://")) {
      return false;
    }

    return current === target;
  }

  handleHoverIn() {
    const inners = this.querySelectorAll(".link-char__inner");
    if (!inners.length) return;

    this.link.style.cursor = "pointer";
    gsap.killTweensOf(inners);
    gsap.to(inners, {
      yPercent: -50,
      duration: 0.3,
      ease: "power2.inOut",
      stagger: 0.018,
      overwrite: true,
    });
  }

  handleHoverOut() {
    const inners = this.querySelectorAll(".link-char__inner");
    if (!inners.length) return;

    gsap.killTweensOf(inners);
    gsap.to(inners, {
      yPercent: 0,
      duration: 0.3,
      ease: "power2.inOut",
      stagger: 0.018,
      overwrite: true,
    });
  }

  handleClick(e) {
   

    if (this.isSamePage()) {
      e.preventDefault();
    }
  }

  render() {
    const href = this.getAttribute("href");
    const text = this._originalText || this.textContent.trim();
    const blank = this.getAttribute("target") || null;
    const rel = this.getAttribute("rel") || null;

    const chars = text.split("").map((char) => {
      const c = char === " " ? "&nbsp;" : char;
      return (
        `<span class="link-char">` +
          `<span class="link-char__inner">` +
            `<span>${c}</span>` +
            `<span>${c}</span>` +
          `</span>` +
        `</span>`
      );
    }).join("");

    this.innerHTML = /*html*/ `
      <a href="${href}" ${rel ? `rel="${rel}"` : ""} ${blank ? `target="${blank}"` : ""} class="links items_anim">
        <span class="link-roll">${chars}</span>
      </a>
    `;

    this.link = this.querySelector("a");
  }
}

customElements.define("link-c", Link);
