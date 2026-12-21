# EDUPULSE 10.0 — I18N AUDIT

## 1. Архитектура локализации
- **Языки**: `ru` (Русский, fallback), `kz` (Қазақша), `en` (English).
- **Словари**: Типизированный словарь `DICTIONARY` в `src/lib/i18n.ts` без дублирования ключей.
- **Хранение**: `localStorage("edupulse-locale")` + `document.documentElement.lang` без перезагрузки страницы.
- **Региональное форматирование**: `src/lib/region.ts` (`KZT ₸`, `Asia/Almaty`, `Kokshetau`, `+7` валидация).
