/**
 * Archive Gallery — WebGL image carousel
 * ─────────────────────────────────────────────────
 * Faithful port of corentinbernadou.com's Fa + $a classes.
 *
 * Architecture:
 *   1) A <canvas> is appended (position: fixed, fills viewport, pointer-events: none)
 *   2) For each project row, a DOM <figure> is created inside a centered flex-col
 *      overlay (.arc__gallery-inner) — these are INVISIBLE (opacity:0) and only
 *      provide layout bounds via getBoundingClientRect().
 *   3) A Three.js PlaneGeometry(1,1,10,10) mesh per figure mirrors its position.
 *   4) The vertex shader applies cosh() hyperbolic Z-distortion based on scroll
 *      velocity → the mesh bends/twists smoothly during transitions.
 *   5) Virtual scroll: lerp 0.075, scrollToItem gsap 1s expo-out.
 *   6) Active uAlpha=1, inactive 0.85, leave 0.
 *
 * All values extracted from the actual minified source.
 */

import * as THREE from "three";
import { gsap } from "../lib/index";

/* ═══════════════════════════════════════════════
   SHADERS — exact from corentinbernadou Ga + za
   ═══════════════════════════════════════════════ */

const vertexShader = /* glsl */ `
precision highp float;

uniform vec2 uViewportSizes;
uniform float uVelocity;

varying vec2 vUv;

void main() {
  vUv = uv;
  vec3 pos = position;
  vec4 screenPos = modelViewMatrix * vec4(pos, 1.0);

  float dist = length(screenPos.xy);
  float hyperDist = cosh(dist * 0.45) * 0.45;
  float clampedVelocity = abs(uVelocity) / (1.0 + abs(uVelocity) * 0.03);
  float velocityFactor = clampedVelocity * 0.03;
  pos.z += hyperDist * velocityFactor;

  gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
}
`;

const fragmentShader = /* glsl */ `
precision highp float;

varying vec2 vUv;

uniform sampler2D tMap;
uniform float uVelocity;
uniform float uAlpha;

void main() {
  vec2 uv = vUv;
  vec4 color = texture2D(tMap, uv);
  color.a = uAlpha;
  gl_FragColor = color;
}
`;

/* ═══════════════════════════════════════════════
   UTILITIES — exact from source
   ═══════════════════════════════════════════════ */
const lerp = (a, b, t) => a * (1 - t) + b * t;
const expoOut = (t) => (t === 1 ? 1 : 1 - Math.pow(2, -10 * t));

/* ═══════════════════════════════════════════════
   ArchiveMedia — port of $a class
   One textured plane mesh per project.
   ═══════════════════════════════════════════════ */
class ArchiveMedia {
  constructor({ geometry, index, item, renderer, scene, screen, texture, viewport }) {
    this.geometry = geometry;
    this.index = index;
    this.item = item; // DOM figure for layout bounds
    this.renderer = renderer;
    this.scene = scene;
    this.screen = screen;
    this.texture = texture;
    this.viewport = viewport;
    this.smoothedVelocity = 0;
    this.isActive = false;

    this._createMaterial();
    this._createMesh();
    this.onResize();
  }

  _createMaterial() {
    if (this.texture) this.texture.needsUpdate = true;
    this.material = new THREE.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: {
        tMap: { value: this.texture },
        uAlpha: { value: 0 },
        uVelocity: { value: 0 },
        uViewportSizes: {
          value: new THREE.Vector2(this.viewport.width, this.viewport.height),
        },
      },
      transparent: true,
    });
  }

  _createMesh() {
    this.mesh = new THREE.Mesh(this.geometry, this.material);
    this.scene.add(this.mesh);
  }

  /* Layout — reads DOM figure rect, sets mesh scale + position */
  onResize({ screen, viewport, isResize = false } = {}) {
    if (screen) this.screen = screen;
    if (viewport) this.viewport = viewport;
    this._createBounds(isResize);
  }

  _createBounds(isResize = false) {
    const { top, left, width, height } = this.item.getBoundingClientRect();

    if (this.initialBounds === undefined || isResize) {
      this.initialBounds = { top, left, width, height };
    }

    this.bounds = {
      top: this.initialBounds.top,
      left: this.initialBounds.left,
      width,
      height,
    };

    this._updateScale();
    this._updateX();
    this._updateY();
  }

  _updateScale() {
    this._h = this.bounds.height / window.innerHeight;
    this._w = this.bounds.width / window.innerWidth;
    this.mesh.scale.x = this.viewport.width * this._w;
    this.mesh.scale.y = this.viewport.height * this._h;
  }

  _updateX(offset = 0) {
    const x = (this.bounds.left + offset) / window.innerWidth;
    this.mesh.position.x =
      -this.viewport.width / 2 + this.mesh.scale.x / 2 + x * this.viewport.width;
  }

  _updateY(scrollCurrent = 0) {
    const y = (this.bounds.top - scrollCurrent) / window.innerHeight;
    this.mesh.position.y =
      this.viewport.height / 2 - this.mesh.scale.y / 2 - y * this.viewport.height;
  }

  /* Called every frame from ArchiveGallery.update() */
  update(scroll) {
    if (!scroll) return;
    this._updateY(scroll.current);

    // Smooth velocity per-item: Gr(smoothed, raw, 0.1)
    this.smoothedVelocity = lerp(this.smoothedVelocity, scroll.velocity, 0.1);
    this.material.uniforms.uVelocity.value = this.smoothedVelocity;
  }

  setActive(active) {
    this.isActive = active;
  }

  show() {
    /* no-op in original — alpha animated via setActiveMedia */
  }

  hide(delay = 0) {
    gsap.to(this.material.uniforms.uAlpha, {
      value: 0,
      duration: 0.5,
      ease: "power3.out",
      delay,
    });
  }

  destroy() {
    if (this.material) this.material.dispose();
    this.texture = null;
  }
}

/* ═══════════════════════════════════════════════
   ArchiveGallery — port of Fa class
   Manages the Three.js scene, camera, renderer,
   all media meshes, and the virtual scroll.
   ═══════════════════════════════════════════════ */
export class ArchiveGallery {
  constructor({ container, rows, previewItems }) {
    this.container = container;
    this.rows = rows;
    this.previewItems = previewItems; // DOM <figure> elements for layout

    this.scroll = { current: 0, target: 0, velocity: 0, ease: 0.075 };
    this.currentIndex = 0;
    this.medias = [];

    this._createRenderer();
    this._createCamera();
    this._createScene();
    this._createGeometry();
    this._computeViewport();
    this._loadTextures();
  }

  /* ── Three.js setup ── */

  _createRenderer() {
    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.setSize(window.innerWidth, window.innerHeight);

    this.canvas = this.renderer.domElement;
    this.canvas.classList.add("arc__webgl-canvas");
    this.container.appendChild(this.canvas);

    this.gl = this.renderer.getContext();
  }

  _createCamera() {
    this.camera = new THREE.PerspectiveCamera(
      45,
      window.innerWidth / window.innerHeight,
      0.1,
      1000
    );
    this.camera.position.z = 20;
  }

  _createScene() {
    this.scene = new THREE.Scene();
    this.group = new THREE.Group();
    this.scene.add(this.group);
  }

  _createGeometry() {
    // PlaneGeometry(1, 1, 10, 10) — 10×10 subdivisions for smooth vertex warp
    this.geometry = new THREE.PlaneGeometry(1, 1, 10, 10);
  }

  _computeViewport() {
    const fov = this.camera.fov * (Math.PI / 180);
    const height = 2 * Math.tan(fov / 2) * this.camera.position.z;
    const width = height * this.camera.aspect;
    this.screen = { width: window.innerWidth, height: window.innerHeight };
    this.viewport = { width, height };
  }

  /* ── Texture loading — one texture per preview item ── */

  _loadTextures() {
    const loader = new THREE.TextureLoader();
    let loaded = 0;
    const total = this.previewItems.length;

    this.previewItems.forEach((item, i) => {
      const src = item.dataset.src;
      if (!src) return;

      loader.load(
        src,
        (texture) => {
          texture.needsUpdate = true;
          this._createMedia(i, item, texture);
          loaded++;
        },
        undefined,
        () => {
          // Error — create media without texture
          this._createMedia(i, item, null);
          loaded++;
        }
      );
    });
  }

  _createMedia(index, item, texture) {
    const media = new ArchiveMedia({
      geometry: this.geometry,
      index,
      item,
      renderer: this.renderer,
      scene: this.group,
      screen: this.screen,
      texture,
      viewport: this.viewport,
    });
    this.medias[index] = media;
  }

  /* ── Public API — called from archive.js ── */

  /**
   * setActiveMedia — Fa.setActiveMedia()
   * Active: uAlpha=0.65 (semi-transparent so list stays navigable)
   * Others: uAlpha=0.45
   */
  setActiveMedia(idx) {
    this.medias.forEach((media, i) => {
      if (!media) return;
      const isActive = i === idx;
      media.setActive(isActive);
      gsap.to(media.material.uniforms.uAlpha, {
        value: isActive ? 0.65 : 0.45,
        duration: 0.6,
        ease: "expo.out",
        overwrite: true,
      });
    });
    this.currentIndex = idx;
  }

  /**
   * scrollToItem — Fa.scrollToItem()
   * Tweens scroll.target over 1s with expo-out.
   * The onUpdate hack feeds artificial velocity so the vertex shader
   * distortion fires during the animated scroll.
   */
  scrollToItem(idx) {
    const media = this.medias[idx];
    if (!media || !media.initialBounds) return;

    const viewH = window.innerHeight;
    const top = media.initialBounds.top;
    const h = media.initialBounds.height;
    const target = top + h / 2 - viewH / 2;

    gsap.to(this.scroll, {
      target,
      duration: 1,
      ease: expoOut,
      overwrite: true,
      onUpdate: () => {
        // Artificial velocity so distortion fires during tween
        this.scroll.velocity = (this.scroll.target - this.scroll.current) * 0.1;
      },
    });

    this.setActiveMedia(idx);
  }

  /**
   * onMouseEnter — first enter jumps instantly, subsequent smooth-scrolls
   */
  onMouseEnter(idx) {
    if (this._isFirstShow) {
      this.scrollToItem(idx);
    } else {
      // First show — jump instantly
      this._isFirstShow = true;

      const media = this.medias[idx];
      if (!media || !media.initialBounds) return;

      const viewH = window.innerHeight;
      const t = media.initialBounds.top + media.initialBounds.height / 2 - viewH / 2;
      this.scroll.current = t;
      this.scroll.target = t;
      this.scroll.velocity = 0;

      // Reset all smoothed velocities
      this.medias.forEach((m) => {
        if (m) m.smoothedVelocity = 0;
      });

      this.setActiveMedia(idx);
    }
  }

  /**
   * onMouseLeave — Fa.onMouseLeave()
   * All items: uAlpha → 0, 0.4s, expo-out
   */
  onMouseLeave() {
    this._isFirstShow = false;
    this.medias.forEach((media) => {
      if (!media) return;
      media.setActive(false);
      gsap.to(media.material.uniforms.uAlpha, {
        value: 0,
        duration: 0.4,
        ease: expoOut,
        overwrite: true,
      });
    });
  }

  /**
   * update — Fa.update()
   * Called every RAF frame. Lerps scroll, updates all medias.
   */
  update() {
    const prev = this.scroll.current;
    this.scroll.current +=
      (this.scroll.target - this.scroll.current) * this.scroll.ease;
    this.scroll.velocity = this.scroll.current - prev;

    // Update each media mesh position + velocity
    this.medias.forEach((media) => {
      if (media) media.update(this.scroll);
    });

    // Render
    this.renderer.render(this.scene, this.camera);
  }

  /**
   * onResize — recalculate viewport, resize renderer, update all medias
   */
  onResize() {
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this._computeViewport();

    this.scroll.current = 0;
    this.scroll.target = 0;
    this.scroll.velocity = 0;

    this.medias.forEach((media) => {
      if (media) {
        media.onResize({
          screen: this.screen,
          viewport: this.viewport,
          isResize: true,
        });
      }
    });
  }

  /**
   * destroy — cleanup everything
   */
  destroy() {
    gsap.killTweensOf(this.scroll);
    this.medias.forEach((media) => {
      if (!media) return;
      gsap.killTweensOf(media.material.uniforms.uAlpha);
      this.group.remove(media.mesh);
      media.destroy();
    });
    this.medias = [];
    this.scene.remove(this.group);
    this.geometry?.dispose();

    if (this.canvas && this.canvas.parentNode) {
      this.canvas.parentNode.removeChild(this.canvas);
    }
    if (this.renderer) {
      this.renderer.dispose();
      this.renderer.forceContextLoss();
      this.renderer = null;
    }
    this.scene = null;
    this.camera = null;
  }
}
