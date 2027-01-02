# Луновар 1.5.0 · Площадки и комплект для публикации

Веб-релиз 1.5.0 от 30 декабря 2026 года. [Открыть Луновар](https://rock-n-rol-23.github.io/potion-greenhouse-sort/lunovar/?v=1.5.0) · [Результаты проверки](../QA.md) · [Сборки и медиаматериалы](https://github.com/Rock-n-rol-23/potion-greenhouse-sort/actions/workflows/deploy.yml?query=branch%3Afeature%2Fgreenhouse-mvp)

В версии 1.5.0 убрали цветные печати. На каждом уровне теперь не больше двух видов препятствий. Цвет капли на шторе подсказывает, какую колбу собрать. Номера целей вынесены за пределы звёзд, а прогноз луны показывает время до следующего полнолуния. Сохранения версии 1.4.0 работают без сброса прогресса.

В игре доступны русский, английский и бразильский португальский. Для тестирования воронки откройте [версию с выгрузкой журнала](https://rock-n-rol-23.github.io/potion-greenhouse-sort/lunovar/?v=1.5.0&analytics=1) и выберите «Скачать журнал» в настройках.

В GitHub Actions откройте успешный запуск «Publish Lunovar 1.5.0» и скачайте архивы `Lunovar-kits` и `Lunovar-media` в разделе Artifacts. После окончания срока хранения комплекты можно собрать повторно по инструкции ниже.

## С чего начать

В России первым я бы проверил VK Games, за рубежом — CrazyGames Basic. Через них можно протестировать одну и ту же механику с локализованным интерфейсом. Условия возможной сделки с Poki стоит обсудить **до** выхода на другие порталы. Для Яндекс Игр пакет подготовлен заранее.

| Канал | Архив в Lunovar-kits | Что реализовано | Что требует проверки во внешнем кабинете |
|---|---|---|---|
| [VK Games](https://ok.ru/apiok/topic/157695278809208) | `vk.zip` | VK Bridge, язык клиента, скрытие и возврат приложения, проверка доступности рекламы. Сохранения на устройстве | Создать приложение, разместить содержимое на совместимом хостинге, проверить Web и Mobile, выбрать витрины ВК и ОК. Проверить доступ к Bridge с хостинга, форматы и выдачу наград |
| [Яндекс Игры](https://yandex.ru/dev/games/doc/ru/concepts/requirements.html) | `yandex.zip` | SDK по `/sdk.js`, автоязык, готовность, пауза, звук, облако, отказ и досмотр рекламы | Статус приёма, договор, черновик, проверка через панель SDK, модерация контента и рекламы |
| [CrazyGames Basic](https://docs.crazygames.com/resources/basic-launch-metrics/) | `crazygames-basic.zip` | Без рекламных предложений. SDK v3, Data Module, сообщения о ходе игры, политика звука, отступы | Выбрать **Yes, using the Data Module from the CrazyGames SDK**, проверить сохранение гостя и аккаунта, оценить результаты теста |
| [CrazyGames Full](https://docs.crazygames.com/requirements/ads/) | `crazygames-full.zip` | Те же сохранения и настройки, добровольное видео и реклама в паузах | Использовать после перехода на Full. Проверить отказ, награду и восстановление звука в реальном SDK |
| [Poki](https://developers.poki.com/guide/requirements-quality) | `poki.zip` | Старт при первом игровом действии, завершение на паузах, рекламные переходы через SDK, без внешних трекеров | Согласовать [тип лицензии](https://developers.poki.com/guide/revenue-deal-types) и сообщить о существующей веб-версии. Вариант web exclusive ограничивает другие веб-публикации. Пройти Inspector и отбор площадки |
| [GamePix](https://partners.gamepix.com/guidelines/submission) | `gamepix.zip` | SDK v3 до скриптов игры, ручной lifecycle, пауза по событиям SDK и видимости вкладки, реклама после победы и за бонус, язык Player с резервным английским. Сохранение в `localStorage`, который синхронизирует SDK | Загрузить ZIP в кабинет, проверить реальные объявления, награду и перенос прогресса внутри Player |
| [GameMonetize](https://gamemonetize.com/guides/html5-game-requirements-checklist) | `gamemonetize.zip` | Официальный `sdk.js` с `SDK_OPTIONS`, пауза и звук по событиям SDK, реклама после победы и видео за награду по кнопке, английский по умолчанию, сохранения на устройстве. [Сборка и переменные](GAMEMONETIZE.md) | Создать игру, собрать с её Game ID, загрузить ZIP, пройти Verify Game, заполнить карточку и запросить активацию |
| [itch.io](https://itch.io/docs/creators/html5) | `itch.zip` | Чистый HTML5, относительные пути, самостоятельный запуск в iframe, локальные сохранения, без рекламных SDK | Выбрать HTML Game, загрузить ZIP, включить запуск в браузере и мобильную поддержку. Проверить полноэкранный режим и хранилище внутри iframe. Подходит для закрытого теста |

[Инструкции для России](RUSSIA.md) · [Инструкции для Poki и CrazyGames](INTERNATIONAL.md)

**Статус Яндекс Игр.** В [официальном канале](https://t.me/s/yangamesdevnews/541) площадка сообщала о паузе в приёме новых заявок. Подтверждения, что приём возобновился для всех, при проверке не нашлось. Отдельно [анонсирован](https://t.me/yangamesdevnews/543) взнос 5 000 ₽ без НДС с 1 февраля 2027 года за отправку новой игры на модерацию, включая пять раундов. Работа с черновиком остаётся бесплатной. Это план на будущую дату. Проверяйте статус в консоли перед отправкой. Заявок и платежей в рамках этой работы не было.

## Как использовать комплект

1. В [GitHub Actions](https://github.com/Rock-n-rol-23/potion-greenhouse-sort/actions/workflows/deploy.yml?query=branch%3Afeature%2Fgreenhouse-mvp) скачать **Lunovar-kits**. Для доступа к артефактам нужен вход в GitHub. Распаковать внешний архив один раз. Внутри шесть ZIP, совместно загружать их на одну площадку нельзя. В каждом в корне лежит `index.html`.
2. Из **Lunovar-media** выбрать нужную папку. Для Яндекса есть общая иконка 512×512, обложки 800×470, обложки подборок 1560×520 и 1400×1400, снимки и ролики в обеих ориентациях на русском и английском. Для CrazyGames есть три английские обложки и два ролика 16:9 и 2:3. Для Poki есть квадратная миниатюра без текста и ролик 1080×1080 при 60 кадрах/с. Это 30 файлов. Готовые обложки, иконка, миниатюра Poki и обложки подборок лежат в `store/media/`; `npm run media` копирует их поверх сгенерированных файлов и не затирает эти исходники. Ролик Poki открывается той же миниатюрой. Видео без звуковой дорожки. Проверка размеров и длительности автоматическая. Визуальное одобрение даёт площадка.
3. Работать в черновике. Сверить тексты ниже, возраст, разрешения, наличие рекламы и права на материалы. У игры нет собственного сервера, запросов личных данных, регистрации и реальных покупок. Данные сторонних SDK и условия их использования зависят от настроек площадки.
4. Проверить старт на чистом профиле, первые три урока, повторное нажатие на подсказку, возвращение из практики, смену языка, возврат на следующий день, прогресс после перезапуска, беззвучный режим, уход в фон, отказ от рекламы и просмотр до конца. На Яндексе проверить выбор более свежего прогресса при равном числе уровней. На CrazyGames проверить переход от гостевой игры к аккаунту через Data Module. Обязательно провести проверку на телефонах с Android и iOS.
5. Хранить результаты теста отдельно для каждой площадки. Первые показатели — доля дошедших до уровня 8, число уровней за сессию, длительность сессии и возврат на следующий день. Данных о живых игроках пока нет.

Для повторной генерации после `npm ci` выполните `npm run build:portals`, затем `npm run test:portals` и `npm run media`. Нужны Node.js 22.13+, Chromium для Playwright или Chrome с `PGS_CHANNEL=chrome`, zip, unzip, FFmpeg с libx264 и FFprobe. Материалы не входят в игровой архив. Скрипт сборки проверяет имена файлов, объём, отсутствие старого названия, отладочных интерфейсов и сторонних SDK.

## Тексты карточки

Поля подготовлены с учётом [ограничений Яндекс Игр](https://yandex.ru/dev/games/doc/ru/console/add-new-game/draft). Для публикации используйте название на языке карточки. Проверка товарных знаков не проводилась.

### Русский

**Название**

Луновар

**Короткое описание**

Сортируй цветные зелья в колбах и зажигай звёзды без таймера.

**Об игре**

Луновар — уютная головоломка на сортировку цветных зелий и жидкостей по колбам без таймера и спешки. Переливай сияющие слои, собирай по четыре слоя одного цвета в колбе, получай искры и зажигай звёзды в двух созвездиях над лунной бухтой.

Что ждёт в игре:
— 72 продуманных уровня и 12 цветов зелий с различимыми формами.
— Особые механики: скрытые слои, шторы с подсказкой цвета, ледяные колбы и смена фаз луны.
— Ежедневное испытание «Зелье дня» и развитие собственной Обсерватории (16 звёзд).
— Спокойный антистресс-ритм без ограничений по времени и ходам, с бесплатным обучением и умной подсказкой.

Однажды ночью астроном заметил, что в небе погасла звезда, и в дверь обсерватории постучали. Рассортируй зелья, раскрой тайну и верни свет созвездиям Лунной короны и Небесного лиса!

**Как играть**

Нажми на колбу с зельем, а затем на пустую колбу или на ту, где верхний слой того же цвета. Перельются сразу все верхние слои одного цвета, сколько поместится. Повторное нажатие по выбранной колбе снимает выбор.

Цель уровня — рассортировать жидкости так, чтобы каждая непустая колба была полностью заполнена одним цветом. Сверху над готовой колбой зажжётся звезда. Внизу доступны бустеры: Отмена хода, умная Подсказка и дополнительная Колба. Нажми на счётчик искр, чтобы открыть Обсерваторию и зажигать новые звёзды. На компьютере работает управление мышью, клавиша M отключает звук.

**Описание для поиска**

Сортировка зелий и жидкостей по цветам без таймера: 72 уровня, фазы луны, ледяные колбы и обсерватория. Играй в Луновар онлайн!

**Ключевые слова**

сортировка зелий,сортировка воды,переливание,колбы,по цветам,головоломка,антистресс,логика

**Категория**

Головоломки

**Теги**

сортировка, сортировка воды, сортировка зелий, переливание, колбы, цвета, головоломка, логическая, казуальная, антистресс, без таймера, магия, алхимия, космос, расслабляющая, для телефона, на компьютер, для одного игрока, 2d

**Возрастной рейтинг**

0+

### English

**Title**

Lunovar

**Short description**

Sort glowing potions by color and light up constellations.

**About**

Lunovar is a relaxing color-sorting potion puzzle set in a moonlit observatory, with no timer and no move limits. Pour glowing liquid layers between glass flasks, match four layers of the same color to seal each flask, earn sparks, and light up 16 stars across two constellations.

Features:
- 72 handcrafted water-sort and potion-sort puzzles with 12 distinct colors.
- Unique twists: mystery hidden layers, color-hint curtains, frozen ice flasks, and shifting moon phases.
- Daily Brew challenge and cozy Observatory progression.
- Stress-free brain teaser with smart hints, undo, extra flask booster, and mouse or touch controls.

One night a star went out above the bay, and someone knocked on the observatory door. Sort the flasks, uncover the mystery, and restore the night sky!

**How to play**

Click or tap a potion flask, then choose an empty flask or one with the same color on top. All matching top layers pour at once if there is room. Tap the selected flask again to cancel.

Sort every liquid until each non-empty flask holds four layers of a single color and lights a star. Use Undo, Smart Hint, or Extra Flask whenever you need a hand, and click the spark counter to visit the Observatory and unlock stars. Press M on desktop to toggle sound.

**Search description**

Color sort potion & liquid puzzle with no timer: 72 levels, moon phases, frozen flasks, and daily challenges. Play Lunovar online!

**Keywords**

water sort,color sort,potion sort,liquid puzzle,flasks,relaxing puzzle,brain teaser,casual

**Category**

Puzzle: Sorting / Logic / Relaxing

**Tags**

water sort, color sort, potion sort, liquid sort, sorting, puzzle, logic, relaxing, casual, brain teaser, magic, alchemy, cozy, single player, mouse, mobile, no timer, 2d

**Age rating**

0+
