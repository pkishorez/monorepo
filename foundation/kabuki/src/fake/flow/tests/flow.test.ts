import { describe, expect, it } from 'vitest';
import { Act, FakeWorld, Flow, Locator } from '../../index.ts';
import type { FlowStep } from '../../types.ts';
import {
  asks,
  DeskLive,
  flows,
  leaves,
  list,
  opens,
  start,
  world,
} from './app.tsx';

const listed = Flow.list(world);

describe('Flow', () => {
  it('refuses a Step that starts elsewhere, needs what never happened, or gives what is there', () => {
    const tells =
      (...steps: ReadonlyArray<FlowStep>) =>
      () =>
        Flow.make('A story', [start, ...steps]);
    expect(tells(leaves)).toThrow('it starts from');
    expect(tells(opens('tea'))).toThrow('it needs the question “tea”');
    expect(tells(asks('tea', 1), leaves, asks('tea', 1))).toThrow(
      'there is the question “tea” already',
    );
    const once = list.step('Rings', { do: [], unless: ['a bell'] });
    const bell = list.step('Finds a bell', { do: [], gives: ['a bell'] });
    expect(tells(once, bell, once)).toThrow(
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
      ['the-desk', 'states', 0],
    ]);
    expect(Flow.under(listed, null)).toHaveLength(4);
    expect(Flow.under(listed, 'asking/two-at-once')).toHaveLength(2);
    expect(Flow.under(listed, 'asking/two')).toEqual([]);
  });

  it('gives a component’s states ids to ask for them by', () => {
    const desk = listed.flows.find(({ id }) => id === 'the-desk')!;
    expect(desk.states).toEqual(['Empty', 'Typing', 'Writing']);
    expect(desk.story).toHaveLength(3);
    expect(Flow.pathThrough(world, desk.story)).toBe(flows['the-desk']);
  });

  it('lists which Flows are on the happy path', () => {
    const { flows } = Flow.list({
      flows: {
        well: Flow.happy('All goes well', [start]),
        other: Flow.make('Something else', [start]),
      },
    });
    expect(flows.map(({ isHappy }) => isHappy)).toEqual([true, undefined]);
  });

  it('refuses two states of one name, as an id must stand for one', () => {
    const twice = [{ name: 'Empty' }, { name: 'Empty' }];
    expect(() =>
      Flow.states('The desk', DeskLive, { at: start, states: twice }),
    ).toThrow('a name of its own');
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
    adds('Goes back');
    expect(offered().map(({ name }) => name)).toEqual([
      'Asks “tea”, answered in 10 s',
      'Opens “rice”',
    ]);
    expect(Flow.pathThrough(world, story)).toHaveLength(3);
    expect(() => Flow.pathThrough(world, [...story, story[2]!])).toThrow(
      'it starts from',
    );
  });

  it.each(['see', 'waitFor'] as const)(
    'refuses two different Steps of one name, by what they %s',
    (by) => {
      const twice = (seen: ReturnType<typeof Locator.text>) =>
        list.step(
          'Looks',
          by === 'see' ? { do: [], see: [seen] } : { do: [Act.waitFor(seen)] },
        );
      expect(() =>
        FakeWorld.make([], {
          flows: {
            a: Flow.make('A', [start, twice(Locator.text('Tea'))]),
            b: Flow.make('B', [start, twice(Locator.label('Tea'))]),
          },
        }),
      ).toThrow('two different ones');
    },
  );
});
