# EduPulse 17.0 — Performance Report

- **CSS / GPU:** Replaced heavy `blur(40px)` and multi-layer radial gradients on `.surface-elevated` / `.glass-panel` with crisp `1px` hairline borders and solid surfaces, reducing composite overhead across all 68 routes.
- **3D Scene:** `CosmicScrollDynamic` uses `dpr <= 1.5`, dynamic import (`ssr: false`), and `prefers-reduced-motion` support.
- **Build Output:** `next build` passes cleanly across all 68 routes (`103 kB` shared first-load JS).
