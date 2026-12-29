# Для агентов и контрибьюторов

Игра «Лунный алембик»: water-sort, где собранная колба ставит склянку на полку лаборатории. Спека исходного MVP: `docs/requirements.md`. Аудит: `docs/audit-v1.md`. Площадки: `docs/platforms.md`.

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
