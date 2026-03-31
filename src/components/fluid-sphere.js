/**
 * Fluid Sphere Shader Background
 * Ported from ning-h.com — Three.js sphere with procedural noise
 * + DotScreen grain post-processing.
 */
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { ShaderPass } from "three/examples/jsm/postprocessing/ShaderPass.js";

/* ── DotScreen Shader (grain overlay) ───────────── */
const DotScreenShader = {
  name: "DotScreenShader",
  uniforms: {
    tDiffuse: { value: null },
    tSize: { value: new THREE.Vector2(256, 256) },
    center: { value: new THREE.Vector2(0.5, 0.5) },
    angle: { value: 1.57 },
    scale: { value: 1.0 },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform vec2 center;
    uniform float angle;
    uniform float scale;
    uniform vec2 tSize;
    uniform sampler2D tDiffuse;
    varying vec2 vUv;

    float random(vec2 p) {
      vec2 k1 = vec2(23.14069263277926, 2.665144142690225);
      return fract(cos(dot(p, k1)) * 12345.6789);
    }

    void main() {
      vec4 color = texture2D(tDiffuse, vUv);
      vec2 uvrandom = vUv;
      uvrandom.y *= random(vec2(uvrandom.y, 0.4));
      color.rgb += random(uvrandom) * 0.08;
      gl_FragColor = color;
    }
  `,
};

/* ── Sphere material shaders ────────────────────── */
const sphereVertex = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vPosition;
  void main() {
    vUv = uv;
    vPosition = position;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const sphereFragment = /* glsl */ `
  uniform float uTime;
  varying vec2 vUv;
  varying vec3 vPosition;

  float mod289(float x) { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 mod289(vec4 x)   { return x - floor(x * (1.0 / 289.0)) * 289.0; }
  vec4 perm(vec4 x)     { return mod289(((x * 34.0) + 1.0) * x); }

  float noise(vec3 p) {
    vec3 a = floor(p);
    vec3 d = p - a;
    d = d * d * (3.0 - 2.0 * d);

    vec4 b = a.xxyy + vec4(0.0, 1.0, 0.0, 1.0);
    vec4 k1 = perm(b.xyxy);
    vec4 k2 = perm(k1.xyxy + b.zzww);

    vec4 c = k2 + a.zzzz;
    vec4 k3 = perm(c);
    vec4 k4 = perm(c + 1.0);

    vec4 o1 = fract(k3 * (1.0 / 41.0));
    vec4 o2 = fract(k4 * (1.0 / 41.0));

    vec4 o3 = o2 * d.z + o1 * (1.0 - d.z);
    vec2 o4 = o3.yw * d.x + o3.xz * (1.0 - d.x);

    return o4.y * d.y + o4.x * (1.0 - d.y);
  }

  float lines(vec2 uv, float offset) {
    return smoothstep(0., 0.9 + offset * 0.5, abs(0.5 * (sin(uv.x * 20.) + offset * 2.)));
  }

  mat2 rotate2d(float angle) {
    return mat2(cos(angle), -sin(angle), sin(angle), cos(angle));
  }

  void main() {
    float n = noise(vPosition + uTime * 1.5);

    vec3 baseSecond = vec3(200.0/255.0, 197.0/255.0, 192.0/255.0);
    vec3 baseFirst  = vec3(62.0/255.0,  74.0/255.0,  112.0/255.0);
    vec3 accent     = vec3(0.0/255.0,   0.0/255.0,   0.0/255.0);

    vec2 baseUV = rotate2d(n) * vPosition.xy * 0.15;
    float basePattern   = lines(baseUV, 0.2);
    float secondPattern = lines(baseUV, 0.3);

    vec3 baseColor       = mix(baseSecond, baseFirst, basePattern);
    vec3 secondBaseColor = mix(baseColor, accent, secondPattern);

    gl_FragColor = vec4(secondBaseColor, 1.0);
  }
`;

/* ── Public API ─────────────────────────────────── */
let _state = null;

/**
 * Mount the fluid sphere into a container element.
 * The container must have explicit dimensions (width/height).
 */
export function initFluidSphere(container) {
  if (_state) destroyFluidSphere();
  if (!container) return;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(
    70,
    container.offsetWidth / container.offsetHeight,
    0.001,
    1000
  );
  camera.position.set(0, 0, 1);

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(container.offsetWidth, container.offsetHeight);
  renderer.setClearColor(0xeeeeee, 1);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  container.appendChild(renderer.domElement);

  /* Style the canvas to fill the container */
  const cvs = renderer.domElement;
  cvs.style.position = "absolute";
  cvs.style.inset = "0";
  cvs.style.width = "100%";
  cvs.style.height = "100%";

  const uniforms = {
    uTime: { value: 0.0 },
    resolution: { value: new THREE.Vector4() },
  };

  const material = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms,
    vertexShader: sphereVertex,
    fragmentShader: sphereFragment,
  });

  const geometry = new THREE.SphereGeometry(1.5, 32, 32);
  const sphere = new THREE.Mesh(geometry, material);
  sphere.rotation.y = -0.8;
  scene.add(sphere);

  /* Post-processing */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const grainPass = new ShaderPass(DotScreenShader);
  grainPass.uniforms["scale"].value = 4;
  composer.addPass(grainPass);

  /* Mouse interaction */
  let targetRotation = -0.8;
  let currentRotation = -0.8;
  const rotationSpeed = 0.05;
  const maxRotation = 0.4;

  function onMouseMove(e) {
    const mouseX = (e.clientX / window.innerWidth) * 2 - 1;
    targetRotation = -0.8 + mouseX * maxRotation;
  }

  function onResize() {
    const w = container.offsetWidth;
    const h = container.offsetHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
    composer.setSize(w, h);
    uniforms.resolution.value.set(w, h, window.devicePixelRatio, 0);
  }

  window.addEventListener("mousemove", onMouseMove);
  window.addEventListener("resize", onResize);
  onResize();

  /* Render loop */
  let rafId;
  function tick() {
    rafId = requestAnimationFrame(tick);
    currentRotation += (targetRotation - currentRotation) * rotationSpeed;
    sphere.rotation.y = currentRotation;
    uniforms.uTime.value += 0.01;
    composer.render();
  }
  tick();

  _state = { renderer, composer, scene, camera, sphere, material, geometry, rafId, onMouseMove, onResize, container };
}

/**
 * Tear down the fluid sphere, free GPU resources.
 */
export function destroyFluidSphere() {
  if (!_state) return;
  const { renderer, composer, scene, material, geometry, rafId, onMouseMove, onResize, container } = _state;

  cancelAnimationFrame(rafId);
  window.removeEventListener("mousemove", onMouseMove);
  window.removeEventListener("resize", onResize);

  /* Dispose Three.js resources */
  geometry.dispose();
  material.dispose();
  composer.passes.forEach((p) => {
    if (p.fsQuad) p.fsQuad.dispose();
  });
  renderer.dispose();

  if (renderer.domElement && renderer.domElement.parentNode) {
    renderer.domElement.parentNode.removeChild(renderer.domElement);
  }

  _state = null;
}
