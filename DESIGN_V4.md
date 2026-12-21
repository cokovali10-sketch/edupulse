# DESIGN_V4.md — EduPulse 4.0 Ultra Premium 3D Glass Design System

## 1. Визуальная концепция
**Premium Futuristic EdTech / Liquid Glass / 3D Spatial Interface / Cinematic Motion Design.**
Глубокие обсидианово-изумрудные поверхности с многослойным стеклом, верхним бликовым кантом (`inset 0 1px 0 var(--glass-specular)`), точным лаймовым акцентом `#B7F36B` и настоящим WebGL 3D-объектом **EduPulse Neural Core**.

## 2. Бренд и логотип (`src/components/brand-logo.tsx`, `src/app/layout.tsx`)
- Геометрическая пространственная призма (шестиугольник знаний + абстрактный импульс `E` с нейроузлом).
- Варианты: `full` (сайдбар, лендинг), `compact` (свёрнутая панель), `hero` (экран входа), плюс синхронный SVG-favicon.
- Микроанимация появления и spring-реакция при наведении.

## 3. Типографика (`src/app/layout.tsx`, `src/app/globals.css`)
- **Display & Numeric**: `Space Grotesk` (выразительные заголовки, `tracking-[-0.03em]`, `tabular-nums` для XP, процентов и счётчиков).
- **Body & UI**: `Plus Jakarta Sans` (высокая читаемость на десктопе и мобильных экранах).

## 4. Цветовая система
### Тёмная тема (`#080D0B`)
- `Background`: `#080D0B` · `Secondary`: `#0D1511` · `Surface`: `#121C16` · `Elevated`: `#19261E`
- `Border`: `rgba(190, 240, 200, 0.12)`
- `Primary`: `#B7F36B` (`on-primary`: `#080D0B`) · `Secondary`: `#65D9A5` · `Highlight`: `#E2FFB8`
- `Main Text`: `#F3F8F2` · `Secondary Text`: `#A2B0A5` · `Muted`: `#718078`
- Акценты данных: Coral `#FF907E`, Gold `#E8C77D`, Cyan `#80D6DC`.

### Светлая тема (`#F4F7F3`)
- `Background`: `#F4F7F3` · `Secondary`: `#E9F0EA` · `Surface`: `#FFFFFF` · `Elevated`: `#F2F7F2`
- `Primary`: `#226C48` (`on-primary`: `#FFFFFF`) · `Secondary`: `#0F766E` · `Text`: `#0C140F`.

## 5. 3D Neural Core (`src/components/three/neural-core.tsx`)
- Реализован на **Three.js** с динамическим импортом (`ssr: false` в `neural-core-dynamic.tsx`).
- Содержит центральный икосаэдр с физическим материалом и каркасной оболочкой, 3 наклонных орбитальных кольца со светящимися узлами и 48 лёгких пространственных частиц.
- Автоматическая пауза рендеринга вне viewport (`IntersectionObserver`), реакция на курсор и fallback при отсутствии WebGL / `prefers-reduced-motion`.
