# EduPulse 14.0 — Design System

## 1. Color Tokens (Obsidian Intelligence Dark & Daylight Precision Light)
Defined in `src/app/globals.css` via RGB CSS variables and mapped in `tailwind.config.ts`:
- `bg` / `bg-alt` / `sidebar` / `surface` / `elevated`
- `border` / `line` (1px hairline containment)
- `ink` / `ink-2` / `muted`
- `primary` (`#6366F1` dark / `#4F46E5` light), `secondary` (`#0EA5E9`), `accent` (`#38BDF8`)
- Semantic: `success` (`#10B981`), `warning` (`#F59E0B`), `danger` (`#F43F5E`), `info` (`#0EA5E9`)

## 2. Typography
- **Primary Sans:** `Inter` (Cyrillic, Kazakh, Latin) via `next/font/google`
- **Display:** `Plus Jakarta Sans` / `Manrope`
- **Numeric:** `font-variant-numeric: tabular-nums` for KPIs, XP, grades, and tables.

## 3. Spacing & Layout
- Sidebar width: `240px` expanded, `68px` collapsed.
- Header height: `56px` (`h-14`).
- Container max-width: `1440px` (`max-w-[1440px]`).

## 4. Core UI Components (`src/components/ui.tsx`)
- `Button` (variants: `primary`, `secondary`, `ghost`, `danger`, `outline`; states: default, hover, active, focus, disabled, loading)
- `Card`, `Badge`, `Input`, `Select`, `Modal`, `Tabs`, `Progress`, `Avatar`, `Skeleton`, `EmptyState`, `ErrorState`, `DataTable`, `Tooltip`
