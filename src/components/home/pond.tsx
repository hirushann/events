"use client";

// The home page's night pond (three.js): lotus blossoms and clay oil lamps afloat on dark water, their flames
// streaking across the ripples. Loaded on demand (see PondCanvas in pond-canvas.tsx) so three.js stays out of the
// first load. Everything is procedural: no textures or models to download. The section's CSS gradient shows until
// the first frame, and stays if WebGL is missing or the context is lost.
import { useEffect, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

const MAX_LAMPS = 8;

// [x, z, scale]: where things float. The left of the hero holds the headline, so the nearer water there is kept clear.
const BLOOMS: [number, number, number][] = [
  [2.3, 1.9, 1],
  [-0.2, 2.7, 0.8],
  [4.5, 0.2, 1],
  [0.9, -0.6, 0.95],
  [-3.6, -2.2, 1],
  [2.9, -3.4, 1.05],
  [-1.2, -5.5, 1],
  [6.2, -5, 1.1],
  [-6.5, -7.5, 1.1],
  [1.2, -9.5, 1.1],
  [-5.2, -3.4, 0.95],
];
const LAMPS: [number, number, number][] = [
  [0.6, 1.5, 1],
  [3.6, 1.3, 1],
  [-2.2, 0.4, 1],
  [1.9, -1.9, 1],
  [-0.4, -3.2, 1],
  [4.9, -2.6, 1],
  [-4.6, -5, 1],
  [0.4, -7, 1],
];
const PADS: [number, number, number][] = [
  [1.5, 2.4, 0.7],
  [3.2, 2.2, 0.5],
  [-0.9, 3, 0.5],
  [3.5, 0.2, 0.8],
  [5.2, 1.2, 0.6],
  [0.1, -1.1, 0.7],
  [-3, -1.5, 0.85],
  [-4.4, -2.7, 0.6],
  [2.2, -3.9, 0.8],
  [3.7, -2.9, 0.6],
  [-1.9, -5, 0.8],
  [5.4, -5.4, 0.9],
  [-5.8, -7, 0.9],
  [-5.9, -2.8, 0.6],
];

/** One blossom: four rings of petals, flat at the rim and upright at the heart, tinted ivory to pink. */
function bloomGeometry() {
  const rings = [
    { n: 9, length: 0.64, width: 0.3, tilt: 0.3 },
    { n: 8, length: 0.56, width: 0.27, tilt: 0.72 },
    { n: 6, length: 0.46, width: 0.22, tilt: 1.12 },
    { n: 4, length: 0.34, width: 0.17, tilt: 1.4 },
  ];
  const base = new THREE.Color("#fff3dc");
  const mid = new THREE.Color("#f9d9dc");
  const tip = new THREE.Color("#ec7fa3");
  const tint = new THREE.Color();
  const petals: THREE.BufferGeometry[] = [];
  rings.forEach((ring, r) => {
    for (let i = 0; i < ring.n; i++) {
      const g = new THREE.PlaneGeometry(1, 1, 6, 10);
      const pos = g.attributes.position;
      const colors = new Float32Array(pos.count * 3);
      for (let k = 0; k < pos.count; k++) {
        const u = pos.getX(k);
        const v = pos.getY(k) + 0.5;
        const swell = Math.sin(Math.PI * Math.pow(v, 0.8));
        // Along +Z from the heart; cupped across its width, the tip curling up.
        pos.setXYZ(k, u * ring.width * swell, 0.28 * v * v * ring.length + (2 * u) ** 2 * ring.width * 0.4 * swell, v * ring.length);
        if (v < 0.5) tint.lerpColors(base, mid, v * 2);
        else tint.lerpColors(mid, tip, (v - 0.5) * 2);
        colors.set([tint.r, tint.g, tint.b], k * 3);
      }
      g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
      g.rotateX(-ring.tilt);
      g.rotateY((i / ring.n) * Math.PI * 2 + r * 0.4);
      petals.push(g);
    }
  });
  const merged = mergeGeometries(petals)!;
  petals.forEach((g) => g.dispose());
  merged.computeVertexNormals();
  return merged;
}

/** A soft sprite drawn once: a round glow, or a flame when `tall`. */
function glowTexture(tall: boolean) {
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = tall ? 128 : 64;
  const pen = c.getContext("2d")!;
  if (tall) {
    pen.translate(32, 84);
    pen.scale(1, 2.4);
    pen.translate(-32, -32);
  }
  const fade = pen.createRadialGradient(32, tall ? 36 : 32, 0, 32, 32, tall ? 26 : 32);
  if (tall) {
    fade.addColorStop(0, "#fffdf0");
    fade.addColorStop(0.35, "#ffd98a");
    fade.addColorStop(0.7, "#ff9a3c66");
    fade.addColorStop(1, "#ff7a1800");
  } else {
    fade.addColorStop(0, "#ffffff");
    fade.addColorStop(0.4, "#ffffff55");
    fade.addColorStop(1, "#ffffff00");
  }
  pen.fillStyle = fade;
  pen.fillRect(0, 0, 64, 64);
  return new THREE.CanvasTexture(c);
}

const WATER_VERT = /* glsl */ `
  varying vec3 vWorld;
  void main() {
    vec4 world = modelMatrix * vec4(position, 1.0);
    vWorld = world.xyz;
    gl_Position = projectionMatrix * viewMatrix * world;
  }
`;

// Dark water that lightens to the horizon. Each lamp lays a halo and a wavering streak towards the viewer.
const WATER_FRAG = /* glsl */ `
  uniform float uTime;
  uniform vec3 uDeep;
  uniform vec3 uHorizon;
  uniform vec3 uWarm;
  uniform vec3 uCam;
  uniform vec3 uLamps[${MAX_LAMPS}];
  varying vec3 vWorld;
  void main() {
    vec2 p = vWorld.xz;
    float far = smoothstep(3.0, 34.0, distance(p, uCam.xz));
    vec3 col = mix(uDeep, uHorizon, far * far);
    float ripple = sin(p.x * 2.3 + uTime * 0.5) * sin(p.y * 6.1 - uTime * 0.7) + 0.5 * sin(p.x * 5.3 - uTime * 0.9 + p.y * 9.7);
    col += uHorizon * 0.3 * smoothstep(0.75, 1.3, ripple) * (1.0 - far);
    for (int i = 0; i < ${MAX_LAMPS}; i++) {
      vec2 d = p - uLamps[i].xy;
      vec2 view = normalize(uCam.xz - uLamps[i].xy);
      float along = dot(d, view);
      float across = dot(d, vec2(-view.y, view.x)) + 0.05 * sin(along * 8.0 - uTime * 1.8 + float(i) * 2.0) * (0.4 + along * 0.35);
      float streak = exp(-across * across * 26.0) * exp(-max(along, 0.0) * 0.75) * smoothstep(-0.25, 0.3, along);
      streak *= 0.55 + 0.45 * sin(along * 13.0 - uTime * 2.6 + ripple * 2.0);
      col += uWarm * uLamps[i].z * (streak * 0.5 + exp(-dot(d, d) * 2.2) * 0.3);
    }
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

const SKY_FRAG = /* glsl */ `
  uniform vec3 uHorizon;
  uniform vec3 uTop;
  uniform vec3 uWarm;
  varying vec2 vUv;
  void main() {
    vec3 col = mix(uHorizon, uTop, smoothstep(0.0, 0.4, vUv.y));
    col += uWarm * 0.025 * exp(-pow(distance(vUv * vec2(3.0, 1.0), vec2(1.74, 0.0)), 2.0) * 9.0);
    gl_FragColor = vec4(col, 1.0);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }
`;

export default function Pond({ className }: { className?: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const el = canvas.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true });
    } catch {
      return; // no WebGL: the CSS gradient behind stays
    }
    const small = innerWidth < 768;
    // Phones: a 3x canvas the height of the hero costs a lot of memory for little gain.
    renderer.setPixelRatio(Math.min(devicePixelRatio, small ? 1.5 : 2));
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.15;

    const deep = new THREE.Color("#04130f");
    const horizon = new THREE.Color("#1a4a3c");
    const warm = new THREE.Color("#f2a33c");
    const scene = new THREE.Scene();
    scene.fog = new THREE.Fog(horizon, 9, 30);
    const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 120);

    const sky = new THREE.Mesh(
      new THREE.PlaneGeometry(260, 70),
      new THREE.ShaderMaterial({
        uniforms: { uHorizon: { value: horizon }, uTop: { value: new THREE.Color("#030d0a") }, uWarm: { value: warm } },
        vertexShader: "varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
        fragmentShader: SKY_FRAG,
        depthWrite: false,
      }),
    );
    sky.position.set(0, 35, -70);
    scene.add(sky);

    const lampUniform = Array.from({ length: MAX_LAMPS }, () => new THREE.Vector3(0, 0, 0));
    const waterUniforms = {
      uTime: { value: 0 },
      uDeep: { value: deep },
      uHorizon: { value: horizon },
      uWarm: { value: warm },
      uCam: { value: camera.position },
      uLamps: { value: lampUniform },
    };
    const water = new THREE.Mesh(new THREE.PlaneGeometry(300, 160), new THREE.ShaderMaterial({ uniforms: waterUniforms, vertexShader: WATER_VERT, fragmentShader: WATER_FRAG }));
    water.rotation.x = -Math.PI / 2;
    water.position.z = -60;
    scene.add(water);

    // Moonlight from behind for a cool rim on the petals; the lamps do the warm work.
    scene.add(new THREE.HemisphereLight(0xdff3ec, 0x2c5246, 1.5));
    const moon = new THREE.DirectionalLight(0xbfe6dc, 0.9);
    moon.position.set(-4, 6, -8);
    scene.add(moon);

    // Everything afloat bobs: [object, resting height, phase].
    const afloat: [THREE.Object3D, number, number][] = [];

    const petal = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.6, emissive: 0x8a2f4c, emissiveIntensity: 0.42 });
    const heart = new THREE.MeshStandardMaterial({ color: 0xe9bd4f, roughness: 0.6, emissive: 0x6b4a10, emissiveIntensity: 0.5 });
    const bloom = bloomGeometry();
    const heartShape = new THREE.CylinderGeometry(0.09, 0.07, 0.1, 12);
    BLOOMS.forEach(([x, z, s], i) => {
      const flower = new THREE.Group();
      flower.add(new THREE.Mesh(bloom, petal));
      const centre = new THREE.Mesh(heartShape, heart);
      centre.position.y = 0.07;
      flower.add(centre);
      flower.position.set(x, 0.03, z);
      flower.rotation.y = i * 1.7;
      flower.scale.setScalar(s);
      scene.add(flower);
      afloat.push([flower, 0.03, i * 1.3]);
    });

    const leaf = new THREE.MeshStandardMaterial({ color: 0x174a34, roughness: 0.85, side: THREE.DoubleSide });
    const pad = new THREE.CircleGeometry(1, 40, 0.25, Math.PI * 2 - 0.5);
    pad.rotateX(-Math.PI / 2);
    PADS.forEach(([x, z, s], i) => {
      const p = new THREE.Mesh(pad, leaf);
      p.position.set(x, 0.012, z);
      p.rotation.y = i * 2.1;
      p.scale.setScalar(s);
      scene.add(p);
      afloat.push([p, 0.012, i * 0.9 + 2]);
    });

    const clay = new THREE.MeshStandardMaterial({ color: 0xa9683a, roughness: 0.75, emissive: 0xff8a2a, emissiveIntensity: 0.28, side: THREE.DoubleSide });
    const bowl = new THREE.LatheGeometry(
      [
        [0, 0],
        [0.15, 0],
        [0.29, 0.07],
        [0.33, 0.16],
        [0.29, 0.165],
        [0.14, 0.06],
        [0, 0.05],
      ].map(([r, y]) => new THREE.Vector2(r, y)),
      24,
    );
    const flameMap = glowTexture(true);
    const glowMap = glowTexture(false);
    const flameMat = new THREE.SpriteMaterial({ map: flameMap, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const glowMat = new THREE.SpriteMaterial({ map: glowMap, color: warm, opacity: 0.32, blending: THREE.AdditiveBlending, depthWrite: false, fog: false });
    const flames: THREE.Sprite[] = [];
    LAMPS.slice(0, MAX_LAMPS).forEach(([x, z], i) => {
      const lamp = new THREE.Group();
      lamp.add(new THREE.Mesh(bowl, clay));
      const flame = new THREE.Sprite(flameMat);
      flame.center.set(0.5, 0.18);
      flame.position.y = 0.1;
      flame.scale.set(0.26, 0.56, 1);
      const glow = new THREE.Sprite(glowMat);
      glow.position.y = 0.32;
      glow.scale.setScalar(2.4);
      lamp.add(flame, glow);
      // Real lights only for the nearest few: each one costs every lit fragment.
      if (i < (small ? 3 : 5)) {
        const light = new THREE.PointLight(0xffb060, 3, 4.5, 1.8);
        light.position.y = 0.45;
        lamp.add(light);
      }
      lamp.position.set(x, 0.02, z);
      scene.add(lamp);
      afloat.push([lamp, 0.02, i * 2.3 + 1]);
      flames.push(flame);
      lampUniform[i].set(x, z, 1);
    });

    // Fireflies over the water.
    const COUNT = small ? 60 : 130;
    const spots = new Float32Array(COUNT * 3);
    const seeds = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      spots.set([(Math.random() - 0.5) * 22, 0.3 + Math.random() * 3.2, 5 - Math.random() * 18], i * 3);
      seeds[i] = Math.random() * 100;
    }
    const swarm = new THREE.BufferGeometry();
    swarm.setAttribute("position", new THREE.BufferAttribute(spots, 3));
    const fireflies = new THREE.Points(
      swarm,
      new THREE.PointsMaterial({ map: glowMap, color: 0xffe2a0, size: 0.11, transparent: true, opacity: 0.9, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }),
    );
    scene.add(fireflies);

    // Wide screens look across the water; tall ones look down on it, so the pond fills the column.
    let tall = false;
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      tall = w / h < 0.9;
      camera.fov = tall ? 52 : 38;
      camera.updateProjectionMatrix();
    };
    resize();
    const sized = new ResizeObserver(resize);
    sized.observe(el);

    const pointer = { x: 0, y: 0 };
    const sway = { x: 0, y: 0 };
    const move = (e: PointerEvent) => {
      pointer.x = e.clientX / innerWidth - 0.5;
      pointer.y = e.clientY / innerHeight - 0.5;
    };
    addEventListener("pointermove", move, { passive: true });

    let shown = false;
    const frame = (now: number) => {
      const t = now / 1000;
      waterUniforms.uTime.value = t;
      sway.x += (pointer.x - sway.x) * 0.04;
      sway.y += (pointer.y - sway.y) * 0.04;
      // Scrolling away lifts the view, as if rising from the water's edge.
      const rise = Math.min(1, Math.max(0, -el.getBoundingClientRect().top / Math.max(1, el.clientHeight)));
      if (tall) {
        camera.position.set(0.6 + sway.x * 0.5, 3.4 + rise * 1.5, 8);
        camera.lookAt(0.6, 0, -0.5);
      } else {
        camera.position.set(sway.x * 0.9, 1.7 - sway.y * 0.25 + rise * 1.6, 7.2);
        camera.lookAt(sway.x * 0.2, 0.55, 0);
      }
      for (const [o, y, phase] of afloat) {
        o.position.y = y + Math.sin(t * 0.9 + phase) * 0.012;
        o.rotation.z = Math.sin(t * 0.7 + phase) * 0.02;
      }
      flames.forEach((f, i) => {
        const flicker = 1 + Math.sin(t * 11 + i * 4) * 0.06 + Math.sin(t * 23 + i) * 0.04;
        f.scale.set(0.26 * (2 - flicker), 0.56 * flicker, 1);
        lampUniform[i].z = 0.85 + (flicker - 1) * 1.6;
      });
      for (let i = 0; i < COUNT; i++) {
        spots[i * 3] += Math.sin(t * 0.3 + seeds[i]) * 0.003;
        spots[i * 3 + 1] += Math.cos(t * 0.4 + seeds[i] * 2) * 0.002;
      }
      swarm.attributes.position.needsUpdate = true;
      renderer.render(scene, camera);
      if (!shown) {
        shown = true;
        el.style.opacity = "1";
      }
    };

    // Draw only while on screen; with reduced motion, a single still frame.
    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const seen = new IntersectionObserver(([entry]) => {
      if (reduced) {
        if (entry.isIntersecting) frame(0);
      } else renderer.setAnimationLoop(entry.isIntersecting ? frame : null);
    });
    seen.observe(el);
    const lost = () => {
      renderer.setAnimationLoop(null);
      el.style.opacity = "0";
    };
    el.addEventListener("webglcontextlost", lost);

    return () => {
      renderer.setAnimationLoop(null);
      seen.disconnect();
      sized.disconnect();
      removeEventListener("pointermove", move);
      el.removeEventListener("webglcontextlost", lost);
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
      flameMat.dispose();
      glowMat.dispose();
      flameMap.dispose();
      glowMap.dispose();
      renderer.dispose();
    };
  }, []);

  return <canvas ref={canvas} aria-hidden className={className} style={{ opacity: 0, transition: "opacity 1.2s ease" }} />;
}
