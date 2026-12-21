# EduPulse Engineering Workflows

- `/audit`: Full code, security, and database audit (`tsc`, `vitest`, route scan).
- `/implement`: Design -> Type-safe implementation -> `tsc` + `vitest` + `next build`.
- `/design`: Future Glass UI check + Desktop/Mobile visual verification.
- `/review`: Independent diff review for duplication, security, and edge cases.
- `/security`: RBAC, IDOR, tenant & parent-child isolation verification.
- `/performance`: Bundle size, LCP/CLS, and WebGL DPR/frame-rate check.
- `/test`: Run `npx tsc --noEmit`, `npm test`, and browser E2E flows.
- `/i18n`: Verify `RU`, `KZ`, and `EN` across all modified screens.
- `/3d`: Three.js shader/lighting check with `prefers-reduced-motion` and mobile fallback.
- `/release`: Production env check (`.env.example`), `/api/health`, and `next build`.
