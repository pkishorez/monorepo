import { Effect, Exit, type Layer } from 'effect';
import { expect, it } from 'vitest';
import { providers } from '../alchemy.js';
import { Providers } from '../shared/collection/index.js';

const registered = (type: string) =>
  Effect.runPromise(
    Effect.gen(function* () {
      return (yield* Providers).get(type);
    }).pipe(Effect.provide(providers() as Layer.Layer<Providers>)),
  );

const lifecycle = {
  id: 'TasksDeployGuard',
  fqn: 'TasksDeployGuard',
  instanceId: 'instance',
  olds: {},
  output: {},
  news: {},
  session: undefined as never,
  bindings: [],
};

it('registers the check a DynamoDB deploy starts with', async () => {
  expect(await registered('StdToolkit.DynamoDB.SnapshotCheck')).toBeDefined();
});

it.each([
  'StdToolkit.DeployGuard',
  'StdToolkit.SnapshotGuard',
  'StdToolkit.D1.Table',
  'StdToolkit.DynamoDB.SnapshotRecord',
])(
  'keeps the retired %s registered, so a stage deletes the ones it holds',
  async (type) => {
    const provider = (await registered(type))!;
    await expect(
      Effect.runPromise(provider.delete(lifecycle)),
    ).resolves.toBeUndefined();

    const exit = await Effect.runPromiseExit(provider.reconcile(lifecycle));
    expect(Exit.isFailure(exit)).toBe(true);
    expect(String(Exit.isFailure(exit) ? exit.cause : '')).toMatch(
      new RegExp(`${type.replaceAll('.', '\\.')} is retired`),
    );
  },
);
