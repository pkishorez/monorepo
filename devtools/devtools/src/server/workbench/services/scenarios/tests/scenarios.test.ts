import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Effect, Redacted } from 'effect';
import { expect, it } from 'vitest';
import type { Run } from '@kestack/workbench/scenario';
import { Instances } from '../../instances/contract/index.js';
import { inShop } from '../../instances/tests/shop.js';
import { pretendPlayer } from '../../player/tests/pretend.js';
import { Secrets } from '../../secrets/contract/index.js';
import { Scenarios } from '../contract/index.js';

const API = import.meta.resolve('@kestack/workbench/scenario');

const MAIN = { project: 'shop', worktree: 'main' };

const ALL = { id: 'all', name: 'All', about: 'Every one.' };

const written = (main: string, files: Readonly<Record<string, string>>) => {
  for (const each of ['scenarios', 'more-scenarios']) {
    mkdirSync(join(main, each), { recursive: true });
    if (!existsSync(join(main, each, 'index.ts')))
      writeFileSync(join(main, each, 'index.ts'), 'export default {};');
  }
  for (const [name, body] of Object.entries(files))
    writeFileSync(
      join(main, 'scenarios', `${name}.ts`),
      `import { scenario } from ${JSON.stringify(API)};\nexport default scenario({ name: '${name}', about: 'Every one.' }, async (run) => {\n${body}\n});\n`,
    );
  const names = Object.keys(files);
  writeFileSync(
    join(main, 'scenarios', 'index.ts'),
    `${names.map((name) => `import ${name} from './${name}.ts';`).join('\n')}
export default {
  all: { name: 'All', about: 'Every one.', scenarios: { ${names.join(', ')} } },
};
`,
  );
};

const FILLS = `
const api = await run.step('Start the api', () => run.start('shop/api'));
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

const passes = () => Promise.resolve();

const fails = async (run: Run) => {
  const [, web] = await run.start('shop/agent', 'shop/web');
  await run.browser(web).catch(() => undefined);
  await run.step('Look for it', () => Promise.reject(new Error('not there')));
};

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
      .map(({ name }) => name)
      .toSorted();
  });

const onlyUp = (names: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const instances = yield* Instances;
    const now = Effect.provideService(upIn('main'), Instances, instances);
    yield* Effect.promise(() =>
      expect
        .poll(() => Effect.runPromise(now), { timeout: 10_000 })
        .toEqual(names),
    );
  });

it(
  'plays on the apps that run here, and leaves nothing of its own once it passes',
  () =>
    inShop(({ main }) =>
      Effect.gen(function* () {
        written(main, { fills: FILLS });
        expect(yield* (yield* Scenarios).list(MAIN)).toEqual([
          {
            id: 'fills',
            name: 'fills',
            about: ALL.about,
            group: 'shop',
            section: ALL,
          },
        ]);
        const instances = yield* Instances;
        yield* instances.start({
          ...MAIN,
          what: { _tag: 'App', app: 'shop/agent', way: 'default' },
          takeOver: false,
          rebuild: false,
        });
        for (const _ of [1, 2]) {
          const [run] = yield* played(['fills']);
          expect(run).toMatchObject({ status: 'Passed', problem: null });
          expect(run?.steps.map(({ name, status }) => [name, status])).toEqual([
            ['Start the api', 'Passed'],
            ['Find nothing from before', 'Passed'],
          ]);
          yield* onlyUp(['shop-agent-1']);
          expect(yield* instances.browsers).toEqual([]);
        }
        const kept = join(main, '.workbench/scenarios/fills/run.json');
        expect(existsSync(kept)).toBe(true);
      }),
    ),
  30_000,
);

it('goes on with the next group when one fails, and leaves nothing of either', () => {
  const player = pretendPlayer();
  return inShop(
    () =>
      Effect.gen(function* () {
        player.holds('scenarios', { fails });
        player.holds('more-scenarios', { next: passes });
        for (const _ of [1, 2]) {
          const [failed, next] = yield* played(['fails', 'next']);
          expect(failed).toMatchObject({
            status: 'Failed',
            problem: 'not there',
            steps: [{ name: 'Look for it', status: 'Failed' }],
          });
          expect(next).toMatchObject({ status: 'Passed' });
          yield* onlyUp([]);
          expect(yield* (yield* Instances).browsers).toEqual([]);
        }
      }),
    { player: player.layer },
  );
}, 30_000);

it(
  'never stops an app of the user, nor the way it runs',
  () =>
    inShop(({ main }) =>
      Effect.gen(function* () {
        written(main, {
          stops: "await run.start('shop/api'); await run.stop('shop/api');",
          signs: "await run.start('auth');",
        });
        yield* (yield* Secrets).keep('shop', {
          GOOGLE_KEY: Redacted.make('key'),
        });
        yield* (yield* Instances).start({
          ...MAIN,
          what: { _tag: 'App', app: 'auth', way: 'google' },
          takeOver: false,
          rebuild: false,
        });
        const [stops, signs] = yield* played(['stops', 'signs']);
        expect(stops?.problem).toBe(
          'shop-api is not this Scenario’s own, so it can’t stop it.',
        );
        expect(signs?.problem).toBe(
          'auth runs the google way here, and Scenarios need fake. Stop it, and play again.',
        );
        yield* onlyUp(['auth-google']);
      }),
    ),
  30_000,
);

it(
  'stops one that never ends, and has none by another name',
  () =>
    inShop(({ main }) =>
      Effect.gen(function* () {
        written(main, { waits: 'await new Promise(() => {});' });
        const service = yield* Scenarios;
        yield* service.play({ ...MAIN, scenarios: ['waits'], rebuild: false });
        const [stopped] = yield* service.stop;
        expect(stopped).toMatchObject({ scenario: 'waits', status: 'Stopped' });
        const refused = yield* Effect.flip(
          service.play({ ...MAIN, scenarios: ['gone'], rebuild: false }),
        );
        expect(refused.message).toBe(
          'There is no Scenario gone. There are: shop, shop/all, waits.',
        );
        const picture = yield* Effect.flip(
          service.picture({ run: 'shop/main/waits', file: '../../../secret' }),
        );
        expect(picture.message).toContain('There is no picture');
      }),
    ),
  30_000,
);

it('plays the Scenarios of every folder, and refuses two of one name', () => {
  const player = pretendPlayer();
  return inShop(
    () =>
      Effect.gen(function* () {
        player.holds('scenarios', { first: passes });
        player.holds('more-scenarios', { second: passes });
        const service = yield* Scenarios;
        expect(yield* service.list(MAIN)).toEqual([
          {
            id: 'first',
            name: 'first',
            about: ALL.about,
            group: 'shop',
            section: ALL,
          },
          {
            id: 'second',
            name: 'second',
            about: ALL.about,
            group: 'tools',
            section: ALL,
          },
        ]);
        const [second] = yield* played(['second']);
        expect(second).toMatchObject({ status: 'Passed' });
        player.holds('more-scenarios', { first: passes });
        const refused = yield* Effect.flip(service.list(MAIN));
        expect(refused.message).toBe(
          'Two Scenarios are named first: in scenarios/index.ts and in more-scenarios/index.ts.',
        );
      }),
    { player: player.layer },
  );
}, 30_000);

it('plays a group together, and starts an app again only when code changed', () => {
  const player = pretendPlayer();
  return inShop(
    ({ main }) =>
      Effect.gen(function* () {
        const arrived = new Set<string>();
        const said: Array<string> = [];
        const meets = (own: string, other: string) => async (run: Run) => {
          arrived.add(own);
          await expect
            .poll(() => arrived.has(other), { timeout: 10_000 })
            .toBe(true);
          const log = await run.start('tools/log');
          const agent = await run.start('shop/agent');
          said.push(`${agent.name} ${log.name}`);
        };
        player.holds('more-scenarios', {
          left: meets('left', 'right'),
          right: meets('right', 'left'),
        });
        const { list, start } = yield* Instances;
        yield* start({
          ...MAIN,
          what: { _tag: 'App', app: 'tools/log', way: 'default' },
          takeOver: false,
          rebuild: false,
        });
        const startedAt = Effect.map(
          list,
          (all) => all.find(({ name }) => name === 'tools-log')?.startedAt,
        );
        const plays = (rebuild = false) =>
          Effect.gen(function* () {
            const runs = yield* played(['left', 'right'], rebuild);
            expect(runs.map((run) => run?.status)).toEqual([
              'Passed',
              'Passed',
            ]);
            expect(yield* upIn('main')).toContain('tools-log');
            return yield* startedAt;
          });
        const first = yield* plays();
        expect(said.toSorted()).toEqual([
          'shop-agent-1 tools-log',
          'shop-agent-2 tools-log',
        ]);
        expect(yield* plays()).toBe(first);
        const rebuilt = yield* plays(true);
        expect(rebuilt).not.toBe(first);
        writeFileSync(join(main, 'new.ts'), 'new');
        expect(yield* plays()).not.toBe(rebuilt);
      }),
    { player: player.layer },
  );
}, 60_000);

it('builds and starts an app once in a play, whatever is saved meanwhile', () => {
  const player = pretendPlayer();
  return inShop(
    ({ main }) =>
      Effect.gen(function* () {
        const saves = (text: string) => async (run: Run) => {
          await run.start('shop/api', 'shop/agent');
          writeFileSync(join(main, 'new.ts'), text);
          const agent = await run.start('shop/agent');
          if ((await agent.log()).includes('$ echo built'))
            throw new Error('built again');
        };
        player.holds('scenarios', { first: saves('one') });
        player.holds('more-scenarios', { second: saves('two') });
        const instances = yield* Instances;
        yield* instances.start({
          ...MAIN,
          what: { _tag: 'App', app: 'shop/api', way: 'default' },
          takeOver: false,
          rebuild: false,
        });
        const startedAt = Effect.map(
          instances.list,
          (all) => all.find(({ name }) => name === 'shop-api')?.startedAt,
        );
        const plays = (rebuild = false) =>
          Effect.gen(function* () {
            const runs = yield* played(['first', 'second'], rebuild);
            expect(runs.map((run) => run?.problem)).toEqual([null, null]);
            return yield* startedAt;
          });
        const before = yield* startedAt;
        const after = yield* plays();
        expect(after).toBe(before);
        expect(yield* plays()).not.toBe(after);
        yield* plays(true);
      }),
    { player: player.layer },
  );
}, 60_000);
