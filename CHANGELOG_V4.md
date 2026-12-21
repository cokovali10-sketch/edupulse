# CHANGELOG_V4.md — EduPulse 4.0

## Основные изменения
1. **Брендинг и логотип**:
   - Создан уникальный геометрический логотип [brand-logo.tsx](file:///D:/edupulse/src/components/brand-logo.tsx) (`full`, `compact`, `hero`) и обновлён SVG-favicon в [layout.tsx](file:///D:/edupulse/src/app/layout.tsx).
2. **Типографика и Liquid Glass**:
   - Подключены шрифты **Space Grotesk** и **Plus Jakarta Sans**; добавлены `tabular-nums` для числовых KPI.
   - Усилен многослойный Liquid Glass (`backdrop-filter: blur(26px–34px) saturate(165–180%)`, внутренний бликовый кант `--glass-specular`) в [globals.css](file:///D:/edupulse/src/app/globals.css) и [tailwind.config.ts](file:///D:/edupulse/tailwind.config.ts).
3. **3D-объект EduPulse Neural Core**:
   - Установлен `three` и `@types/three`; создан [neural-core.tsx](file:///D:/edupulse/src/components/three/neural-core.tsx) и ленивый обёрточный компонент [neural-core-dynamic.tsx](file:///D:/edupulse/src/components/three/neural-core-dynamic.tsx).
   - Интегрирован в [login/page.tsx](file:///D:/edupulse/src/app/login/page.tsx), [page.tsx](file:///D:/edupulse/src/app/page.tsx), [admin-dashboard.tsx](file:///D:/edupulse/src/components/dashboard/admin-dashboard.tsx) и [student-dashboard.tsx](file:///D:/edupulse/src/components/dashboard/student-dashboard.tsx).
4. **Motion & Scroll Experience**:
   - В [motion.tsx](file:///D:/edupulse/src/components/motion.tsx) добавлены `ScrollProgressBar` и `ScrollReveal` (`IntersectionObserver`), подключены в [app-shell.tsx](file:///D:/edupulse/src/components/app-shell.tsx), на лендинге и дашбордах.
5. **Telegram-бот и доступ с мобильных устройств**:
   - Настроен токен `@EdupulseAiBot` (`TELEGRAM_BOT_TOKEN` и `TELEGRAM_POLLING=true` в `.env`), проверен `getMe` и запущен polling-процесс.
   - Сервер настроен для приёма подключений по локальной сети (LAN) с телефонов (`0.0.0.0:3000`) и корректной работы HttpOnly cookie по локальному HTTP.
