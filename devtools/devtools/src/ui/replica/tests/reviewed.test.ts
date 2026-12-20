import { Effect, Layer, Stream } from 'effect';
import { describe, expect, it, vi } from 'vitest';
import { ReplicaMemory } from '@kestack/replica-toolkit/memory';
import { sourceKeyOf } from '../../../server/rpc/contract/index.js';
import { DevtoolsServer } from '../../services/devtools-server/contract/index.js';
import { world } from '../../world.js';
import { PullRequests, SetReviewed, replicaLayer } from '../index.js';

vi.mock('../../styles.css', () => ({}));

const layer = replicaLayer.pipe(
  Layer.provideMerge(world.layer),
  Layer.provideMerge(ReplicaMemory.layer()),
);

const SOURCE = { _tag: 'PullRequest' as const, number: 214 };

const progressOf = PullRequests.effect
  .stream({ filter: 'all', project: null })
  .pipe(
    Stream.map((read) =>
      read._tag === 'Success'
        ? (read.value.projects[0]?.pullRequests.find(
            ({ number }) => number === SOURCE.number,
          )?.progress ?? null)
        : undefined,
    ),
  );

const shown = (wanted: (progress: unknown) => boolean) =>
  progressOf.pipe(
    Stream.filter((progress) => progress !== undefined && wanted(progress)),
    Stream.runHead,
    Effect.timeout('2 seconds'),
  );

describe('a review’s marks', () => {
  it('reach the pull request lists as soon as they are saved, with no reload', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          yield* world.control('devtoolsServer', 'KeepProject', {
            folder: '/Users/ada/code/kestack',
          });
          yield* Effect.forkScoped(Stream.runDrain(progressOf));
          yield* shown((progress) => progress === null);
          const server = yield* DevtoolsServer;
          const { files } = yield* server.listChangedFiles('kestack', SOURCE);
          yield* SetReviewed.effect.run({
            project: 'kestack',
            source: sourceKeyOf(SOURCE),
            inserted: files.map(({ path, hash }) => ({
              path,
              hash,
              reviewed: true,
            })),
            updated: [],
          });
          const after = yield* shown((progress) => progress !== null);
          expect(after).toMatchObject({
            _tag: 'Some',
            value: { total: files.length, reviewed: files.length, changed: 0 },
          });
        }).pipe(Effect.provide(layer)),
      ),
    ));
});
