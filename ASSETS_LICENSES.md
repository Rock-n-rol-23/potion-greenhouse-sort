# Лицензии ассетов

В игре нет чужих картинок, звуков и шрифтов из Family Sort, Unico Studio или других игр.

## Графика

Вся графика рисуется кодом во время запуска: колбы, жидкости, растения, фон оранжереи, фамильяры, кнопки и частицы. Исходники лежат в `src/view/art/`. Отдельных файлов изображений, кроме `public/favicon.svg` (тоже нарисован для этой игры), нет.

## Звук

Музыка и эффекты синтезируются через WebAudio в `src/services/audio.ts`. Аудиофайлов нет.

## Шрифт

Nunito, авторы — The Nunito Project Authors. Лицензия SIL Open Font License 1.1.
Файлы берутся из пакета `@fontsource/nunito` и кладутся в сборку локально, без запросов к внешним серверам.
Текст лицензии: `node_modules/@fontsource/nunito/LICENSE`.

## Библиотеки

| Пакет | Лицензия |
|---|---|
| pixi.js | MIT |
| vite | MIT |
| typescript | Apache-2.0 |
| vitest | MIT |
| playwright | Apache-2.0 |
| @fontsource/nunito | OFL-1.1 |
