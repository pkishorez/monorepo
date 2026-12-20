import { Effect } from 'effect';
import { CliPlatform } from '../../src/cli-platform.ts';
import { Background } from '../../src/index.ts';
import { bundle } from '../../src/tests/fixtures/bundle.ts';

const APP = 'restart-test';
const ENVIRONMENT = 'test';

const work = {
  'turn-on': async () => {
    const file = await bundle('/home/ada/restart-test', '1');
    return Effect.flatMap(Background, ({ turnOn }) =>
      turnOn({ file, args: [APP, ENVIRONMENT] }),
    );
  },
  status: () =>
    Promise.resolve(Effect.flatMap(Background, ({ status }) => status)),
  'turn-off': () =>
    Promise.resolve(
      Effect.flatMap(Background, ({ turnOff }) =>
        Effect.as(turnOff, 'turned off'),
      ),
    ),
};

const asked = process.argv[2] as keyof typeof work;

console.log(
  await Effect.runPromise(
    Effect.provide(
      await work[asked](),
      CliPlatform.layer({ app: APP, environment: ENVIRONMENT }),
    ),
  ),
);
