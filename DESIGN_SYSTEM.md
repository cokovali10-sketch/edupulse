# EDUPULSE X — DESIGN SYSTEM (EDUVERSE)

## 1. Концепция и арт-дирекция
**Eduverse** — цифровая интеллектуальная образовательная вселенная. Эстетика вдохновлена точностью **Linear**, типографической дисциплиной **Stripe** и пространственной глубиной **Apple Spatial UI**.

## 2. Цветовая система

### Dark Theme — Obsidian Aurora (Основная)
| Токен | Значение | Назначение |
|---|---|---|
| `--c-bg` | `#080A10` | Основной фон пространства |
| `--c-bg-alt` | `#0C101A` | Поля ввода, вторичные подложки |
| `--c-sidebar` | `#0A0D16` | Навигационная панель |
| `--c-surface` | `#101523` | Плотные карточки, таблицы |
| `--c-elevated` | `#171D2B` | Приподнятые панели, активные блоки |
| `--c-primary` | `#8875FF` | Главный акцент, CTA, активные состояния |
| `--c-secondary` | `#65DDF2` | Интеллект-акцент, графики, 3D-импульсы |
| `--c-accent` | `#A7D9FF` | Тонкие световые канты, ссылки |
| `--c-text` | `#F4F5FC` | Основной текст |
| `--c-text-2` | `#A8B0C6` | Подзаголовки, описания |
| `--c-muted` | `#929BB0` | Второстепенные подписи |

### Light Theme — Pearl & Frosted Lavender
- Фон `#F6F8FC`, поверхности `#FFFFFF`, приподнятые `#F4F7FE`, Primary `#5B4CE6`, Secondary `#0891B2`, текст `#0F172A`.

### Альтернативные пресеты
Поддерживаются переключаемые темы **Cosmic Luxury** (`data-concept="cosmic"`) и **Arctic Neon** (`data-concept="arctic"`).

## 3. Иерархия материалов (7 уровней)
1. `.surface-solid` — плотные таблицы, списки, второстепенные блоки.
2. `.surface-elevated` — стандартные карточки с верхним specular-кантом.
3. `.surface-crystal` — фокусные 3D-витрины и ключевые панели.
4. `.glass-floating` — формы авторизации, важные диалоги.
5. `.glass-nav` — боковая и нижняя мобильная навигация.
6. `.glass-modal` / `.glass-dropdown` / `.glass-toast` — всплывающие слои.
7. `.glass-data` / `.surface-metallic` — графики и KPI-индикаторы.

## 4. Типографика
- **Display**: `Unbounded` (`500`, `600`, `700`) — заголовки экранов (`clamp(1.25rem, 2.2vw, 1.875rem)` / hero `clamp(2.2rem, 4.5vw, 3.75rem)`).
- **UI & Body**: `Inter` (`400`, `500`, `600`) — формы, таблицы, описания (`14px–16px`, `line-height: 1.5–1.6`).
- **Numeric / Code**: `JetBrains Mono` (`.kpi-num`, `tabular-nums`) — XP, проценты, рейтинги, таймеры.

## 5. Motion & 3D Quantum Core
- Кривая по умолчанию: `cubic-bezier(0.22, 1, 0.36, 1)`, интерактивные индикаторы — `spring(360–380, 22–32)`.
- Поддержка `prefers-reduced-motion` и ручного отключения 3D-сцены пользователем.
- Режимы Quantum Core: `idle`, `thinking`, `learning`, `focus`, `achievement`, `notification`, `transition`.
