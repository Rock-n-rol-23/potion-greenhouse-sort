# Лунный алембик

Water-sort головоломка. Игрок переливает цветные зелья между колбами, и каждая собранная колба ставит готовую склянку на полку над полем. Между уровнями искры тратятся на лабораторию: открываются зал алембика и лунное хранилище, четыре фамильяра и письма наставницы.

Репозиторий по-прежнему называется `potion-greenhouse-sort`: адрес GitHub Pages не менялся.

Живая сборка: https://rock-n-rol-23.github.io/potion-greenhouse-sort/

Полная спека лежит в [`docs/requirements.md`](docs/requirements.md). Таблица уровней с оценкой сложности: [`docs/levels.md`](docs/levels.md).

## Как запустить

Нужен Node.js 22.12 или новее.

```bash
npm ci
npm run dev
```

Сборка и локальный просмотр:

```bash
npm run build
npm run preview
```

Параметры адреса:

| Параметр | Что делает |
|---|---|
| `?platform=local\|poki\|yandex\|crazygames\|gamedistribution\|vk\|ok` | Принудительно выбирает площадку |
| `?demo=1` | Показывает демо-рекламу на 3 секунды вместо SDK |
| `?debug=1` | Пишет события аналитики в консоль |
| `?e2e=1` | Включает `window.__pgs` для автотестов |
| `?level=N` | Сразу открывает уровень N |

Сборки для площадок: `npm run build:poki`, `npm run build:yandex`, `npm run build:crazygames`, `npm run build:gamedistribution`, `npm run build:vk`, `npm run build:ok`. Архивы: `npm run pack:platforms`. В `index.html` такой сборки подключается только SDK этой площадки. Чеклисты: [`docs/platforms.md`](docs/platforms.md). Аудит: [`docs/audit-v1.md`](docs/audit-v1.md).

## Управление

Нажмите колбу-источник, затем колбу-цель. Переливается верхняя группа одного цвета, если цель пустая или сверху тот же цвет и есть место. Уровень пройден, когда каждая колба пустая или заполнена одним цветом.

Бустеры: отмена, подсказка, дополнительная колба. Если ходов не осталось, можно отменить ход, посмотреть рекламу ради колбы, перемешать или начать заново.

## Структура

```
src/core/        правила, солвер, генератор, экономика, сохранения
src/view/        колбы, жидкость, оранжерея, частицы
src/ui/          тексты RU/EN и виджеты
src/platform/    local, Poki, Яндекс Игры, CrazyGames
src/services/    звук, реклама, аналитика
src/config/      уровни и баланс
tools/           генератор и валидатор уровней
tests/           unit, солвер, бот, e2e
```

## Как добавить уровни

Уровни 1–10 заданы вручную в `tools/handcrafted-levels.ts`. Остальные описаны планом в `tools/level-plan.ts` и собираются командой:

```bash
npm run gen:levels
npm run validate
npm run test:solver
npm run bot
```

Генератор начинает с решённой позиции, делает обратные ходы и оставляет только уровни, которые солвер проходит без бустеров. Seed уровня равен `1000 + номер`.

## Проверки

```bash
npm run typecheck
npm test
npm run test:solver
npm run validate
npm run bot
npm run e2e
```

`e2e` поднимает preview-сервер и проходит сценарии на 375×667 и 1440×900. Скриншоты пишутся в `artifacts/screens/`.

## Публикация

Workflow `.github/workflows/deploy.yml` на push в `main` собирает игру с базой `/potion-greenhouse-sort/` и публикует `dist` на GitHub Pages. В настройках репозитория источник Pages должен быть **GitHub Actions** (Settings → Pages → Source: GitHub Actions).

## Лицензии

Свои рисунки и звук. Шрифт Nunito — SIL OFL 1.1. Подробности в [`ASSETS_LICENSES.md`](ASSETS_LICENSES.md).
