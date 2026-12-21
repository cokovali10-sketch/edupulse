# PERFORMANCE_AUDIT_V4.md — Аудит производительности EduPulse 4.0

## 1. Оптимизация 3D (WebGL / Three.js)
- **Dynamic Import (`ssr: false`)**: `NeuralCoreDynamic` загружает Three.js только на клиенте и только на страницах, где присутствует сцена (Login, Landing, Admin/Student Dashboard), не утяжеляя внутренние маршруты.
- **IntersectionObserver**: цикл `requestAnimationFrame` пропускает рендеринг, когда 3D-блок прокручен за пределы экрана (`!visible`).
- **Ограниченный бюджет геометрии**: 1 икосаэдр + 1 каркас + 3 торуса + 6 сфер + 48 частиц (~1.5K треугольников, `devicePixelRatio` ограничен `<= 2`).
- **Доступность**: поддержка `prefers-reduced-motion` (остановка авто-вращения) и SVG/CSS fallback при отсутствии WebGL.

## 2. Анимации и Scroll
- Используются только GPU-ускоренные свойства (`transform`, `opacity`).
- `ScrollReveal` настроен с `viewport={{ once: true, amount: 0.12 }}`, что исключает повторные тяжёлые перерисовки при обратном скролле.
- `ScrollProgressBar` использует `useSpring` поверх `scrollYProgress` без React state re-renders на каждый пиксель прокрутки.

## 3. Результаты проверки
- `npx tsc --noEmit`: 0 ошибок.
- `npm test`: 6 файлов, 21 тест пройден.
- `npm run build`: успешная оптимизированная сборка (60 маршрутов, shared First Load JS ~103 kB).
