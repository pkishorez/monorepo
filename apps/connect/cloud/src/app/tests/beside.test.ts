import { describe, expect, it } from 'vitest';
import { besideOf, router } from '../logic/shared/index.ts';

type Self = Parameters<typeof besideOf>[0];

const at = (page: object, below?: object) =>
  ({ props: { route: { page, below } } }) as unknown as Self;

const todos = { _tag: 'todos' };
const instance = {
  _tag: 'todos',
  page: { _tag: 'Instance', computer: 'ada', name: 'work' },
};

describe('which column stands beside the screen shown, from 1024px', () => {
  it('the list an item was opened from', () => {
    expect(besideOf(at(instance, todos))).toBe(true);
    expect(
      besideOf(
        at(
          router.Status({ id: 'ada', plugin: 'todos', instance: 'work' }),
          router.Computer({ id: 'ada' }),
        ),
      ),
    ).toBe(true);
  });

  it('none beside a screen that is not one of its items, as Overview after a list', () => {
    expect(besideOf(at(router.Home(), todos))).toBe(false);
    expect(besideOf(at(router.Home(), router.Computer({ id: 'ada' })))).toBe(
      false,
    );
    expect(besideOf(at(todos, router.Computer({ id: 'ada' })))).toBe(false);
  });

  it('none when nothing is below', () => {
    expect(besideOf(at(instance))).toBe(false);
  });
});
