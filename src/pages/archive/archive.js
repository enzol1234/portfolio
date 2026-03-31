import template from "./archive.html?raw";
import { gsap, SplitText, CustomEase } from "../../lib/index";
import projects from "../../data/projects";
import { ArchiveGallery } from "../../components/archive-gallery";

/* ─────────────────────────────────────────────
   CUSTOM EASES
   ───────────────────────────────────────────── */
CustomEase.create("smooth", "M0,0 C0.33,1 0.68,1 1,1");

const DESKTOP_BP = 1200;

/* ─────────────────────────────────────────────
   ARCHIVE-ONLY ITEMS — no full case study page
   ───────────────────────────────────────────── */
const archiveExtras = [
  { name: "Aura Health", slug: null, role: "Product Designer", client: "Aura Inc", year: "2025", tagline: "Holistic wellness platform merging mindfulness with modern technology" },
  { name: "Prism Studio", slug: null, role: "Creative Director & Designer", client: "Prism Co", year: "2025", tagline: "Creative toolkit for generative artists and digital creators" },
  { name: "Solstice", slug: null, role: "Lead Product Designer", client: "Solstice Labs", year: "2024", tagline: "Climate data visualization dashboard for environmental researchers" },
  { name: "Kōdo", slug: null, role: "Senior Product Designer", client: "Kōdo Systems", year: "2024", tagline: "Japanese-inspired smart home interface with elegant simplicity" },
  { name: "Meridian", slug: null, role: "Product Designer & Art Director", client: "Meridian Group", year: "2024", tagline: "Luxury travel experience platform connecting culture and design" },
  { name: "Noctis Audio", slug: null, role: "Lead Product Designer", client: "Noctis", year: "2024", tagline: "Immersive spatial audio platform for professional sound designers" },
  { name: "Grain & Fold", slug: null, role: "Product Designer", client: "Grain Studio", year: "2023", tagline: "Artisanal e-commerce experience for independent paper makers" },
  { name: "Vertex", slug: null, role: "Senior Product Designer", client: "Vertex AI", year: "2023", tagline: "AI-powered 3D modeling workflow for architectural visualization" },
  { name: "Monolith", slug: null, role: "Creative Director", client: "Monolith Media", year: "2023", tagline: "Editorial platform redefining long-form digital storytelling" },
  { name: "Luma", slug: null, role: "Product Designer & Developer", client: "Luma Technologies", year: "2022", tagline: "Light control system for photographers and cinematographers" },
  { name: "Pollen", slug: null, role: "Lead Product Designer", client: "Pollen Network", year: "2022", tagline: "Decentralized community platform for creative professionals" },
  { name: "Cipher", slug: null, role: "Senior Product Designer", client: "Cipher Security", year: "2022", tagline: "Enterprise security dashboard with real-time threat intelligence" },
  { name: "Still Life", slug: null, role: "Art Director & Designer", client: "Still Life Gallery", year: "2021", tagline: "Virtual gallery experience for contemporary art collectors" },
  { name: "Forma", slug: null, role: "Product Designer", client: "Forma Studio", year: "2021", tagline: "Parametric design tool for experimental furniture makers" },
  { name: "Echo Chamber", slug: null, role: "Creative Director", client: "Echo Labs", year: "2021", tagline: "Podcast production suite with intelligent editing capabilities" },
];

/* Assign preview images to extras (cycling through slider imgs) */
const _previewImgs = ["/images/slider/img1.jpg", "/images/slider/img2.jpg", "/images/slider/img3.jpg", "/images/slider/img4.jpg", "/images/slider/img5.jpg"];
archiveExtras.forEach((item, i) => { item.img = item.img || _previewImgs[i % _previewImgs.length]; });

export default function ArchivePage() {
  return template;
}

/* ─────────────────────────────────────────────
   BUILD ROWS
   Generates compact flat list — no accordion body.
   line → row (row-head with 4 <p> columns)
   ───────────────────────────────────────────── */
function _buildRows(container) {
  const list = container.querySelector("[data-archive-list]");
  if (!list) return;

  const allItems = [...projects, ...archiveExtras];
  allItems.forEach((project) => {
    const category = _simplifyRole(project.role);

    // Line before row
    const line = document.createElement("div");
    line.className = "arc__line";
    line.dataset.line = "";
    list.appendChild(line);

    // Row head (clickable — navigates to project if slug exists)
    const rowHead = document.createElement("div");
    rowHead.className = "arc__row-head";
    rowHead.dataset.slug = project.slug;
    if (project.slug) {
      rowHead.addEventListener("click", () => {
        window.location.href = `/project/${project.slug}`;
      });
    }
    rowHead.innerHTML = `
      <p style="top:50px">${project.name}</p>
      <p style="top:50px">${category}</p>
      <p style="top:50px">${project.client}</p>
      <p style="top:50px">${project.year}</p>
    `;

    // Row wrapper
    const row = document.createElement("div");
    row.className = "arc__row";
    if (project.img) row.dataset.img = project.img;
    row.appendChild(rowHead);
    list.appendChild(row);
  });

  // Final separator line
  const lastLine = document.createElement("div");
  lastLine.className = "arc__line";
  lastLine.dataset.line = "";
  list.appendChild(lastLine);
}

function _simplifyRole(role) {
  if (!role) return "Design";
  const l = role.toLowerCase();
  if (l.includes("creative director")) return "Design, Direction";
  if (l.includes("lead")) return "Lead Design";
  if (l.includes("senior")) return "Product Design";
  if (l.includes("product")) return "Product Design";
  return "Design";
}

/* ─────────────────────────────────────────────
   WEBGL IMAGE GALLERY — corentinbernadou.com/archive
   ─────────────────────────────────────────────
   Exact Three.js implementation:

   1) A fixed <canvas> overlays the page (pointer-events: none)
   2) Invisible DOM <figure> elements inside a centered flex-col
      overlay provide layout bounds via getBoundingClientRect()
   3) PlaneGeometry(1,1,10,10) meshes mirror each figure's position
   4) Vertex shader: cosh(dist*0.45)*0.45 * clampedVelocity * 0.03
      → Z-displacement creates the mesh twist/warp during scroll
   5) Virtual scroll: lerp 0.075, scrollToItem 1s expo-out
   6) Active uAlpha=1, inactive 0.85, leave 0
   ───────────────────────────────────────────── */
const _expoOut = (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));

let _previewCleanup = null;
let _archiveGallery = null;
let _splits = [];

function _initPreview(container) {
  const galleryOverlay = container.querySelector("[data-gallery]");
  const inner = container.querySelector("[data-gallery-inner]");
  const arcEl = container.querySelector("[data-archive]");
  if (!galleryOverlay || !inner || !arcEl) return;

  const rows = [...container.querySelectorAll(".arc__row")];

  /* ── Build invisible DOM figures — layout reference for WebGL meshes ── */
  const previewItems = [];

  rows.forEach((row, i) => {
    const src = row.dataset.img;
    if (!src) return;

    const figure = document.createElement("figure");
    figure.className = "arc__gallery-item";
    figure.dataset.idx = i;
    figure.dataset.src = src;

    inner.appendChild(figure);
    previewItems.push(figure);
  });

  /* ── Create Three.js WebGL gallery ── */
  _archiveGallery = new ArchiveGallery({
    container: arcEl,
    rows,
    previewItems,
  });

  /* ── State ── */
  let isVisible = false;
  let leaveTimer = null;
  let rafId = null;

  /* ── RAF loop — drives gallery.update() which lerps scroll + renders ── */
  function tick() {
    if (_archiveGallery) _archiveGallery.update();
    rafId = requestAnimationFrame(tick);
  }

  function startLoop() {
    if (!rafId) rafId = requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (rafId) { cancelAnimationFrame(rafId); rafId = null; }
  }

  /* ── Mouse enter ROW — first enter jumps, subsequent smooth-scrolls ──
     Bound on the full .arc__row (not just head) so hovering the
     expanded body also triggers/keeps the preview visible. ── */
  function onRowEnter(e) {
    if (window.innerWidth < DESKTOP_BP) return;
    const row = e.currentTarget;
    if (leaveTimer) { clearTimeout(leaveTimer); leaveTimer = null; }

    const idx = rows.indexOf(row);
    if (idx === -1) return;

    /* Row dimming + accent */
    arcEl.classList.add("arc--hovering");
    rows.forEach((r) => r.classList.remove("is-hovered"));
    row.classList.add("is-hovered");

    if (!isVisible) {
      isVisible = true;
      startLoop();

      /* Show canvas */
      if (_archiveGallery && _archiveGallery.canvas) {
        gsap.to(_archiveGallery.canvas, {
          opacity: 1,
          duration: 0.5,
          ease: "power2.out",
          overwrite: true,
        });
      }
    }

    /* Delegate to WebGL gallery */
    if (_archiveGallery) _archiveGallery.onMouseEnter(idx);
  }

  /* ── Mouse leave LIST CONTAINER — fade all meshes, hide canvas ──
     Only fires when cursor exits the entire list, not when
     moving between rows. Matches original corentinbernadou. ── */
  const listEl = container.querySelector("[data-archive-list]");

  function onListLeave() {
    if (window.innerWidth < DESKTOP_BP) return;
    rows.forEach((r) => r.classList.remove("is-hovered"));

    leaveTimer = setTimeout(() => {
      arcEl.classList.remove("arc--hovering");
      isVisible = false;

      if (_archiveGallery) {
        _archiveGallery.onMouseLeave();

        /* Fade canvas out after meshes fade */
        if (_archiveGallery.canvas) {
          gsap.to(_archiveGallery.canvas, {
            opacity: 0,
            duration: 0.4,
            ease: _expoOut,
            overwrite: true,
            onComplete: stopLoop,
          });
        }
      }
    }, 60);
  }

  /* ── Resize handler ── */
  function onResize() {
    if (_archiveGallery) _archiveGallery.onResize();
  }
  window.addEventListener("resize", onResize);

  /* ── Bind events ── */
  rows.forEach((row) => row.addEventListener("mouseenter", onRowEnter));
  if (listEl) listEl.addEventListener("mouseleave", onListLeave);

  _previewCleanup = () => {
    stopLoop();
    if (leaveTimer) clearTimeout(leaveTimer);
    window.removeEventListener("resize", onResize);
    rows.forEach((row) => row.removeEventListener("mouseenter", onRowEnter));
    if (listEl) listEl.removeEventListener("mouseleave", onListLeave);
    if (_archiveGallery) {
      _archiveGallery.destroy();
      _archiveGallery = null;
    }
    arcEl.classList.remove("arc--hovering");
    rows.forEach((r) => r.classList.remove("is-hovered"));
  };
}

/* ─────────────────────────────────────────────
   PRE-HIDE — called from init(isTransition:true)
   ───────────────────────────────────────────── */
function _setHiddenStates(container) {
  const sidebar = container.querySelector("[data-sidebar]");
  const thead = container.querySelector(".arc__thead");
  const allLines = container.querySelectorAll("[data-line]");

  if (sidebar) gsap.set(sidebar, { opacity: 0 });
  if (thead) {
    const cells = thead.querySelectorAll("p");
    cells.forEach((p) => gsap.set(p, { opacity: 0 }));
  }
  allLines.forEach((line) => gsap.set(line, { width: 0 }));

  /* Hide row-head cells */
  const rowHeads = container.querySelectorAll(".arc__row-head");
  rowHeads.forEach((head) => {
    const cells = head.querySelectorAll("p");
    cells.forEach((p) => gsap.set(p, { top: 0, opacity: 0 }));
  });
}

/* ─────────────────────────────────────────────
   ENTRANCE ANIMATIONS — SOTD word-by-word clip
   ─────────────────────────────────────────────
   Hero:
   • Sidebar desc: SplitText word clip reveal
   • Thead: SplitText word clip reveal
   • Lines: width 0 → 100% expo.out
   • Row head cells: word clip reveal (IO-triggered)
   ───────────────────────────────────────────── */
let _observers = [];

function _entrance(container, delay = 0) {
  /* ── Sidebar: SplitText word reveal on description ── */
  const sidebar = container.querySelector("[data-sidebar]");
  const sidebarDesc = container.querySelector(".arc__sidebar-desc");
  if (sidebar && sidebarDesc) {
    const descSplit = new SplitText(sidebarDesc, {
      type: "lines,words",
      linesClass: "sotd-split-line",
      wordsClass: "sotd-split-word",
    });
    _splits.push(descSplit);

    gsap.set(descSplit.words, { yPercent: 105 });
    gsap.set(sidebar, { opacity: 1 });

    gsap.to(descSplit.words, {
      yPercent: 0,
      duration: 0.7,
      ease: "power3.out",
      stagger: { from: "start", each: 0.04 },
      delay: delay + 0.1,
    });
  } else if (sidebar) {
    gsap.set(sidebar, { opacity: 0, y: 20 });
    gsap.to(sidebar, {
      opacity: 1, y: 0,
      duration: 0.8, ease: "power3.out",
      delay: delay + 0.1,
    });
  }

  /* ── Thead: SplitText word reveal on each cell ── */
  const thead = container.querySelector(".arc__thead");
  if (thead) {
    const cells = [...thead.querySelectorAll("p")];
    cells.forEach((p, i) => {
      const split = new SplitText(p, {
        type: "lines,words",
        linesClass: "sotd-split-line",
        wordsClass: "sotd-split-word",
      });
      _splits.push(split);

      gsap.set(split.words, { yPercent: 105 });
      gsap.set(p, { opacity: 1 });

      gsap.to(split.words, {
        yPercent: 0,
        duration: 0.7,
        ease: "power3.out",
        stagger: { from: "start", each: 0.04 },
        delay: delay + 0.12 + 0.04 * i,
      });
    });
  }

  /* ── All lines: scroll-triggered width grow ── */
  const allLines = container.querySelectorAll("[data-line]");
  allLines.forEach((line) => {
    gsap.set(line, { width: 0 });
    _observe(line, () => {
      gsap.to(line, {
        width: "100%",
        duration: 0.8,
        ease: "power3.out",
      });
    });
  });

  /* ── Row heads: scroll-triggered cell clip reveals ── */
  const rowHeads = container.querySelectorAll(".arc__row-head");
  rowHeads.forEach((head) => {
    const cells = head.querySelectorAll("p");
    /* Set initial visible + words hidden */
    cells.forEach((p) => {
      gsap.set(p, { top: 0, overflow: "hidden" });
      const split = new SplitText(p, {
        type: "lines,words",
        linesClass: "sotd-split-line",
        wordsClass: "sotd-split-word",
      });
      _splits.push(split);
      gsap.set(split.words, { yPercent: 105 });
      gsap.set(p, { opacity: 1 });
    });

    _observe(head, () => {
      cells.forEach((p, i) => {
        const words = p.querySelectorAll(".sotd-split-word");
        gsap.to(words, {
          yPercent: 0,
          duration: 0.7,
          ease: "power3.out",
          stagger: { from: "start", each: 0.04 },
          delay: 0.04 * i,
        });
      });
    });
  });
}

/* ── IntersectionObserver (fires once) ── */
function _observe(el, cb) {
  const obs = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          cb();
          obs.unobserve(el);
        }
      });
    },
    { threshold: 0.1 }
  );
  obs.observe(el);
  _observers.push(obs);
}

/* ─────────────────────────────────────────────
   LIFECYCLE
   ───────────────────────────────────────────── */
export function init(options = {}) {
  const container =
    options.container ||
    document.querySelector('[data-transition="container"]');

  _buildRows(container);
  _initPreview(container);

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
  /* WebGL preview gallery is hover-activated — no setup needed on idle */
}

export function cleanup() {
  const container = document.querySelector('[data-transition="container"]');

  _observers.forEach((o) => o.disconnect());
  _observers = [];

  /* Revert all SplitText instances */
  _splits.forEach((s) => {
    try { s.revert(); } catch (_) { /* already reverted */ }
  });
  _splits = [];

  if (container) {
    const sel = [
      ".arc__thead p",
      "[data-line]",
      ".arc__row-head p",
      "[data-gallery]",
      "[data-sidebar]",
      ".arc__sidebar-desc",
      ".sotd-split-word",
    ];
    container
      .querySelectorAll(sel.join(", "))
      .forEach((el) => gsap.killTweensOf(el));

    if (_previewCleanup) {
      _previewCleanup();
      _previewCleanup = null;
    }
  }
}
