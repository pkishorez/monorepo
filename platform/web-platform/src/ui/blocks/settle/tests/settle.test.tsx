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
      await vi.waitFor(() => expect(rows()).toEqual(['Notes', 'Library']));
    },
  );

  it('moves only in answer to a press, so what loads is simply there', async () => {
    const opacityOf = (at: number) =>
      Number(
        host.querySelectorAll<HTMLElement>('ul > li')[at]!.style.opacity || 1,
      );
    await draw(['Todos']);
    await draw(['Todos', 'Notes']);
    expect(opacityOf(1)).toBe(1);
    act(() => host.click());
    await draw(['Todos', 'Notes', 'Library']);
    expect(opacityOf(2)).toBeLessThan(0.5);
  });

  it('draws no row again for a press that changes nothing', async () => {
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
    act(() => host.click());
    await drawHeld(['Todos', 'Notes']);
    const added = host.querySelectorAll<HTMLElement>('p')[1]!.parentElement!;
    expect(Number(added.style.opacity || 1)).toBe(1);
  });
});
