import { Effect, Exit, Layer, Schedule, Scope, Stream } from 'effect';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HANDSHAKE } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { FakeWorld } from '@kestack/kabuki/fake';
import { serveConnectUi } from '../../../rpc/for-connect-ui/index.ts';
import { Cloud } from '../../cloud/contract/index.ts';
import { ConnectUiBroken, ConnectUiPage } from '../contract/index.ts';
import { connectPage } from '../fake/index.ts';
import { importedConnectUiPageLayer } from '../real/index.ts';

afterEach(() => vi.restoreAllMocks());

const host = {
  serverSha256: 'server-1',
  accounts: Stream.empty,
  addAccount: Effect.void,
  switchAccount: () => Effect.void,
  signOut: Effect.void,
  signOutAll: Effect.void,
  checkRelease: Effect.void,
};

const cloud = Layer.succeed(Cloud)({
  release: Effect.die('Not asked here'),
  update: Effect.die('Not asked here'),
  askForConnectUi: () => Effect.die('Not asked here'),
});

interface Subject {
  readonly layer: Layer.Layer<ConnectUiPage>;
  readonly breaksAsItStarts: Effect.Effect<unknown, string>;
  readonly breaks: Effect.Effect<unknown, string>;
}

const keepsTheContract = (subject: () => Subject) => {
  const shown = <A, E>(
    checks: (
      page: Subject & {
        readonly into: HTMLElement;
        readonly show: Effect.Effect<
          { readonly broken: Effect.Effect<never, ConnectUiBroken> },
          ConnectUiBroken,
          Scope.Scope
        >;
      },
    ) => Effect.Effect<A, E, Scope.Scope>,
  ) => {
    const given = subject();
    const into = document.createElement('div');
    return Effect.runPromise(
      Effect.gen(function* () {
        const { show } = yield* ConnectUiPage;
        const { port1, port2 } = new MessageChannel();
        yield* serveConnectUi(host, port1);
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            port1.close();
            port2.close();
          }),
        );
        return yield* checks({
          ...given,
          into,
          show: show(new Blob(['one']), port2, into),
        });
      }).pipe(Effect.scoped, Effect.provide(Layer.merge(given.layer, cloud))),
    );
  };

  it('draws Connect into the page, and leaves nothing once it is closed', () =>
    shown(({ show, into }) =>
      Effect.gen(function* () {
        const scope = yield* Scope.make();
        yield* Scope.provide(show, scope);
        yield* Effect.promise(() =>
          expect.poll(() => into.childElementCount).toBe(1),
        );
        yield* Scope.close(scope, Exit.void);
        expect(into.childElementCount).toBe(0);
      }),
    ));

  it('says so when Connect breaks as it starts', () =>
    shown(({ show, breaksAsItStarts }) =>
      Effect.gen(function* () {
        yield* breaksAsItStarts;
        expect(yield* Effect.flip(show)).toBeInstanceOf(ConnectUiBroken);
      }),
    ));

  it('says so when Connect breaks later', () =>
    shown(({ show, breaks }) =>
      Effect.gen(function* () {
        const { broken } = yield* show;
        yield* Effect.retry(breaks, Schedule.spaced('10 millis'));
        expect(yield* Effect.flip(broken)).toBeInstanceOf(ConnectUiBroken);
      }),
    ));
};

describe('fake', () => {
  keepsTheContract(() => {
    const world = FakeWorld.make([connectPage]);
    return {
      layer: world.layer,
      breaksAsItStarts: world.control('connect', 'BreakStart', {}),
      breaks: world.control('connect', 'Break', {}),
    };
  });
});

describe('real', () => {
  const runs = (script: string) =>
    vi
      .spyOn(URL, 'createObjectURL')
      .mockReturnValue(
        `data:text/javascript,${encodeURIComponent(`export const ${HANDSHAKE} = ${script}`)}`,
      );

  keepsTheContract(() => {
    let breaks = () => {};
    vi.stubGlobal('onConnect', (broken: (error: unknown) => void) => {
      breaks = () => broken(new Error('It broke'));
    });
    runs(`(into, port, onBroken) => {
      const page = document.createElement('main');
      into.append(page);
      onConnect(onBroken);
      return () => page.remove();
    }`);
    return {
      layer: importedConnectUiPageLayer,
      breaksAsItStarts: Effect.sync(() =>
        runs(`() => { throw new Error('It broke') }`),
      ),
      breaks: Effect.sync(() => breaks()),
    };
  });
});
