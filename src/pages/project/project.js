import template from "./project.html?raw";
import { gsap, SplitText, ScrollTrigger } from "../../lib/index";
import { getProjectBySlug, getNextProject } from "../../data/projects";

export default function ProjectPage() {
  return template;
}

/* ─────────────────────────────────────────────
   DATA POPULATION
   ───────────────────────────────────────────── */
function _populateData(container) {
  const path = window.location.pathname;
  const slug = path.replace("/project/", "").replace(/\/$/, "");
  const project = getProjectBySlug(slug);
  if (!project) return null;

  /* ── Simple meta fields ── */
  const metaMap = {
    name: project.name,
    role: project.role,
    duration: project.duration,
    team: project.team,
    tagline: project.tagline,
    year: project.year || "",
  };

  Object.entries(metaMap).forEach(([key, val]) => {
    const els = container.querySelectorAll(`[data-meta="${key}"]`);
    els.forEach((el) => (el.textContent = val));
  });

  /* ── Tags — pill badges in topbar ── */
  const tagsContainer = container.querySelector('[data-meta="tags"]');
  if (tagsContainer && project.tags) {
    tagsContainer.innerHTML = project.tags
      .map((t) => `<span class="cs-topbar__tag">${t}</span>`)
      .join("");
  }

  /* ── Cover image ── */
  container.querySelectorAll('[data-meta="img"]').forEach((img) => {
    img.src = project.img;
    img.alt = project.name;
  });

  /* ── Content sections — discovery / delivery / outcome ── */
  const sectionMap = {
    "discovery-title": project.discovery?.title,
    "discovery-body": project.discovery?.body,
    "delivery-title": project.delivery?.title,
    "delivery-body": project.delivery?.body,
    "outcome-title": project.outcome?.title,
    "outcome-body": project.outcome?.body,
  };

  Object.entries(sectionMap).forEach(([key, val]) => {
    if (!val) return;
    const els = container.querySelectorAll(`[data-meta="${key}"]`);
    els.forEach((el) => (el.textContent = val));
  });

  /* ── Outcome stats — NaughtyDuk card style ── */
  const statsContainer = container.querySelector('[data-meta="outcome-stats"]');
  if (statsContainer && project.outcome?.stats) {
    statsContainer.innerHTML = project.outcome.stats
      .map(
        (s) => `
          <div class="nd-stat">
            <div class="nd-stat__cat">
              <span class="nd-stat__dot"></span>
              <span class="nd-stat__cat-text">${s.label}</span>
            </div>
            <div class="nd-stat__bottom">
              <span class="nd-stat__value">${s.value}</span>
            </div>
          </div>`
      )
      .join("");
  }

  /* ── Gallery images ── */
  const gallery = project.gallery || [project.img];
  gallery.forEach((src, i) => {
    const img = container.querySelector(`[data-gallery="${i}"]`);
    if (img) {
      img.src = src;
      img.alt = `${project.name} — ${i + 1}`;
    }
  });

  /* ── Next project ── */
  const next = getNextProject(slug);
  if (next) {
    const nextLink = container.querySelector("[data-next-href]");
    const nextName = container.querySelector("[data-next-name]");
    if (nextLink) nextLink.href = `/project/${next.slug}`;
    if (nextName) nextName.textContent = next.name;
  }

  return project;
}

/* ─────────────────────────────────────────────
   ENTRANCE — Awwwards SOTD-tier reveal
   Runs after the Detroit.paris slide-over completes.

   Hero title uses SplitText word-by-word rise (clipPath masked).
   Tagline uses SplitText line reveal.
   Cover scales in.
   Everything else is scroll-triggered below.
   ───────────────────────────────────────────── */
let _entranceSplits = [];

/**
 * Pre-set all entrance hidden states without creating the animation timeline.
 * Called during init(isTransition:true) so the slide-up transition shows
 * a clean page instead of flashing fully-visible content.
 */
function _setEntranceHiddenStates(container) {
  const topbar = container.querySelector(".cs-topbar");
  const heroTitle = container.querySelector(".nd-hero__title");
  const heroShort = container.querySelector(".nd-hero__short");
  const cover = container.querySelector(".nd-cover");
  const tags = container.querySelectorAll(".cs-topbar__tag");

  if (topbar) gsap.set(topbar, { y: -20, opacity: 0 });
  if (tags.length) gsap.set(tags, { y: 8, opacity: 0 });
  if (heroTitle) gsap.set(heroTitle, { opacity: 0 });
  if (heroShort) gsap.set(heroShort, { opacity: 0 });
  if (cover) gsap.set(cover, { y: 80, opacity: 0, scale: 0.97 });
}

function _entrance(container, delay = 0) {
  const topbar = container.querySelector(".cs-topbar");
  const heroTitle = container.querySelector(".nd-hero__title");
  const heroShort = container.querySelector(".nd-hero__short");
  const cover = container.querySelector(".nd-cover");
  const tags = container.querySelectorAll(".cs-topbar__tag");

  /* ── Topbar: slide down ── */
  if (topbar) gsap.set(topbar, { y: -20, opacity: 0 });
  if (tags.length) gsap.set(tags, { y: 8, opacity: 0 });

  /* ── Cover: scale + opacity ── */
  if (cover) gsap.set(cover, { y: 80, opacity: 0, scale: 0.97 });

  const tl = gsap.timeline({ defaults: { force3D: true } });

  /* Topbar */
  if (topbar) {
    tl.to(topbar, { y: 0, opacity: 1, duration: 0.7, ease: "power3.out" }, delay);
  }
  if (tags.length) {
    tl.to(tags, { y: 0, opacity: 1, duration: 0.6, stagger: 0.04, ease: "power3.out" }, delay + 0.05);
  }

  /* ── Hero title: SplitText word-by-word rise from clip ── */
  if (heroTitle && heroTitle.textContent.trim()) {
    /* Restore visibility — words handle the reveal via yPercent */
    gsap.set(heroTitle, { opacity: 1 });

    const titleSplit = new SplitText(heroTitle, {
      type: "lines,words",
      linesClass: "nd-split-line",
      wordsClass: "nd-split-word",
    });
    _entranceSplits.push(titleSplit);

    gsap.set(titleSplit.words, { yPercent: 105 });
    tl.to(titleSplit.words, {
      yPercent: 0,
      duration: 0.7,
      ease: "power3.out",
      stagger: { from: "start", each: 0.04 },
    }, delay + 0.1);
  }

  /* ── Tagline: SplitText line rise ── */
  if (heroShort && heroShort.textContent.trim()) {
    /* Restore visibility — words handle the reveal via yPercent */
    gsap.set(heroShort, { opacity: 1 });

    const shortSplit = new SplitText(heroShort, {
      type: "lines,words",
      linesClass: "nd-split-line",
      wordsClass: "nd-split-word",
    });
    _entranceSplits.push(shortSplit);

    gsap.set(shortSplit.words, { yPercent: 100 });
    tl.to(shortSplit.words, {
      yPercent: 0,
      duration: 0.7,
      ease: "power3.out",
      stagger: { from: "start", each: 0.04 },
    }, delay + 0.2);
  }

  /* ── Cover: cinematic scale reveal ── */
  if (cover) {
    tl.to(cover, { y: 0, opacity: 1, scale: 1, duration: 0.9, ease: "power2.out" }, delay + 0.15);
  }

  return tl;
}

/* ─────────────────────────────────────────────
   SCROLL REVEALS — Awwwards SOTD quality
   SplitText word reveals triggered by ScrollTrigger.
   Every text element rises word-by-word from a
   clipped overflow container. Images scale in.
   Separators wipe left→right.
   ───────────────────────────────────────────── */
let _scrollReveals = [];
let _scrollSplits = [];
let _anchorNavTriggers = [];
let _anchorClickHandlers = [];

/**
 * Split a text element into lines+words and animate words
 * rising from yPercent:105 → 0 when ScrollTrigger fires.
 */
function _splitAndReveal(el, triggerEl, startPos = "top 85%", stagger = 0.03, splitDelay = 0) {
  if (!el || !el.textContent.trim()) return;

  const split = new SplitText(el, {
    type: "lines,words",
    linesClass: "nd-split-line",
    wordsClass: "nd-split-word",
  });
  _scrollSplits.push(split);

  gsap.set(split.words, { yPercent: 105 });

  const st = ScrollTrigger.create({
    trigger: triggerEl || el,
    start: startPos,
    once: true,
    onEnter: () => {
      gsap.to(split.words, {
        yPercent: 0,
        duration: 0.7,
        ease: "power3.out",
        stagger: { from: "start", each: stagger },
        delay: splitDelay,
        force3D: true,
      });
    },
  });
  _scrollReveals.push(st);
}

function _initScrollReveals(container) {

  /* ── Description section — SplitText word reveal ── */
  const descText = container.querySelector(".nd-description__text");
  if (descText) {
    _splitAndReveal(descText, descText, "top 80%", 0.015);
  }

  /* ── Media sections — images scale + fade ── */
  const mediaBlocks = container.querySelectorAll(
    ".nd-media__item, .nd-media__item--big, [data-reveal-img]"
  );

  mediaBlocks.forEach((block) => {
    if (block.classList.contains("nd-cover")) return;

    const imgs = block.querySelectorAll("img");

    gsap.set(block, { y: 60, opacity: 0 });
    if (imgs.length) gsap.set(imgs, { scale: 1.08 });

    const st = ScrollTrigger.create({
      trigger: block,
      start: "top 88%",
      once: true,
      onEnter: () => {
        gsap.to(block, {
          y: 0, opacity: 1,
          duration: 1.4,
          ease: "expo.out",
          force3D: true,
        });
        if (imgs.length) {
          gsap.to(imgs, {
            scale: 1,
            duration: 1.8,
            ease: "expo.out",
            force3D: true,
          });
        }
      },
    });
    _scrollReveals.push(st);
  });

  /* ── Section blocks (approach/outcome) — SplitText + separator wipe ── */
  const sectionBlocks = container.querySelectorAll("[data-reveal-section]");
  sectionBlocks.forEach((section) => {
    const line = section.querySelector(".nd-section-block__line");
    const label = section.querySelector(".nd-section-block__label");
    const title = section.querySelector(".nd-section-block__title");
    const body = section.querySelector(".nd-section-block__body");
    const stats = section.querySelectorAll(".nd-stat");
    const descTextInner = section.querySelector(".nd-description__text");
    const contentBody = section.querySelector(".nd-content__body");
    const metaRows = section.querySelectorAll(".nd-content__meta-row");

    gsap.set(section, { opacity: 1 });

    /* Separator line — wipe from left */
    if (line) {
      gsap.set(line, { scaleX: 0 });
      const lineST = ScrollTrigger.create({
        trigger: section,
        start: "top 85%",
        once: true,
        onEnter: () => {
          gsap.to(line, { scaleX: 1, duration: 1.4, ease: "expo.out" });
        },
      });
      _scrollReveals.push(lineST);
    }

    /* Label — simple fade-in from below */
    if (label) {
      gsap.set(label, { opacity: 0, y: 10 });
      const labelST = ScrollTrigger.create({
        trigger: section,
        start: "top 82%",
        once: true,
        onEnter: () => {
          gsap.to(label, { opacity: 1, y: 0, duration: 0.9, ease: "expo.out" });
        },
      });
      _scrollReveals.push(labelST);
    }

    /* Title — SplitText word reveal */
    if (title) {
      _splitAndReveal(title, section, "top 82%", 0.03, 0.1);
    }

    /* Body — SplitText word reveal */
    if (body) {
      _splitAndReveal(body, section, "top 80%", 0.012, 0.15);
    }

    /* Description text — SplitText */
    if (descTextInner) {
      _splitAndReveal(descTextInner, section, "top 80%", 0.015, 0.05);
    }

    /* Content body — SplitText */
    if (contentBody) {
      _splitAndReveal(contentBody, section, "top 80%", 0.012, 0.1);
    }

    /* Stats — staggered fade-in from below */
    if (stats.length) {
      gsap.set(stats, { opacity: 0, y: 36 });
      const statsST = ScrollTrigger.create({
        trigger: section,
        start: "top 78%",
        once: true,
        onEnter: () => {
          gsap.to(stats, {
            opacity: 1, y: 0,
            duration: 1.1,
            stagger: 0.12,
            ease: "expo.out",
            force3D: true,
          });
        },
      });
      _scrollReveals.push(statsST);
    }

    /* Meta rows — cascade reveal */
    if (metaRows.length) {
      gsap.set(metaRows, { opacity: 0, y: 14 });
      const metaST = ScrollTrigger.create({
        trigger: section,
        start: "top 78%",
        once: true,
        onEnter: () => {
          gsap.to(metaRows, {
            opacity: 1, y: 0,
            duration: 0.9,
            stagger: 0.06,
            ease: "expo.out",
            force3D: true,
          });
        },
      });
      _scrollReveals.push(metaST);
    }
  });

  /* ── CTA reveal ── */
  const ctaSection = container.querySelector(".nd-cta");
  if (ctaSection) {
    const card = ctaSection.querySelector(".nd-cta__card");
    const ctaHeading = ctaSection.querySelector(".nd-cta__heading");
    const ctaSub = ctaSection.querySelector(".nd-cta__sub");
    const ctaBtn = ctaSection.querySelector(".nd-cta__btn");

    if (card) {
      gsap.set(card, { y: 50, opacity: 0 });
      const cardST = ScrollTrigger.create({
        trigger: ctaSection,
        start: "top 72%",
        once: true,
        onEnter: () => {
          gsap.to(card, {
            y: 0, opacity: 1,
            duration: 1.4,
            ease: "expo.out",
            force3D: true,
          });
        },
      });
      _scrollReveals.push(cardST);
    }

    /* CTA heading — SplitText word reveal */
    if (ctaHeading) {
      _splitAndReveal(ctaHeading, ctaSection, "top 68%", 0.03, 0.2);
    }

    /* CTA sub + button — simple staggered fade */
    if (ctaSub) {
      gsap.set(ctaSub, { opacity: 0, y: 16 });
      const subST = ScrollTrigger.create({
        trigger: ctaSection,
        start: "top 68%",
        once: true,
        onEnter: () => {
          gsap.to(ctaSub, { opacity: 1, y: 0, duration: 1, ease: "expo.out", delay: 0.35 });
        },
      });
      _scrollReveals.push(subST);
    }

    if (ctaBtn) {
      gsap.set(ctaBtn, { opacity: 0, y: 12 });
      const btnST = ScrollTrigger.create({
        trigger: ctaSection,
        start: "top 68%",
        once: true,
        onEnter: () => {
          gsap.to(ctaBtn, { opacity: 1, y: 0, duration: 0.9, ease: "expo.out", delay: 0.45 });
        },
      });
      _scrollReveals.push(btnST);
    }
  }

  /* ── Next project reveal ── */
  const nextSection = container.querySelector(".nd-next");
  if (nextSection) {
    const nextLabel = nextSection.querySelector(".nd-next__label");
    const nextName = nextSection.querySelector(".nd-next__name");

    /* Label — simple rise */
    if (nextLabel) {
      gsap.set(nextLabel, { opacity: 0, y: 16 });
      const labelST = ScrollTrigger.create({
        trigger: nextSection,
        start: "top 80%",
        once: true,
        onEnter: () => {
          gsap.to(nextLabel, { opacity: 1, y: 0, duration: 1, ease: "expo.out" });
        },
      });
      _scrollReveals.push(labelST);
    }

    /* Name — SplitText word reveal */
    if (nextName) {
      _splitAndReveal(nextName, nextSection, "top 80%", 0.03, 0.1);
    }

    /* Circle progress on scroll */
    const progressCircle = nextSection.querySelector(".nd-next__progress");
    if (progressCircle) {
      const circumference = 2 * Math.PI * 157;
      progressCircle.style.strokeDasharray = `${circumference}`;
      progressCircle.style.strokeDashoffset = `${circumference}`;

      const st = ScrollTrigger.create({
        trigger: nextSection,
        start: "top bottom",
        end: "bottom bottom",
        scrub: true,
        onUpdate: (self) => {
          const offset = circumference * (1 - self.progress);
          progressCircle.style.strokeDashoffset = `${Math.max(0, offset)}`;
        },
      });
      _scrollReveals.push(st);
    }
  }

  /* ── Parallax on cover image ── */
  const coverImg = container.querySelector(".nd-cover__img");
  if (coverImg) {
    const st = ScrollTrigger.create({
      trigger: coverImg.parentElement,
      start: "top bottom",
      end: "bottom top",
      scrub: true,
      onUpdate: (self) => {
        const y = (self.progress - 0.5) * -30;
        gsap.set(coverImg, { y, force3D: true });
      },
    });
    _scrollReveals.push(st);
  }
}


/* ─────────────────────────────────────────────
   ANCHOR NAV — topbar section tracking
   ───────────────────────────────────────────── */
function _initAnchorNav(container) {
  const links = container.querySelectorAll("[data-anchor]");
  const sectionIds = ["overview", "challenge", "approach", "outcome"];

  if (!links.length) return;

  sectionIds.forEach((id) => {
    const section = container.querySelector(`#${id}`);
    if (!section) return;

    const st = ScrollTrigger.create({
      trigger: section,
      start: "top center",
      end: "bottom center",
      onEnter: () => _setActiveLink(container, id),
      onEnterBack: () => _setActiveLink(container, id),
    });
    _anchorNavTriggers.push(st);
  });

  links.forEach((link) => {
    const handler = (e) => {
      e.preventDefault();
      const targetId = link.getAttribute("href").slice(1);
      const target = container.querySelector(`#${targetId}`);
      if (!target) return;

      const lenis = window.__lenis;
      if (lenis) {
        lenis.scrollTo(target, { offset: -80 });
      } else {
        target.scrollIntoView({ behavior: "smooth", block: "start" });
      }
    };
    link.addEventListener("click", handler);
    _anchorClickHandlers.push({ el: link, handler });
  });
}

function _setActiveLink(container, activeId) {
  const links = container.querySelectorAll("[data-anchor]");
  links.forEach((link) => {
    const id = link.getAttribute("href").slice(1);
    link.classList.toggle("is-active", id === activeId);
  });
}

/* ─────────────────────────────────────────────
   LIFECYCLE HOOKS
   ───────────────────────────────────────────── */
export function init(options = {}) {
  const container = options.container || document.querySelector('[data-transition="container"]');
  _populateData(container);

  if (options.isTransition) {
    // Pre-set entrance hidden states so the slide-up shows a clean page
    // instead of flashing fully-visible content before the entrance runs.
    _setEntranceHiddenStates(container);
    return;
  }

  _entrance(container, 0.2);
  _initScrollReveals(container);
  _initAnchorNav(container);
}

export function afterPreloader(options = {}) {
  const container = options.container || document.querySelector('[data-transition="container"]');
  _entrance(container, 0.3);
  _initScrollReveals(container);
  _initAnchorNav(container);
}

export function afterTransition(options = {}) {
  const container = options.container || document.querySelector('[data-transition="container"]');
  _entrance(container, 0);
}

/**
 * Deferred setup — called ~50ms after entrance starts.
 * Below-fold scroll reveals + anchor navigation.
 * Separated so the entrance gets clean first paint.
 */
export function afterTransitionIdle(options = {}) {
  const container = options.container || document.querySelector('[data-transition="container"]');
  _initScrollReveals(container);
  _initAnchorNav(container);
}

export function cleanup() {
  const container = document.querySelector('[data-transition="container"]');

  /* Kill all ScrollTriggers */
  _scrollReveals.forEach((st) => st.kill());
  _scrollReveals = [];

  /* Revert SplitText instances — restores original DOM */
  _scrollSplits.forEach((s) => s.revert());
  _scrollSplits = [];

  _entranceSplits.forEach((s) => s.revert());
  _entranceSplits = [];

  _anchorNavTriggers.forEach((st) => st.kill());
  _anchorNavTriggers = [];

  _anchorClickHandlers.forEach(({ el, handler }) => {
    el.removeEventListener("click", handler);
  });
  _anchorClickHandlers = [];

  if (container) {
    const els = container.querySelectorAll(
      ".cs-topbar, .nd-hero__title, .nd-hero__short, .nd-cover, .nd-description, .nd-stat, .nd-content, .nd-section-block, .nd-media, .nd-cta, .nd-next, [data-reveal-img], [data-reveal-section]"
    );
    els.forEach((el) => gsap.killTweensOf(el));
  }

}
