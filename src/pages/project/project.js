import template from "./project.html?raw";
import { gsap } from "../../lib/index";
import ENTER from "../../animations/Enter";
import { getProjectBySlug, getNextProject } from "../../data/projects";

export default function ProjectPage() {
  return template;
}

/**
 * Populate the template with project data based on the current URL slug.
 */
function _populateData(container) {
  const path = window.location.pathname;
  const slug = path.replace("/project/", "").replace(/\/$/, "");
  const project = getProjectBySlug(slug);
  if (!project) return null;

  const next = getNextProject(slug);

  // Hero metadata (two-column list)
  const metaMap = {
    client: project.client,
    role: project.role,
    year: project.year,
    duration: project.duration,
    team: project.team,
    name: project.name,
    img: project.img,
  };
  Object.entries(metaMap).forEach(([key, val]) => {
    const el = container.querySelector(`[data-meta="${key}"]`);
    if (!el) return;
    if (el.tagName === "IMG") {
      el.src = val;
      el.alt = project.name;
    } else {
      el.textContent = val;
    }
  });

  // Discovery
  const discoveryText = container.querySelector('[data-section="discovery"]');
  if (discoveryText) discoveryText.textContent = project.discovery.body;

  // Delivery
  const deliveryText = container.querySelector('[data-section="delivery"]');
  if (deliveryText) deliveryText.textContent = project.delivery.body;

  // Gallery images
  project.delivery.images.forEach((src, i) => {
    const img = container.querySelector(`[data-gallery="${i}"]`);
    if (img) {
      img.src = src;
      img.alt = `${project.name} — delivery ${i + 1}`;
    }
  });

  // Outcome stats
  project.outcome.stats.forEach((stat, i) => {
    const el = container.querySelector(`[data-stat="${i}"]`);
    if (el) {
      el.querySelector(".case-body__stat-value").textContent = stat.value;
      el.querySelector(".case-body__stat-label").textContent = stat.label;
    }
  });

  // Outcome body
  const outcomeText = container.querySelector('[data-section="outcome"]');
  if (outcomeText) outcomeText.textContent = project.outcome.body;

  // Next project
  const nextLink = container.querySelector(".case-body__next-link");
  if (nextLink && next) {
    nextLink.href = `/project/${next.slug}`;
    nextLink.querySelector(".case-body__next-name").textContent = next.name;
  }

  return project;
}

/**
 * Scroll-triggered reveals for the below-fold case-body sections.
 */
function _initScrollReveals(container) {
  const reveals = container.querySelectorAll(
    ".case-body__section, .case-body__hero-img, .case-body__stat, .case-body__next"
  );

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          const el = entry.target;
          gsap.to(el, {
            y: 0,
            opacity: 1,
            duration: 1.4,
            ease: "power3.out",
            delay: parseFloat(el.dataset.revealDelay || 0),
          });
          observer.unobserve(el);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );

  reveals.forEach((el, i) => {
    gsap.set(el, { y: 50, opacity: 0 });
    if (el.classList.contains("case-body__stat")) {
      el.dataset.revealDelay = String(i * 0.06);
    }
    observer.observe(el);
  });

  container._revealObserver = observer;
}

// ─── Lifecycle hooks ──────────────────────────────────────────────────────────

export function init(options = {}) {
  const container =
    options.container || document.querySelector('[data-transition="container"]');

  _populateData(container);

  if (options.isTransition) {
    return;
  }

  // Immediate load (direct URL) — run ENTER text animation + scroll reveals
  const enterData = ENTER(container, 0.32);
  if (enterData?.splitInstance) {
    container._splitInstance = enterData.splitInstance;
  }
  _initScrollReveals(container);
}

export function afterPreloader(options = {}) {
  const container =
    options.container || document.querySelector('[data-transition="container"]');
  const enterData = ENTER(container, 0.32);
  if (enterData?.splitInstance) {
    container._splitInstance = enterData.splitInstance;
  }
  _initScrollReveals(container);
}

export function afterTransition(options = {}) {
  const container =
    options.container || document.querySelector('[data-transition="container"]');
  const enterData = ENTER(container, 0.32);
  if (enterData?.splitInstance) {
    container._splitInstance = enterData.splitInstance;
  }
  _initScrollReveals(container);
}

export function cleanup() {
  const container = document.querySelector('[data-transition="container"]');

  // Kill scroll observer
  if (container?._revealObserver) {
    container._revealObserver.disconnect();
    container._revealObserver = null;
  }

  // Kill tweens
  if (container) {
    const els = container.querySelectorAll(
      ".case-body__section, .case-body__hero-img, .case-body__stat, .case-body__next"
    );
    els.forEach((el) => gsap.killTweensOf(el));
  }

  // Revert SplitText (same pattern as all other pages)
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
