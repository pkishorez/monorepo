import { Effect, Layer, Stream } from 'effect';
import { Runtime } from '@kestack/kabuki';
import { describe, expect, it } from 'vitest';
import {
  type Seen,
  Versions,
} from '../../../../services/versions/contract/index.ts';
import { HubUpdate } from '../index.ts';

const build = (id: string) => ({ id, commit: id, at: null });

const phoneWhere = (
  install: Versions['Service']['install'],
  shown: Array<Seen>,
) =>
  Layer.succeed(
    Versions,
    Versions.of({
      seen: Stream.empty,
      onPhone: Effect.succeed(true),
      pace: {
        firstCheckAfter: 0,
        checkEvery: '1 hour',
        installWithin: '20 millis',
      },
      running: Effect.succeed(build('a')),
      live: Effect.succeed(build('b')),
      install,
      hidden: Effect.never,
      useHub: Effect.void,
      show: (seen) =>
        Stream.runForEach(seen, (now) =>
          Effect.sync(() => void shown.push(now)),
        ),
    }),
  );

const settled = (
  install: Versions['Service']['install'],
  tag: string,
  shown: Array<Seen> = [],
) =>
  Effect.gen(function* () {
    const runtime = yield* Runtime.scoped(HubUpdate, {
      layer: phoneWhere(install, shown),
    } as never);
    const root = () => runtime.snapshot.root as { readonly _tag: string };
    for (let tries = 0; tries < 200 && root()._tag !== tag; tries++)
      yield* Effect.sleep('5 millis');
    return runtime.snapshot.root as {
      readonly _tag: string;
      readonly state: Record<string, unknown>;
    };
  }).pipe(Effect.scoped, Effect.runPromise);

describe('a download of a newer Hub', () => {
  it('fails, saying so, when it does not finish in time', async () => {
    const hub = await settled(Effect.never, 'Failed');
    expect(hub._tag).toBe('Failed');
    expect(hub.state.why).toMatch(/in time/);
  });

  it('fails, saying why, when it stops unexpectedly', async () => {
    const hub = await settled(Effect.die('boom'), 'Failed');
    expect(hub.state.why).toMatch(/unexpectedly/);
  });

  it('waits for the background once it finished, telling Settings', async () => {
    const shown: Array<Seen> = [];
    const hub = await settled(Effect.succeed(build('b')), 'Ready', shown);
    expect(hub._tag).toBe('Ready');
    expect(shown.map(({ update }) => update)).toContain('UpdateReady');
  });
});
