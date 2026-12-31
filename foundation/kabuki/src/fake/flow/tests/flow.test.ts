import { describe, expect, it } from 'vitest';
import { Act, FakeWorld, Flow } from '../../index.ts';
import { asks, leaves, list, one, opens, start, world } from './app.tsx';

const listed = Flow.list(world);

describe('Flow', () => {
  it('refuses a Step that starts elsewhere, needs what never happened, or gives what is there', () => {
    expect(() => start.next(leaves as never)).toThrow('it starts from');
    expect(() => start.next(opens('tea'))).toThrow(
      'it needs the question “tea”',
    );
    expect(() =>
      start.next(asks('tea', 1)).next(leaves).next(asks('tea', 1)),
    ).toThrow('there is the question “tea” already');
    const once = list.step('Rings', { do: [], unless: ['a bell'] });
    const bell = list.step('Finds a bell', { do: [], gives: ['a bell'] });
    expect(() => start.next(once).next(bell).next(once)).toThrow(
      'it cannot be while there is a bell',
    );
  });

  it('gives each group and Flow an id by where it is, and what an id stands for', () => {
    expect(
      listed.flows.map(({ id, kind, depth }) => [id, kind, depth]),
    ).toEqual([
      ['asking', 'group', 0],
      ['asking/reads-the-answer', 'flow', 1],
      ['asking/two-at-once', 'group', 1],
      ['asking/two-at-once/back-to-the-first', 'flow', 2],
      ['asking/two-at-once/back-to-the-second', 'flow', 2],
    ]);
    expect(Flow.under(listed, null)).toHaveLength(3);
    expect(Flow.under(listed, 'asking/two-at-once')).toHaveLength(2);
    expect(Flow.under(listed, 'asking/two')).toEqual([]);
  });

  it('makes a new story from the ids of any Steps that may follow each other', () => {
    const story: Array<string> = [];
    const offered = () => Flow.following(listed, story);
    const adds = (name: string) =>
      story.push(offered().find((each) => each.name === name)!.id);
    adds(offered()[0]!.name);
    expect(offered().map(({ name }) => name)).toEqual([
      'Asks “tea”, answered in 10 s',
      'Asks “rice”, answered in 20 s',
    ]);
    adds('Asks “rice”, answered in 20 s');
    adds('Goes back after 2 s');
    expect(offered().map(({ name }) => name)).toEqual([
      'Asks “tea”, answered in 10 s',
      'Opens “rice”',
    ]);
    expect(Flow.pathThrough(world, story).steps).toHaveLength(2);
    expect(() => Flow.pathThrough(world, [...story, story[2]!])).toThrow(
      'it starts from',
    );
  });

  it('refuses two different Steps of one name', () => {
    const twice = (seconds: number) =>
      list.step('Waits', { do: [Act.wait(seconds)] });
    expect(() =>
      FakeWorld.make([], {
        flows: {
          a: Flow.make('A', start.next(twice(1))),
          b: Flow.make('B', start.next(twice(2))),
        },
      }),
    ).toThrow('two different ones');
  });

  it('does not let a wrong path be written', () => {
    const chat = start.next(asks('tea', 1));
    // @ts-expect-error a question is open, so nothing can be asked from the list
    expect(() => chat.next(asks('rice', 1))).toThrow();
    const name: string = 'anywhere';
    // @ts-expect-error a place is told apart by its name, so the name is written out
    void Flow.place(one.actor, name, () => true);
  });
});
