"use client";

import { useEffect, useRef, useState, type RefObject } from "react";
import * as THREE from "three";

/**
 * Shared state between the chat logic and the 3D rig.
 * - speaking/paused drive the talking animation and pause freezes the mouth.
 * - source "audio": level comes from a real audio analyser (true amplitude lip-sync).
 * - source "browser": mouth follows speech-boundary events plus a rhythmic fallback.
 */
export type AvatarState = {
  speaking: boolean;
  paused: boolean;
  thinking: boolean;
  lastBoundary: number;
  level: number;
  source: "browser" | "audio";
};

export function initialAvatarState(): AvatarState {
  return { speaking: false, paused: false, thinking: false, lastBoundary: 0, level: 0, source: "browser" };
}

function createRenderer(): THREE.WebGLRenderer | null {
  try {
    return new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
  } catch {
    return null;
  }
}

function makeGlowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement("canvas");
  canvas.width = 256;
  canvas.height = 256;
  const g = canvas.getContext("2d");
  if (g) {
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    grad.addColorStop(0, "rgba(255,220,130,0.9)");
    grad.addColorStop(0.35, "rgba(255,180,60,0.32)");
    grad.addColorStop(1, "rgba(255,160,40,0)");
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
  }
  return new THREE.CanvasTexture(canvas);
}

export default function Avatar3D({ stateRef, className = "" }: { stateRef: RefObject<AvatarState>; className?: string }) {
  const containerRef = useRef<HTMLDivElement>(null);
  const [unsupported, setUnsupported] = useState(false);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    const renderer = createRenderer();
    if (!renderer) {
      setUnsupported(true);
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.domElement.style.cssText = "display:block;width:100%;height:100%;outline:none";
    container.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
    camera.position.set(0, 1.35, 7.4);
    camera.lookAt(0, 1.2, 0);

    /* ---------- Cinematic lighting ---------- */
    scene.add(new THREE.HemisphereLight(0xfff3d0, 0x140c02, 0.75));
    const key = new THREE.DirectionalLight(0xffe2a0, 2.1);
    key.position.set(2.5, 3.5, 4);
    scene.add(key);
    const rim = new THREE.DirectionalLight(0xffb84d, 2.4);
    rim.position.set(-3, 2.5, -3);
    scene.add(rim);
    const spot = new THREE.SpotLight(0xffd27a, 4, 14, 0.42, 0.8, 1.2);
    spot.position.set(0, 6, 2.5);
    spot.target.position.set(0, 1.3, 0);
    scene.add(spot, spot.target);
    const faceLight = new THREE.PointLight(0xffb84d, 1.1, 4);
    faceLight.position.set(0, 1.7, 1.7);
    scene.add(faceLight);

    /* ---------- Materials ---------- */
    const skin = new THREE.MeshStandardMaterial({ color: 0xa86a3a, roughness: 0.5, metalness: 0.02 });
    const cloth = new THREE.MeshStandardMaterial({ color: 0xe9b43c, roughness: 0.55, metalness: 0.1, side: THREE.DoubleSide });
    const gold = new THREE.MeshStandardMaterial({ color: 0xd4af37, roughness: 0.22, metalness: 1 });
    const goldBright = new THREE.MeshStandardMaterial({ color: 0xfff0b0, roughness: 0.15, metalness: 1 });
    const white = new THREE.MeshStandardMaterial({ color: 0xf8f4ea, roughness: 0.4 });
    const dark = new THREE.MeshStandardMaterial({ color: 0x140b06, roughness: 0.35 });
    const eyeWhite = new THREE.MeshStandardMaterial({ color: 0xf4efe4, roughness: 0.2 });
    const iris = new THREE.MeshStandardMaterial({ color: 0x1b0f07, roughness: 0.15 });
    const lipMat = new THREE.MeshStandardMaterial({ color: 0x8c3a33, roughness: 0.35 });
    const mouthIn = new THREE.MeshStandardMaterial({ color: 0x2a0a0a, roughness: 0.8 });

    const mesh = (
      geo: THREE.BufferGeometry,
      mat: THREE.Material,
      parent: THREE.Object3D,
      pos: [number, number, number] = [0, 0, 0],
      rot: [number, number, number] = [0, 0, 0],
      scale: [number, number, number] = [1, 1, 1],
    ) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(pos[0], pos[1], pos[2]);
      m.rotation.set(rot[0], rot[1], rot[2]);
      m.scale.set(scale[0], scale[1], scale[2]);
      parent.add(m);
      return m;
    };

    const avatar = new THREE.Group();
    scene.add(avatar);
    const body = new THREE.Group();
    avatar.add(body);
    const head = new THREE.Group();
    head.position.set(0, 1.78, 0);
    avatar.add(head);

    /* ---------- Lotus seat, dhoti and body ---------- */
    mesh(new THREE.CylinderGeometry(1.05, 0.9, 0.12, 48), gold, body, [0, -0.36, 0]);
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      const petal = mesh(new THREE.SphereGeometry(0.22, 20, 12), gold, body, [Math.cos(a) * 0.92, -0.32, Math.sin(a) * 0.92], [0, 0, 0], [0.6, 0.22, 1.1]);
      petal.rotation.y = -a;
    }
    mesh(new THREE.CylinderGeometry(0.62, 0.78, 0.7, 40, 1, true), cloth, body, [0, -0.02, 0]);
    mesh(new THREE.TorusGeometry(0.66, 0.025, 10, 48), goldBright, body, [0, 0.33, 0], [Math.PI / 2, 0, 0]);
    mesh(new THREE.TorusGeometry(0.77, 0.03, 10, 48), goldBright, body, [0, -0.36, 0], [Math.PI / 2, 0, 0]);
    const torso = mesh(new THREE.CylinderGeometry(0.4, 0.5, 0.95, 40), skin, body, [0, 0.8, 0], [0, 0, 0], [1.25, 1, 0.7]);
    void torso;

    const arms: { forearm: THREE.Mesh }[] = [];
    for (const side of [-1, 1]) {
      mesh(new THREE.SphereGeometry(0.19, 24, 16), skin, body, [0.5 * side, 1.2, 0]);
      mesh(new THREE.CapsuleGeometry(0.095, 0.55, 8, 16), skin, body, [0.6 * side, 0.9, 0.05], [0, 0, 0.35 * side]);
      const forearm = mesh(new THREE.CapsuleGeometry(0.085, 0.5, 8, 16), skin, body, [0.75 * side, 0.5, 0.2], [-0.9, 0, 0.2 * side]);
      arms.push({ forearm });
      mesh(new THREE.SphereGeometry(0.1, 16, 12), skin, body, [0.68 * side, 0.22, 0.5], [0, 0, 0], [1, 0.7, 1.2]);
      mesh(new THREE.TorusGeometry(0.11, 0.02, 8, 24), gold, body, [0.6 * side, 1.02, 0.05], [Math.PI / 2, 0, 0]);
    }

    // Sacred thread (upavita) across the chest
    const threadCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-0.42, 1.12, 0.3),
      new THREE.Vector3(-0.1, 0.72, 0.42),
      new THREE.Vector3(0.3, 0.36, 0.4),
      new THREE.Vector3(0.45, 0.2, 0.32),
    ]);
    mesh(new THREE.TubeGeometry(threadCurve, 40, 0.014, 8, false), white, body);

    // Necklaces and pendant
    mesh(new THREE.TorusGeometry(0.36, 0.03, 12, 64), gold, body, [0, 1.22, 0], [Math.PI / 2, 0, 0]);
    mesh(new THREE.TorusGeometry(0.3, 0.02, 12, 64), goldBright, body, [0, 1.12, 0.02], [Math.PI / 2, 0, 0]);
    const pendant = new THREE.MeshStandardMaterial({ color: 0xc1121f, roughness: 0.1, metalness: 0.3, emissive: 0x600000, emissiveIntensity: 0.25 });
    mesh(new THREE.SphereGeometry(0.06, 20, 14), pendant, body, [0, 1.0, 0.33]);
    mesh(new THREE.CylinderGeometry(0.15, 0.18, 0.3, 24), skin, body, [0, 1.4, 0]);

    /* ---------- Head and face ---------- */
    mesh(new THREE.SphereGeometry(0.4, 48, 36), skin, head, [0, 0, 0], [0, 0, 0], [0.92, 1.08, 0.95]);
    for (const side of [-1, 1]) {
      mesh(new THREE.SphereGeometry(0.09, 16, 12), skin, head, [0.38 * side, -0.02, 0], [0, 0, 0], [0.45, 1, 0.7]);
      mesh(new THREE.TorusGeometry(0.045, 0.012, 8, 24), gold, head, [0.4 * side, -0.12, 0.02], [0, Math.PI / 2, 0]);
    }

    const makeEye = (side: number) => {
      const eye = new THREE.Group();
      eye.position.set(0.15 * side, 0.07, 0.33);
      head.add(eye);
      mesh(new THREE.SphereGeometry(0.075, 24, 16), eyeWhite, eye, [0, 0, 0], [0, 0, 0], [1.25, 0.62, 0.55]);
      mesh(new THREE.SphereGeometry(0.036, 20, 14), iris, eye, [0, 0, 0.035]);
      mesh(new THREE.TorusGeometry(0.08, 0.009, 8, 24, Math.PI), dark, eye, [0, 0.005, 0.02]);
      return eye;
    };
    const eyeL = makeEye(-1);
    const eyeR = makeEye(1);

    for (const side of [-1, 1]) {
      mesh(new THREE.BoxGeometry(0.2, 0.03, 0.05), dark, head, [0.15 * side, 0.17, 0.35], [0, 0, 0.15 * side]);
    }
    mesh(new THREE.ConeGeometry(0.045, 0.2, 16), skin, head, [0, -0.04, 0.4], [Math.PI / 2, 0, 0]);

    // Mouth: opening ellipsoid, upper and lower lips
    const mouthGroup = new THREE.Group();
    mouthGroup.position.set(0, -0.17, 0.355);
    head.add(mouthGroup);
    const mouthOpen = mesh(new THREE.SphereGeometry(0.1, 24, 16), mouthIn, mouthGroup, [0, 0, 0], [0, 0, 0], [1.5, 0.12, 0.4]);
    mesh(new THREE.TorusGeometry(0.085, 0.022, 10, 32, Math.PI), lipMat, mouthGroup, [0, 0.01, 0.02], [0, 0, 0], [1.6, 0.8, 0.7]);
    const lowerLip = mesh(new THREE.TorusGeometry(0.085, 0.024, 10, 32, Math.PI), lipMat, mouthGroup, [0, -0.02, 0.02], [0, 0, Math.PI], [1.6, 0.8, 0.7]);

    // Tilak and sacred ash (vibhuti) lines on the forehead
    mesh(new THREE.SphereGeometry(0.022, 12, 10), pendant, head, [0, 0.2, 0.39]);
    for (const [y, w] of [
      [0.3, 0.34],
      [0.265, 0.3],
      [0.23, 0.26],
    ]) {
      mesh(new THREE.BoxGeometry(w, 0.018, 0.02), white, head, [0, y, 0.37], [-0.2, 0, 0]);
    }

    // Crown (mudi)
    const crownPoints = [
      new THREE.Vector2(0.37, 0),
      new THREE.Vector2(0.33, 0.12),
      new THREE.Vector2(0.26, 0.32),
      new THREE.Vector2(0.17, 0.56),
      new THREE.Vector2(0.09, 0.8),
      new THREE.Vector2(0.03, 0.96),
      new THREE.Vector2(0.0, 1.02),
    ];
    mesh(new THREE.LatheGeometry(crownPoints, 48), gold, head, [0, 0.3, 0]);
    mesh(new THREE.TorusGeometry(0.37, 0.025, 10, 60), goldBright, head, [0, 0.3, 0], [Math.PI / 2, 0, 0]);
    const gemColors = [0xc1121f, 0x0a7a3a, 0x1d4ed8];
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2;
      const color = gemColors[i % 3];
      const gem = new THREE.MeshStandardMaterial({ color, roughness: 0.1, metalness: 0.3, emissive: color, emissiveIntensity: 0.15 });
      mesh(new THREE.SphereGeometry(0.03, 12, 10), gem, head, [Math.sin(a) * 0.36, 0.33, Math.cos(a) * 0.36]);
    }

    /* ---------- Halo, floor and particles ---------- */
    const glowTexture = makeGlowTexture();
    const halo = new THREE.Sprite(
      new THREE.SpriteMaterial({ map: glowTexture, color: 0xffd27a, transparent: true, opacity: 0.6, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    halo.scale.set(3.4, 3.4, 1);
    halo.position.set(0, 1.45, -0.8);
    scene.add(halo);

    const haloRingMaterial = new THREE.MeshBasicMaterial({ color: 0xffd27a, transparent: true, opacity: 0.45, side: THREE.DoubleSide, depthWrite: false });
    mesh(new THREE.RingGeometry(0.82, 0.86, 128), haloRingMaterial, scene, [0, 1.78, -0.35]);

    mesh(new THREE.CircleGeometry(2.6, 64), new THREE.MeshStandardMaterial({ color: 0x0a0704, roughness: 0.85 }), scene, [0, -0.5, 0], [-Math.PI / 2, 0, 0]);
    const floorRingMaterial = new THREE.MeshBasicMaterial({ color: 0xffc96a, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false });
    mesh(new THREE.RingGeometry(1.12, 1.24, 96), floorRingMaterial, scene, [0, -0.49, 0], [-Math.PI / 2, 0, 0]);

    const particleCount = 160;
    const positions = new Float32Array(particleCount * 3);
    for (let i = 0; i < particleCount; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 5;
      positions[i * 3 + 1] = Math.random() * 4 - 0.5;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 3 - 0.5;
    }
    const particleGeo = new THREE.BufferGeometry();
    particleGeo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    const particles = new THREE.Points(
      particleGeo,
      new THREE.PointsMaterial({ color: 0xffd27a, size: 0.035, transparent: true, opacity: 0.7, depthWrite: false, blending: THREE.AdditiveBlending }),
    );
    scene.add(particles);

    /* ---------- Responsive sizing (phones get a wider framing) ---------- */
    const resize = () => {
      const w = Math.max(200, container.clientWidth);
      const h = Math.max(200, container.clientHeight);
      renderer.setSize(w, h, false);
      camera.aspect = w / h;
      camera.position.z = camera.aspect < 0.8 ? 7.4 + (0.8 - camera.aspect) * 7 : 7.4;
      camera.updateProjectionMatrix();
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    resize();

    /* ---------- Animation loop ---------- */
    let last = performance.now();
    let blinkCountdown = 2 + Math.random() * 3;
    let blinkPhase = -1;
    let mouth = 0;

    const tick = () => {
      const now = performance.now();
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      const s = stateRef.current;

      // Mouth target from speech state
      let target = 0;
      if (s && s.speaking && !s.paused) {
        if (s.source === "audio") {
          target = Math.min(1, s.level * 1.6 + 0.05);
        } else {
          const pulse = Math.max(0, 1 - (now - s.lastBoundary) / 260);
          const wave = 0.5 + 0.5 * Math.sin(t * 17) * Math.sin(t * 5.3 + 1.2);
          target = Math.min(1, 0.12 + wave * 0.5 + pulse * 0.4);
        }
      }
      mouth += (target - mouth) * 0.4;
      mouthOpen.scale.y = 0.12 + mouth * 0.9;
      lowerLip.position.y = -0.02 - mouth * 0.085;

      // Idle: breathing, gentle head sway and eye drift
      body.scale.y = 1 + Math.sin(t * 1.6) * 0.008;
      const talking = Boolean(s && s.speaking && !s.paused);
      const thinking = Boolean(s && s.thinking);
      head.rotation.y = Math.sin(t * 0.45) * 0.14 + (talking ? Math.sin(t * 2.2) * 0.05 : 0);
      head.rotation.x = Math.sin(t * 0.7) * 0.025 + (talking ? Math.sin(t * 5) * 0.02 : 0) + (thinking ? 0.12 : 0);
      head.rotation.z = thinking ? 0.08 : Math.sin(t * 0.5) * 0.02;
      eyeL.position.x = -0.15 + Math.sin(t * 0.4) * 0.01;
      eyeR.position.x = 0.15 + Math.sin(t * 0.4) * 0.01;

      // Blink
      blinkCountdown -= dt;
      if (blinkCountdown <= 0 && blinkPhase < 0) {
        blinkPhase = 0;
        blinkCountdown = 2.5 + Math.random() * 3.5;
      }
      let lid = 1;
      if (blinkPhase >= 0) {
        blinkPhase += dt / 0.18;
        if (blinkPhase >= 1) blinkPhase = -1;
        else lid = Math.max(0.1, Math.abs(blinkPhase * 2 - 1));
      }
      eyeL.scale.y = lid;
      eyeR.scale.y = lid;

      // Gestures while speaking
      const gesture = talking ? Math.sin(t * 3) * 0.12 : 0;
      arms[1].forearm.rotation.x = -0.9 + gesture;
      arms[0].forearm.rotation.x = -0.9 - gesture * 0.5;

      particles.rotation.y = t * 0.03;
      halo.material.opacity = 0.5 + (talking ? 0.15 + mouth * 0.15 : 0) + Math.sin(t * 1.2) * 0.03;
      haloRingMaterial.opacity = 0.35 + (talking ? 0.15 : 0);
      floorRingMaterial.opacity = 0.4 + Math.sin(t * 1.1) * 0.1;

      renderer.render(scene, camera);
    };
    renderer.setAnimationLoop(tick);

    return () => {
      renderer.setAnimationLoop(null);
      resizeObserver.disconnect();
      scene.traverse((obj) => {
        const o = obj as THREE.Mesh;
        o.geometry?.dispose();
        const m = o.material as THREE.Material | THREE.Material[] | undefined;
        if (Array.isArray(m)) m.forEach((x) => x.dispose());
        else m?.dispose?.();
      });
      glowTexture.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
  }, [stateRef]);

  return (
    <div ref={containerRef} className={`relative h-full w-full ${className}`} role="img" aria-label="3D devotional avatar of AI Ayyappan">
      {unsupported ? (
        <div className="grid h-full place-items-center p-6 text-center text-sm text-amber-100/80">
          3D graphics are not available on this device. The voice assistant still works below.
        </div>
      ) : null}
    </div>
  );
}
