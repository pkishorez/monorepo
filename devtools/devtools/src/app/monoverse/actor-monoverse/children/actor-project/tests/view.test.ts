import { describe, expect, it } from 'vitest';

import type { Neighbour } from '../logic/shared/index.js';
import { drawnOf, nodeHeight } from '../view/explore/layout.js';
import { placesAmongSiblings, rowsToDraw } from '../view/tree/virtual-rows.js';

const neighbours = (count: number, of: string): ReadonlyArray<Neighbour> =>
  Array.from({ length: count }, (_, index) => ({
    path: `${of}/${index}.ts`,
    name: `${index}.ts`,
    kind: 'file',
    count: 1,
    broken: false,
  }));

const phone = { width: 390, height: 600 };
const desktop = { width: 1000, height: 700 };

describe.each([
  ['a phone', phone],
  ['a desktop', desktop],
])('the picture on %s', (_, room) => {
  const picture = {
    uses: neighbours(3, 'uses'),
    usedBy: neighbours(30, 'usedBy'),
  };
  const boxes = (widened: 'uses' | 'usedBy' | null) => {
    const drawn = drawnOf(picture, widened, room);
    return { drawn, all: [drawn.centre, ...drawn.nodes, ...drawn.mores] };
  };

  it('keeps every box inside it, and none over another', () => {
    for (const widened of [null, 'usedBy'] as const) {
      const { drawn, all } = boxes(widened);
      for (const { x, y } of all) {
        expect(x).toBeGreaterThanOrEqual(0);
        expect(x + drawn.nodeWidth).toBeLessThanOrEqual(drawn.width);
        expect(y).toBeGreaterThanOrEqual(0);
        expect(y + nodeHeight).toBeLessThanOrEqual(drawn.height);
      }
      for (const one of all)
        for (const other of all)
          if (one !== other)
            expect(
              Math.abs(one.x - other.x) >= drawn.nodeWidth ||
                Math.abs(one.y - other.y) >= nodeHeight,
            ).toBe(true);
    }
  });

  it('counts the ones left out in one box, and draws them all once widened', () => {
    const few = boxes(null).drawn;
    const shown = few.nodes.filter(({ towards }) => towards === 'usedBy');
    expect(few.mores).toMatchObject([
      { towards: 'usedBy', more: 30 - shown.length },
    ]);
    const { nodes, mores } = boxes('usedBy').drawn;
    expect(nodes).toHaveLength(33);
    expect(mores).toEqual([]);
  });

  it('fits with nothing on either side', () => {
    const drawn = drawnOf({ uses: [], usedBy: [] }, null, room);
    expect(drawn.height).toBe(room.height);
    expect(drawn.nodes).toEqual([]);
  });
});

const range = (startIndex: number, endIndex: number, count = 100) => ({
  startIndex,
  endIndex,
  overscan: 2,
  count,
});

describe('rowsToDraw', () => {
  it('draws the rows on screen and the overscan either side', () => {
    expect(rowsToDraw(range(10, 12), [])).toEqual([8, 9, 10, 11, 12, 13, 14]);
  });

  it('keeps the rows always drawn, in order, wherever the list is', () => {
    expect(rowsToDraw(range(10, 10), [90, 0, 11])).toEqual([
      0, 8, 9, 10, 11, 12, 90,
    ]);
  });

  it('leaves out kept rows the list no longer holds', () => {
    expect(rowsToDraw(range(0, 1, 3), [5, -1])).toEqual([0, 1, 2]);
  });
});

describe('placesAmongSiblings', () => {
  it('counts each row among the rows beside it, inside the same folder', () => {
    expect(placesAmongSiblings([0, 1, 2, 1, 0, 1])).toEqual([
      { position: 1, of: 2 },
      { position: 1, of: 2 },
      { position: 1, of: 1 },
      { position: 2, of: 2 },
      { position: 2, of: 2 },
      { position: 1, of: 1 },
    ]);
  });

  it('has nothing to count in an empty list', () => {
    expect(placesAmongSiblings([])).toEqual([]);
  });
});
