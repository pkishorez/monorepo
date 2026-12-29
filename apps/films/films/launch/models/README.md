# Models and their true size

1 unit is 4 metres in every launch film. Give a model the scale below, so that
it is as large as in life next to the others. The origin is on the ground, in
the middle.

## From Blender

| Model                   | Size as saved (wide × high × deep, in units) | Scale | True size                        |
| ----------------------- | -------------------------------------------- | ----: | -------------------------------- |
| `leave-the-desk-house`  | 2 × 2.3 × 1.7                                |     1 | 8 m wide, 9 m high               |
| `leave-the-desk-gable`  | 1.7 × 2.9 × 1.8                              |     1 | 7 m wide, 11.5 m high            |
| `leave-the-desk-tower`  | 1.7 × 5 × 1.7                                |   1.4 | 28 m high                        |
| `leave-the-desk-tunnel` | 5 × 2.4 × 0.8                                |     1 | the wall is 20 m wide, 10 m high |
| `leave-the-desk-cloud`  | 6.5 × 2.2 × 1.8                              |   any |                                  |

The house, the gable and the tower also reach 0.5 under the ground.

Four models have toy proportions that no scale makes true. They are kept, but
do not use them. Take the ones built in code below instead:
`leave-the-desk-home`, `leave-the-desk-room`, `leave-the-desk-coach` and
`leave-the-desk-engine`.

Models with the name of another film belong to that film, which knows their size.

## Built in code, in `../leave-the-desk`

These have their true size and the look of the films. Use them at scale 1.

| What                             | Where        | True size                                                                                                         |
| -------------------------------- | ------------ | ----------------------------------------------------------------------------------------------------------------- |
| `home(lit)`                      | `home.ts`    | 9 × 8 m, 8.4 m to the ridge, with the room and desk upstairs, and its garden, which follows the land of that film |
| `train(gone, lights)`            | `railway.ts` | 2 coaches of 14 m, 2.9 m wide, on the rails of that film                                                          |
| `tree(heap, spot, tall, chance)` | `town.ts`    | as tall as you say: 1.5 to 3 units is 6 to 12 m                                                                   |
| `pin(name, seen)`                | `label.ts`   | the label of a computer, not to scale: 0.6 units high                                                             |

The phone and the laptop of `../heaven.ts` are drawn large. At their true size
the phone has the scale 0.0093 (15 cm high) and the laptop 0.0135 (34 cm wide).
