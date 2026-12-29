import { box, film, onTopOf } from '@kestack/film-toolkit';
import wood from './sounds/land-wood.flac?url';

const ROWS = [
  ['clay', 'grey', 'dark'],
  ['red', 'orange', 'amber'],
  ['green', 'teal', 'sky'],
  ['blue', 'violet', 'pink'],
] as const;

/** One scene, lit twice: light on the left, dark on the right. */
export default film(
  'Colours',
  ({ add, camera, chapter }) => {
    const size = [2, 1.1, 1.4] as const;
    // A colour is a name. Each theme has its own shade of it.
    const rows = ROWS.map((names) =>
      names.map((colour) => ({ colour, size, label: colour, sound: wood })),
    );
    const walls = rows.reduce<ReturnType<typeof add>[][]>(
      (below, row) => [
        ...below,
        row.map((one, i) => {
          const under = below.at(-1)?.[i];
          const spot = under ? onTopOf(under) : ([(i - 1) * 2.3, 0] as const);
          return add(one.colour, box(one), spot);
        }),
      ],
      [],
    );
    camera.open(...walls.flat());

    walls.forEach((row, i) => {
      chapter(['Neutral', 'Warm', 'Fresh', 'Cool'][i] ?? '');
      const first = row[0]?.drop();
      row.slice(1).forEach((block, j) => {
        block.drop({ at: (first?.start ?? 0) + (j + 1) * 0.12 });
      });
    });

    chapter('Light and shadow');
    camera.around(28);
    camera.around(-28);
  },
  { sideBySide: true },
);
