import { Context, Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Actor } from '../../../core/index.ts';
import { View } from '../../../renderers/react/view/public.ts';
import { Act, Fake, FakeWorld, Flow, Locator } from '../../index.ts';

class Writer extends Context.Service<
  Writer,
  { readonly write: (words: string) => Effect.Effect<string> }
>()('test/Writer') {}

const Pace = Schema.Struct({ seconds: Schema.Number, told: Schema.Number });

const writer = Fake.make({
  name: 'writer',
  state: Pace,
  initial: { seconds: 1, told: 0 },
  controls: {
    TakeSeconds: Fake.control(
      Pace,
      Schema.Struct({ seconds: Schema.Number }),
      ({ seconds }, state) =>
        SubscriptionRef.update(state, (now) => ({ ...now, seconds })),
    ),
    WakeUp: Fake.control(Pace, Schema.Struct({}), () =>
      Effect.sleep('1 second'),
    ),
  },
  layer: (state) =>
    Layer.succeed(Writer, {
      write: (words) =>
        Effect.gen(function* () {
          const { seconds } = yield* SubscriptionRef.get(state);
          yield* Effect.sleep(`${seconds} seconds`);
          yield* SubscriptionRef.update(state, (now) => ({
            ...now,
            told: now.told + 1,
          }));
          return `About ${words}`;
        }),
    }),
});

const Asked = Schema.Struct({
  words: Schema.String,
  answer: Schema.NullOr(Schema.String),
});

const Desk = Actor.define('Desk', {
  requires: [Writer],
  model: {
    asked: Schema.Array(Asked),
    open: Schema.NullOr(Schema.String),
    draft: Schema.String,
  },
  message: {
    Drafted: { draft: Schema.String },
    Sent: {},
    Opened: { words: Schema.String },
    Left: {},
    Answered: { words: Schema.String, answer: Schema.String },
  },
});

export const DeskLive = Desk.build({
  init: () => ({ model: { asked: [], open: null, draft: '' } }),
  on: {
    Drafted: ({ draft }) => ({ model: { draft } }),
    Sent: (_, { model }) => ({
      model: {
        asked: [...model.asked, { words: model.draft, answer: null }],
        open: model.draft,
        draft: '',
      },
    }),
    Opened: ({ words }) => ({ model: { open: words } }),
    Left: () => ({ model: { open: null } }),
    Answered: ({ words, answer }, { model }) => ({
      model: {
        asked: model.asked.map((one) =>
          one.words === words ? { words, answer } : one,
        ),
      },
    }),
  },
  workers: {
    answer: {
      each: ({ model }) => model.asked.map(({ words }) => words),
      run: (self, words) =>
        Effect.gen(function* () {
          const { write } = yield* Writer;
          const answer = yield* write(words);
          yield* self.send({ _tag: 'Answered', words, answer });
        }),
    },
  },
});

export const DeskView = View.make(DeskLive, ({ model, send }) => {
  const open = model.asked.find(({ words }) => words === model.open);
  return open === undefined ? (
    <main>
      <h1>Desk</h1>
      <input
        aria-label="Ask"
        value={model.draft}
        onChange={({ target }) =>
          send({ _tag: 'Drafted', draft: target.value })
        }
      />
      <button onClick={() => send({ _tag: 'Sent' })}>Send</button>
      {model.asked.map(({ words }) => (
        <button key={words} onClick={() => send({ _tag: 'Opened', words })}>
          {words}
        </button>
      ))}
    </main>
  ) : (
    <main>
      <h1>{open.words}</h1>
      <p>{open.answer ?? 'Writing'}</p>
      <button onClick={() => send({ _tag: 'Left' })}>Back</button>
    </main>
  );
});

const { role, label, text } = Locator;
export const button = (name: string) => role('button', { name });
export const heading = (name: string) => role('heading', { name });

export const list = Flow.place(
  DeskLive,
  'the list',
  ({ model }) => model.open === null,
);
export const one = Flow.place(
  DeskLive,
  'one question',
  ({ model }) => model.open !== null,
);

export const asks = (words: string, seconds: number) =>
  list.step(`Asks “${words}”, answered in ${seconds} s`, {
    do: [
      writer.do.TakeSeconds({ seconds }),
      Act.type(label('Ask'), words),
      Act.click(button('Send')),
    ],
    to: one,
    see: [heading(words), text('Writing')],
    gives: [`the question “${words}”`],
  });

export const leaves = one.step('Goes back', {
  do: [Act.click(button('Back'))],
  to: list,
});

export const opens = (words: string) =>
  list.step(`Opens “${words}”`, {
    do: [Act.click(button(words))],
    to: one,
    see: [heading(words)],
    needs: [`the question “${words}”`],
  });

export const readsAnswer = (words: string) =>
  one.step(`Reads about ${words}`, {
    do: [Act.waitFor(text(`About ${words}`))],
  });

export const start = Flow.opens('Nothing asked', {
  at: list,
  see: [heading('Desk')],
});

export const startsSlowly = Flow.opens('The writer wakes up first', {
  at: list,
  do: [writer.do.WakeUp({})],
  see: [heading('Desk')],
});

const twoAsked = [
  start,
  asks('tea', 10),
  leaves,
  asks('rice', 20),
  leaves,
] as const;

export const backToTheFirst = [
  ...twoAsked,
  opens('tea'),
  readsAnswer('tea'),
] as const;

export const flows = {
  asking: Flow.group('Asking', {
    'reads-the-answer': Flow.make('Asks, and reads the answer', [
      start,
      asks('tea', 10),
      readsAnswer('tea'),
    ]),
    'two-at-once': Flow.group('Two at once', {
      'back-to-the-first': Flow.make('Goes back to the first', backToTheFirst),
      'back-to-the-second': Flow.make('Goes back to the second', [
        ...twoAsked,
        opens('rice'),
        readsAnswer('rice'),
      ]),
    }),
  }),
  'the-desk': Flow.states('The desk', {
    of: [role('heading')],
    states: {
      empty: Flow.state('Empty', start),
      writing: Flow.state('Writing', asks('tea', 10)),
      answered: Flow.state('Answered', readsAnswer('tea')),
      waking: Flow.state('Just awake', startsSlowly),
      listed: Flow.state('With a question', asks('rice', 20), leaves),
    },
  }),
};

export const world = FakeWorld.make([writer], { flows });
