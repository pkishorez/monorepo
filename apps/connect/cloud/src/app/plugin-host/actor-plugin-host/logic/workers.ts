import { Context, Duration, Effect, Layer, Option, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import {
  SandboxApi,
  sandboxDocument,
} from '@kestack/connect-plugin/sandbox-api';
import { type HostWires, PluginLinks } from '@kestack/connect-plugin/ui';
import { client as inProcess } from '@kestack/rpc-toolkit/rpc/in-process';
import {
  relay,
  server as serveOver,
} from '@kestack/rpc-toolkit/rpc/message-port';
import { Store } from '@kestack/std-toolkit/replica';
import { LOCAL_INSTANCE } from '../../../logic/shared/index.ts';
import { Plugins } from '../../../../services/plugins/contract/index.ts';
import { Reach } from '../../../../services/reach/contract/index.ts';
import {
  type Opened,
  Sandboxes,
} from '../../../../services/sandboxes/contract/index.ts';
import {
  forgetMounted,
  keepMounted,
  loadKeys,
  noteKeys,
  pageOf,
  type PluginHostShape,
  type Question,
  type Release,
  releaseOf,
  sameState,
  serveKeys,
  stateOf,
  targetOf,
} from './shared/index.ts';

type Self = SelfOf<typeof PluginHostShape>;

const NOTE_FOR = Duration.seconds(4);

const ask = (self: Self, question: Omit<Question, 'id'>) =>
  Effect.gen(function* () {
    const id = crypto.randomUUID();
    yield* self.send({ _tag: 'Asked', question: { id, ...question } });
    const answer = yield* self.changes.pipe(
      Stream.map(({ model }) => model.answered),
      Stream.filter((answered) => answered?.id === id),
      Stream.runHead,
      Effect.onInterrupt(() => self.send({ _tag: 'Answered', id, yes: false })),
    );
    return Option.isSome(answer) && answer.value?.yes === true;
  });

const hostHandlers = (self: Self) =>
  Effect.map(Sandboxes, (sandboxes) =>
    SandboxApi.toLayer({
      Watch: () =>
        Stream.concat(Stream.fromEffect(self.get), self.changes).pipe(
          Stream.map(stateOf),
          Stream.changesWith(sameState),
        ),
      Navigate: ({ path, replace }) =>
        self.send({ _tag: 'Moved', path, replace }),
      Toast: ({ text, tone }) =>
        self.send({
          _tag: 'Noted',
          note: { id: crypto.randomUUID(), text, tone },
        }),
      Confirm: (question) => ask(self, question),
      Copy: ({ text }) => sandboxes.copy(text),
      Open: ({ url }) => sandboxes.open(url),
    }),
  );

const instanceWire = (self: Self, release: Release) =>
  Effect.gen(function* () {
    const data = yield* self.get;
    const target = targetOf(data);
    const reach = yield* Reach;
    return release.from._tag === 'Cloud' || target === null
      ? null
      : reach.plugin(target, {
          plugin: data.model.plugin,
          name: LOCAL_INSTANCE,
          hash: release.hash,
        });
  });

const accountWire = (release: Release) =>
  release.from._tag === 'Computer'
    ? Effect.succeed(null)
    : Effect.gen(function* () {
        const links = yield* PluginLinks;
        const store = yield* Store;
        return Layer.mergeAll(
          Layer.succeed(PluginLinks, links),
          Layer.succeed(Store, store),
        );
      });

const drawn = (self: Self, release: Release) =>
  Effect.gen(function* () {
    const plugins = yield* Plugins;
    const component = yield* plugins.component(release.from, release.hash);
    const wires: HostWires = {
      host: inProcess(SandboxApi, yield* hostHandlers(self)),
      api: yield* instanceWire(self, release),
      account: yield* accountWire(release),
    };
    const key = keepMounted({ ...component, wires });
    yield* Effect.addFinalizer(() => Effect.sync(() => forgetMounted(key)));
    yield* self.send({ _tag: 'Mounted', release: release.key, key });
    return yield* Effect.never;
  });

const sandboxed = (self: Self, release: Release) =>
  Effect.gen(function* () {
    const plugins = yield* Plugins;
    const sandboxes = yield* Sandboxes;
    const html = yield* plugins.page(release.from, release.hash);
    const token = yield* sandboxes.token;
    yield* self.send({
      _tag: 'PageRead',
      release: release.key,
      token,
      document: sandboxDocument(html, token),
    });
  });

const serveOne = (self: Self, opened: Opened) =>
  Effect.gen(function* () {
    const data = yield* self.get;
    const release = releaseOf(data);
    if (release === null) return;
    const handlers = yield* hostHandlers(self);
    yield* Layer.build(
      serveOver(SandboxApi, opened.host).pipe(Layer.provide(handlers)),
    );
    const wire = yield* instanceWire(self, release);
    if (wire === null) return;
    const toServer = yield* Layer.build(wire);
    yield* relay(opened.api, Context.get(toServer, RpcClient.Protocol));
    return yield* Effect.never;
  }).pipe(Effect.scoped);

export const workers: WorkersOf<typeof PluginHostShape> = {
  theme: {
    run: (self) =>
      Effect.flatMap(Sandboxes, ({ theme }) =>
        Stream.runForEach(theme, (seen) =>
          self.send({ _tag: 'ThemeSeen', ...seen }),
        ),
      ),
  },
  load: {
    each: loadKeys,
    run: (self) =>
      Effect.gen(function* () {
        const release = releaseOf(yield* self.get);
        if (release === null) return;
        yield* (
          release.mode === 'component'
            ? drawn(self, release)
            : sandboxed(self, release)
        ).pipe(
          Effect.scoped,
          Effect.catchTag('PluginUnavailable', ({ why }) =>
            self.send({ _tag: 'LoadFailed', release: release.key, why }),
          ),
        );
      }),
  },
  serve: {
    each: serveKeys,
    run: (self) =>
      Effect.gen(function* () {
        const page = pageOf(yield* self.get);
        if (page === null) return;
        const sandboxes = yield* Sandboxes;
        yield* sandboxes.opened(page.token).pipe(
          Stream.switchMap((opened) =>
            Stream.fromEffect(serveOne(self, opened)),
          ),
          Stream.runDrain,
        );
      }),
  },
  notes: {
    each: noteKeys,
    run: (self, id) =>
      Effect.andThen(
        Effect.sleep(NOTE_FOR),
        self.send({ _tag: 'NoteGone', id }),
      ),
  },
};
