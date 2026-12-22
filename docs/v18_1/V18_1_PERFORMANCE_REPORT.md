# EduPulse 18.1 — Performance Report

- **First Load JS:** `103 kB` shared across all routes; `/` `201 kB`, `/dashboard` `358 kB`.
- **3D Scene (`CosmicScrollDynamic`):** Preserved on `/`, dynamically loaded (`ssr: false`), `dpr <= 1.5`, `prefers-reduced-motion` supported.
- **Backdrop-Filter:** Scoped cleanly to the 6 glass tiers (`14px–22px` blur) without `40px` full-page blur bottlenecks.
