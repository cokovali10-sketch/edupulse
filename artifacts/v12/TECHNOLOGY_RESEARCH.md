# EDUPULSE 12.0 — TECHNOLOGY RESEARCH

| Technology | Purpose | Compatibility | Decision |
|---|---|---|---|
| Next.js 15 App Router + React 19 | SSR/RSC, Streaming, 67 routes | Core stack | **Adopted** |
| Three.js + UnrealBloomPass + PMREM | Planetary Intelligence Engine | WebGL2 | **Adopted** |
| Framer Motion | Spring physics & scroll storytelling | React 19 | **Adopted** |
| WebGPU | Experimental compute/shaders | Limited browser support | **Deferred (WebGL2 primary)** |
| GSAP | Extra animation engine | Redundant with Framer Motion | **Rejected (avoid conflict)** |
| Supabase Postgres (`pg`) | Persistent cloud DB for Vercel | Pooler configured | **Staged (async repo)** |
