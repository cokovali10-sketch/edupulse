# CHANGELOG_V3.md — EduPulse 3.0

## Радикальное визуальное преображение и критические исправления

### 1. Исправление входа в демо-аккаунты и улучшение AI-помощника
- **Демо-аккаунты (`login/page.tsx`, `app-shell.tsx`, `auth.ts`, `auth/login/route.ts`)**:
  - Устранено залипание кеша `useMe()` при переключении между ролями: добавлен `clearMeCache()` перед входом и при выходе.
  - Исправлено выставление cookie `sessionCookieOptions(isHttps)` для работы локального HTTP-сервера в `production`-режиме (`next start`) на `localhost` и локальных IP без потери безопасности на HTTPS.
- **EduPulse AI (`src/lib/ai/assistant.ts`)**:
  - Убраны сырые ISO-даты — все даты/время форматируются по-русски в часовом поясе центра.
  - Добавлены приветствия, сводка центра для `ADMIN` / `SUPER_ADMIN`, сводка проверки/рисков для `TEACHER`, сводка по всем привязанным детям для `PARENT`, а также рейтинг учеников (`/summary`, `/risk`, «рейтинг», «кто лучший», «что задали»).

### 2. Новая цветовая система и Motion-архитектура
- Полный уход от фиолетово-синей палитры к **Obsidian Emerald & Lime** (`#090D0B`, `#101713`, `#17211B`, `#202C24`, `#2B3930`, `#B7F36B`, `#62D6A5`, `#E1FFB5`, `#FF8C78`, `#E7C77B`, `#80D6DC`) + отдельная контрастная светлая тема.
- Создан `src/components/motion.tsx` (`PageTransition`, `StaggerGrid`, `StaggerItem`, `AnimatedNumber`).
- Добавлены `ProgressRing` и `ActivityHeatmap` в `src/components/ui.tsx`.
- Обновлены палитры всех графиков в `src/components/charts.tsx`.

### 3. Переработка ключевых экранов
- **Login & Landing (`src/app/login/page.tsx`, `src/app/page.tsx`)**: асимметричная editorial-композиция, полноэкранный showcase с Aurora-градиентом и кольцом телеметрии.
- **AppShell (`src/components/app-shell.tsx`)**: добавлена нижняя мобильная навигация (Bottom Bar) для основных разделов и `PageTransition`.
- **Все 5 ролей Dashboard**: добавлен отдельный `SuperAdminDashboardView` (`src/components/dashboard/super-admin-dashboard.tsx`), а `Admin`, `Teacher`, `Student` и `Parent` получили `AnimatedNumber`, `ProgressRing` и `ActivityHeatmap` на реальных данных SQLite.
