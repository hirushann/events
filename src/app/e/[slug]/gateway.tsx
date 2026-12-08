"use client";

// The "gateway" entrance: a real 3D scene (three.js). A colonnade of golden arches under drifting lights leads to
// a glow; on the tap the camera flies through it. This file is loaded on demand (see Envelope), so guests of
// other templates never download three.js. If WebGL is missing or the context is lost, `onFail` hands over to
// the CSS doors.
import { useEffect, useRef } from "react";
import * as THREE from "three";

type Props = {
  opening: boolean;
  /** How long the flight lasts, in ms (the page takes over after it). */
  duration: number;
  palette: { primary: string; secondary: string; background: string };
  onFail: () => void;
};

const ARCHES = 7;
const GAP = 6; // metres between arches
const START_Z = 7;
const END_Z = -(ARCHES * GAP + 1);

export default function Gateway({ opening, duration, palette, onFail }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  // When the flight began (ms), read by the render loop; null while waiting for the tap.
  const openedAt = useRef<number | null>(null);
  useEffect(() => {
    if (opening) openedAt.current = performance.now();
  }, [opening]);

  useEffect(() => {
    const el = canvas.current!;
    let renderer: THREE.WebGLRenderer;
    try {
      renderer = new THREE.WebGLRenderer({ canvas: el, antialias: true, powerPreference: "high-performance" });
    } catch {
      onFail();
      return;
    }
    // Phones: cap the pixel ratio. A 3x canvas costs more than twice the memory of a 2x one for little gain.
    renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
    const lost = () => onFail();
    el.addEventListener("webglcontextlost", lost);

    const night = new THREE.Color(palette.background).multiplyScalar(0.28);
    const gold = new THREE.Color(palette.primary);
    const scene = new THREE.Scene();
    scene.background = night;
    scene.fog = new THREE.FogExp2(night, 0.028);

    const camera = new THREE.PerspectiveCamera(70, 1, 0.1, 120);
    const resize = () => {
      const { clientWidth: w, clientHeight: h } = el;
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
    };
    resize();
    addEventListener("resize", resize);

    scene.add(new THREE.HemisphereLight(0xfff3d6, night, 0.5));

    // The colonnade: two pillars and a half-ring per arch, lit by a small lamp under each.
    const metal = new THREE.MeshStandardMaterial({ color: gold, metalness: 0.85, roughness: 0.32, emissive: gold, emissiveIntensity: 0.12 });
    const pillar = new THREE.BoxGeometry(0.45, 5, 0.45);
    const crown = new THREE.TorusGeometry(2.2, 0.22, 10, 40, Math.PI);
    const foot = new THREE.BoxGeometry(0.8, 0.25, 0.8);
    for (let i = 0; i < ARCHES; i++) {
      const arch = new THREE.Group();
      for (const x of [-2.2, 2.2]) {
        const p = new THREE.Mesh(pillar, metal);
        p.position.set(x, 2.5, 0);
        const f = new THREE.Mesh(foot, metal);
        f.position.set(x, 0.125, 0);
        arch.add(p, f);
      }
      const top = new THREE.Mesh(crown, metal);
      top.position.y = 5;
      arch.add(top);
      const lamp = new THREE.PointLight(0xffd9a0, 14, 11, 2);
      lamp.position.set(0, 4.2, 0.6);
      arch.add(lamp);
      arch.position.z = -i * GAP;
      scene.add(arch);
    }

    // A soft round sprite, drawn once (points are squares without one).
    const dot = document.createElement("canvas");
    dot.width = dot.height = 32;
    const pen = dot.getContext("2d")!;
    const fade = pen.createRadialGradient(16, 16, 0, 16, 16, 16);
    fade.addColorStop(0, "#fff");
    fade.addColorStop(1, "#fff0");
    pen.fillStyle = fade;
    pen.fillRect(0, 0, 32, 32);
    const sprite = new THREE.CanvasTexture(dot);
    // A polished floor in the card's second colour, and the glow everything leads to.
    const floor = new THREE.Mesh(
      new THREE.PlaneGeometry(40, 140),
      new THREE.MeshStandardMaterial({ color: new THREE.Color(palette.secondary).multiplyScalar(0.5), metalness: 0.6, roughness: 0.35 }),
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.z = -50;
    scene.add(floor);
    const glow = new THREE.Mesh(new THREE.CircleGeometry(3.4, 48), new THREE.MeshBasicMaterial({ color: 0xfff6d8, fog: false }));
    glow.position.set(0, 3, END_Z - 3);
    scene.add(glow);
    const halo = new THREE.Mesh(new THREE.PlaneGeometry(26, 26), new THREE.MeshBasicMaterial({ map: sprite, color: gold, transparent: true, opacity: 0.75, fog: false, depthWrite: false }));
    halo.position.set(0, 3, END_Z - 3.2);
    scene.add(halo);
    const sun = new THREE.PointLight(0xfff0c8, 260, 60, 1.6);
    sun.position.set(0, 3, END_Z);
    scene.add(sun);

    // Motes of light drifting upwards along the path.
    const COUNT = 420;
    const spots = new Float32Array(COUNT * 3);
    for (let i = 0; i < COUNT; i++) {
      spots[i * 3] = (Math.random() - 0.5) * 16;
      spots[i * 3 + 1] = Math.random() * 9;
      spots[i * 3 + 2] = START_Z - Math.random() * (START_Z - END_Z);
    }
    const dust = new THREE.BufferGeometry();
    dust.setAttribute("position", new THREE.BufferAttribute(spots, 3));
    const motes = new THREE.Points(
      dust,
      new THREE.PointsMaterial({ map: sprite, color: 0xffe9a8, size: 0.2, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }),
    );
    scene.add(motes);

    const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
    const frame = (now: number) => {
      const t = now / 1000;
      // Waiting: the view breathes a little. Flying: ease in, so it starts as a step and ends as a rush.
      const k = openedAt.current === null ? 0 : Math.min(1, (now - openedAt.current) / duration);
      const eased = k * k * k;
      camera.position.set(Math.sin(t * 0.4) * 0.3 * (1 - k), 1.75 + Math.sin(t * 0.6) * 0.06 + eased * 1.2, START_Z + (END_Z - START_Z) * eased);
      camera.lookAt(0, 2.8, END_Z - 3);
      camera.fov = 70 + eased * 28;
      camera.updateProjectionMatrix();
      for (let i = 1; i < COUNT * 3; i += 3) spots[i] = (spots[i] + 0.006) % 9;
      dust.attributes.position.needsUpdate = true;
      halo.scale.setScalar(1 + Math.sin(t * 1.3) * 0.05);
      renderer.render(scene, camera);
    };
    if (reduced) frame(0);
    else renderer.setAnimationLoop(frame);

    return () => {
      renderer.setAnimationLoop(null);
      removeEventListener("resize", resize);
      el.removeEventListener("webglcontextlost", lost);
      scene.traverse((o) => {
        if (o instanceof THREE.Mesh || o instanceof THREE.Points) {
          o.geometry.dispose();
          (o.material as THREE.Material).dispose();
        }
      });
      sprite.dispose();
      renderer.dispose();
    };
    // The scene is built once; `opening` reaches the loop through the ref.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <canvas ref={canvas} aria-hidden className="absolute inset-0 size-full" />;
}
