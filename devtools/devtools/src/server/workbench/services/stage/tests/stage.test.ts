import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { scenario, setup } from '@kestack/workbench/scenario';
import { Instances } from '../../instances/contract/index.js';
import { inShop } from '../../instances/tests/shop.js';
import { pretendPlayer } from '../../player/tests/pretend.js';
import { Scenarios } from '../../scenarios/contract/index.js';

const MAIN = { project: 'shop', worktree: 'main' };

const shopWith = (works: boolean) => {
  const made: Array<string> = [];
  const open = setup({ id: 'open', name: 'Open the shop' }, async (run) => {
    await run.start('shop/api');
    made.push('open');
  });
  const staffed = setup(
    { id: 'staffed', name: 'Bring an agent', after: open },
    async (run) => {
      made.push('staffed');
      if (!works) throw new Error('nobody came');
      return { agent: (await run.start('shop/agent')).name };
    },
  );
  const sees = (name: string, isAlone = false) =>
    scenario({ name, about: name, after: staffed, isAlone }, (_, { agent }) => {
      made.push(`${name} ${agent}`);
      return Promise.resolve();
    });
  return {
    made,
    scenarios: {
      first: sees('first'),
      second: sees('second'),
      own: sees('own', true),
    },
  };
};

const playing = (
  works: boolean,
  how: { readonly scenarios: ReadonlyArray<string>; readonly clean?: boolean },
) => {
  const player = pretendPlayer();
  const { made, scenarios } = shopWith(works);
  return inShop(
    () =>
      Effect.gen(function* () {
        player.holds('scenarios', scenarios);
        const service = yield* Scenarios;
        const asked = (yield* service.play({
          ...MAIN,
          rebuild: false,
          ...how,
        })).map(({ id }) => id);
        yield* service.settle(asked);
        const runs = (yield* service.runs).filter(({ id }) =>
          asked.includes(id),
        );
        const { list } = yield* Instances;
        const agents = Effect.map(list, (all) =>
          all.filter(({ app }) => app === 'shop/agent'),
        );
        yield* Effect.promise(() =>
          expect
            .poll(() => Effect.runPromise(agents), { timeout: 10_000 })
            .toEqual([]),
        );
        return { made, runs };
      }),
    { player: player.layer },
  );
};

const count = (made: ReadonlyArray<string>, what: string) =>
  made.filter((one) => one === what).length;

it('plays each Setup once for all after it, and once more for one that is alone', async () => {
  const { made, runs } = await playing(true, {
    scenarios: ['first', 'second', 'own'],
  });
  expect(runs.map(({ problem }) => problem)).toEqual([null, null, null]);
  expect(runs[0]?.steps.map(({ name }) => name)).toEqual([
    'Open the shop',
    'Bring an agent',
  ]);
  expect(count(made, 'staffed')).toBe(2);
  const agentsSeen = made.filter((one) => one.includes('agent'));
  expect(new Set(agentsSeen.map((one) => one.split(' ')[1])).size).toBe(2);
}, 30_000);

it('plays only the Setups that one Scenario comes after', async () => {
  const { made } = await playing(true, { scenarios: ['first'] });
  expect(made.slice(0, 2)).toEqual(['open', 'staffed']);
  expect(made).toHaveLength(3);
}, 30_000);

it('plays every Setup again for each when they are played clean', async () => {
  const { made } = await playing(true, {
    scenarios: ['first', 'second'],
    clean: true,
  });
  expect(made.map((one) => one.split(' ')[0])).toEqual([
    'open',
    'staffed',
    expect.any(String),
    'open',
    'staffed',
    expect.any(String),
  ]);
}, 30_000);

it('fails what is after a Setup that failed, and says why', async () => {
  const { runs } = await playing(false, { scenarios: ['first', 'second'] });
  for (const run of runs) {
    expect(run).toMatchObject({ status: 'Failed', problem: 'nobody came' });
    expect(run.steps.at(-1)).toMatchObject({
      name: 'Bring an agent',
      status: 'Failed',
    });
  }
}, 30_000);
