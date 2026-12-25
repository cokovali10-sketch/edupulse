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

    const dpr = isMobile ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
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
    scene.add(new THREE.AmbientLight(isLight ? 0xdbeafe : 0x1e293b, isLight ? 1.55 : 0.72));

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

    // 3b. EduPulse Global Learning Network (pinned directly to Earth continents)
    const networkGroup = new THREE.Group();
    earth.add(networkGroup);

    const disposables: Array<{ dispose: () => void }> = [];

    const latLonToVec3 = (lat: number, lon: number, r: number) => {
      const phi = (90 - lat) * (Math.PI / 180);
      const theta = (lon + 180) * (Math.PI / 180);
      return new THREE.Vector3(
        -r * Math.sin(phi) * Math.cos(theta),
        r * Math.cos(phi),
        r * Math.sin(phi) * Math.sin(theta),
      );
    };

    const hubs = [
      { name: "Kokshetau", lat: 53.28, lon: 69.37, color: 0xf59e0b, primary: true },
      { name: "London", lat: 51.5, lon: -0.12, color: 0x38bdf8, primary: false },
      { name: "Berlin", lat: 52.52, lon: 13.4, color: 0x818cf8, primary: false },
      { name: "Dubai", lat: 25.2, lon: 55.27, color: 0x10b981, primary: false },
      { name: "Tokyo", lat: 35.67, lon: 139.65, color: 0x38bdf8, primary: false },
      { name: "New York", lat: 40.71, lon: -74.0, color: 0x818cf8, primary: false },
      { name: "Sydney", lat: -33.87, lon: 151.21, color: 0xfb7185, primary: false },
    ];

    const hubGeo = new THREE.SphereGeometry(isMobile ? 0.022 : 0.028, 12, 12);
    const primaryHubGeo = new THREE.SphereGeometry(isMobile ? 0.036 : 0.044, 16, 16);
    const haloRingGeo = new THREE.RingGeometry(0.036, 0.056, 24);
    disposables.push(hubGeo, primaryHubGeo, haloRingGeo);

    const pulseHalos: Array<{ mesh: THREE.Mesh; phase: number; baseScale: number }> = [];
    const hubVectors: THREE.Vector3[] = [];

    hubs.forEach((hub, idx) => {
      const pos = latLonToVec3(hub.lat, hub.lon, radius * 1.008);
      hubVectors.push(pos);

      const mat = new THREE.MeshBasicMaterial({ color: hub.color });
      const beacon = new THREE.Mesh(hub.primary ? primaryHubGeo : hubGeo, mat);
      beacon.position.copy(pos);
      networkGroup.add(beacon);

      const haloMat = new THREE.MeshBasicMaterial({
        color: hub.color,
        transparent: true,
        opacity: hub.primary ? 0.72 : 0.48,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      const halo = new THREE.Mesh(haloRingGeo, haloMat);
      halo.position.copy(latLonToVec3(hub.lat, hub.lon, radius * 1.012));
      halo.lookAt(pos.clone().multiplyScalar(2));
      networkGroup.add(halo);
      pulseHalos.push({ mesh: halo, phase: idx * 0.9, baseScale: hub.primary ? 1.55 : 0.95 });
      disposables.push(mat, haloMat);
    });

    // Subtle atlas equator & prime meridian rings on Earth surface
    const atlasMat = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: isLight ? 0.14 : 0.18,
      depthWrite: false,
    });
    const equatorGeo = new THREE.TorusGeometry(radius * 1.005, 0.0025, 6, 96);
    const equator = new THREE.Mesh(equatorGeo, atlasMat);
    equator.rotation.x = Math.PI / 2;
    networkGroup.add(equator);
    const meridianGeo = new THREE.TorusGeometry(radius * 1.005, 0.002, 6, 96);
    const meridian = new THREE.Mesh(meridianGeo, atlasMat);
    meridian.rotation.y = Math.PI * 0.38; // passes near Kazakhstan/Eurasia
    networkGroup.add(meridian);
    disposables.push(equatorGeo, meridianGeo, atlasMat);

    // Curved knowledge arcs connecting Kokshetau hub to global learning centers
    const arcPulses: Array<{ curve: THREE.CatmullRomCurve3; mesh: THREE.Mesh; speed: number; offset: number }> = [];
    const packetGeo = new THREE.SphereGeometry(isMobile ? 0.018 : 0.024, 10, 10);
    disposables.push(packetGeo);

    const homePos = hubVectors[0];
    for (let i = 1; i < hubVectors.length; i++) {
      const targetPos = hubVectors[i];
      const dist = homePos.distanceTo(targetPos);
      const mid = homePos.clone().add(targetPos).multiplyScalar(0.5);
      mid.normalize().multiplyScalar(radius + Math.min(0.85, dist * 0.28));

      const curve = new THREE.CatmullRomCurve3([homePos, mid, targetPos]);
      const tubeGeo = new THREE.TubeGeometry(curve, isMobile ? 24 : 40, isMobile ? 0.004 : 0.0055, 6, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: i % 2 === 0 ? 0x6366f1 : 0x38bdf8,
        transparent: true,
        opacity: isLight ? 0.38 : 0.52,
        depthWrite: false,
      });
      const arcMesh = new THREE.Mesh(tubeGeo, tubeMat);
      networkGroup.add(arcMesh);
      disposables.push(tubeGeo, tubeMat);

      const packetMat = new THREE.MeshBasicMaterial({
        color: i % 3 === 0 ? 0xf59e0b : 0x38bdf8,
        transparent: true,
        opacity: 0.95,
      });
      const packet = new THREE.Mesh(packetGeo, packetMat);
      networkGroup.add(packet);
      disposables.push(packetMat);
      arcPulses.push({ curve, mesh: packet, speed: 0.16 + (i % 3) * 0.045, offset: i * 0.17 });
    }

    // Secondary cross-continental knowledge arcs (London↔New York, Berlin↔Tokyo, Dubai↔Sydney)
    const crossPairs: Array<[number, number, number]> = [
      [1, 5, 0x38bdf8],
      [2, 4, 0x818cf8],
      [3, 6, 0x10b981],
    ];
    crossPairs.forEach(([aIdx, bIdx, colorHex], k) => {
      const a = hubVectors[aIdx];
      const b = hubVectors[bIdx];
      const dist = a.distanceTo(b);
      const mid = a.clone().add(b).multiplyScalar(0.5);
      mid.normalize().multiplyScalar(radius + Math.min(0.68, dist * 0.22));
      const curve = new THREE.CatmullRomCurve3([a, mid, b]);
      const tubeGeo = new THREE.TubeGeometry(curve, isMobile ? 20 : 32, isMobile ? 0.003 : 0.004, 6, false);
      const tubeMat = new THREE.MeshBasicMaterial({
        color: colorHex,
        transparent: true,
        opacity: isLight ? 0.26 : 0.36,
        depthWrite: false,
      });
      networkGroup.add(new THREE.Mesh(tubeGeo, tubeMat));
      disposables.push(tubeGeo, tubeMat);

      const pMat = new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 });
      const pkt = new THREE.Mesh(packetGeo, pMat);
      networkGroup.add(pkt);
      disposables.push(pMat);
      arcPulses.push({ curve, mesh: pkt, speed: 0.12 + k * 0.03, offset: 0.4 + k * 0.22 });
    });

    // 3c. Knowledge Astrolabe Orbital Rings & 5 Color-Coded Role Satellites
    const orbitGroup = new THREE.Group();
    root.add(orbitGroup);

    const orbitRadius1 = radius * 1.34;
    const orbitRingGeo1 = new THREE.TorusGeometry(orbitRadius1, 0.008, 12, 128);
    const orbitRingMat1 = new THREE.MeshBasicMaterial({
      color: 0x38bdf8,
      transparent: true,
      opacity: isLight ? 0.26 : 0.36,
    });
    const orbitRing1 = new THREE.Mesh(orbitRingGeo1, orbitRingMat1);
    orbitRing1.rotation.x = Math.PI * 0.42;
    orbitRing1.rotation.y = 0.24;
    orbitGroup.add(orbitRing1);

    const orbitRadius2 = radius * 1.52;
    const orbitRingGeo2 = new THREE.TorusGeometry(orbitRadius2, 0.006, 12, 128);
    const orbitRingMat2 = new THREE.MeshBasicMaterial({
      color: 0x6366f1,
      transparent: true,
      opacity: isLight ? 0.2 : 0.3,
    });
    const orbitRing2 = new THREE.Mesh(orbitRingGeo2, orbitRingMat2);
    orbitRing2.rotation.x = -Math.PI * 0.35;
    orbitRing2.rotation.y = -0.32;
    orbitGroup.add(orbitRing2);

    // Subtle astrolabe degree ticks along outer ring (XY plane)
    const tickCount = isMobile ? 24 : 48;
    const tickGeo = new THREE.BoxGeometry(0.008, 0.055, 0.008);
    const tickMat = new THREE.MeshBasicMaterial({
      color: isLight ? 0x4f46e5 : 0x94a3b8,
      transparent: true,
      opacity: isLight ? 0.35 : 0.42,
    });
    const ticks = new THREE.InstancedMesh(tickGeo, tickMat, tickCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < tickCount; i++) {
      const angle = (i / tickCount) * Math.PI * 2;
      const major = i % 6 === 0;
      dummy.position.set(Math.cos(angle) * orbitRadius2, Math.sin(angle) * orbitRadius2, 0);
      dummy.rotation.set(0, 0, angle - Math.PI / 2);
      dummy.scale.set(1, major ? 1.9 : 0.8, 1);
      dummy.updateMatrix();
      ticks.setMatrixAt(i, dummy.matrix);
    }
    orbitRing2.add(ticks);
    disposables.push(tickGeo, tickMat);

    // 5 Role Satellites with trailing orbit arcs riding directly ON orbitRing1 (XY plane: z = 0)
    const roleColors = [0x6366f1, 0x38bdf8, 0xf59e0b, 0x10b981, 0xfb7185];
    const nodeGeo = new THREE.SphereGeometry(isMobile ? 0.036 : 0.044, 16, 16);
    const nodeHaloGeo = new THREE.SphereGeometry(isMobile ? 0.07 : 0.088, 14, 14);
    const trailGeo = new THREE.TorusGeometry(orbitRadius1, 0.009, 8, 24, 0.34);
    disposables.push(nodeGeo, nodeHaloGeo, trailGeo);

    roleColors.forEach((hex, i) => {
      const angle = (i / roleColors.length) * Math.PI * 2;
      const x = Math.cos(angle) * orbitRadius1;
      const y = Math.sin(angle) * orbitRadius1;

      const nodeMat = new THREE.MeshBasicMaterial({ color: hex });
      const node = new THREE.Mesh(nodeGeo, nodeMat);
      node.position.set(x, y, 0);
      orbitRing1.add(node);

      const glowMat = new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: 0.24,
        depthWrite: false,
      });
      const glow = new THREE.Mesh(nodeHaloGeo, glowMat);
      glow.position.set(x, y, 0);
      orbitRing1.add(glow);

      const trailMat = new THREE.MeshBasicMaterial({
        color: hex,
        transparent: true,
        opacity: isLight ? 0.35 : 0.5,
        depthWrite: false,
      });
      const trail = new THREE.Mesh(trailGeo, trailMat);
      trail.rotation.z = angle - 0.34;
      orbitRing1.add(trail);
      disposables.push(nodeMat, glowMat, trailMat);
    });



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
      if (isMobile || reduced) return;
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
    const clock = new THREE.Clock();

    const tick = () => {
      raf = requestAnimationFrame(tick);
      if (!renderer || document.hidden) return;

      const elapsed = clock.getElapsedTime();
      smoothProgress += (scrollProgress - smoothProgress) * 0.06;
      const p = smoothProgress;

      const desktopShiftX = isMobile ? 0 : (1 - Math.min(1, p * 2.8)) * 2.25;
      root.position.x += (desktopShiftX - root.position.x) * 0.06;
      root.rotation.y = p * Math.PI * 1.6 + pointerX;
      root.rotation.x = Math.sin(p * Math.PI) * 0.18 + pointerY;

      if (!reduced) {
        earth.rotation.y += 0.0014;
        clouds.rotation.y += 0.0019;
        orbitRing1.rotation.z += 0.0018;
        orbitRing2.rotation.z -= 0.0011;

        for (const h of pulseHalos) {
          const wave = 0.5 + 0.5 * Math.sin(elapsed * 2.4 + h.phase);
          h.mesh.scale.setScalar(h.baseScale * (0.85 + wave * 0.55));
          const m = h.mesh.material as THREE.MeshBasicMaterial;
          m.opacity = 0.72 - wave * 0.42;
        }

        for (const ap of arcPulses) {
          const u = (elapsed * ap.speed + ap.offset) % 1;
          ap.mesh.position.copy(ap.curve.getPointAt(u));
        }

        // Gentle twinkling parallax starfield
        starMat.opacity = 0.5 + Math.sin(elapsed * 0.9) * 0.14;
        stars.position.y = p * 0.65;
        stars.rotation.z = elapsed * 0.004;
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
      disposables.forEach((d) => d.dispose());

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
