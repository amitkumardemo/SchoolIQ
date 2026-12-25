"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { GLTFLoader } from "three/examples/jsm/loaders/GLTFLoader.js";

export type LoginMascotMood =
  | "idle"
  | "typing"
  | "searching"
  | "selected"
  | "flipping"
  | "password"
  | "loading"
  | "error"
  | "success";

interface LoginMascot3DProps {
  mood?: LoginMascotMood;
  className?: string;
}

const ONE_SHOT_STATES = new Set([
  "Jump",
  "Yes",
  "No",
  "Wave",
  "Punch",
  "ThumbsUp",
]);

export const LoginMascot3D: React.FC<LoginMascot3DProps> = ({
  mood = "idle",
  className = "",
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const fadeToActionRef = useRef<
    ((name: string, duration?: number, once?: boolean) => void) | null
  >(null);
  const moodRef = useRef<LoginMascotMood>(mood);
  const targetLookXRef = useRef(0.25);
  const targetLookYRef = useRef(0);
  const clickIdxRef = useRef(0);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    moodRef.current = mood;
  }, [mood]);

  useEffect(() => {
    const container = containerRef.current;
    if (!container) return;

    let disposed = false;
    let renderer: THREE.WebGLRenderer | null = null;
    let mixer: THREE.AnimationMixer | null = null;
    let model: THREE.Object3D | null = null;
    const actions: Record<string, THREE.AnimationAction> = {};
    let activeAction: THREE.AnimationAction | null = null;
    let previousAction: THREE.AnimationAction | null = null;
    let baseYaw = 0.3;

    try {
      const width = container.clientWidth || 210;
      const height = container.clientHeight || 240;

      const scene = new THREE.Scene();

      const camera = new THREE.PerspectiveCamera(36, width / height, 0.25, 40);
      camera.position.set(0, 2.2, 7.6);
      camera.lookAt(0, 1.85, 0);

      // Studio 3-point lighting tuned for dark royal-blue wave background
      const hemiLight = new THREE.HemisphereLight(0xe0f2fe, 0x0a2540, 2.2);
      hemiLight.position.set(0, 12, 0);
      scene.add(hemiLight);

      const keyLight = new THREE.DirectionalLight(0xffffff, 2.6);
      keyLight.position.set(4, 9, 7);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(512, 512);
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight(0x38bdf8, 1.7);
      rimLight.position.set(-5, 5, -4);
      scene.add(rimLight);

      // Subtle glowing floor disc beneath mascot's feet
      const padGeo = new THREE.CircleGeometry(1.55, 36);
      const padMat = new THREE.MeshBasicMaterial({
        color: 0x00cfe8,
        transparent: true,
        opacity: 0.16,
      });
      const padMesh = new THREE.Mesh(padGeo, padMat);
      padMesh.rotation.x = -Math.PI / 2;
      padMesh.position.y = 0.02;
      scene.add(padMesh);

      // Floating Three.js holographic orbital particles around mascot
      const particleCount = 48;
      const positions = new Float32Array(particleCount * 3);
      for (let i = 0; i < particleCount; i++) {
        const angle = (i / particleCount) * Math.PI * 2;
        const radius = 1.6 + (i % 5) * 0.35;
        positions[i * 3] = Math.cos(angle) * radius;
        positions[i * 3 + 1] = 0.4 + ((i * 0.37) % 3.4);
        positions[i * 3 + 2] = Math.sin(angle) * radius;
      }
      const particlesGeo = new THREE.BufferGeometry();
      particlesGeo.setAttribute(
        "position",
        new THREE.BufferAttribute(positions, 3)
      );
      const particlesMat = new THREE.PointsMaterial({
        color: 0x38bdf8,
        size: 0.11,
        transparent: true,
        opacity: 0.78,
      });
      const particles = new THREE.Points(particlesGeo, particlesMat);
      scene.add(particles);

      renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: true,
        powerPreference: "high-performance",
      });
      renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
      renderer.setSize(width, height);
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.setClearColor(0x000000, 0);
      container.innerHTML = "";
      container.appendChild(renderer.domElement);

      const fadeToAction = (name: string, duration = 0.35, once = false) => {
        const nextAction = actions[name];
        if (!nextAction) return;
        previousAction = activeAction;
        activeAction = nextAction;

        if (previousAction && previousAction !== activeAction) {
          previousAction.fadeOut(duration);
        }

        activeAction.reset();
        if (once || ONE_SHOT_STATES.has(name)) {
          activeAction.clampWhenFinished = true;
          activeAction.setLoop(THREE.LoopOnce, 1);
        } else {
          activeAction.clampWhenFinished = false;
          activeAction.setLoop(THREE.LoopRepeat, Infinity);
        }
        activeAction
          .setEffectiveTimeScale(1)
          .setEffectiveWeight(1)
          .fadeIn(duration)
          .play();
      };

      fadeToActionRef.current = fadeToAction;

      const loader = new GLTFLoader();
      loader.load(
        "/models/RobotExpressive.glb",
        (gltf) => {
          if (disposed) return;
          model = gltf.scene;
          model.scale.set(0.92, 0.92, 0.92);
          model.rotation.y = baseYaw;
          scene.add(model);

          mixer = new THREE.AnimationMixer(model);
          for (const clip of gltf.animations) {
            actions[clip.name] = mixer.clipAction(clip);
          }

          mixer.addEventListener("finished", () => {
            if (disposed) return;
            fadeToAction("Idle", 0.4, false);
          });

          if (actions["Wave"]) {
            activeAction = actions["Wave"];
            activeAction.clampWhenFinished = true;
            activeAction.setLoop(THREE.LoopOnce, 1);
            activeAction.play();
          } else if (actions["Idle"]) {
            activeAction = actions["Idle"];
            activeAction.play();
          }
          setLoaded(true);
        },
        undefined,
        () => {
          // Degrade cleanly if WebGL asset fails
        }
      );

      let lastTs = performance.now();
      const animate = (now: number) => {
        if (disposed) return;
        const delta = Math.min(Math.max((now - lastTs) / 1000, 0), 0.05);
        lastTs = now;

        const isBurst =
          moodRef.current === "flipping" || moodRef.current === "loading";

        particles.rotation.y += delta * (isBurst ? 2.4 : 0.45);
        padMesh.material.opacity = isBurst ? 0.34 : 0.16;

        if (mixer) {
          mixer.update(delta);
        }
        if (model) {
          if (moodRef.current === "flipping") {
            baseYaw += delta * 5.2;
          } else {
            baseYaw += (targetLookXRef.current - model.rotation.y) * 0.06;
          }
          model.rotation.y = baseYaw;
          model.rotation.x += (targetLookYRef.current - model.rotation.x) * 0.05;
        }
        renderer?.render(scene, camera);
      };

      renderer.setAnimationLoop(animate);

      const handlePointerMove = (ev: PointerEvent) => {
        const rect = container.getBoundingClientRect();
        const cx = rect.left + rect.width / 2;
        const cy = rect.top + rect.height / 2;
        const nx = Math.max(-1, Math.min(1, (ev.clientX - cx) / 500));
        const ny = Math.max(-1, Math.min(1, (ev.clientY - cy) / 500));
        targetLookXRef.current = 0.25 + nx * 0.42;
        targetLookYRef.current = ny * 0.12;
      };

      const resizeObserver = new ResizeObserver(() => {
        if (disposed || !renderer || !container) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w > 0 && h > 0) {
          camera.aspect = w / h;
          camera.updateProjectionMatrix();
          renderer.setSize(w, h);
        }
      });

      window.addEventListener("pointermove", handlePointerMove, {
        passive: true,
      });
      resizeObserver.observe(container);

      return () => {
        disposed = true;
        fadeToActionRef.current = null;
        window.removeEventListener("pointermove", handlePointerMove);
        resizeObserver.disconnect();
        if (renderer) {
          renderer.setAnimationLoop(null);
          renderer.dispose();
        }
        particlesGeo.dispose();
        particlesMat.dispose();
        padGeo.dispose();
        padMat.dispose();
        scene.traverse((obj) => {
          if (obj instanceof THREE.Mesh) {
            obj.geometry?.dispose();
            const mats = Array.isArray(obj.material)
              ? obj.material
              : [obj.material];
            mats.forEach((m) => m?.dispose());
          }
        });
      };
    } catch {
      return undefined;
    }
  }, []);

  // React to login / school-finder state transitions with smooth skeletal crossfades
  useEffect(() => {
    const fade = fadeToActionRef.current;
    if (!fade) return;
    if (mood === "flipping" || mood === "success") {
      fade("Jump", 0.2, true);
    } else if (mood === "selected") {
      fade("ThumbsUp", 0.25, true);
    } else if (mood === "loading") {
      fade("Running", 0.25, false);
    } else if (mood === "typing" || mood === "searching") {
      fade("Walking", 0.35, false);
    } else if (mood === "password") {
      fade("Standing", 0.3, false);
    } else if (mood === "error") {
      fade("No", 0.25, true);
    } else {
      fade("Idle", 0.4, false);
    }
  }, [mood]);

  const handlePlayInteractive = () => {
    const clips = ["Wave", "ThumbsUp", "Jump", "Dance"];
    const clip = clips[clickIdxRef.current % clips.length];
    clickIdxRef.current += 1;
    fadeToActionRef.current?.(clip, 0.25, clip !== "Dance");
    if (clip === "Dance") {
      setTimeout(() => {
        fadeToActionRef.current?.("Idle", 0.4, false);
      }, 2800);
    }
  };

  return (
    <div
      onClick={handlePlayInteractive}
      title="Click SchoolIQ AI Assistant"
      className={`relative select-none cursor-pointer group ${className}`}
    >
      <div
        ref={containerRef}
        className={`w-full h-full transition-opacity duration-500 ${
          loaded ? "opacity-100" : "opacity-0"
        }`}
      />
      {loaded && (
        <div className="pointer-events-none absolute bottom-1.5 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-white/15 backdrop-blur-xs border border-white/20 px-2.5 py-0.5 text-[9.5px] font-bold text-cyan-100 opacity-85 group-hover:opacity-100 transition-opacity">
          {mood === "flipping"
            ? "Launching Portal..."
            : mood === "selected"
              ? "School Ready!"
              : mood === "loading"
                ? "Authenticating..."
                : mood === "error"
                  ? "Try Again"
                  : mood === "success"
                    ? "Welcome!"
                    : "SchoolIQ AI Buddy"}
        </div>
      )}
    </div>
  );
};
