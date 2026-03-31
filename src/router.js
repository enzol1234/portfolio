import { executeTransition } from "./transitions/pageTransition.js";

const routes = {
  "/": {
    namespace: "home",
    loader: () => import("./pages/home/home.js"),
  },
  "/alternative-page": {
    namespace: "about",
    loader: () => import("./pages/about/about.js"),
  },
  "/capabilities": {
    namespace: "capabilities",
    loader: () => import("./pages/capabilities/capabilities.js"),
  },
  "/experiments": {
    namespace: "experiments",
    loader: () => import("./pages/experiments/experiments.js"),
  },

  "/archive": {
    namespace: "archive",
    loader: () => import("./pages/archive/archive.js"),
  },
  "/contact": {
    namespace: "contact",
    loader: () => import("./pages/contact/contact.js"),
  },
};

/**
 * Dynamic route patterns — matched when no static route is found.
 */
const dynamicRoutes = [
  {
    pattern: /^\/project\/([a-z0-9-]+)\/?$/,
    namespace: "project",
    loader: () => import("./pages/project/project.js"),
  },
];

function matchRoute(path) {
  // 1. Try exact static match
  if (routes[path]) return routes[path];

  // 2. Try dynamic patterns
  for (const dyn of dynamicRoutes) {
    if (dyn.pattern.test(path)) return dyn;
  }

  // 3. Fallback to home
  return routes["/"];
}

class Router {
  constructor() {
    this.currentPage = null;
    this.currentNamespace = null;
    this.isTransitioning = false;
    this.preloader = null;
    this._prefetchCache = new Map();
  }

  /** Prefetch a route module (call on pointerdown for instant click response) */
  prefetch(path) {
    if (this._prefetchCache.has(path)) return;
    const route = matchRoute(path);
    if (route) {
      const promise = route.loader();
      this._prefetchCache.set(path, promise);
    }
  }

  async init(preloader) {
    this.preloader = preloader || null;
    await this.loadInitialPage();

    document.addEventListener("click", (e) => {
      const link = e.target.closest("a");
      if (!link || !link.href.startsWith(window.location.origin)) return;

      e.preventDefault();
      if (this.isTransitioning) return;

      const path = new URL(link.href).pathname;
      this.navigate(path);
    });

    window.addEventListener("popstate", () => {
      if (!this.isTransitioning) {
        this.performTransition(window.location.pathname);
      }
    });
  }

  async loadInitialPage() {
    const path = window.location.pathname;
    const route = matchRoute(path);

    const pageModule = await route.loader();
    const content = document.getElementById("page_content");
    content.innerHTML = pageModule.default();

    const container = document.querySelector('[data-transition="container"]');
    container.setAttribute("data-namespace", route.namespace);

    /* Mirror namespace on #app so global nav can be hidden per-page via CSS */
    const app = document.getElementById("app");
    if (app) app.setAttribute("data-page", route.namespace);

    const hasPreloader = !!this.preloader;

    if (pageModule.init) {
      pageModule.init({ container, isPreloaderActive: hasPreloader });
    }

    this.currentPage = pageModule;
    this.currentNamespace = route.namespace;

    // Start and wait for preloader to finish before the page is interactive
    if (this.preloader) {
      await this.preloader.start();
      this.preloader = null; // Only runs once on first load

      // After cinematic reveal, fire the ENTER text animation
      if (pageModule.afterPreloader) {
        pageModule.afterPreloader({ container });
      }
    }
  }

  async navigate(path, transitionData = {}) {
    if (this.isTransitioning) return;
    if (window.location.pathname === path) return;

    window.history.pushState({}, "", path);
    await this.performTransition(path, transitionData);
  }

  async performTransition(path, transitionData = {}) {
    if (this.isTransitioning) return;
    this.isTransitioning = true;

    try {
      const route = matchRoute(path);
      if (!route) return;

      // Allow project-to-project navigation (same namespace, different slug)
      const isSameProject = this.currentNamespace === route.namespace && this.currentNamespace !== "project";
      if (isSameProject) return;

      // Use prefetched module if available, otherwise start loading now
      const modulePromise = this._prefetchCache.get(path) || route.loader();
      this._prefetchCache.delete(path);

      const cleanupFn = this.currentPage?.cleanup || null;

      // Start fade-out IMMEDIATELY + load module in parallel
      // → no dead time between click and visual response
      await executeTransition({
        currentNamespace: this.currentNamespace,
        nextNamespace: route.namespace,
        modulePromise,
        transitionData,
        cleanupFn,
      });

      this.currentPage = await modulePromise;
      this.currentNamespace = route.namespace;
    } finally {
      this.isTransitioning = false;
    }
  }
}

export const router = new Router();
