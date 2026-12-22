"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useTheme } from "@/components/providers";

/**
 * EduPulse 15.0 — "The Citadel of Knowledge"
 * Procedural architectural 3D world with InstancedMesh monoliths,
 * 5 knowledge pavilions, CatmullRomCurve3 light-bridges, and a
 * scroll-driven camera rail with subtle mouse parallax.
 */
export function CitadelScrollScene() {
  const hostRef = useRef<HTMLDivElement>(null);
  const { theme } = useTheme();
  const [fallback, setFallback] = useState(false);

  useEffect(() => {
    const el = hostRef.current;
    if (!el) return;

    if (typeof window !== "undefined" && localStorage.getItem("edupulse-3d") === "off") {
      setFallback(true);
      return;
    }

    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isMobile = window.innerWidth < 768;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobile,
        alpha: true,
        powerPreference: isMobile ? "low-power" : "high-performance",
      });
    } catch {
      setFallback(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    el.innerHTML = "";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const isLight = theme === "light";
    scene.fog = new THREE.FogExp2(isLight ? 0xf4f6fa : 0x0b0d12, 0.032);

    const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 120);

    // Lighting
    const ambient = new THREE.AmbientLight(isLight ? 0xffffff : 0x1e2436, isLight ? 1.4 : 0.9);
    scene.add(ambient);

    const keyLight = new THREE.DirectionalLight(0x6366f1, isLight ? 1.8 : 2.6);
    keyLight.position.set(8, 14, 10);
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x0ea5e9, isLight ? 1.2 : 2.0);
    rimLight.position.set(-10, 6, -8);
    scene.add(rimLight);

    const worldGroup = new THREE.Group();
    scene.add(worldGroup);

    // 1. Central Knowledge Core
    const coreGeo = new THREE.OctahedronGeometry(1.35, 1);
    const coreMat = new THREE.MeshStandardMaterial({
      color: 0x6366f1,
      emissive: 0x4f46e5,
      emissiveIntensity: isLight ? 0.35 : 0.65,
      metalness: 0.75,
      roughness: 0.2,
      wireframe: false,
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    coreMesh.position.y = 2.2;
    worldGroup.add(coreMesh);

    const wireGeo = new THREE.OctahedronGeometry(1.52, 1);
    const wireMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      wireframe: true,
      transparent: true,
      opacity: 0.28,
    });
    const wireMesh = new THREE.Mesh(wireGeo, wireMat);
    wireMesh.position.y = 2.2;
    worldGroup.add(wireMesh);

    // Orbital Rings
    const ringGeo = new THREE.TorusGeometry(2.6, 0.02, 12, 96);
    const ringMat = new THREE.MeshBasicMaterial({
      color: 0x0ea5e9,
      transparent: true,
      opacity: 0.35,
    });
    const ring1 = new THREE.Mesh(ringGeo, ringMat);
    ring1.position.y = 2.2;
    ring1.rotation.x = Math.PI * 0.38;
    worldGroup.add(ring1);

    const ring2 = new THREE.Mesh(ringGeo, ringMat);
    ring2.position.y = 2.2;
    ring2.rotation.x = -Math.PI * 0.28;
    ring2.rotation.y = Math.PI * 0.25;
    ring2.scale.setScalar(1.25);
    worldGroup.add(ring2);

    // 2. Five Architectural Pavilions + Light Bridges
    const pavilionGeo = new THREE.BoxGeometry(0.9, 2.8, 0.9);
    const pavilionMat = new THREE.MeshStandardMaterial({
      color: isLight ? 0xcbd5e1 : 0x161b26,
      metalness: 0.6,
      roughness: 0.3,
    });
    const bridgeMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: 0.45,
    });

    const disposables: Array<{ dispose: () => void }> = [
      coreGeo, coreMat, wireGeo, wireMat, ringGeo, ringMat, pavilionGeo, pavilionMat, bridgeMat,
    ];

    const pavilionCount = 5;
    const radius = 5.4;
    for (let i = 0; i < pavilionCount; i++) {
      const angle = (i / pavilionCount) * Math.PI * 2;
      const px = Math.cos(angle) * radius;
      const pz = Math.sin(angle) * radius;

      const pMesh = new THREE.Mesh(pavilionGeo, pavilionMat);
      pMesh.position.set(px, 1.1, pz);
      pMesh.lookAt(0, 1.1, 0);
      worldGroup.add(pMesh);

      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 2.2, 0),
        new THREE.Vector3(px * 0.5, 2.8, pz * 0.5),
        new THREE.Vector3(px, 2.3, pz),
      ]);
      const tubeGeo = new THREE.TubeGeometry(curve, 20, 0.025, 6, false);
      const tubeMesh = new THREE.Mesh(tubeGeo, bridgeMat);
      worldGroup.add(tubeMesh);
      disposables.push(tubeGeo);
    }

    // 3. InstancedMesh Architectural Monolith Grid
    const gridCount = isMobile ? 48 : 96;
    const monoGeo = new THREE.BoxGeometry(0.35, 1, 0.35);
    const monoMat = new THREE.MeshStandardMaterial({
      color: isLight ? 0xe2e8f0 : 0x111520,
      metalness: 0.5,
      roughness: 0.45,
    });
    const instanced = new THREE.InstancedMesh(monoGeo, monoMat, gridCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < gridCount; i++) {
      const r = 7.5 + (i % 6) * 2.2;
      const theta = (i / gridCount) * Math.PI * 2 * 3;
      const h = 0.6 + ((i * 17) % 10) * 0.28;
      dummy.position.set(Math.cos(theta) * r, h * 0.5 - 0.8, Math.sin(theta) * r);
      dummy.scale.set(1, h, 1);
      dummy.rotation.y = theta;
      dummy.updateMatrix();
      instanced.setMatrixAt(i, dummy.matrix);
    }
    worldGroup.add(instanced);
    disposables.push(monoGeo, monoMat);

    // 4. Scroll-driven Camera Rail
    const cameraRail = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 4.2, 13.5),
      new THREE.Vector3(7.5, 5.0, 9.5),
      new THREE.Vector3(9.5, 3.6, -4.5),
      new THREE.Vector3(-6.5, 4.4, -9.0),
      new THREE.Vector3(-9.0, 3.8, 5.5),
      new THREE.Vector3(0, 5.2, 14.5),
    ]);

    let targetScroll = 0;
    let currentScroll = 0;
    let mouseX = 0;
    let mouseY = 0;

    const onScroll = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      targetScroll = Math.min(1, Math.max(0, window.scrollY / max));
    };

    const onMouseMove = (e: MouseEvent) => {
      if (isMobile || reduced) return;
      mouseX = (e.clientX / window.innerWidth - 0.5) * 2;
      mouseY = (e.clientY / window.innerHeight - 0.5) * 2;
    };

    const onResize = () => {
      if (!renderer) return;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("resize", onResize);
    onScroll();

    let rafId = 0;
    const clock = new THREE.Clock();

    const animate = () => {
      rafId = requestAnimationFrame(animate);
      const t = clock.getElapsedTime();

      currentScroll += (targetScroll - currentScroll) * 0.06;
      const camPos = cameraRail.getPointAt(currentScroll);
      camera.position.copy(camPos);
      camera.lookAt(0, 1.8, 0);

      if (!reduced) {
        coreMesh.rotation.y = t * 0.22;
        wireMesh.rotation.y = -t * 0.16;
        ring1.rotation.z = t * 0.12;
        ring2.rotation.z = -t * 0.09;
        worldGroup.rotation.y += (mouseX * 0.08 - worldGroup.rotation.y) * 0.04;
        worldGroup.rotation.x += (-mouseY * 0.04 - worldGroup.rotation.x) * 0.04;
      }

      renderer?.render(scene, camera);
    };
    animate();

    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("resize", onResize);
      disposables.forEach((d) => d.dispose());
      renderer?.dispose();
    };
  }, [theme]);

  if (fallback) {
    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 -z-10 bg-gradient-to-b from-bg via-bg-alt to-bg opacity-90"
      />
    );
  }

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden"
    />
  );
}
