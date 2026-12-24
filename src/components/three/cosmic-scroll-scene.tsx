"use client";

import React, { useEffect, useRef, useState } from "react";
import * as THREE from "three";
import { EffectComposer } from "three/examples/jsm/postprocessing/EffectComposer.js";
import { RenderPass } from "three/examples/jsm/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/examples/jsm/postprocessing/UnrealBloomPass.js";
import { OutputPass } from "three/examples/jsm/postprocessing/OutputPass.js";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { useTheme } from "@/components/providers";

/**
 * Photorealistic 2K Earth with separate rotating cloud layer, normal relief,
 * ocean specular reflections, and cinematic rim lighting driven by scroll.
 */
export function CosmicScrollScene() {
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
    renderer.toneMappingExposure = 1.08;
    el.innerHTML = "";
    el.appendChild(renderer.domElement);

    const scene = new THREE.Scene();
    const pmrem = new THREE.PMREMGenerator(renderer);
    const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = envTex;

    const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.1, 100);
    camera.position.set(0, 0, 7.1);

    let composer: EffectComposer | null = null;
    if (!isMobile) {
      composer = new EffectComposer(renderer);
      composer.addPass(new RenderPass(scene, camera));
      const bloomPass = new UnrealBloomPass(
        new THREE.Vector2(window.innerWidth, window.innerHeight),
        0.38,
        0.65,
        0.78
      );
      composer.addPass(bloomPass);
      composer.addPass(new OutputPass());
    }

    const isLight = theme === "light";
    scene.add(new THREE.AmbientLight(0x2a1f3d, isLight ? 1.8 : 0.65));

    // Cinematic angled sunlight
    const sun = new THREE.DirectionalLight(0xfff5e4, 2.8);
    sun.position.set(5, 2.5, 4);
    scene.add(sun);

    // Subtle Obsidian Intelligence cyan-indigo rim light on the dark side
    const rim = new THREE.DirectionalLight(0x38bdf8, 1.35);
    rim.position.set(-5, -2, -3);
    scene.add(rim);

    const root = new THREE.Group();
    scene.add(root);

    const texLoader = new THREE.TextureLoader();
    const colorMap = texLoader.load("/textures/planet/earth_atmos_2048.jpg");
    colorMap.colorSpace = THREE.SRGBColorSpace;
    const normalMap = texLoader.load("/textures/planet/earth_normal_2048.jpg");
    const specMap = texLoader.load("/textures/planet/earth_specular_2048.jpg");
    const cloudsMap = texLoader.load("/textures/planet/earth_clouds_1024.png");

    // 1. Photorealistic Earth Sphere
    const radius = isMobile ? 1.45 : 1.85;
    const earthGeo = new THREE.SphereGeometry(radius, isMobile ? 40 : 64, isMobile ? 40 : 64);
    const earthMat = new THREE.MeshPhongMaterial({
      map: colorMap,
      normalMap,
      normalScale: new THREE.Vector2(0.85, 0.85),
      specularMap: specMap,
      specular: new THREE.Color(0x555566),
      shininess: 22,
    });
    const earth = new THREE.Mesh(earthGeo, earthMat);
    earth.rotation.z = 0.32;
    root.add(earth);

    // 2. Separate Rotating Cloud Layer
    const cloudGeo = new THREE.SphereGeometry(radius * 1.016, isMobile ? 36 : 64, isMobile ? 36 : 64);
    const cloudMat = new THREE.MeshLambertMaterial({
      map: cloudsMap,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    const clouds = new THREE.Mesh(cloudGeo, cloudMat);
    clouds.rotation.z = 0.32;
    root.add(clouds);

    // 3. Fresnel Atmospheric Scattering Shader
    const atmoGeo = new THREE.SphereGeometry(radius * 1.12, 40, 40);
    const atmoMat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.BackSide,
      blending: THREE.AdditiveBlending,
      uniforms: {
        uColor: { value: new THREE.Color(0x6366f1) },
      },
      vertexShader: `
        varying vec3 vNormal;
        void main() {
          vNormal = normalize(normalMatrix * normal);
          gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
        }
      `,
      fragmentShader: `
        uniform vec3 uColor;
        varying vec3 vNormal;
        void main() {
          float intensity = pow(0.62 - dot(vNormal, vec3(0.0, 0.0, 1.0)), 3.2);
          gl_FragColor = vec4(uColor, clamp(intensity, 0.0, 0.85));
        }
      `,
    });
    const atmo = new THREE.Mesh(atmoGeo, atmoMat);
    root.add(atmo);

    // 3b. Precision Orbital Knowledge Rings & 5 Role Satellites
    const orbitGroup = new THREE.Group();
    root.add(orbitGroup);

    const orbitRingGeo1 = new THREE.TorusGeometry(radius * 1.34, 0.008, 12, 120);
    const orbitRingMat1 = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: isLight ? 0.25 : 0.34,
    });
    const orbitRing1 = new THREE.Mesh(orbitRingGeo1, orbitRingMat1);
    orbitRing1.rotation.x = Math.PI * 0.42;
    orbitRing1.rotation.y = 0.24;
    orbitGroup.add(orbitRing1);

    const orbitRingGeo2 = new THREE.TorusGeometry(radius * 1.5, 0.006, 12, 120);
    const orbitRingMat2 = new THREE.MeshBasicMaterial({
      color: 0x6366f1,
      transparent: true,
      opacity: isLight ? 0.2 : 0.28,
    });
    const orbitRing2 = new THREE.Mesh(orbitRingGeo2, orbitRingMat2);
    orbitRing2.rotation.x = -Math.PI * 0.35;
    orbitRing2.rotation.y = -0.32;
    orbitGroup.add(orbitRing2);

    const nodeGeo = new THREE.SphereGeometry(isMobile ? 0.036 : 0.044, 16, 16);
    const nodeMat = new THREE.MeshBasicMaterial({ color: 0x38bdf8 });
    for (let i = 0; i < 5; i++) {
      const angle = (i / 5) * Math.PI * 2;
      const node = new THREE.Mesh(nodeGeo, nodeMat);
      node.position.set(Math.cos(angle) * radius * 1.34, 0, Math.sin(angle) * radius * 1.34);
      orbitRing1.add(node);
    }



    // 4. Deep Space Stars
    const starCount = isMobile ? 80 : 220;
    const starPos = new Float32Array(starCount * 3);
    for (let i = 0; i < starCount; i++) {
      starPos[i * 3] = (Math.random() - 0.5) * 18;
      starPos[i * 3 + 1] = (Math.random() - 0.5) * 12;
      starPos[i * 3 + 2] = -2 - Math.random() * 8;
    }
    const starGeo = new THREE.BufferGeometry();
    starGeo.setAttribute("position", new THREE.BufferAttribute(starPos, 3));
    const starMat = new THREE.PointsMaterial({ color: 0xf6f2fa, size: 0.045, transparent: true, opacity: 0.65 });
    const stars = new THREE.Points(starGeo, starMat);
    scene.add(stars);

    let scrollProgress = 0;
    let smoothProgress = 0;
    let pointerX = 0;
    let pointerY = 0;

    const onScroll = () => {
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
      scrollProgress = Math.min(1, Math.max(0, window.scrollY / max));
    };
    const onPointer = (e: PointerEvent) => {
      pointerX = (e.clientX / window.innerWidth - 0.5) * 0.25;
      pointerY = (e.clientY / window.innerHeight - 0.5) * 0.18;
    };
    const onResize = () => {
      if (!renderer) return;
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
      composer?.setSize(window.innerWidth, window.innerHeight);
    };

    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("pointermove", onPointer, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    onScroll();

    let raf = 0;

    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!renderer || document.hidden) return;

      smoothProgress += (scrollProgress - smoothProgress) * 0.06;
      const p = smoothProgress;

      const desktopShiftX = isMobile ? 0 : (1 - Math.min(1, p * 2.8)) * 1.95;
      root.position.x += (desktopShiftX - root.position.x) * 0.06;
      root.rotation.y = p * Math.PI * 1.6 + pointerX;
      root.rotation.x = Math.sin(p * Math.PI) * 0.18 + pointerY;

      if (!reduced) {
        earth.rotation.y += 0.0014;
        clouds.rotation.y += 0.0019;
        orbitRing1.rotation.z += 0.0018;
        orbitRing2.rotation.z -= 0.0012;
      }

      camera.position.y = Math.sin(p * Math.PI) * 0.28;
      camera.position.z = 7.1 - Math.sin(p * Math.PI) * 0.55;
      camera.lookAt(0, 0, 0);

      const scale = 1 + Math.sin(p * Math.PI) * 0.14;
      root.scale.setScalar(scale);

      if (composer) {
        composer.render();
      } else {
        renderer.render(scene, camera);
      }
    };
    tick();

    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("pointermove", onPointer);
      window.removeEventListener("resize", onResize);
      earthGeo.dispose();
      earthMat.dispose();
      cloudGeo.dispose();
      cloudMat.dispose();
      atmoGeo.dispose();
      atmoMat.dispose();
      orbitRingGeo1.dispose();
      orbitRingMat1.dispose();
      orbitRingGeo2.dispose();
      orbitRingMat2.dispose();
      nodeGeo.dispose();
      nodeMat.dispose();

      starGeo.dispose();
      starMat.dispose();
      colorMap.dispose();
      normalMap.dispose();
      specMap.dispose();
      cloudsMap.dispose();
      composer?.dispose();
      envTex.dispose();
      pmrem.dispose();
      renderer?.dispose();
    };
  }, [theme]);

  if (fallback) return null;

  return <div ref={hostRef} aria-hidden className="pointer-events-none fixed inset-0 z-0 overflow-hidden" />;
}
