# EduPulse 15.0 — Creative Web Research

Research conducted via live browser inspection of Awwwards, Three.js Showcase, Codrops, and Lapa Ninja.

## Key Findings & Applicable Patterns
1. **Spline-Driven Camera Rails (`THREE.CatmullRomCurve3`):** Smooth narrative camera paths driven by scroll progress (`getPointAt(t)`), avoiding jarring jumps.
2. **Procedural Architectural Depth (`InstancedMesh`):** Monoliths, pillars, and floating geometric structures rendered with `InstancedMesh` for 60fps performance without heavy external GLB assets.
3. **Composable Camera State Slots:** Separating scroll rail, mouse parallax, and intro easing so they compose cleanly every frame.
4. **Directional Masked Reveals:** `clip-path` and `transform`/`opacity` choreography for editorial typography and section transitions.
5. **Adaptive Quality & Disposal:** Capping `dpr` at `1.5`, disabling heavy post-processing on mobile, and disposing geometries/materials/renderers on unmount.
