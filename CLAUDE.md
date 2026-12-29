# CLAUDE.md

Те же правила, что в [AGENTS.md](AGENTS.md). Коротко:

- Спека: `docs/requirements.md`, текущий объём: раздел 17.
- Числа баланса: `src/config/*.json`.
- Ход проверяет `src/core/rules.ts`, уровень ведёт `LevelSession`.
- 72 уровня должны решаться солвером без бустеров.
- Графика и звук свои, процедурные. Чужие ассеты не использовать.
- Перед сдачей: typecheck, unit, solver, validate, bot, build, e2e.
