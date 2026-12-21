"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { useTheme } from "@/components/providers";
import { cn } from "@/components/ui";

export type QuantumMode = "idle" | "thinking" | "learning" | "focus" | "achievement" | "notification" | "transition";
export type QuantumVariant = "quantum" | "courses" | "analytics" | "portfolio";

function createGlowTexture(innerHex: string, midHex: string): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = 64;
  c.height = 64;
  const ctx = c.getContext("2d");
  if (!ctx) return null;
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)");
  g.addColorStop(0.24, innerHex);
  g.addColorStop(0.58, midHex);
  g.addColorStop(1, "rgba(0,0,0,0)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function NeuralCore({
  className,
  size = "md",
  interactive = true,
  mode = "idle",
  variant = "quantum",
}: {
  className?: string;
  size?: "sm" | "md" | "lg";
  interactive?: boolean;
  mode?: QuantumMode;
  variant?: QuantumVariant;
}) {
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

    const reduced =
      typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const isMobileViewport = typeof window !== "undefined" && window.innerWidth < 640;

    let renderer: THREE.WebGLRenderer | null = null;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isMobileViewport,
        alpha: true,
        powerPreference: isMobileViewport ? "low-power" : "high-performance",
      });
    } catch {
      setFallback(true);
      return;
    }

    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    renderer.setPixelRatio(dpr);
    renderer.setSize(el.clientWidth || 320, el.clientHeight || 320);
    el.innerHTML = "";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const camera = new THREE.PerspectiveCamera(
      38,
      (el.clientWidth || 1) / (el.clientHeight || 1),
      0.1,
      100,
    );
    // Safe camera distance so outer orbits & satellites never clip on any aspect ratio
    camera.position.set(0, 0, 8.2);

    const isLight = theme === "light";
    const pal = isLight
      ? { primary: 0x5b4ce6, secondary: 0x0891b2, champagne: 0xb4780c, glow1: "rgba(91,76,230,0.8)", glow2: "rgba(8,145,178,0.25)" }
      : { primary: 0xa78bfa, secondary: 0xe879f9, champagne: 0xe8d5ad, glow1: "rgba(232,121,249,0.9)", glow2: "rgba(167,139,250,0.3)" };

    const ambient = new THREE.AmbientLight(0xffffff, isLight ? 1.5 : 0.75);
    scene.add(ambient);

    const keyLight = new THREE.PointLight(pal.primary, isLight ? 3.5 : 6.4, 26);
    keyLight.position.set(4.2, 3.4, 5.0);
    scene.add(keyLight);

    const rimLight = new THREE.PointLight(pal.secondary, 5.6, 24);
    rimLight.position.set(-4.2, -2.6, 3.2);
    scene.add(rimLight);

    const fillLight = new THREE.PointLight(pal.champagne, 3.4, 22);
    fillLight.position.set(0.5, 4.6, -2.0);
    scene.add(fillLight);

    const root = new THREE.Group();
    scene.add(root);

    const modeCfg: Record<QuantumMode, { speed: number; glow: number }> = {
      idle: { speed: 1, glow: 1 },
      thinking: { speed: 1.8, glow: 1.35 },
      learning: { speed: 1.25, glow: 1.15 },
      focus: { speed: 0.7, glow: 0.9 },
      achievement: { speed: 1.45, glow: 1.5 },
      notification: { speed: 1.4, glow: 1.35 },
      transition: { speed: 2.0, glow: 1.2 },
    };
    const mCfg = modeCfg[mode];

    // 1. Central Iridescent Cosmic Core (variant-aware geometry)
    const coreGeo =
      variant === "analytics"
        ? new THREE.OctahedronGeometry(0.76, 1)
        : variant === "courses"
          ? new THREE.DodecahedronGeometry(0.72, 0)
          : variant === "portfolio"
            ? new THREE.TorusKnotGeometry(0.56, 0.16, 96, 18, 2, 3)
            : new THREE.IcosahedronGeometry(0.68, 1);

    const coreMat = new THREE.MeshStandardMaterial({
      color: pal.primary,
      emissive: mode === "achievement" ? pal.champagne : pal.secondary,
      emissiveIntensity: (isLight ? 0.2 : 0.36) * mCfg.glow,
      metalness: 0.9,
      roughness: 0.12,
      flatShading: variant !== "portfolio",
    });
    const coreMesh = new THREE.Mesh(coreGeo, coreMat);
    root.add(coreMesh);

    // 2. Counter-rotating Champagne kinetic cage
    const cageGeo = new THREE.IcosahedronGeometry(0.92, 0);
    const cageMat = new THREE.MeshBasicMaterial({
      color: pal.champagne,
      wireframe: true,
      transparent: true,
      opacity: isLight ? 0.28 : 0.24,
    });
    const cageMesh = new THREE.Mesh(cageGeo, cageMat);
    root.add(cageMesh);

    // 3. Two gyroscopic metallic astrolabe rings + 6 crystal satellites
    const orbits: { group: THREE.Group; sx: number; sy: number }[] = [];
    const anchors: THREE.Object3D[] = [];
    const torusGeos: THREE.TorusGeometry[] = [];
    const torusMats: THREE.Material[] = [];

    const ringConfigs = [
      { r: 1.56, tube: 0.016, tiltX: 1.05, tiltY: 0.42, color: pal.champagne, sx: 0.0018, sy: 0.0046, nodes: 3 },
      { r: 1.94, tube: 0.013, tiltX: -0.78, tiltY: 0.88, color: pal.primary, sx: -0.0016, sy: 0.0034, nodes: 3 },
    ];

    for (const cfg of ringConfigs) {
      const og = new THREE.Group();
      og.rotation.set(cfg.tiltX, cfg.tiltY, 0);
      const tGeo = new THREE.TorusGeometry(cfg.r, cfg.tube, 12, isMobileViewport ? 64 : 104);
      const tMat = new THREE.MeshStandardMaterial({
        color: cfg.color,
        emissive: cfg.color,
        emissiveIntensity: isLight ? 0.15 : 0.3,
        metalness: 0.92,
        roughness: 0.18,
      });
      torusGeos.push(tGeo);
      torusMats.push(tMat);
      og.add(new THREE.Mesh(tGeo, tMat));

      for (let k = 0; k < cfg.nodes; k++) {
        const ang = (k * Math.PI * 2) / cfg.nodes;
        const anchor = new THREE.Object3D();
        anchor.position.set(Math.cos(ang) * cfg.r, Math.sin(ang) * cfg.r, 0);
        og.add(anchor);
        anchors.push(anchor);
      }
      root.add(og);
      orbits.push({ group: og, sx: cfg.sx, sy: cfg.sy });
    }

    const satGeo = new THREE.OctahedronGeometry(0.085, 0);
    const satMat = new THREE.MeshStandardMaterial({
      color: pal.champagne,
      emissive: pal.secondary,
      emissiveIntensity: 0.7,
      metalness: 0.85,
      roughness: 0.15,
    });
    const instancedSats = new THREE.InstancedMesh(satGeo, satMat, anchors.length);
    scene.add(instancedSats);

    // 4. Contained cosmic starfield
    const pCount = isMobileViewport ? 40 : 85;
    const pPos = new Float32Array(pCount * 3);
    for (let i = 0; i < pCount; i++) {
      const radius = 1.4 + Math.random() * 1.25;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      pPos[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      pPos[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      pPos[i * 3 + 2] = radius * Math.cos(phi);
    }
    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute("position", new THREE.BufferAttribute(pPos, 3));
    const glowTex = createGlowTexture(pal.glow1, pal.glow2);
    const pMat = new THREE.PointsMaterial({
      color: pal.secondary,
      map: glowTex ?? undefined,
      size: 0.11,
      transparent: true,
      depthWrite: false,
      blending: isLight ? THREE.NormalBlending : THREE.AdditiveBlending,
      opacity: isLight ? 0.45 : 0.72,
    });
    const particles = new THREE.Points(pGeo, pMat);
    root.add(particles);

    let targetX = 0;
    let targetY = 0;
    let scrollOffset = 0;
    const onPointerMove = (e: PointerEvent) => {
      if (!interactive) return;
      const rect = el.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      targetX = ((e.clientX - rect.left) / rect.width - 0.5) * 0.58;
      targetY = ((e.clientY - rect.top) / rect.height - 0.5) * 0.45;
    };
    const onScroll = () => {
      scrollOffset = (window.scrollY || 0) * 0.0008;
    };
    if (interactive) {
      window.addEventListener("pointermove", onPointerMove, { passive: true });
      window.addEventListener("scroll", onScroll, { passive: true });
    }

    const ro = new ResizeObserver(() => {
      if (!renderer || !el.clientWidth || !el.clientHeight) return;
      camera.aspect = el.clientWidth / el.clientHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(el.clientWidth, el.clientHeight);
    });
    ro.observe(el);

    let visible = true;
    const io = new IntersectionObserver(
      (entries) => {
        visible = entries[0]?.isIntersecting ?? true;
      },
      { threshold: 0.05 },
    );
    io.observe(el);

    let raf = 0;
    let t = 0;
    const dummy = new THREE.Object3D();

    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!visible || !renderer) return;
      t += 0.016;

      if (!reduced) {
        coreMesh.rotation.y += 0.005 * mCfg.speed;
        coreMesh.rotation.x += 0.0022 * mCfg.speed;
        cageMesh.rotation.y -= 0.0032 * mCfg.speed;
        cageMesh.rotation.z += 0.0018 * mCfg.speed;
        particles.rotation.y -= 0.001 * mCfg.speed;
        for (const o of orbits) {
          o.group.rotation.x += o.sx * mCfg.speed;
          o.group.rotation.y += o.sy * mCfg.speed;
        }
      }

      root.rotation.y += (targetX + scrollOffset - root.rotation.y) * 0.06;
      root.rotation.x += (targetY - root.rotation.x) * 0.06;
      root.updateMatrixWorld(true);

      for (let i = 0; i < anchors.length; i++) {
        anchors[i].getWorldPosition(dummy.position);
        dummy.rotation.y = t * 1.4 + i;
        dummy.scale.setScalar(0.92 + 0.18 * Math.sin(t * 2.2 + i));
        dummy.updateMatrix();
        instancedSats.setMatrixAt(i, dummy.matrix);
      }
      instancedSats.instanceMatrix.needsUpdate = true;

      renderer.render(scene, camera);
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
      ro.disconnect();
      if (interactive) {
        window.removeEventListener("pointermove", onPointerMove);
        window.removeEventListener("scroll", onScroll);
      }
      coreGeo.dispose();
      coreMat.dispose();
      cageGeo.dispose();
      cageMat.dispose();
      torusGeos.forEach((g) => g.dispose());
      torusMats.forEach((m) => m.dispose());
      satGeo.dispose();
      satMat.dispose();
      instancedSats.dispose();
      pGeo.dispose();
      pMat.dispose();
      glowTex?.dispose();
      renderer?.dispose();
    };
  }, [theme, interactive, mode, variant]);

  const sizeCls =
    size === "lg"
      ? "h-[320px] sm:h-[400px] lg:h-[460px]"
      : size === "sm"
        ? "h-[185px]"
        : "h-[240px] sm:h-[300px]";

  if (fallback) {
    return (
      <div className={cn("relative flex items-center justify-center overflow-hidden rounded-3xl", sizeCls, className)}>
        <div className="h-36 w-36 rounded-full border border-primary/45 bg-gradient-to-br from-primary/25 via-secondary/20 to-transparent shadow-glow" />
      </div>
    );
  }

  return (
    <div
      ref={hostRef}
      aria-label="EduPulse Cosmic Kinetic 3D"
      className={cn("relative w-full select-none overflow-hidden", sizeCls, className)}
    />
  );
}
