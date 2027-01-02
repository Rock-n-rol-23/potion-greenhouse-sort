# GameDistribution

Отдельная сборка Луновара для [GameDistribution](https://gamedistribution.com). SDK: [GD-HTML5](https://github.com/GameDistribution/GD-HTML5).

## Сборка

1. Впишите идентификатор игры из кабинета площадки в `src/config/gamedistribution.json` (поле `gameId`). Это единственное место, где он задаётся.
2. `npm run build:gamedistribution` собирает `artifacts/builds/gamedistribution/` и архив `artifacts/kits/gamedistribution.zip`.
3. `npm run test:gamedistribution` проверяет собранную версию в Chromium.

Пока в `gameId` стоит заглушка `GD_GAME_ID_NOT_SET`, архив называется `gamedistribution-NO-ID.zip`. Его можно проверять, загружать на площадку нельзя.

## Что делает сборка

- В начало `index.html` встраиваются `GD_OPTIONS` и тег SDK `https://html5.api.gamedistribution.com/main.min.js`. Это первый скрипт страницы и единственный внешний адрес.
- События SDK до запуска игры копятся в `window.gdBridge.queue`, дальше их принимает `src/platform/gamedistribution.ts`.
- `SDK_GAME_PAUSE` останавливает игру и звук, `SDK_GAME_START` возвращает. Это работает и для рекламы, которую площадка показывает сама.
- Реклама между уровнями запрашивается только по кнопке «Дальше» на экране победы, по общим правилам из `src/config/ads.json`. Видео за награду запрашивается только по кнопке игрока. Награда выдаётся после `SDK_REWARDED_WATCH_COMPLETE`.
- Язык берётся из браузера (русский, английский, португальский), для остальных английский. Заголовок страницы в архиве английский.
- Сохранения лежат на устройстве. Метрика и другие счётчики не подключаются.
- Обычная сборка (`npm run build`) и сборка для itch.io кода GameDistribution не содержат.

## Что проверить в кабинете площадки

- Игра с настоящим `gameId` в их iframe: заставка, пауза и возврат звука, награда за досмотренное видео, отказ без награды.
- Частота рекламы между уровнями. Сейчас первая возможна с уровня 6 и не раньше 3 минут сессии. Если площадка попросит запрос раньше, меняются числа в `src/config/ads.json`.
