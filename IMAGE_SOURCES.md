# IMAGE_SOURCES.md — Источники изображений и лицензирование (EduPulse 2.0)

Все внешние фотографии в интерфейсе EduPulse 2.0 получены из легального открытого фотостока **Pexels** через официальный CDN (`images.pexels.com`), прошли проверку доступности (HTTP 200) и используются в соответствии с **Pexels License**.

> **Условия лицензии Pexels (Pexels License):**
> - Все фотографии на Pexels бесплатны для личного и коммерческого использования.
> - Указание авторства не является обязательным, но мы фиксируем прямые ссылки на страницы источников.
> - Фотографии не перепродаются как стоковый товар и не выдаются за собственные.
> - В коде реализован компонент `SafeImage` с отложенной загрузкой (`loading="lazy"` для второстепенных карточек), корректным кадрированием (`object-cover`) и встроенным fallback-слоем на случай недоступности сети.

## Реестр используемых изображений (`src/lib/media.ts`)

| Ключ | ID / Источник | Прямой CDN URL | Назначение в приложении | Тематика |
| --- | --- | --- | --- | --- |
| `landingHero` | [Pexels 3183150](https://www.pexels.com/photo/3183150/) | `https://images.pexels.com/photos/3183150/pexels-photo-3183150.jpeg?auto=compress&cs=tinysrgb&w=1400` | Главная страница центра — hero-секция | Командная работа студентов с ноутбуками |
| `landingCampus` | [Pexels 7988744](https://www.pexels.com/photo/7988744/) | `https://images.pexels.com/photos/7988744/pexels-photo-7988744.jpeg?auto=compress&cs=tinysrgb&w=1200` | Главная страница / аудитории / пустые состояния | Современный компьютерный класс |
| `loginShowcase` | [Pexels 3861969](https://www.pexels.com/photo/3861969/) | `https://images.pexels.com/photos/3861969/pexels-photo-3861969.jpeg?auto=compress&cs=tinysrgb&w=1400` | Страница входа `/login` — боковая панель | Программирование за двумя мониторами |
| `teacherMentoring` | [Pexels 5621952](https://www.pexels.com/photo/5621952/) | `https://images.pexels.com/photos/5621952/pexels-photo-5621952.jpeg?auto=compress&cs=tinysrgb&w=1200` | Профили преподавателей, баннер раздела `/teachers` | Преподаватель помогает ученикам за ПК |
| `teacherLab` | [Pexels 32394664](https://www.pexels.com/photo/32394664/) | `https://images.pexels.com/photos/32394664/pexels-photo-32394664.jpeg?auto=compress&cs=tinysrgb&w=1200` | Карточки преподавателей и расписание | Ментор со студентом в компьютерной лаборатории |
| `coursePython` | [Pexels 1181675](https://www.pexels.com/photo/1181675/) | `https://images.pexels.com/photos/1181675/pexels-photo-1181675.jpeg?auto=compress&cs=tinysrgb&w=1200` | Обложки курсов Python / Backend | Разработчик за ноутбуком и монитором |
| `courseFrontend` | [Pexels 546819](https://www.pexels.com/photo/546819/) | `https://images.pexels.com/photos/546819/pexels-photo-546819.jpeg?auto=compress&cs=tinysrgb&w=1200` | Обложки курсов Frontend / Web / React | Программный код на тёмном экране |
| `courseRobotics` | [Pexels 7869084](https://www.pexels.com/photo/7869084/) | `https://images.pexels.com/photos/7869084/pexels-photo-7869084.jpeg?auto=compress&cs=tinysrgb&w=1200` | Обложки курсов Робототехники / STEM | Учащиеся работают над робототехникой |
| `courseDesign` | [Pexels 1181244](https://www.pexels.com/photo/1181244/) | `https://images.pexels.com/photos/1181244/pexels-photo-1181244.jpeg?auto=compress&cs=tinysrgb&w=1200` | Обложки курсов UI/UX и портфолио | Рабочее пространство дизайнера и разработчика |
| `courseAi` | [Pexels 1181467](https://www.pexels.com/photo/1181467/) | `https://images.pexels.com/photos/1181467/pexels-photo-1181467.jpeg?auto=compress&cs=tinysrgb&w=1200` | Обложки курсов AI / Data Science | Современная студия разработки |
| `roboticsWorkshop` | [Pexels 7868890](https://www.pexels.com/photo/7868890/) | `https://images.pexels.com/photos/7868890/pexels-photo-7868890.jpeg?auto=compress&cs=tinysrgb&w=1200` | Проекты портфолио (Hardware/STEM), лаборатория | Совместная сборка электроники и роботов |
| `achievementInnovation` | [Pexels 8294689](https://www.pexels.com/photo/8294689/) | `https://images.pexels.com/photos/8294689/pexels-photo-8294689.jpeg?auto=compress&cs=tinysrgb&w=1200` | Страница достижений `/achievements` | Тестирование технологического проекта |
| `portfolioStudio` | [Pexels 3184291](https://www.pexels.com/photo/3184291/) | `https://images.pexels.com/photos/3184291/pexels-photo-3184291.jpeg?auto=compress&cs=tinysrgb&w=1200` | Страница портфолио `/portfolio`, публичный профиль `/p/[slug]` | Защита и презентация проектов в команде |
