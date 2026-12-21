# EduPulse Engineering Rules
- TypeScript strict mode: zero errors allowed (`npx tsc --noEmit`).
- All API mutations must enforce server-side RBAC and `orgId` tenant isolation.
- All UI changes must be verified in `RU`, `KZ`, and `EN` and on mobile (`390x844`).
- Never commit `.env.local` or database credentials.
