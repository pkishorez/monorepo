import { Context, Duration, Effect, Layer, Option, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import type { SelfOf, WorkersOf } from '@kestack/kabuki/types';
import { ComputerApi } from '@kestack/connect/computer';
import { SandboxApi, sandboxDocument } from '@kestack/connect/plugin/custom';
import {
  relay,
  server as serveOver,
} from '@kestack/rpc-toolkit/rpc/message-port';
import { LIST_EVERY } from '../../../logic/shared/index.ts';
import { Reach } from '../../../../services/reach/contract/index.ts';
import {
  type Opened,
  Sandboxes,
} from '../../../../services/sandboxes/contract/index.ts';
import {
  listKey,
  noteKeys,
  pageKey,
  type Question,
  sameState,
  type SandboxShape,
  serveKey,
  stateOf,
  targetOf,
} from './shared/index.ts';

type Self = SelfOf<typeof SandboxShape>;

const INSTANCE = 'default';

const NOTE_FOR = Duration.seconds(4);

const computerOf = (self: Self) =>
  Effect.gen(function* () {
    const target = targetOf(yield* self.get);
    if (target === null) return yield* Effect.never;
    const reach = yield* Reach;
    const protocol = yield* Layer.build(reach.computer(target));
    const computer = yield* RpcClient.make(ComputerApi).pipe(
      Effect.provideContext(protocol),
    );
    return { target, computer };
  });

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

const serveOne = (self: Self, opened: Opened) =>
  Effect.gen(function* () {
    const data = yield* self.get;
    const target = targetOf(data);
    const custom = data.model.custom;
    if (target === null || custom === null) return;
    const handlers = yield* hostHandlers(self);
    yield* Layer.build(
      serveOver(SandboxApi, opened.host).pipe(Layer.provide(handlers)),
    );
    const reach = yield* Reach;
    const toServer = yield* Layer.build(
      reach.plugin(target, {
        plugin: data.model.plugin,
        name: INSTANCE,
        hash: custom.hash,
      }),
    );
    yield* relay(opened.api, Context.get(toServer, RpcClient.Protocol));
    return yield* Effect.never;
  }).pipe(Effect.scoped);

export const workers: WorkersOf<typeof SandboxShape> = {
  theme: {
    run: (self) =>
      Effect.flatMap(Sandboxes, ({ theme }) =>
        Stream.runForEach(theme, (seen) =>
          self.send({ _tag: 'ThemeSeen', ...seen }),
        ),
      ),
  },
  listed: {
    each: listKey,
    run: (self) =>
      Effect.gen(function* () {
        const { computer } = yield* computerOf(self);
        const { model } = yield* self.get;
        yield* Stream.runForEach(computer.Customs(), (customs) =>
          self.send({
            _tag: 'Listed',
            custom:
              customs.find(({ plugin }) => plugin === model.plugin) ?? null,
          }),
        );
      }).pipe(
        Effect.scoped,
        Effect.ignore,
        Effect.catchDefect(() => Effect.void),
        Effect.andThen(Effect.sleep(LIST_EVERY)),
        Effect.forever,
      ),
  },
  page: {
    each: pageKey,
    run: (self) =>
      Effect.gen(function* () {
        const { computer } = yield* computerOf(self);
        const { model } = yield* self.get;
        const sandboxes = yield* Sandboxes;
        const read = yield* computer.CustomPage({ plugin: model.plugin });
        const token = yield* sandboxes.token;
        yield* self.send({
          _tag: 'PageRead',
          token,
          document: sandboxDocument(read.html, token),
        });
      }).pipe(
        Effect.scoped,
        Effect.catchTag('NoSuchCustom', () =>
          self.send({
            _tag: 'PageFailed',
            why: 'Its Computer no longer has this custom plugin.',
          }),
        ),
        Effect.catch(() =>
          self.send({
            _tag: 'PageFailed',
            why: 'Could not read its page from its Computer.',
          }),
        ),
      ),
  },
  serve: {
    each: serveKey,
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        if (model.page === null) return;
        const sandboxes = yield* Sandboxes;
        yield* sandboxes.opened(model.page.token).pipe(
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
