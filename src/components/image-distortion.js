/**
 * Image Distortion Shader — Exact Layrid (tomoyaokada.com) implementation
 * Luma-based displacement with smoothstep mask blending.
 * Extracted directly from https://layrid.tomoyaokada.com/
 */
import * as THREE from "three";
import { gsap } from "../lib/index";

/* ─────────────────────────────────────────────
   GLSL — Exact Layrid vertex shader
   ───────────────────────────────────────────── */
const vertexShader = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4( position, 1.0 );
  }
`;

/* ─────────────────────────────────────────────
   GLSL — Exact Layrid fragment shader
   Luma-driven displacement + smoothstep mask
   ───────────────────────────────────────────── */
const fragmentShader = /* glsl */ `
  precision mediump float;

  uniform float u_progress;
  uniform sampler2D t_prev;
  uniform sampler2D t_next;
  uniform vec2 resolution;
  uniform vec2 imageResolution;
  varying vec2 vUv;

  float luma(vec3 c) {
    return dot(c, vec3(0.299, 0.587, 0.114));
  }

  void main() {
    // ---- uv correction (cover fit) ----
    vec2 ratio = vec2(
      min((resolution.x / resolution.y) / (imageResolution.x / imageResolution.y), 1.0),
      min((resolution.y / resolution.x) / (imageResolution.y / imageResolution.x), 1.0)
    );
    vec2 uv = vec2(
      vUv.x * ratio.x + (1.0 - ratio.x) * 0.5,
      vUv.y * ratio.y + (1.0 - ratio.y) * 0.5
    );

    // ---- interval calculation ----
    float p  = u_progress;
    float w  = smoothstep(0.0, 1.0, fract(p));

    // ---- sample both images for luma noise ----
    vec3 A = texture2D(t_prev, uv).rgb;   // from
    vec3 B = texture2D(t_next, uv).rgb;   // to

    float nA = luma(A);
    float nB = luma(B);

    // displacement amplitude — peaks at midpoint of transition
    float dispAmp = 0.792 * (1.0 - abs(2.0 * w - 1.0));

    // mix luma of A/B plus difference as noise source
    float nMix  = mix(nA, nB, w);
    float nDiff = abs(nB - nA);
    float offs  = (nMix - 0.5) + (nDiff - 0.5) * 0.035;

    // directional offset (nearly vertical with slight horizontal)
    vec2 dir = normalize(vec2(0.007, 0.707));
    vec2 dUv = dir * offs * dispAmp;

    // re-sample with displacement
    vec3 sampleA = texture2D(t_prev, uv + dUv).rgb;
    vec3 sampleB = texture2D(t_next, uv - dUv).rgb;

    // luma-based threshold mask for the reveal
    float softness  = 0.01;
    float threshold = w;
    float mask = smoothstep(threshold - softness, threshold + softness, nMix);

    // final blend
    vec3 color = mix(sampleB, sampleA, mask);

    gl_FragColor = vec4(color, 1.0);
  }
`;

/* ─────────────────────────────────────────────
   IMAGE DISTORTION CLASS
   Replicates the Layrid Stage + WebGL setup
   ───────────────────────────────────────────── */
export class ImageDistortion {
  /**
   * @param {HTMLElement} container — DOM element to render into
   * @param {string[]} imageSrcs  — array of image URLs
   */
  constructor(container, imageSrcs) {
    this.container = container;
    this.imageSrcs = imageSrcs;
    this.currentIndex = 0;
    this.isAnimating = false;
    this.textures = [];
    this._raf = null;
    this._disposed = false;
    this._dirty = true;

    this._init();
  }

  async _init() {
    const { container } = this;

    // ── Renderer ──
    this.renderer = new THREE.WebGLRenderer({
      antialias: false,
      alpha: true,
      powerPreference: 'high-performance',
    });
    this.renderer.setClearColor(0x000000, 0);
    this.renderer.setSize(container.offsetWidth, container.offsetHeight);
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
    container.appendChild(this.renderer.domElement);

    this.renderer.domElement.style.cssText =
      "position:absolute;inset:0;width:100%;height:100%;pointer-events:none;";

    // ── Scene ──
    this.scene = new THREE.Scene();

    // ── Camera (exact Layrid params: PerspectiveCamera, z=0.2) ──
    this.camera = new THREE.PerspectiveCamera(
      60,
      container.offsetWidth / container.offsetHeight,
      0.1,
      10000
    );
    this.camera.position.set(0, 0, 0.2);
    this.camera.lookAt(new THREE.Vector3(0, 0, 0));
    this.camera.updateProjectionMatrix();

    // ── Load textures ──
    const loader = new THREE.TextureLoader();
    const loadTex = (src) =>
      new Promise((resolve, reject) => {
        loader.load(
          src,
          (tex) => {
            tex.minFilter = THREE.LinearFilter;
            tex.magFilter = THREE.LinearFilter;
            tex.generateMipmaps = false;
            resolve(tex);
          },
          undefined,
          reject
        );
      });

    this.textures = await Promise.all(this.imageSrcs.map(loadTex));

    // ── Uniforms (exact Layrid uniforms) ──
    const w = container.offsetWidth;
    const h = container.offsetHeight;
    const imgW = this.textures[0].image.width;
    const imgH = this.textures[0].image.height;

    this.uniforms = {
      t_prev: { value: this.textures[0] },
      t_next: { value: this.textures[1] || this.textures[0] },
      resolution: { value: new THREE.Vector2(w, h) },
      imageResolution: { value: new THREE.Vector2(imgW, imgH) },
      u_progress: { value: 0 },
    };

    // ── Fullscreen quad (PlaneGeometry 2×2, same as Layrid) ──
    const geo = new THREE.PlaneGeometry(2, 2);
    const mat = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: this.uniforms,
    });
    this.mesh = new THREE.Mesh(geo, mat);
    this.scene.add(this.mesh);

    // ── Resize handling ──
    this._resizeObserver = new ResizeObserver(() => this._onResize());
    this._resizeObserver.observe(container);

    // ── Render loop ──
    this._render();
  }

  _onResize() {
    if (this._disposed) return;
    const w = this.container.offsetWidth;
    const h = this.container.offsetHeight;
    this.renderer.setSize(w, h);

    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();

    if (this.uniforms) {
      this.uniforms.resolution.value.set(w, h);
    }
    this._dirty = true;
  }

  _render() {
    if (this._disposed) return;
    this._raf = requestAnimationFrame(() => this._render());
    if (!this.isAnimating && !this._dirty) return;
    this.renderer.render(this.scene, this.camera);
    this._dirty = false;
  }

  /**
   * Transition to a specific image index.
   * Uses the exact Layrid animation: gsap power4.out, 1.4s duration,
   * animating u_progress from 0 → 1 between current and next texture.
   */
  goTo(toIndex) {
    if (this.isAnimating || this.textures.length < 2) return Promise.resolve();
    if (toIndex === this.currentIndex) return Promise.resolve();

    this.isAnimating = true;

    // Set the prev/next textures
    this.uniforms.t_prev.value = this.textures[this.currentIndex];
    this.uniforms.t_next.value = this.textures[toIndex];
    this.uniforms.u_progress.value = 0;

    return new Promise((resolve) => {
      gsap.to(this.uniforms.u_progress, {
        value: 1,
        overwrite: "auto",
        ease: "power4.out",
        duration: 1.4,
        onUpdate: () => { this._dirty = true; },
        onComplete: () => {
          this.currentIndex = toIndex;
          // After transition, set prev to the new image so it stays displayed
          this.uniforms.t_prev.value = this.textures[toIndex];
          this.uniforms.u_progress.value = 0;
          this.isAnimating = false;
          resolve();
        },
      });
    });
  }

  /** Go to next image (wraps around) */
  next() {
    const idx = (this.currentIndex + 1) % this.textures.length;
    return this.goTo(idx);
  }

  /** Go to previous image (wraps around) */
  prev() {
    const idx =
      (this.currentIndex - 1 + this.textures.length) % this.textures.length;
    return this.goTo(idx);
  }

  /** Current image index */
  get index() {
    return this.currentIndex;
  }

  /** Total number of images */
  get total() {
    return this.textures.length;
  }

  /** Clean up everything */
  dispose() {
    this._disposed = true;
    if (this._raf) cancelAnimationFrame(this._raf);
    if (this._resizeObserver) this._resizeObserver.disconnect();
    this.textures.forEach((t) => t.dispose());
    if (this.mesh) {
      this.mesh.geometry.dispose();
      this.mesh.material.dispose();
    }
    if (this.renderer) {
      this.renderer.dispose();
      if (this.renderer.domElement.parentElement) {
        this.renderer.domElement.parentElement.removeChild(
          this.renderer.domElement
        );
      }
    }
    this.scene = null;
    this.camera = null;
  }
}
