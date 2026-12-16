import {
  Context,
  Effect,
  Layer,
  Schema,
  Stream,
  SubscriptionRef,
} from 'effect';
import { client, server } from '@kestack/rpc-toolkit/rpc/message-port';
import { fakeConnect, Plugin } from '@kestack/connect-plugin/ui';
import { Fake, FakeWorld } from '@kestack/kabuki/fake';
import {
  type CatalogItem,
  type Edit,
  type Entry,
  ItemUnavailable,
  KeyState,
  patchFor,
  queued,
  type Setup,
} from '../actions.ts';
import { ExplainerPlugin } from '../plugin.ts';
import { stories } from './actor-explainer/stories/index.ts';
import { collections } from './replica/index.ts';

const playable = (href: string) => {
  const [head, data] = href.split(',', 2);
  if (!href.startsWith('data:') || data === undefined) return href;
  const type = /^data:([^;]+)/.exec(head ?? '')?.[1] ?? 'video/mp4';
  const bytes = Uint8Array.from(atob(data), (char) => char.charCodeAt(0));
  return URL.createObjectURL(new Blob([bytes], { type }));
};

const SAMPLES = [1, 2, 3].map(
  (n) => new URL(`./samples/sample-${n}.mp4`, import.meta.url).href,
);

const SAMPLE_SECONDS = 8;

const playableCache = new Map<number, string>();

const sample = (n: number) => {
  const at = n % SAMPLES.length;
  const known = playableCache.get(at);
  if (known !== undefined) return known;
  const made = playable(SAMPLES[at]!);
  playableCache.set(at, made);
  return made;
};

const STARTED = Date.parse('2026-12-10T09:00:00Z');

type Lesson = CatalogItem['lessons'][number];

const timed = (transcript: string) => {
  const words = transcript.split(/\s+/).filter(Boolean);
  const step = (SAMPLE_SECONDS - 0.5) / Math.max(1, words.length);
  return JSON.stringify(
    words.map((word, at) => [
      Math.round(at * step * 100) / 100,
      word,
      at < words.length / 2 ? 0 : 1,
    ]),
  );
};

const entry = (
  course: string,
  at: number,
  kind: Entry['kind'],
  title: string,
  detail = '',
  lesson = -1,
): Entry => ({
  id: `${course}:${kind}:${lesson}:${at}`,
  course,
  run: 'first',
  at,
  lesson,
  kind,
  title,
  detail,
});

const madeEntries = (job: CatalogItem): ReadonlyArray<Entry> => {
  const at = job.createdAt;
  return [
    entry(
      job.id,
      at,
      'stage',
      'Research started',
      JSON.stringify({ topic: job.topic, agent: job.agent }),
    ),
    entry(
      job.id,
      at + 1,
      'artifact',
      'Course storyboard',
      JSON.stringify({ lessons: job.lessons.map(({ title }) => title) }),
    ),
    ...job.lessons.flatMap((lesson, index) =>
      lesson.url
        ? [
            entry(
              job.id,
              at + 10 + index,
              'stage',
              'Rendered · ' + lesson.title,
              '',
              index,
            ),
            entry(
              job.id,
              at + 10 + index,
              'timing',
              'Timed transcript',
              timed(lesson.transcript),
              index,
            ),
          ]
        : [],
    ),
    ...(job.state === 'ready'
      ? [entry(job.id, at + 30, 'stage', 'Ready to watch')]
      : job.state === 'failed'
        ? [entry(job.id, at + 30, 'stage', 'Generation stopped', job.progress)]
        : []),
  ];
};

const lesson = (title: string, transcript: string, n: number | null) => ({
  title,
  transcript,
  url: n === null ? null : sample(n),
});

const series = (
  id: string,
  topic: string,
  createdAt: number,
  rest: Pick<CatalogItem, 'state' | 'progress' | 'lessons' | 'watched'>,
): CatalogItem => ({
  id,
  topic,
  createdAt,
  agent: 'codex',
  model: '',
  voice: 'kokoro',
  sources: ['https://en.wikipedia.org/wiki/' + id],
  ...rest,
});

const seed = (): ReadonlyArray<CatalogItem> => [
  series('retries', 'Retries and backoff in Effect', STARTED + 4_000, {
    state: 'working',
    progress: 'Lesson 3 of 4 · drawing the video, 45%',
    watched: [],
    lessons: [
      lesson(
        'Why a call fails',
        'A call fails for many reasons. Some pass on their own, and those are worth trying again.',
        0,
      ),
      lesson(
        'Trying again, once',
        'Effect.retry runs the work again when it fails. A Schedule says how many times.',
        1,
      ),
      lesson('Waiting longer each time', '', null),
      lesson('Knowing when to stop', '', null),
    ],
  }),
  series('packets', 'How the internet moves a packet', STARTED + 3_000, {
    state: 'ready',
    progress: 'Ready to watch',
    watched: [0],
    lessons: [
      lesson(
        'A letter with an address',
        'A packet is a small letter. Its header holds where it is going, and where it came from.',
        2,
      ),
      lesson(
        'Hop by hop',
        'No one router knows the whole way. Each one only knows a better next step, and hands it on.',
        0,
      ),
      lesson(
        'Lost on the way',
        'Packets get lost all the time. The sender notices a missing reply, and sends it again.',
        1,
      ),
      lesson(
        'Putting the pieces back',
        'Each packet is numbered, so the receiver puts them back in order, whatever way they came.',
        2,
      ),
    ],
  }),
  series('raft', 'How Raft elects a leader', STARTED + 2_000, {
    state: 'failed',
    progress:
      'Kokoro couldn’t load its voice. Free 1 GB on this Computer, then try again.',
    watched: [],
    lessons: [
      lesson(
        'Followers and a timer',
        'Every server starts as a follower. If it hears nothing for a while, it asks to lead.',
        1,
      ),
      lesson('Asking for votes', '', null),
      lesson('One leader per term', '', null),
    ],
  }),
  series('utf8', 'Why UTF-8 won', STARTED + 1_000, {
    state: 'ready',
    progress: 'Ready to watch',
    watched: [0, 1],
    lessons: [
      lesson(
        'One byte for English',
        'Plain English text is the same in UTF-8 as in ASCII, byte for byte.',
        0,
      ),
      lesson(
        'More bytes when needed',
        'Other letters take two, three or four bytes, and the first byte says how many.',
        1,
      ),
    ],
  }),
];

const SEEN: ReadonlyArray<Entry> = [
  {
    ...entry('packets', STARTED + 9_000, 'position', 'Hop by hop', '3', 1),
    id: 'packets:1',
    run: 'viewer',
  },
];

const PLAN = [
  'What it is',
  'How it works',
  'Where it goes wrong',
  'Putting it together',
];

const planned = (topic: string, count: number): ReadonlyArray<Lesson> =>
  Array.from({ length: count }, (_, at) => {
    const title = PLAN[at % PLAN.length]!;
    return {
      title,
      transcript: `${title}. One idea about ${topic}, said plainly, with an example you can picture.`,
      url: null,
    };
  });

const Studio = Schema.Struct({
  tools: Schema.Literals(['ready', 'preparing', 'failed']),
  toolsWhy: Schema.String,
  making: Schema.Literals(['holds', 'goes', 'fails']),
  makingWhy: Schema.String,
  key: KeyState,
});
type Studio = typeof Studio.Type;

const World = Schema.Struct({ ...fakeConnect.fields, studio: Studio });
type World = typeof World.Type;
type State = SubscriptionRef.SubscriptionRef<World>;

const changeStudio = (state: State, change: Partial<Studio>) =>
  SubscriptionRef.update(state, (now) => ({
    ...now,
    studio: { ...now.studio, ...change },
  }));

const until = (state: State, holds: (studio: Studio) => boolean) =>
  Effect.map(
    Stream.runHead(
      Stream.filter(SubscriptionRef.changes(state), ({ studio }) =>
        holds(studio),
      ),
    ),
    (found) => (found._tag === 'Some' ? found.value.studio : null),
  );

class Rows extends Context.Service<
  Rows,
  {
    readonly catalog: SubscriptionRef.SubscriptionRef<readonly CatalogItem[]>;
    readonly journal: SubscriptionRef.SubscriptionRef<readonly Entry[]>;
    readonly positions: SubscriptionRef.SubscriptionRef<readonly Entry[]>;
    readonly setup: SubscriptionRef.SubscriptionRef<Setup>;
  }
>()('Explainer/fake/Rows') {}

class Stopped extends Schema.TaggedError<Stopped>()('Stopped', {
  why: Schema.String,
}) {}

const setupOf = ({ tools, toolsWhy }: Studio): Setup =>
  tools === 'ready'
    ? { id: 'setup', phase: 'ready', message: 'Ready' }
    : tools === 'preparing'
      ? {
          id: 'setup',
          phase: 'checking',
          message: 'Preparing Remotion, a browser and the Kokoro voice',
        }
      : {
          id: 'setup',
          phase: 'failed',
          message: 'Setup needs attention. ' + toolsWhy,
        };

const editRows = (
  rows: Rows['Service'],
  change: (all: readonly CatalogItem[]) => readonly CatalogItem[],
) => SubscriptionRef.update(rows.catalog, change);

const apply = (edit: Edit) =>
  Effect.gen(function* () {
    const rows = yield* Rows;
    yield* editRows(rows, (all) => {
      if (edit._tag === 'Create')
        return all.some((row) => row.id === edit.id)
          ? all
          : [queued(edit.id, edit.request), ...all];
      return all.map((row) => {
        if (row.id !== edit.id) return row;
        const patch = patchFor(row, edit);
        return patch ? { ...row, ...patch } : row;
      });
    });
    const job =
      (yield* SubscriptionRef.get(rows.catalog)).find(
        (row) => row.id === edit.id,
      ) ?? null;
    return edit._tag === 'Mark' && !job?.lessons[edit.lesson]?.url ? null : job;
  });

const note = (
  id: string,
  lesson: number,
  kind: 'position' | 'feedback',
  detail: string,
) =>
  Effect.gen(function* () {
    const rows = yield* Rows;
    const job = (yield* SubscriptionRef.get(rows.catalog)).find(
      (row) => row.id === id,
    );
    const title = job?.lessons[lesson]?.title;
    if (title === undefined) return yield* new ItemUnavailable({ id });
    const row: Entry = {
      id: kind === 'position' ? id + ':' + lesson : crypto.randomUUID(),
      course: id,
      lesson,
      run: 'viewer',
      at: Date.now(),
      kind,
      title,
      detail,
    };
    const ref = kind === 'position' ? rows.positions : rows.journal;
    yield* SubscriptionRef.update(ref, (all) => [
      ...all.filter((each) => each.id !== row.id),
      row,
    ]);
    return row;
  });

const making = (state: State) =>
  Effect.gen(function* () {
    const rows = yield* Rows;
    const edit = (id: string, patch: Partial<CatalogItem>) =>
      editRows(rows, (all) =>
        all.map((row) => (row.id === id ? { ...row, ...patch } : row)),
      );
    const log = (row: Entry) =>
      SubscriptionRef.update(rows.journal, (all) => [...all, row]);
    const step = Effect.flatMap(
      until(state, ({ making }) => making !== 'holds'),
      (studio) =>
        studio?.making === 'fails'
          ? Effect.fail(new Stopped({ why: studio.makingWhy }))
          : Effect.void,
    );
    const work = (id: string) =>
      Effect.gen(function* () {
        const job = (yield* SubscriptionRef.get(rows.catalog)).find(
          (row) => row.id === id,
        )!;
        const lessons = job.lessons.length
          ? [...job.lessons]
          : [...planned(job.topic, job.direction?.count ?? 3)];
        if (!job.lessons.length) {
          yield* edit(id, {
            state: 'working',
            progress: 'Researching and writing the script · 6 min so far',
          });
          yield* step;
          yield* edit(id, { lessons: [...lessons] });
        }
        for (const [at, each] of lessons.entries()) {
          if (each.url) continue;
          yield* edit(id, {
            state: 'working',
            progress:
              'Lesson ' +
              (at + 1) +
              ' of ' +
              lessons.length +
              ' · drawing the video, 45%',
          });
          yield* step;
          lessons[at] = { ...each, url: sample(at) };
          const now = Date.now();
          yield* log(
            entry(id, now, 'stage', 'Rendered · ' + each.title, '', at),
          );
          yield* log(
            entry(
              id,
              now,
              'timing',
              'Timed transcript',
              timed(each.transcript),
              at,
            ),
          );
          yield* edit(id, { lessons: [...lessons] });
        }
        yield* edit(id, { state: 'ready', progress: 'Ready to watch' });
      }).pipe(
        Effect.catch(({ why }) =>
          Effect.andThen(
            log(entry(id, Date.now(), 'stage', 'Generation stopped', why)),
            edit(id, { state: 'failed', progress: why }),
          ),
        ),
      );
    while (true) {
      yield* until(state, ({ tools }) => tools === 'ready');
      const next = yield* Stream.runHead(
        SubscriptionRef.changes(rows.catalog).pipe(
          Stream.map((all) =>
            all.findLast(
              (row) => row.state === 'queued' || row.state === 'working',
            ),
          ),
          Stream.filter((row) => row !== undefined),
        ),
      );
      if (next._tag === 'Some') yield* work(next.value.id);
    }
  });

const opened = (state: State, seeded: boolean) =>
  Layer.effect(
    Rows,
    Effect.gen(function* () {
      const catalog = seeded ? seed() : [];
      const rows = {
        catalog: yield* SubscriptionRef.make<readonly CatalogItem[]>(catalog),
        journal: yield* SubscriptionRef.make<readonly Entry[]>(
          catalog.flatMap(madeEntries),
        ),
        positions: yield* SubscriptionRef.make<readonly Entry[]>(
          seeded ? SEEN : [],
        ),
        setup: yield* SubscriptionRef.make(
          setupOf((yield* SubscriptionRef.get(state)).studio),
        ),
      };
      yield* SubscriptionRef.changes(state).pipe(
        Stream.map(({ studio }) => setupOf(studio)),
        Stream.changesWith((a, b) => a.message === b.message),
        Stream.runForEach((now) => SubscriptionRef.set(rows.setup, now)),
        Effect.forkScoped,
      );
      return rows;
    }),
  );

const changes = <A>(
  pick: (rows: Rows['Service']) => SubscriptionRef.SubscriptionRef<A>,
) =>
  Stream.unwrap(
    Effect.map(Rows, (rows) => SubscriptionRef.changes(pick(rows))),
  );

const handlers = (state: State, seeded: boolean) =>
  ExplainerPlugin.rpc
    .toLayer({
      positions: () => changes(({ positions }) => positions),
      journal: () => changes(({ journal }) => journal),
      catalog: () => changes(({ catalog }) => catalog),
      watch: () => changes(({ catalog }) => catalog),
      setup: () =>
        changes(({ setup }) => setup).pipe(Stream.map((row) => [row])),
      playback_position: ({ id, lesson, seconds }) =>
        note(id, lesson, 'position', String(seconds)),
      lesson_feedback: ({ id, lesson, text }) =>
        note(id, lesson, 'feedback', text),
      edit_catalog: ({ edit }) =>
        Effect.flatMap(apply(edit), (row) =>
          row
            ? Effect.succeed(row)
            : Effect.fail(new ItemUnavailable({ id: edit.id })),
        ),
      mark_watched: (input) =>
        Effect.map(apply({ _tag: 'Mark', ...input }), Boolean),
      create_explainer: (request) =>
        Effect.map(
          apply({ _tag: 'Create', id: crypto.randomUUID(), request }),
          (job) => job!,
        ),
      retry_explainer: ({ id }) => apply({ _tag: 'Retry', id }),
      list_explainers: () =>
        Effect.flatMap(Rows, ({ catalog }) => SubscriptionRef.get(catalog)),
      explainer_status: ({ id }) =>
        Effect.map(
          Effect.flatMap(Rows, ({ catalog }) => SubscriptionRef.get(catalog)),
          (all) => all.find((row) => row.id === id) ?? null,
        ),
      openrouter_status: () =>
        Effect.map(SubscriptionRef.get(state), ({ studio }) => studio.key),
      set_openrouter_key: () =>
        Effect.map(SubscriptionRef.get(state), ({ studio }) => studio.key),
    })
    .pipe(
      Layer.provideMerge(
        Layer.effectDiscard(Effect.forkScoped(making(state))).pipe(
          Layer.provideMerge(opened(state, seeded)),
        ),
      ),
    );

const serving = (state: State, seeded: boolean) =>
  Effect.gen(function* () {
    const { port1, port2 } = yield* Effect.acquireRelease(
      Effect.sync(() => new MessageChannel()),
      (ports) =>
        Effect.sync(() => {
          ports.port1.close();
          ports.port2.close();
        }),
    );
    yield* Layer.build(
      server(ExplainerPlugin.rpc, port2).pipe(
        Layer.provide(handlers(state, seeded)),
      ),
    );
    return Layer.succeedContext(
      yield* Layer.build(client(ExplainerPlugin.rpc, port1)),
    );
  });

const told = <F extends Schema.Struct.Fields>(fields: F, description: string) =>
  Schema.Struct(fields).annotate({ description });

export const connect = Fake.make({
  name: 'connect',
  state: World,
  initial: {
    ...fakeConnect.initial,
    studio: {
      tools: 'ready',
      toolsWhy: '',
      making: 'holds',
      makingWhy: '',
      key: 'missing',
    },
  },
  controls: {
    ...fakeConnect.controls(World),
    VideoToolsPrepare: Fake.control(
      World,
      told(
        {},
        'The Computer is still preparing its video tools: Remotion, a browser and the Kokoro voice',
      ),
      (_, state) => changeStudio(state, { tools: 'preparing' }),
    ),
    VideoToolsFail: Fake.control(
      World,
      told(
        { why: Schema.String },
        'Preparing the video tools fails, saying why',
      ),
      ({ why }, state) =>
        changeStudio(state, { tools: 'failed', toolsWhy: why }),
    ),
    VideoToolsReady: Fake.control(
      World,
      told({}, 'The video tools are ready, and queued series start'),
      (_, state) => changeStudio(state, { tools: 'ready', toolsWhy: '' }),
    ),
    MakingHolds: Fake.control(
      World,
      told(
        {},
        'Making lessons takes its time: each step waits until making goes on',
      ),
      (_, state) => changeStudio(state, { making: 'holds' }),
    ),
    MakingGoesOn: Fake.control(
      World,
      told({}, 'Making lessons goes on, and every step succeeds'),
      (_, state) => changeStudio(state, { making: 'goes', makingWhy: '' }),
    ),
    MakingFails: Fake.control(
      World,
      told(
        { why: Schema.String },
        'The next step of making a series fails, saying why',
      ),
      ({ why }, state) =>
        changeStudio(state, { making: 'fails', makingWhy: why }),
    ),
  },
  layer: (state) =>
    Layer.unwrap(
      Effect.map(
        fakeConnect.serving(state, (computer) =>
          serving(state, computer === 'ada'),
        ),
        (given) => Plugin.layer({ collections, ...given }),
      ),
    ),
});

export const world = fakeConnect.withAgent(
  ExplainerPlugin,
  FakeWorld.make([connect], { stories }),
);
