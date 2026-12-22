# EduPulse 14.0 — Design Direction

## 1. Evaluated Concepts

### Concept A — Obsidian Intelligence (SELECTED)
- **Character:** Deep graphite/obsidian surfaces (`#0B0D12` / `#11141C`), razor-sharp `1px` hairline borders, high-contrast typography, restrained electric-indigo (`#6366F1`) & cyan-teal (`#0EA5E9`) accents, layered elevation without heavy blur/glow, and a crisp daylight counterpart (`#F8FAFC` / `#FFFFFF`).
- **Impression:** Linear + Stripe + Intelligent EdTech SaaS.
- **Why Selected:** Highest readability for dense academic data (tables, gradebooks, schedules, analytics), zero visual fatigue, works equally well for `SUPER_ADMIN`, `ADMIN`, `TEACHER`, `STUDENT`, and `PARENT`, and eliminates generic AI-generated purple-glow/glassmorphism clichés.

### Concept B — Aurora Learning
- **Character:** Light-first warm canvas with expressive gradients and playful accents.
- **Impression:** Brilliant + Duolingo.
- **Why Not Primary:** Less suited for dense administrative/analytics workflows; however, its tactile micro-interactions and mastery-progress clarity are integrated into Student/Learning modules.

### Concept C — Crystal Intelligence
- **Character:** Spatial translucent surfaces and geometric 3D metaphors.
- **Why Not Primary:** Translucent glassmorphism reduces contrast on low-end screens and risks GPU overhead; we retain only a lightweight, GPU-safe 3D Knowledge Core on the landing/knowledge-map with automatic fallback.

## 2. Core Design Principles for EduPulse 14.0
1. **Precision & Clarity:** Hairline `1px` borders, tabular numerals (`tabular-nums`), and clear typographic hierarchy.
2. **Role-Specific Priority:** Every role (`SUPER_ADMIN`, `ADMIN`, `TEACHER`, `STUDENT`, `PARENT`) sees its own information architecture.
3. **Purposeful Motion:** `transform` and `opacity` only, `prefers-reduced-motion` respected, staggered reveals without blocking critical content.
4. **Honest Data:** Zero fake metrics or placeholder Lorem Ipsum; real database-backed states and meaningful empty states.
