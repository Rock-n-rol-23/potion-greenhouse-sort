# Площадки: требования и готовность сборки

Дата сверки: 29 декабря 2026. Источники — официальные страницы разработчиков, ссылки в каждом разделе. Статус: **готово**, **частично**, **нет**, **делает владелец**.

Общее для всех zip: `npm run pack:platforms` собирает `dist-zips/moon-alembic-<площадка>.zip`, `index.html` лежит в корне. Стартовая сборка около 0,4 МБ gzip, лимиты площадок не задевает. Шрифт Nunito лежит в сборке. Чужих счётчиков нет.

Рабочее название: **Лунный алембик** / **Moon Alembic**. Репозиторий остаётся `potion-greenhouse-sort`.

## Яндекс Игры

Источники: [требования](https://yandex.ru/dev/games/doc/ru/concepts/requirements), [подключение SDK](https://yandex.ru/dev/games/doc/ru/sdk/sdk-about), [Game Ready и gameplay](https://yandex.ru/dev/games/doc/ru/sdk/sdk-game-events), [черновик](https://yandex.ru/dev/games/doc/ru/console/add-new-game/draft).

| Пункт | Статус | Как у нас |
|---|---|---|
| SDK `/sdk.js` и `YaGames.init()` | готово | сборка `build:yandex` |
| `LoadingAPI.ready()` когда можно играть | готово | после шрифтов и первого экрана |
| `GameplayAPI.start/stop` | готово | уровень, пауза, победа, скрытие вкладки |
| Пауза и mute на `game_api_pause` | готово | звук и gameplayStop |
| Реклама только через SDK, fullscreen и rewarded | готово | |
| Звук молчит без фокуса | готово | |
| Облако `player.getData/setData` | готово | в черновике включить облачные сохранения |
| Язык из `environment.i18n.lang` | готово | плюс ручной переключатель |
| Гостевой прогресс без входа | готово | localStorage, облако если игрок есть |
| Архив до 100 МБ, один `index.html` | готово | `dist-zips/moon-alembic-yandex.zip` |
| Иконка 512, обложка 800×470, скриншоты | частично | черновики в `store-assets/yandex/`, скриншоты снять с новой сборки |
| Видео 16:9 | нет | делает владелец |
| Покупки | нет | витрина только в демо, TODO |
| Возраст, название, описания | делает владелец | тексты лежат в `store-assets/yandex/` |

## VK Mini Apps и Одноклассники

Новые игры в OK создаются через VK Mini Apps и привязываются к OK ID. Отдельный FAPI для новой публикации не нужен.

Источники: [старт игр VK](https://dev.vk.ru/ru/games/getting-started), [модерация каталога](https://dev.vk.ru/ru/games/catalog/moderation), [правила Mini Apps](https://dev.vk.ru/ru/mini-apps-rules), [публикация в OK](https://dev.vk.ru/ru/ok/publishing), [требования OK](https://apiok.ru/apps/launch/requirements).

| Пункт | Статус | Как у нас |
|---|---|---|
| VK Bridge и `VKWebAppInit` за 30 секунд | частично | сборки `build:vk` и `build:ok` подключают bridge; нужен id приложения владельца |
| Язык из `vk_language` | готово | |
| Пауза на `VKWebAppViewHide` | готово | |
| Реклама interstitial и reward через `VKWebAppShowNativeAds` | частично | вызов есть, на живом приложении не проверялся |
| Облако VK Storage | нет | прогресс в localStorage; TODO `VKWebAppStorageGet/Set` |
| Хостинг HTTPS, без `X-Frame-Options` | делает владелец | GitHub Pages можно открыть в iframe, свой хостинг надёжнее |
| Звук выключается | готово | |
| Контакт поддержки | делает владелец | |
| Иконка и обложка | частично | `store-assets/vk/`, `store-assets/ok/` |

## Poki

Источники: [требования](https://developers.poki.com/guide/requirements-quality), [HTML5 SDK](https://developers.poki.com/guide/sdk-html5), [миниатюра](https://developers.poki.com/guide/game-thumbnail).

| Пункт | Статус | Как у нас |
|---|---|---|
| `PokiSDK.init`, `gameLoadingFinished` | готово | |
| `gameplayStart` с первого действия, без двойных событий | готово | |
| `commercialBreak` и `rewardedBreak` | готово | |
| Mute на время рекламы | готово | |
| Нет внешних запросов в сборке Pages | готово | SDK грузится только в `build:poki` |
| Нет покупок | готово | магазин только в `?demo=1` |
| Кнопка rewarded не зелёная, рядом обычная кнопка | частично | обычная кнопка того же размера и выше; значка хлопушки нет |
| Миниатюра 628×628 без текста | частично | `store-assets/poki/thumbnail-628.png`, перед релизом нужна анимированная |
| 16:9 на весь кадр | частично | портретная колонка по центру, фон на всё окно |

## CrazyGames

Источники: [технические требования](https://docs.crazygames.com/requirements/technical/), [обложки](https://docs.crazygames.com/requirements/game-covers/), [SDK](https://docs.crazygames.com/sdk/intro/).

| Пункт | Статус | Как у нас |
|---|---|---|
| SDK v3, `init`, `gameplayStart/Stop` | готово | |
| `loadingStart/Stop` | готово | |
| Data module для прогресса | готово | |
| Midgame и rewarded, mute в `adStarted` | частично | реклама запрашивается, mute сейчас на весь показ, включая отказ |
| Basic Launch без рекламы | готово | ошибка рекламы не ломает игру |
| Размер: старт ≤ 50 МБ, всего ≤ 250 МБ, ≤ 1500 файлов | готово | |
| Обложки 1920×1080, 800×1200, 800×800 | частично | черновики в `store-assets/crazygames/` |
| Видео 15–20 с | нет | делает владелец |

## GameDistribution

Источники: [HTML5 SDK](https://gamedistribution.com/developers/sdk/html5/), [обязательные события](https://gamedistribution.com/developers/faq/general-questions/the-features-of-our-sdk/).

| Пункт | Статус | Как у нас |
|---|---|---|
| `GD_OPTIONS`, `gameId`, `main.min.js` | частично | адаптер готов, `gameId` пустой, пока владелец не зарегистрирует игру |
| Пауза и mute на `SDK_GAME_PAUSE`, продолжение на `SDK_GAME_START` | готово | |
| Pre-roll и mid-roll через `showAd` | частично | interstitial вызывает `showAd`, rewarded ждёт `SDK_REWARDED_WATCH_COMPLETE` |
| Облако | нет | localStorage |
| Материалы магазина | частично | `store-assets/gamedistribution/` |

## itch.io и Newgrounds

Отдельный SDK не обязателен. Достаточно zip или ссылки на GitHub Pages. Обложку можно взять из `store-assets/poki/` или `store-assets/crazygames/`. Публикацию делает владелец.

## Что владелец делает сам

1. Создать черновики в кабинетах и загрузить соответствующий zip.
2. Вписать GameDistribution `gameId` в `src/platform/gamedistribution.ts` и пересобрать.
3. Для VK и OK создать приложение, указать URL сборки, проверить рекламу на тестовом запуске.
4. Снять видео и финальные скриншоты уже с названием «Лунный алембик».
5. В черновике Яндекса отметить облачные сохранения и языки русский и английский.
