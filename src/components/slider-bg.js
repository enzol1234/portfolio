import * as THREE from "three";
import Lenis from "lenis";

const slides = [
  { name: "Contour", img: "/images/slider/img1.jpg" },
  { name: "Velum Drift", img: "/images/slider/img2.jpg" },
  { name: "Quiet Exchange", img: "/images/slider/img3.jpg" },
  { name: "Earth Routine", img: "/images/slider/img4.jpg" },
  { name: "Metal Echo", img: "/images/slider/img5.jpg" },
  { name: "Tanned Edge", img: "/images/slider/img6.jpg" },
  { name: "Humidity", img: "/images/slider/img7.jpg" },
  { name: "Limestone Air", img: "/images/slider/img8.jpg" },
  { name: "Warm Surface", img: "/images/slider/img9.jpg" },
  { name: "Dust & Craft", img: "/images/slider/img10.jpg" },
];

export { slides };

const config = {
  minHeight: 1,
  maxHeight: 1.5,
  aspectRatio: 1.5,
  gap: 0.05,
  smoothing: 0.05,
  distortionStrength: 2.5,
  distortionSmoothing: 0.1,
  momentumFriction: 0.95,
  momentumThreshold: 0.001,
  wheelSpeed: 0.01,
  wheelMax: 150,
  dragSpeed: 0.01,
  dragMomentum: 0.01,
  touchSpeed: 0.01,
  touchMomentum: 0.1,
  // Chromatic aberration
  chromaticMax: 0.012,
  chromaticSmoothing: 0.08,
};

const wrap = (value, range) => ((value % range) + range) % range;
const zeroPad = (n) => String(n).padStart(2, "0");

// ─── Chromatic Aberration Shader ─────────────────────────────────────────────
const ChromaticAberrationShader = {
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform float uIntensity;
    uniform float uDirection;   // -1 or 1
    uniform vec2 uResolution;
    varying vec2 vUv;

    void main() {
      vec2 uv = vUv;
      vec2 center = vec2(0.5);
      vec2 dir = uv - center;

      // Radial offset that increases towards the edges — cinematic look
      float dist = length(dir);
      float radial = smoothstep(0.0, 0.7, dist);
      float strength = uIntensity * radial;

      // Directional bias based on scroll direction (vertical shift emphasis)
      vec2 offset = vec2(strength * 0.3, strength * uDirection);

      float r = texture2D(tDiffuse, uv + offset).r;
      float g = texture2D(tDiffuse, uv).g;
      float b = texture2D(tDiffuse, uv - offset).b;

      gl_FragColor = vec4(r, g, b, 1.0);
    }
  `,
};

export class SliderBackground {
  constructor() {
    this.canvas = null;
    this.renderer = null;
    this.scene = null;
    this.camera = null;
    this.meshes = [];
    this.animationId = null;
    this.isDestroyed = false;

    // Lenis
    this.lenis = null;

    // Scroll state
    this.scrollPosition = 0;
    this.scrollTarget = 0;
    this.scrollMomentum = 0;
    this.isScrolling = false;
    this.lastFrameTime = 0;

    // Distortion state
    this.distortionAmount = 0;
    this.distortionTarget = 0;
    this.velocityPeak = 0;
    this.scrollDirection = 0;
    this.directionTarget = 0;
    this.velocityHistory = [0, 0, 0, 0, 0];

    // Chromatic aberration state
    this.chromaticAmount = 0;
    this.chromaticTarget = 0;

    // Post-processing
    this.renderTarget = null;
    this.postScene = null;
    this.postCamera = null;
    this.postMaterial = null;

    // Drag state
    this.isDragging = false;
    this.dragStartY = 0;
    this.dragDelta = 0;
    this.touchStartY = 0;
    this.touchLastY = 0;

    // Slide tracking
    this.activeSlideIndex = -1;
    this.titleElement = null;
    this.counterElement = null;
    this.projectItems = [];
    this.projectItemHandlers = new Map();
    this.clickAudio = null;

    // Pre-computed layout
    this.totalSlides = slides.length;
    this.slideHeights = [];
    this.slideOffsets = [];
    this.loopLength = 0;
    this.halfLoop = 0;

    // ── Cinematic intro state ──────────────────────────────────────────
    this.introActive = false;
    this.introStartTime = -1;
    this.introProgress = [];    // per-mesh progress 0→1
    this.introCameraZ = 5;      // camera z target (starts further back)
    this.introChromatic = 0;    // intro chromatic burst

    // External slide change callback
    this._onSlideChangeCb = null;

    // ── Raycaster for mesh hover detection ────────────────────────────
    this._raycaster = new THREE.Raycaster();
    this._mouseNDC = new THREE.Vector2(-9, -9); // offscreen default
    this._hoveringMesh = false;

    // Bound event handlers (so we can remove them)
    this._onWheel = this._onWheel.bind(this);
    this._onTouchStart = this._onTouchStart.bind(this);
    this._onTouchMove = this._onTouchMove.bind(this);
    this._onTouchEnd = this._onTouchEnd.bind(this);
    this._onMouseDown = this._onMouseDown.bind(this);
    this._onMouseMove = this._onMouseMove.bind(this);
    this._onMouseUp = this._onMouseUp.bind(this);
    this._onPointerMoveRay = this._onPointerMoveRay.bind(this);
    this._onResize = this._onResize.bind(this);
    this._animate = this._animate.bind(this);
  }

  init(container, options = {}) {
    if (!container) return;

    const { fadeIn = false, introCollapsed = false, externalScroll = false } = options;
    this.useExternalScroll = externalScroll;

    this.container = container;
    this.introCollapsed = introCollapsed;
    this.canvas = container.querySelector("canvas.slider-canvas");
    this.titleElement = container.querySelector(".slide-title");
    this.counterElement = container.querySelector(".slide-count");
    this.projectItems = Array.from(
      container.querySelectorAll(".project-selector__item")
    );
    this.clickAudio = new Audio("/click.mp3");
    this.clickAudio.preload = "auto";
    this.clickAudio.volume = 0.28;

    if (!this.canvas) return;

    // If fading in, start canvas invisible
    if (fadeIn) {
      this.canvas.style.opacity = "0";
    }

    // ── Renderer ──────────────────────────────────────────────────────
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false,          // post-processing handles quality
      alpha: true,
      powerPreference: "high-performance",
    });
    const dpr = Math.min(window.devicePixelRatio, 2);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.renderer.setPixelRatio(dpr);

    // ── Scene ─────────────────────────────────────────────────────────
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x0a0a0a);

    // ── Camera ────────────────────────────────────────────────────────
    this.camera = new THREE.PerspectiveCamera(
      35,
      window.innerWidth / window.innerHeight,
      0.1,
      100
    );
    this.camera.position.z = 5;
    this.baseFOV = 35;

    // ── Post-processing (chromatic aberration) ────────────────────────
    this._initPostProcessing();

    // ── Lenis smooth scroll (skipped in external-scroll mode) ─────────
    if (!this.useExternalScroll) {
      this._initLenis();
    }

    // Pre-compute slide layout
    this._computeLayout();

    // Create meshes
    this._createMeshes();

    // Bind interaction events
    this._bindEvents();
    this._bindProjectSelectorEvents();
    window.addEventListener("resize", this._onResize);

    // Start animation loop
    this._animate(0);

    // Fade canvas in smoothly after first frames render
    if (fadeIn) {
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          if (this.isDestroyed || !this.canvas) return;
          this.canvas.style.transition =
            "opacity 0.8s cubic-bezier(0.25, 0.1, 0.25, 1)";
          this.canvas.style.opacity = "1";
        });
      });
    }

    // Mark parent as active for slide-meta fade-in
    const heroSection = container.querySelector(".hero--slider");
    if (heroSection) {
      const delay = fadeIn ? 600 : 300;
      setTimeout(() => {
        if (!this.isDestroyed) heroSection.classList.add("slider-active");
      }, delay);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // Post-processing: render scene to a texture, then draw a fullscreen
  // quad with the chromatic aberration shader on top.
  // ═══════════════════════════════════════════════════════════════════════
  _initPostProcessing() {
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = this.renderer.getPixelRatio();

    this.renderTarget = new THREE.WebGLRenderTarget(w * dpr, h * dpr, {
      minFilter: THREE.LinearFilter,
      magFilter: THREE.LinearFilter,
      format: THREE.RGBAFormat,
    });

    this.postMaterial = new THREE.ShaderMaterial({
      uniforms: {
        tDiffuse: { value: this.renderTarget.texture },
        uIntensity: { value: 0.0 },
        uDirection: { value: 1.0 },
        uResolution: { value: new THREE.Vector2(w * dpr, h * dpr) },
      },
      vertexShader: ChromaticAberrationShader.vertexShader,
      fragmentShader: ChromaticAberrationShader.fragmentShader,
      depthTest: false,
      depthWrite: false,
    });

    const quad = new THREE.PlaneGeometry(2, 2);
    const mesh = new THREE.Mesh(quad, this.postMaterial);

    this.postScene = new THREE.Scene();
    this.postScene.add(mesh);
    this.postCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  }

  // ═══════════════════════════════════════════════════════════════════════
  // Lenis — buttery smooth virtual scroll that feeds into the slider
  // ═══════════════════════════════════════════════════════════════════════
  _initLenis() {
    this.lenis = new Lenis({
      wrapper: window,
      content: document.documentElement,
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      touchMultiplier: 2,
      infinite: true,
    });

    // Pipe Lenis virtual scroll into our slider scroll target
    this.lenis.on("scroll", ({ velocity, direction }) => {
      this.scrollTarget += velocity * 0.004;
      this.isScrolling = true;

      // Feed velocity into distortion + chromatic aberration
      const absVel = Math.abs(velocity);
      this._addDistortionBurst(absVel * 0.0008);
      this.chromaticTarget = Math.min(
        config.chromaticMax,
        absVel * 0.00015
      );

      clearTimeout(this._scrollTimeout);
      this._scrollTimeout = setTimeout(() => (this.isScrolling = false), 200);
    });
  }

  _computeLayout() {
    this.slideHeights = Array.from(
      { length: this.totalSlides },
      () =>
        config.minHeight +
        Math.random() * (config.maxHeight - config.minHeight)
    );

    this.slideOffsets = [];
    let stackPosition = 0;

    for (let i = 0; i < this.totalSlides; i++) {
      if (i === 0) {
        this.slideOffsets.push(0);
        stackPosition = this.slideHeights[0] / 2;
      } else {
        stackPosition += config.gap + this.slideHeights[i] / 2;
        this.slideOffsets.push(stackPosition);
        stackPosition += this.slideHeights[i] / 2;
      }
    }

    this.loopLength =
      stackPosition + config.gap + this.slideHeights[0] / 2;
    this.halfLoop = this.loopLength / 2;
  }

  _createMeshes() {
    const textureLoader = new THREE.TextureLoader();

    for (let i = 0; i < this.totalSlides; i++) {
      const height = this.slideHeights[i];
      const width = height * config.aspectRatio;

      const geometry = new THREE.PlaneGeometry(width, height, 32, 16);
      const material = new THREE.MeshBasicMaterial({
        side: THREE.FrontSide,
        color: 0x999999,
      });
      const mesh = new THREE.Mesh(geometry, material);

      mesh.userData = {
        originalVertices: [...geometry.attributes.position.array],
        offset: this.slideOffsets[i],
        name: slides[i].name,
        index: i,
        baseScaleX: 1,
        baseScaleY: 1,
      };

      textureLoader.load(slides[i].img, (texture) => {
        texture.colorSpace = THREE.SRGBColorSpace;
        material.map = texture;
        material.color.set(0xffffff);
        material.needsUpdate = true;

        const imageAspect = texture.image.width / texture.image.height;
        const planeAspect = width / height;
        const ratio = imageAspect / planeAspect;

        if (ratio > 1) mesh.userData.baseScaleY = 1 / ratio;
        else mesh.userData.baseScaleX = ratio;
      });

      this.scene.add(mesh);
      this.meshes.push(mesh);
    }
  }

  // ═══════════════════════════════════════════════════════════════════════
  // Cinematic intro — each slide mesh scales up from flat + fades in.
  // Center-out stagger: the closest slide to viewport center enters first,
  // then radiates outward. Combined with a slow camera pull-back and a
  // chromatic aberration burst that decays.
  // ═══════════════════════════════════════════════════════════════════════

  /**
   * Call this after init() to trigger the staggered mesh entrance.
   * @param {number} delay — seconds to wait before starting (e.g. wait for loader fade)
   */
  playCinematicIntro(delay = 0) {
    if (!this.meshes.length) return;

    // Start all meshes invisible & collapsed
    this.introActive = true;
    this.introProgress = this.meshes.map(() => 0);

    // Compute stagger order: sort by distance from scroll center (index 0 first)
    const centerOffset = wrap(this.scrollPosition, this.loopLength);
    const distances = this.meshes.map((mesh) => {
      let d = Math.abs(mesh.userData.offset - centerOffset);
      if (d > this.halfLoop) d = this.loopLength - d;
      return d;
    });

    // Normalize distances to 0→1 for stagger timing
    const maxDist = Math.max(...distances, 0.01);
    this.introStaggerNorm = distances.map((d) => d / maxDist);

    // Each mesh: invisible, collapsed, with subtle drift + rotation
    this.meshes.forEach((mesh) => {
      mesh.material.transparent = true;
      mesh.material.opacity = 0;
      mesh.material.needsUpdate = true;
      mesh.userData.introScaleMultiplier = 0;
      mesh.userData.introXOffset = (Math.random() - 0.5) * 0.25;
      mesh.userData.introYOffset = 0.15 + Math.random() * 0.2; // float up from below
      mesh.userData.introRotation = (Math.random() - 0.5) * 0.04;
    });

    // Camera: deep dolly pull-back for immersive depth
    this.introCameraZStart = 2.8;
    this.introCameraZEnd = 5;
    this.camera.position.z = this.introCameraZStart;

    // FOV breathes during intro: narrow→wide (dolly zoom / vertigo effect)
    this.introFOVStart = 28;
    this.introFOVEnd = this.baseFOV;
    this.camera.fov = this.introFOVStart;
    this.camera.updateProjectionMatrix();

    // Refined chromatic burst
    this.introChromatic = 0.035;

    // Trigger after delay
    this.introStartTime = performance.now() + delay * 1000;
  }

  /**
   * Called every frame during intro. Drives per-mesh progress,
   * camera pull-back, and chromatic burst.
   */
  _updateIntro(time) {
    if (!this.introActive || time < this.introStartTime) return;

    const elapsed = (time - this.introStartTime) / 1000; // seconds
    const introDuration = 3.0;   // longer for cinematic reveal
    const staggerSpread = 1.0;   // wider spread = more dramatic cascade

    let allDone = true;

    this.meshes.forEach((mesh, i) => {
      // Per-mesh start time based on distance from center
      const meshDelay = this.introStaggerNorm[i] * staggerSpread;
      const meshElapsed = Math.max(0, elapsed - meshDelay);
      const meshDuration = introDuration - meshDelay * 0.3;
      const raw = Math.min(1, meshElapsed / Math.max(meshDuration, 0.5));

      // Eased progress: power-4 exponential out for silky deceleration
      const eased = 1 - Math.pow(1 - raw, 4);
      this.introProgress[i] = eased;

      if (raw < 1) allDone = false;

      // Scale: 0.6 → 1.0 — elegant, not dramatic
      mesh.userData.introScaleMultiplier = 0.6 + 0.4 * eased;

      // Opacity: smooth fade-in, slightly ahead of scale
      mesh.material.opacity = Math.min(1, eased * 1.5);

      // X + Y offset & rotation decay gracefully
      mesh.userData.introXOffset *= 0.93;
      mesh.userData.introYOffset *= 0.91;
      mesh.userData.introRotation *= 0.94;
    });

    // Camera pull-back: deep dolly from 2.8 → 5
    const cameraProgress = Math.min(1, elapsed / (introDuration + 1.2));
    const cameraEased = 1 - Math.pow(1 - cameraProgress, 3);
    this.camera.position.z =
      this.introCameraZStart +
      (this.introCameraZEnd - this.introCameraZStart) * cameraEased;

    // FOV breathes: 28 → 35 (counter-zoom / vertigo) for immersive depth
    this.camera.fov =
      this.introFOVStart +
      (this.introFOVEnd - this.introFOVStart) * cameraEased;
    this.camera.updateProjectionMatrix();

    // Chromatic: subtle sweep that fades gracefully
    this.introChromatic = 0.035 * Math.max(0, 1 - elapsed / (introDuration * 0.75));

    if (allDone) {
      // Finalize: set all meshes to fully visible, normal scale
      this.meshes.forEach((mesh) => {
        mesh.material.opacity = 1;
        mesh.userData.introScaleMultiplier = 1;
        mesh.userData.introXOffset = 0;
        mesh.userData.introYOffset = 0;
        mesh.userData.introRotation = 0;
      });
      this.camera.position.z = this.introCameraZEnd;
      this.camera.fov = this.baseFOV;
      this.camera.updateProjectionMatrix();
      this.introChromatic = 0;
      this.introActive = false;
    }
  }

  _applyDistortion(mesh, positionY, strength) {
    const positions = mesh.geometry.attributes.position;
    const original = mesh.userData.originalVertices;

    for (let i = 0; i < positions.count; i++) {
      const x = original[i * 3];
      const y = original[i * 3 + 1];
      const distance = Math.sqrt(x * x + (positionY + y) ** 2);
      const falloff = Math.max(0, 1 - distance / 2);
      const bend = Math.pow(Math.sin((falloff * Math.PI) / 2), 1.5);
      positions.setZ(i, bend * strength);
    }

    positions.needsUpdate = true;
  }

  _addDistortionBurst(amount) {
    this.distortionTarget = Math.min(1, this.distortionTarget + amount);
  }

  _bindEvents() {
    // In external-scroll mode, native page scroll drives the slider
    // — only keep raycaster for hover detection.
    if (!this.useExternalScroll) {
      window.addEventListener("touchstart", this._onTouchStart, {
        passive: false,
      });
      window.addEventListener("touchmove", this._onTouchMove, {
        passive: false,
      });
      window.addEventListener("touchend", this._onTouchEnd);
      window.addEventListener("mousedown", this._onMouseDown);
      window.addEventListener("mousemove", this._onMouseMove);
      window.addEventListener("mouseup", this._onMouseUp);
    }
    window.addEventListener("mousemove", this._onPointerMoveRay);
  }

  _bindProjectSelectorEvents() {
    if (!this.projectItems.length) return;

    this.projectItems.forEach((item) => {
      const handler = () => {
        const index = Number(item.dataset.projectIndex);
        if (Number.isNaN(index)) return;

        this._playProjectClickSound();
        this._scrollToIndex(index);
      };

      this.projectItemHandlers.set(item, handler);
      item.addEventListener("click", handler);
    });
  }

  _unbindEvents() {
    window.removeEventListener("touchstart", this._onTouchStart);
    window.removeEventListener("touchmove", this._onTouchMove);
    window.removeEventListener("touchend", this._onTouchEnd);
    window.removeEventListener("mousedown", this._onMouseDown);
    window.removeEventListener("mousemove", this._onMouseMove);
    window.removeEventListener("mousemove", this._onPointerMoveRay);
    window.removeEventListener("mouseup", this._onMouseUp);
    window.removeEventListener("resize", this._onResize);
    clearTimeout(this._scrollTimeout);

    this.projectItems.forEach((item) => {
      const handler = this.projectItemHandlers.get(item);
      if (handler) {
        item.removeEventListener("click", handler);
      }
    });
    this.projectItemHandlers.clear();
  }

  _onWheel(e) {
    // Lenis handles wheel smoothing — we just need drag/touch for direct input
    // This handler is intentionally minimal now; Lenis feeds into scrollTarget.
  }

  _onTouchStart(e) {
    this.touchStartY = this.touchLastY = e.touches[0].clientY;
    this.isScrolling = false;
    this.scrollMomentum = 0;
  }

  _onTouchMove(e) {
    e.preventDefault();
    const deltaY = e.touches[0].clientY - this.touchLastY;
    this.touchLastY = e.touches[0].clientY;
    this._addDistortionBurst(Math.abs(deltaY) * 0.02);
    this.chromaticTarget = Math.min(config.chromaticMax, Math.abs(deltaY) * 0.001);
    this.scrollTarget -= deltaY * config.touchSpeed;
    this.isScrolling = true;
  }

  _onTouchEnd() {
    const swipeVelocity = (this.touchLastY - this.touchStartY) * 0.005;
    if (Math.abs(swipeVelocity) > 0.5) {
      this.scrollMomentum = -swipeVelocity * config.touchMomentum;
      this._addDistortionBurst(Math.abs(swipeVelocity) * 0.45);
      this.isScrolling = true;
      setTimeout(() => (this.isScrolling = false), 800);
    }
  }

  _onMouseDown(e) {
    this.isDragging = true;
    this.dragStartY = e.clientY;
    this.dragDelta = 0;
    this.scrollMomentum = 0;
    if (this.canvas) this.canvas.style.cursor = "grabbing";
  }

  _onMouseMove(e) {
    if (!this.isDragging) return;
    const deltaY = e.clientY - this.dragStartY;
    this.dragStartY = e.clientY;
    this.dragDelta = deltaY;
    this._addDistortionBurst(Math.abs(deltaY) * 0.02);
    this.chromaticTarget = Math.min(config.chromaticMax, Math.abs(deltaY) * 0.001);
    this.scrollTarget -= deltaY * config.dragSpeed;
    this.isScrolling = true;
  }

  _onMouseUp() {
    if (!this.isDragging) return;
    this.isDragging = false;
    if (this.canvas) this.canvas.style.cursor = "grab";
    if (Math.abs(this.dragDelta) > 2) {
      this.scrollMomentum = -this.dragDelta * config.dragMomentum;
      this._addDistortionBurst(Math.abs(this.dragDelta) * 0.005);
      this.isScrolling = true;
      setTimeout(() => (this.isScrolling = false), 800);
    }
  }

  _onPointerMoveRay(e) {
    if (!this.canvas || !this.camera) return;
    const rect = this.canvas.getBoundingClientRect();
    this._mouseNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    this._mouseNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    this._raycaster.setFromCamera(this._mouseNDC, this.camera);
    const hits = this._raycaster.intersectObjects(this.meshes, false);
    this._hoveringMesh = hits.length > 0;
  }

  /** @returns {boolean} true when the pointer is over a slide image */
  isHoveringMesh() {
    return this._hoveringMesh;
  }

  /** @returns {number} index of the slide closest to viewport center */
  getActiveSlideIndex() {
    return this.activeSlideIndex;
  }

  /** Pause the slider's own Lenis (so native scroll can take over) */
  pauseLenis() {
    if (this.lenis) this.lenis.stop();
  }

  /** Resume the slider's own Lenis */
  resumeLenis() {
    if (this.lenis) this.lenis.start();
  }

  /** Register a callback fired every time the active slide changes */
  onSlideChange(cb) {
    this._onSlideChangeCb = cb;
  }

  /**
   * Set normalised scroll progress from an external controller (0 → 1).
   * Maps to the full slide range (first slide centred → last slide centred).
   */
  setScrollProgress(progress) {
    const range = this.slideOffsets[this.totalSlides - 1];
    this.scrollTarget = progress * range;
  }

  /** World-space distance from the first to last slide centre. */
  getScrollRange() {
    return this.slideOffsets[this.totalSlides - 1];
  }

  /**
   * Register a callback for when the project selector wants to jump
   * to a specific normalised progress (used in external-scroll mode so
   * the parent can scroll the page to the right pin position).
   */
  onScrollToRequest(cb) {
    this._onScrollToRequest = cb;
  }

  /**
   * Raycast and return the index of the slide mesh under the pointer.
   * Returns -1 if no mesh is hit.
   */
  getClickedSlideIndex(e) {
    if (!this.canvas || !this.camera) return -1;
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((e.clientX - rect.left) / rect.width) * 2 - 1,
      -((e.clientY - rect.top) / rect.height) * 2 + 1
    );
    this._raycaster.setFromCamera(ndc, this.camera);
    const hits = this._raycaster.intersectObjects(this.meshes, false);
    if (hits.length > 0) return hits[0].object.userData.index;
    return -1;
  }

  /**
   * Project a mesh's 3D bounding box to screen-space pixel coordinates.
   * Returns { top, left, width, height, imgSrc } or null.
   */
  getMeshScreenRect(meshIndex) {
    if (meshIndex < 0 || meshIndex >= this.meshes.length) return null;
    if (!this.camera || !this.canvas) return null;

    const mesh = this.meshes[meshIndex];
    const canvasRect = this.canvas.getBoundingClientRect();
    const w = canvasRect.width;
    const h = canvasRect.height;

    // Get the mesh's geometry bounding box in local space
    mesh.geometry.computeBoundingBox();
    const box = mesh.geometry.boundingBox.clone();

    // Apply mesh world transform
    const corners3D = [
      new THREE.Vector3(box.min.x, box.min.y, 0),
      new THREE.Vector3(box.max.x, box.min.y, 0),
      new THREE.Vector3(box.min.x, box.max.y, 0),
      new THREE.Vector3(box.max.x, box.max.y, 0),
    ];

    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;

    corners3D.forEach((corner) => {
      corner.applyMatrix4(mesh.matrixWorld);
      corner.project(this.camera);

      // NDC → pixel
      const px = (corner.x * 0.5 + 0.5) * w + canvasRect.left;
      const py = (-corner.y * 0.5 + 0.5) * h + canvasRect.top;

      if (px < minX) minX = px;
      if (py < minY) minY = py;
      if (px > maxX) maxX = px;
      if (py > maxY) maxY = py;
    });

    return {
      top: minY,
      left: minX,
      width: maxX - minX,
      height: maxY - minY,
      imgSrc: slides[meshIndex]?.img || null,
    };
  }

  _onResize() {
    if (!this.camera || !this.renderer) return;
    const w = window.innerWidth;
    const h = window.innerHeight;
    const dpr = this.renderer.getPixelRatio();

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);

    // Resize post-processing render target
    if (this.renderTarget) {
      this.renderTarget.setSize(w * dpr, h * dpr);
    }
    if (this.postMaterial) {
      this.postMaterial.uniforms.uResolution.value.set(w * dpr, h * dpr);
    }
  }

  _scrollToIndex(index) {
    if (!this.totalSlides) return;

    // In external-scroll mode, ask the parent controller to scroll the page
    if (this.useExternalScroll && this._onScrollToRequest) {
      const range = this.slideOffsets[this.totalSlides - 1];
      const progress = this.slideOffsets[index] / range;
      this._onScrollToRequest(progress);
      return;
    }

    const targetOffset = this.slideOffsets[index];
    const currentWrapped = wrap(this.scrollTarget, this.loopLength);
    let delta = targetOffset - currentWrapped;

    if (delta > this.halfLoop) delta -= this.loopLength;
    if (delta < -this.halfLoop) delta += this.loopLength;

    this.scrollTarget += delta;
    this.scrollMomentum = 0;
    this.isScrolling = true;
    clearTimeout(this._scrollTimeout);
    this._scrollTimeout = setTimeout(() => (this.isScrolling = false), 250);
  }

  _playProjectClickSound() {
    if (!this.clickAudio) return;

    this.clickAudio.currentTime = 0;
    this.clickAudio.play().catch(() => {});
  }

  _animate(time) {
    if (this.isDestroyed) return;
    this.animationId = requestAnimationFrame(this._animate);

    // Tick Lenis for smooth interpolation
    if (this.lenis) this.lenis.raf(time);

    const deltaTime = this.lastFrameTime
      ? (time - this.lastFrameTime) / 1000
      : 0.016;
    this.lastFrameTime = time;

    const previousScroll = this.scrollPosition;

    if (this.isScrolling) {
      this.scrollTarget += this.scrollMomentum;
      this.scrollMomentum *= config.momentumFriction;
      if (Math.abs(this.scrollMomentum) < config.momentumThreshold)
        this.scrollMomentum = 0;
    }

    const smoothingRate = this.useExternalScroll ? 0.12 : config.smoothing;
    this.scrollPosition +=
      (this.scrollTarget - this.scrollPosition) * smoothingRate;

    const frameDelta = this.scrollPosition - previousScroll;

    if (Math.abs(frameDelta) > 0.00001) {
      this.directionTarget = frameDelta > 0 ? 1 : -1;
    }
    this.scrollDirection +=
      (this.directionTarget - this.scrollDirection) * 0.08;

    const velocity = Math.abs(frameDelta) / deltaTime;

    this.velocityHistory.push(velocity);
    this.velocityHistory.shift();
    const averageVelocity =
      this.velocityHistory.reduce((a, b) => a + b) /
      this.velocityHistory.length;

    if (averageVelocity > this.velocityPeak)
      this.velocityPeak = averageVelocity;

    const isDecelerating =
      averageVelocity / (this.velocityPeak + 0.001) < 0.7 &&
      this.velocityPeak > 0.5;
    this.velocityPeak *= 0.99;

    if (velocity > 0.05)
      this.distortionTarget = Math.max(
        this.distortionTarget,
        Math.min(1, velocity * 0.1)
      );
    if (isDecelerating || averageVelocity < 0.2)
      this.distortionTarget *= isDecelerating ? 0.95 : 0.855;

    this.distortionAmount +=
      (this.distortionTarget - this.distortionAmount) *
      config.distortionSmoothing;

    // ── Chromatic aberration: smooth towards target, decay to 0 ──────
    if (averageVelocity < 0.1) {
      this.chromaticTarget *= 0.92; // decay when idle
    }
    this.chromaticAmount +=
      (this.chromaticTarget - this.chromaticAmount) * config.chromaticSmoothing;

    const signedDistortion = this.distortionAmount * this.scrollDirection;

    // ── Cinematic intro tick ─────────────────────────────────────────
    this._updateIntro(time);

    // Add intro chromatic burst on top of scroll-based chromatic
    const totalChromatic = this.chromaticAmount + this.introChromatic;

    let closestDistance = Infinity;
    let closestIndex = 0;

    this.meshes.forEach((mesh) => {
      const { offset } = mesh.userData;

      let y = -(offset - wrap(this.scrollPosition, this.loopLength));
      y = wrap(y + this.halfLoop, this.loopLength) - this.halfLoop;

      // ── Intro: scale + drift + rotation settle ────────────────────
      const introScale = mesh.userData.introScaleMultiplier ?? 1;
      const introX = mesh.userData.introXOffset ?? 0;
      const introY = mesh.userData.introYOffset ?? 0;
      const introRot = mesh.userData.introRotation ?? 0;

      mesh.position.y = y - introY;
      mesh.scale.x = mesh.userData.baseScaleX * introScale;
      mesh.scale.y = mesh.userData.baseScaleY * introScale;
      mesh.position.x = introX;
      mesh.rotation.z = introRot;

      if (Math.abs(y) < closestDistance) {
        closestDistance = Math.abs(y);
        closestIndex = mesh.userData.index;
      }

      if (Math.abs(y) < this.halfLoop + config.maxHeight) {
        this._applyDistortion(
          mesh,
          y,
          config.distortionStrength * signedDistortion
        );
      }
    });

    if (closestIndex !== this.activeSlideIndex) {
      this.activeSlideIndex = closestIndex;
      if (this.titleElement)
        this.titleElement.textContent = slides[this.activeSlideIndex].name;
      if (this.counterElement)
        this.counterElement.textContent = zeroPad(this.activeSlideIndex + 1);
      if (this.projectItems.length) {
        this.projectItems.forEach((item) => {
          const isActive =
            Number(item.dataset.projectIndex) === this.activeSlideIndex;
          item.classList.toggle("is-active", isActive);
        });
      }
      // Fire external callback
      if (this._onSlideChangeCb) {
        this._onSlideChangeCb(this.activeSlideIndex, this.totalSlides);
      }
    }

    // ── Render: scene → renderTarget → post-processing quad ──────────
    // Pass 1: render the 3D scene into an offscreen texture
    this.renderer.setRenderTarget(this.renderTarget);
    this.renderer.render(this.scene, this.camera);

    // Pass 2: draw fullscreen quad with chromatic aberration
    this.renderer.setRenderTarget(null);
    this.postMaterial.uniforms.uIntensity.value = totalChromatic;
    this.postMaterial.uniforms.uDirection.value = this.scrollDirection;
    this.renderer.render(this.postScene, this.postCamera);
  }

  destroy() {
    this.isDestroyed = true;

    if (this.animationId) {
      cancelAnimationFrame(this.animationId);
      this.animationId = null;
    }

    // Destroy Lenis
    if (this.lenis) {
      this.lenis.destroy();
      this.lenis = null;
    }

    this.clickAudio = null;
    this._onSlideChangeCb = null;
    this._onScrollToRequest = null;

    this._unbindEvents();
    window.removeEventListener("resize", this._onResize);
    clearTimeout(this._scrollTimeout);

    // Dispose post-processing
    if (this.renderTarget) {
      this.renderTarget.dispose();
      this.renderTarget = null;
    }
    if (this.postMaterial) {
      this.postMaterial.dispose();
      this.postMaterial = null;
    }
    this.postScene = null;
    this.postCamera = null;

    // Dispose Three.js resources
    this.meshes.forEach((mesh) => {
      mesh.geometry.dispose();
      if (mesh.material.map) mesh.material.map.dispose();
      mesh.material.dispose();
    });
    this.meshes = [];

    if (this.renderer) {
      this.renderer.dispose();
      this.renderer = null;
    }

    this.scene = null;
    this.camera = null;
    this.canvas = null;
  }
}
