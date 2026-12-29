# Уровни кампании

Файл собирает `npm run gen:levels`, руками его не правят.

«Побед» — доля партий, которые выигрывает модель невнимательного игрока
(`src/core/playtest.ts`): думает на один ход вперёд, иногда ошибается, не пользуется отменой.
Живой игрок с отменой и рестартом проходит заметно чаще; число нужно, чтобы сравнивать уровни
между собой.

| Уровень | Сложность | Колб | Цветов | Пустых | Механики | Ходов в решении | Перемешанность | Побед |
|---|---|---|---|---|---|---|---|---|
| 1 ✎ | tutorial | 2 | 1 | 0 | — | 1 | 2 | 100% |
| 2 ✎ | tutorial | 3 | 2 | 1 | — | 3 | 4 | 100% |
| 3 ✎ | tutorial | 4 | 3 | 1 | — | 6 | 8 | 96% |
| 4 ✎ | tutorial | 5 | 3 | 2 | — | 8 | 10 | 100% |
| 5 ✎ | tutorial | 6 | 4 | 2 | — | 8 | 11 | 100% |
| 6 ✎ | easy | 6 | 4 | 2 | — | 12 | 15 | 100% |
| 7 ✎ | easy | 7 | 5 | 2 | — | 13 | 17 | 100% |
| 8 ✎ | easy | 7 | 5 | 2 | hidden | 11 | 15 | 100% |
| 9 ✎ | easy | 8 | 6 | 2 | hidden | 15 | 19 | 97% |
| 10 ✎ | hard | 9 | 7 | 2 | hidden | 21 | 26 | 72% |
| 11 | easy | 7 | 5 | 2 | — | 12 | 15 | 100% |
| 12 | easy | 8 | 6 | 2 | hidden | 13 | 17 | 96% |
| 13 | medium | 8 | 6 | 2 | hidden | 17 | 21 | 74% |
| 14 | easy | 8 | 6 | 2 | — | 13 | 17 | 98% |
| 15 | hard | 9 | 7 | 2 | hidden | 21 | 25 | 46% |
| 16 | easy | 8 | 6 | 2 | hidden | 13 | 17 | 90% |
| 17 | easy | 9 | 7 | 2 | — | 13 | 18 | 94% |
| 18 | easy | 8 | 6 | 2 | curtain | 12 | 16 | 96% |
| 19 | easy | 8 | 6 | 2 | hidden, curtain | 12 | 16 | 88% |
| 20 | superhard | 10 | 8 | 2 | hidden, curtain | 27 | 32 | 27% |
| 21 | easy | 8 | 6 | 2 | — | 13 | 17 | 96% |
| 22 | easy | 9 | 7 | 2 | curtain | 13 | 18 | 88% |
| 23 | medium | 9 | 7 | 2 | curtain | 19 | 23 | 52% |
| 24 | easy | 9 | 7 | 2 | hidden | 16 | 22 | 87% |
| 25 | hard | 9 | 8 | 1 | hidden | 21 | 28 | 37% |
| 26 | easy | 8 | 6 | 2 | curtain | 13 | 17 | 91% |
| 27 | easy | 10 | 8 | 2 | — | 13 | 19 | 88% |
| 28 | medium | 10 | 8 | 2 | hidden, curtain | 18 | 23 | 47% |
| 29 | easy | 9 | 7 | 2 | hidden, curtain | 14 | 19 | 90% |
| 30 | superhard | 10 | 8 | 2 | hidden, curtain | 28 | 32 | 16% |
| 31 | easy | 8 | 6 | 2 | hidden | 13 | 17 | 96% |
| 32 | easy | 9 | 7 | 2 | ice | 13 | 18 | 95% |
| 33 | medium | 9 | 7 | 2 | hidden, ice | 18 | 22 | 65% |
| 34 | easy | 10 | 8 | 2 | ice | 13 | 19 | 86% |
| 35 | hard | 9 | 8 | 1 | ice | 20 | 27 | 34% |
| 36 | easy | 9 | 7 | 2 | curtain | 13 | 19 | 97% |
| 37 | easy | 10 | 8 | 2 | hidden, ice | 14 | 20 | 85% |
| 38 | medium | 10 | 8 | 2 | curtain, ice | 19 | 25 | 43% |
| 39 | easy | 10 | 8 | 2 | hidden | 16 | 23 | 90% |
| 40 | superhard | 11 | 9 | 2 | hidden, ice | 28 | 34 | 15% |
| 41 | easy | 9 | 7 | 2 | — | 14 | 20 | 95% |
| 42 | easy | 10 | 8 | 2 | ice | 14 | 20 | 84% |
| 43 | medium | 11 | 9 | 2 | hidden, curtain | 18 | 25 | 52% |
| 44 | easy | 10 | 8 | 2 | curtain, ice | 13 | 20 | 87% |
| 45 | hard | 10 | 9 | 1 | hidden | 24 | 30 | 25% |
| 46 | easy | 10 | 8 | 1 | fixed | 13 | 19 | 91% |
| 47 | easy | 10 | 8 | 2 | fixed | 14 | 20 | 87% |
| 48 | medium | 11 | 9 | 1 | hidden, fixed | 20 | 27 | 43% |
| 49 | easy | 10 | 8 | 2 | hidden, ice | 14 | 19 | 82% |
| 50 | superhard | 12 | 10 | 2 | hidden, curtain, fixed | 30 | 35 | 10% |
| 51 | easy | 10 | 8 | 2 | fixed | 14 | 20 | 93% |
| 52 | easy | 11 | 9 | 2 | hidden, curtain | 15 | 23 | 85% |
| 53 | medium | 11 | 9 | 1 | ice, fixed | 20 | 27 | 51% |
| 54 | easy | 11 | 9 | 2 | hidden | 16 | 24 | 88% |
| 55 | hard | 10 | 9 | 1 | curtain, fixed | 22 | 30 | 25% |
| 56 | easy | 10 | 8 | 2 | ice | 15 | 21 | 89% |
| 57 | easy | 11 | 9 | 1 | fixed | 16 | 24 | 84% |
| 58 | medium | 12 | 10 | 2 | hidden, curtain | 21 | 29 | 52% |
| 59 | easy | 11 | 9 | 2 | ice, fixed | 15 | 22 | 80% |
| 60 | superhard | 12 | 10 | 1 | hidden, fixed | 30 | 35 | 14% |
| 61 | easy | 10 | 8 | 2 | hidden | 15 | 22 | 94% |
| 62 | easy | 11 | 9 | 2 | hidden, ice | 15 | 22 | 77% |
| 63 | medium | 13 | 10 | 2 | hidden, curtain, fixed | 21 | 28 | 40% |
| 64 | easy | 12 | 10 | 2 | curtain | 16 | 24 | 84% |
| 65 | hard | 12 | 10 | 1 | ice, fixed | 25 | 33 | 23% |
| 66 | easy | 11 | 9 | 2 | hidden | 16 | 24 | 90% |
| 67 | easy | 12 | 10 | 2 | fixed | 16 | 25 | 79% |
| 68 | medium | 12 | 10 | 2 | hidden, ice | 21 | 28 | 39% |
| 69 | easy | 12 | 10 | 2 | curtain, ice | 16 | 25 | 82% |
| 70 | superhard | 13 | 10 | 2 | hidden, curtain, ice, fixed | 31 | 37 | 5% |
| 71 | easy | 11 | 9 | 2 | hidden | 15 | 22 | 85% |
| 72 | easy | 12 | 10 | 2 | hidden, curtain, ice, fixed | 15 | 23 | 79% |

✎ — уровень собран вручную (`tools/handcrafted-levels.ts`).
