import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { setReduceMotion } from '../../../foundations/index.ts';
import { List, ListItem, ListTitle } from '../../list/index.ts';
import { HeldStill, Settle } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  setReduceMotion('system');
});

const draw = (names: ReadonlyArray<string>) =>
  act(async () =>
    root.render(
      <List card settles aria-label="Apps">
        {names.map((name) => (
          <ListItem key={name}>
            <ListTitle>{name}</ListTitle>
          </ListItem>
        ))}
      </List>,
    ),
  );

const rows = () =>
  [...host.querySelectorAll('ul > li')].map((row) => row.textContent);

describe('a List that settles', () => {
  it('has what is there at first in place, and is a list of items', async () => {
    await draw(['Todos', 'Notes']);
    expect(rows()).toEqual(['Todos', 'Notes']);
    for (const row of host.querySelectorAll<HTMLElement>('ul > li'))
      expect(row.style.opacity).not.toBe('0');
  });

  it.each(['off', 'on'] as const)(
    'lets go of a row taken out, and shows a new one, with reduced motion %s',
    async (choice) => {
      setReduceMotion(choice);
      await draw(['Todos', 'Notes']);
      await draw(['Notes', 'Library']);
      expect(rows()).toEqual(['Notes', 'Library']);
    },
  );

  it('fades in what comes later with nothing pressed, and not what it is first drawn with', async () => {
    const opacityOf = (at: number) =>
      Number(
        host.querySelectorAll<HTMLElement>('ul > li')[at]!.style.opacity || 1,
      );
    await draw(['Todos']);
    expect(opacityOf(0)).toBe(1);
    await draw(['Todos', 'Notes']);
    expect(opacityOf(0)).toBe(1);
    expect(opacityOf(1)).toBeLessThan(0.5);
  });

  it('lets go of a row at once, and slides the next from where it was', async () => {
    const ROW = 50;
    const rects = vi
      .spyOn(Element.prototype, 'getBoundingClientRect')
      .mockImplementation(function (this: Element) {
        const row = this.closest('ul > li');
        const at =
          row === null ? 0 : [...row.parentElement!.children].indexOf(row);
        return new DOMRect(0, at * ROW, 400, ROW);
      });
    await draw(['Todos', 'Notes']);
    await draw(['Notes']);
    expect(rows()).toEqual(['Notes']);
    const { transform } = host.querySelector<HTMLElement>('ul > li')!.style;
    rects.mockRestore();
    const [, x, y] = /translate\(([\d.]+)px, ([\d.]+)px\)/.exec(transform)!;
    expect(Number(x)).toBe(0);
    expect(Number(y)).toBeGreaterThan(ROW / 2);
  });

  it('draws no row again for a press', async () => {
    let drawn = 0;
    const Row = () => {
      drawn += 1;
      return 'Todos';
    };
    await act(async () =>
      root.render(
        <Settle>
          <Row key="todos" />
        </Settle>,
      ),
    );
    const before = drawn;
    act(() => host.click());
    expect(drawn).toBe(before);
  });

  it('is held still behind another screen', async () => {
    const drawHeld = (names: ReadonlyArray<string>) =>
      act(async () =>
        root.render(
          <HeldStill when>
            <Settle>
              {names.map((name) => (
                <p key={name}>{name}</p>
              ))}
            </Settle>
          </HeldStill>,
        ),
      );
    await drawHeld(['Todos']);
    await drawHeld(['Todos', 'Notes']);
    const added = host.querySelectorAll<HTMLElement>('p')[1]!.parentElement!;
    expect(Number(added.style.opacity || 1)).toBe(1);
  });
});
