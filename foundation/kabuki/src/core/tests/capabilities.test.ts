import { Effect, Layer, Option } from 'effect';
import { describe, expect, it } from 'vitest';
import { Actor, Runtime } from '../public.ts';
import {
  Server,
  SignIn,
  built,
  ServerLive,
  settle,
  run,
  started,
  send,
} from './fixtures.ts';

describe('Provides', () => {
  it('is built once per State, and follows the Model from inside', () =>
    run(
      Effect.gen(function* () {
        built.length = 0;
        const app = yield* started;
        yield* settle;
        send(app, 'Auth', { _tag: 'LoggedIn', user: 'ada' });
        yield* settle;
        send(app, 'Auth', { _tag: 'Renamed', user: 'grace' });
        yield* settle;
        expect(built).toEqual(['ada']);
      }),
    ));

  it('passes down only the Capabilities it names, whatever else its Layer builds', () =>
    run(
      Effect.gen(function* () {
        const seen: Array<string> = [];
        const Looks = Actor.define('Looks', {}).build({
          workers: {
            look: {
              run: () =>
                Effect.gen(function* () {
                  if (Option.isSome(yield* Effect.serviceOption(SignIn)))
                    seen.push('SignIn');
                  if (Option.isSome(yield* Effect.serviceOption(Server)))
                    seen.push('Server');
                }),
            },
          },
        });
        const Gives = Actor.define('Gives', {}).build({
          // @ts-expect-error its Layer builds Server too, which it does not name
          provides: {
            capabilities: [SignIn],
            layer: () =>
              Layer.mergeAll(
                Layer.succeed(SignIn, { complete: () => Effect.void }),
                ServerLive,
              ),
          },
          children: { looks: Actor.child(Looks) },
        });
        const app = yield* Runtime.scoped(Gives);
        yield* settle;
        expect(seen).toEqual(['SignIn']);
        expect(app.actor.blueprint.top.provides).toEqual([SignIn.key]);
      }),
    ));

  it('is refused at build when written as a bare Layer', () => {
    expect(() =>
      Actor.define('Bare', {}).build({
        // @ts-expect-error `provides` names its Capabilities beside its Layer
        provides: () => ServerLive,
      }),
    ).toThrow('`provides` at the top names the Capabilities it gives');
  });
});
