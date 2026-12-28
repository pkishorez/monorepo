import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { Instances } from '../../instances/contract/index.js';
import { inShop } from '../../instances/tests/shop.js';
import { Scenarios } from '../contract/index.js';

const API = import.meta.resolve('@kestack/workbench/scenario');

const MAIN = { project: 'shop', worktree: 'main' };

const written = (
  main: string,
  files: Readonly<Record<string, string>>,
  folder = 'scenarios',
) => {
  for (const each of ['scenarios', 'more-scenarios'])
    mkdirSync(join(main, each), { recursive: true });
  for (const [name, body] of Object.entries(files))
    writeFileSync(
      join(main, folder, `${name}.ts`),
      `import { scenario } from ${JSON.stringify(API)};\nexport default scenario('${name}', async (run) => {\n${body}\n});\n`,
    );
};

const FILLS = `
const api = await run.step('Start the api', () => run.start('shop/api'));
await run.step('Change the code', () => run.edit('kept.txt', 'one', 'two'));
const agent = await run.start('shop/agent');
const { writeFileSync, readdirSync } = await import('node:fs');
const data = await run.data(agent);
await run.step('Find nothing from before', async () => {
  const left = readdirSync(data);
  if (left.length > 0) throw new Error('left: ' + left.join());
  writeFileSync(data + '/row', 'one');
});
if (!(await api.log()).includes('DEVTOOLS=')) throw new Error('no log');
`;

const FAILS = `
await run.start('shop/api');
await run.step('Look for it', async () => { throw new Error('not there'); });
`;

const played = (scenarios: ReadonlyArray<string>, rebuild = false) =>
  Effect.gen(function* () {
    const service = yield* Scenarios;
    const asked = yield* service.play({ ...MAIN, scenarios, rebuild });
    yield* service.settle(asked.map(({ id }) => id));
    const runs = yield* service.runs;
    return scenarios.map((id) => runs.find(({ scenario }) => scenario === id));
  });

const upIn = (worktree: string) =>
  Effect.gen(function* () {
    return (yield* (yield* Instances).list)
      .filter((one) => one.worktree === worktree && one.status === 'Running')
      .map(({ name }) => name);
  });

it(
  'plays the code as it is now on a clean copy, whatever was left there, and leaves the worktree alone',
  () =>
    inShop(({ main, dataFolder }) =>
      Effect.gen(function* () {
        writeFileSync(join(main, 'kept.txt'), 'one');
        written(main, { fills: FILLS });
        expect(yield* (yield* Scenarios).list(MAIN)).toEqual([
          { id: 'fills', name: 'fills', group: 'shop' },
        ]);
        for (const _ of [1, 2]) {
          const [run] = yield* played(['fills']);
          expect(run).toMatchObject({ status: 'Passed', problem: null });
          expect(run?.steps.map(({ name, status }) => [name, status])).toEqual([
            ['Start the api', 'Passed'],
            ['Change the code', 'Passed'],
            ['Find nothing from before', 'Passed'],
          ]);
          expect(yield* upIn(run?.copy ?? '')).toEqual([]);
          writeFileSync(
            join(dataFolder, 'scenarios/shop/scenarios-main/workbench.ts'),
            'export default { old: true };',
          );
        }
        expect(readFileSync(join(main, 'kept.txt'), 'utf8')).toBe('one');
        const kept = join(main, '.workbench/scenarios/fills/run.json');
        expect(existsSync(kept)).toBe(true);
      }),
    ),
  30_000,
);

it(
  'stops at the first that fails, and leaves its apps running',
  () =>
    inShop(({ main }) =>
      Effect.gen(function* () {
        written(main, { fails: FAILS, next: '' });
        const [fails, next] = yield* played(['fails', 'next']);
        expect(fails).toMatchObject({
          status: 'Failed',
          problem: 'not there',
          steps: [{ name: 'Look for it', status: 'Failed' }],
        });
        expect(next).toMatchObject({
          status: 'Stopped',
          problem: 'Not played: the one before it did not pass.',
        });
        expect(yield* upIn(fails?.copy ?? '')).toEqual(['shop-api']);
        expect(yield* upIn('main')).toEqual([]);
      }),
    ),
  30_000,
);

it(
  'stops one that never ends, and has none in a copy or by another name',
  () =>
    inShop(({ main }) =>
      Effect.gen(function* () {
        written(main, { waits: 'await new Promise(() => {});' });
        const service = yield* Scenarios;
        yield* service.play({ ...MAIN, scenarios: ['waits'], rebuild: false });
        const [stopped] = yield* service.stop;
        expect(stopped).toMatchObject({ scenario: 'waits', status: 'Stopped' });
        expect(
          yield* service.list({ project: 'shop', worktree: 'scenarios-main' }),
        ).toEqual([]);
        const refused = yield* Effect.flip(
          service.play({ ...MAIN, scenarios: ['gone'], rebuild: false }),
        );
        expect(refused.message).toBe(
          'There is no Scenario gone. There are: shop, waits.',
        );
        const picture = yield* Effect.flip(
          service.picture({ run: 'shop/main/waits', file: '../../../secret' }),
        );
        expect(picture.message).toContain('There is no picture');
      }),
    ),
  30_000,
);

it(
  'plays the Scenarios of every folder, and refuses two of one name',
  () =>
    inShop(({ main }) =>
      Effect.gen(function* () {
        written(main, { first: '' });
        written(main, { second: '' }, 'more-scenarios');
        const service = yield* Scenarios;
        expect(yield* service.list(MAIN)).toEqual([
          { id: 'first', name: 'first', group: 'shop' },
          { id: 'second', name: 'second', group: 'tools' },
        ]);
        const [second] = yield* played(['second']);
        expect(second).toMatchObject({ status: 'Passed' });
        written(main, { first: '' }, 'more-scenarios');
        const refused = yield* Effect.flip(service.list(MAIN));
        expect(refused.message).toBe(
          'Two Scenarios are named first: in scenarios and in more-scenarios.',
        );
      }),
    ),
  30_000,
);

const PID = `
const log = await run.start('tools/log');
const agent = await run.start('shop/agent');
const { appendFileSync } = await import('node:fs');
appendFileSync(FILE, agent.name + ' ' + log.name + '\\n');
`;

const MEETS = `
const { existsSync, writeFileSync } = await import('node:fs');
writeFileSync(FILE + '.' + OWN, '');
while (!existsSync(FILE + '.' + OTHER)) await new Promise((done) => setTimeout(done, 20));
`;

it(
  'plays a group together on the same apps, which stay up until its code changes',
  () =>
    inShop(({ main, dataFolder }) =>
      Effect.gen(function* () {
        const file = `${dataFolder}-said`;
        const meets = (own: string, other: string) =>
          `${MEETS}${PID}`
            .replaceAll('FILE', JSON.stringify(file))
            .replaceAll('OWN', JSON.stringify(own))
            .replaceAll('OTHER', JSON.stringify(other));
        written(
          main,
          { left: meets('left', 'right'), right: meets('right', 'left') },
          'more-scenarios',
        );
        const { list } = yield* Instances;
        const startedAt = Effect.map(
          list,
          (all) => all.find(({ name }) => name === 'tools-log')?.startedAt,
        );
        const passes = (rebuild = false) =>
          Effect.gen(function* () {
            const runs = yield* played(['left', 'right'], rebuild);
            expect(runs.map((run) => run?.status)).toEqual([
              'Passed',
              'Passed',
            ]);
            expect(yield* upIn(runs[0]?.copy ?? '')).toContain('tools-log');
            return yield* startedAt;
          });
        const first = yield* passes();
        expect(
          readFileSync(file, 'utf8').trim().split('\n').toSorted(),
        ).toEqual(['shop-agent-1 tools-log', 'shop-agent-2 tools-log']);
        expect(yield* passes()).toBe(first);
        const rebuilt = yield* passes(true);
        expect(rebuilt).not.toBe(first);
        writeFileSync(join(main, 'new.ts'), 'new');
        expect(yield* passes()).not.toBe(rebuilt);
      }),
    ),
  60_000,
);
