# EDUPULSE — ENGINEERING RULES & AGENT ARCHITECTURE

## Mandatory Engineering Rules
1. Перед изменением кода изучать существующую архитектуру.
2. Не переписывать рабочие модули без необходимости.
3. Использовать Context7 для проверки актуальных API.
4. Не выдумывать функции библиотек.
5. Соблюдать TypeScript strict (`npx tsc --noEmit`).
6. Не создавать огромные компоненты.
7. Не дублировать бизнес-логику.
8. Не помещать секреты в клиентский код.
9. Не игнорировать ошибки TypeScript.
10. Не отключать тесты ради прохождения сборки.
11. Не создавать декоративные кнопки без функциональности.
12. Не использовать фиктивные данные в production.
13. Не ухудшать доступность и мобильную адаптацию.
14. Проверять производительность после визуальных изменений.
15. Проверять локализацию RU/KZ/EN после изменений интерфейса.

## Subagents
- `principal-architect` — архитектура, PostgreSQL/SQLite, multi-tenancy
- `senior-ui-ux-engineer` — Future Glass UI, Three.js, адаптивность
- `senior-full-stack-engineer` — Next.js API, TypeScript, Auth/RBAC
- `performance-engineer` — Core Web Vitals, WebGL, бандл
- `qa-security-engineer` — Vitest, Playwright, RBAC/IDOR аудит
