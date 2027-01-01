# Для агентов и контрибьюторов

Игра «Оранжерея зелий»: water-sort, где каждая собранная колба оживляет растение. Спека: `docs/requirements.md`. Объём текущего релиза: раздел 17.

## Команды

```bash
npm ci
npm run dev
npm run typecheck
npm test
npm run test:solver
npm run validate
npm run bot
npm run build
npm run e2e
npm run gen:levels
```

## Правила

- Балансные числа лежат в `src/config/*.json`, не в коде.
- Правила хода живут в `src/core/rules.ts`. Экран уровня, бот и тесты ходят через `LevelSession`.
- Уровни 1–10 правятся в `tools/handcrafted-levels.ts`. Уровни 11–72 собирает `npm run gen:levels`. После правки генератора или плана прогоните `validate`, `test:solver` и `bot`.
- 72 уровня должны решаться солвером без бустеров.
- Не копируйте ассеты, уровни и названия Family Sort. Новая графика рисуется в `src/view/art/`.
- Тексты интерфейса добавляйте сразу в `src/ui/strings.ru.json` и `src/ui/strings.en.json`.
- Сохранение пишите через `persist()` в `src/app.ts`: localStorage и облако площадки.
- Реклама только через `PlatformAdapter`. На GitHub Pages внешних запросов быть не должно.
- `window.__pgs` включается при `?e2e=1`, `?debug=1` или в dev-сборке.

## Как добавить уровень

1. Добавьте строку в `tools/level-plan.ts` или flask в `tools/handcrafted-levels.ts`.
2. `npm run gen:levels`
3. `npm run validate && npm run test:solver && npm run bot`

## Проверка перед PR

`npm run typecheck && npm test && npm run test:solver && npm run validate && npm run bot && npm run build && npm run e2e`

## Code comments and agent instructions
1. A code comment is allowed only if it contains a URL to an external, upstream problem (a bug or limitation in a library, browser, or platform such as Yandex Games, CrazyGames, Poki). No URL — no comment.
2. No justifications or "the proper fix would be X, but…" notes in code. If a solution is temporary, open a GitHub issue and leave only the issue link in the code.
3. Agent instructions live in this one short file. When something here becomes outdated or conflicts with newer rules, delete or rewrite it — never append a contradicting rule on top.
4. On every major release, review this file and code comments and remove anything stale.
