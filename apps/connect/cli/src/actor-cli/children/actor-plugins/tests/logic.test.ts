import { describe, expect, it } from 'vitest';
import type { InstanceOf } from '@kestack/kabuki/types';
import { plugin } from '../../../tests/fixtures/world.js';
import {
  init,
  type PluginsShape,
  recoveringUpdates,
  runningUpdates,
  updates,
} from '../logic/index.js';
import { listedOf } from '../logic/shared/index.js';

type Data = InstanceOf<typeof PluginsShape>;
type Model = Data['model'];

const INPUT = {
  home: '/home/ada/.connect',
  computer: 'main',
  version: '1.0.0',
  computerId: 'computer-1',
  computerSocket: '/run/computer.sock',
  releasesEvery: 15_000,
};

const release = (version: string) => ({
  version,
  folder: `/cache/packages/todos/${version}`,
  title: 'Todos',
  reach: null,
  minCli: '0.0.0',
  tables: null,
});

const modelOf = (change: Partial<Model> = {}): Model => ({
  ...init(INPUT).model,
  runs: listedOf([plugin('todos', '1')]),
  ...change,
});

const dataOf = (model: Model, tag: 'Recovering' | 'Running' = 'Running') =>
  ({
    model,
    state: { _tag: tag },
    props: { runs: [], restartsAsked: {} },
    at: 0,
  }) as never;

const forcedAfter = (
  answer: { readonly model?: Partial<Model> },
  model: Model,
) => answer.model?.forced ?? model.forced;

describe('the forced list the Plugins own', () => {
  it('starts Recovering, with nothing forced until the store is read', () => {
    const started = init(INPUT);
    expect(started.state).toEqual({ _tag: 'Recovering' });
    expect(started.model.forced).toEqual([]);
  });

  it('keeps a force asked while Recovering beside those the store held', () => {
    const asking = modelOf();
    const asked = updates.ForceAsked!(
      { _tag: 'ForceAsked', plugin: 'notes' },
      dataOf(asking, 'Recovering'),
    );
    const model = modelOf({ forced: forcedAfter(asked, asking) });
    const recovered = recoveringUpdates.Recovered!(
      { _tag: 'Recovered', forced: ['todos'] },
      dataOf(model, 'Recovering'),
    );
    expect(recovered).toMatchObject({
      model: { forced: ['todos', 'notes'], stored: ['todos'] },
      state: { _tag: 'Running' },
    });
  });

  it('asks once for a Plugin forced twice', () => {
    const model = modelOf({ forced: ['todos'] });
    expect(
      updates.ForceAsked!(
        { _tag: 'ForceAsked', plugin: 'todos' },
        dataOf(model),
      ),
    ).toEqual({});
  });

  it('marks the list kept once the store holds it', () => {
    expect(
      runningUpdates.ForcedKept!(
        { _tag: 'ForcedKept', plugins: ['todos'] },
        dataOf(modelOf({ forced: ['todos'] })),
      ),
    ).toEqual({ model: { stored: ['todos'] } });
  });

  it('lets a forced Plugin go once its newest Release reads the data kept here', () => {
    const model = modelOf({ forced: ['todos', 'notes'] });
    const found = updates.ReleaseFound!(
      {
        _tag: 'ReleaseFound',
        plugin: 'todos',
        release: release('2'),
        last: '2',
        breaks: [],
        missing: [],
        forced: false,
        kept: null,
      },
      dataOf(model),
    );
    expect(forcedAfter(found, model)).toEqual(['notes']);
  });

  it('keeps a Plugin forced while its newest Release still cannot read the data', () => {
    const model = modelOf({ forced: ['todos'] });
    const found = updates.ReleaseFound!(
      {
        _tag: 'ReleaseFound',
        plugin: 'todos',
        release: release('2'),
        last: '1',
        breaks: ['todo changed'],
        missing: [],
        forced: true,
        kept: null,
      },
      dataOf(model),
    );
    expect(forcedAfter(found, model)).toEqual(['todos']);
  });

  it('lets a forced Plugin go once its fresh Release is prepared, its data set aside', () => {
    const model = modelOf({
      forced: ['todos'],
      taken: { todos: { release: release('2'), fresh: true } },
    });
    const prepared = updates.PluginPrepared!(
      { _tag: 'PluginPrepared', key: 'todos@2#0', port: 41000, token: 't' },
      dataOf(model),
    );
    expect(forcedAfter(prepared, model)).toEqual([]);
  });
});
