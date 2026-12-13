import {
  statSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { Effect, Stream } from 'effect';
import { TestClock } from 'effect/testing';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Plugin } from '@kestack/connect-plugin/server';
import { ExplainerPlugin } from '../plugin.ts';
import server from '../server/index.ts';
import { parsePlan } from '../server/lesson.ts';

const scene = {
  heading: 'Describe a task',
  narration: 'This is a description.',
  visual: 'flow',
  labels: ['Describe', 'Run'],
};
const lesson = { title: 'Effects', scenes: Array(7).fill(scene) };
const plan = { sources: ['https://effect.website'], lessons: [lesson, lesson] };
const request = {
  topic: 'Effect TS',
  agent: 'codex',
  model: '',
  voice: 'kokoro',
} as const;
let renders = 0;
let setups = 0;
let failOnce = false;
vi.mock('../server/production.ts', async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  production: () => ({
    setup: () =>
      Effect.sync(() => {
        setups++;
        if (failOnce && setups === 1) throw new Error('Download failed');
      }),
    plan: () => Effect.succeed(plan),
    movie: (_: string, __: unknown, output: string) =>
      Effect.sync(() => {
        renders++;
        if (renders === 2) throw new Error('Interrupted');
        mkdirSync(dirname(output), { recursive: true });
        writeFileSync(output, 'video');
      }),
  }),
}));
let root: string;
beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), 'explainer-'));
  vi.stubEnv('PLUGIN_DATA', root);
  renders = 0;
  setups = 0;
  failOnce = false;
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  rmSync(root, { recursive: true, force: true });
});
it('requires a seven-scene plan and HTTPS sources', () => {
  expect(parsePlan(JSON.stringify(plan))).toEqual(plan);
  expect(() =>
    parsePlan(JSON.stringify({ ...plan, sources: ['javascript:bad'] })),
  ).toThrow();
  expect(() =>
    parsePlan(
      JSON.stringify({ ...plan, lessons: [{ ...lesson, scenes: [scene] }] }),
    ),
  ).toThrow();
});
const tested = Plugin.test(ExplainerPlugin, server);
it('queues through MCP, persists partial progress and resumes only unfinished lessons', async () => {
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const { client, tool } = yield* tested;
        expect(
          (yield* Effect.exit(
            tool('create_explainer', { ...request, topic: ' ' }),
          ))._tag,
        ).toBe('Failure');
        expect(yield* tool('create_explainer', request)).toMatchObject({
          state: 'queued',
        });
        const [job] = yield* client.list_explainers();
        if (!job) throw new Error('Missing job');
        yield* Effect.sleep('1200 millis');
        expect(yield* tool('explainer_status', { id: job.id })).toMatchObject({
          state: 'failed',
          lessons: [{ url: expect.stringContaining('.mp4') }, { url: null }],
        });
        const id = job.id;
        yield* client.retry_explainer({ id });
        yield* Effect.sleep('1200 millis');
        expect(yield* client.explainer_status({ id })).toMatchObject({
          state: 'ready',
        });
        expect(renders).toBe(3);
      }),
    ),
  );
});

it('checks the key before replacing it and keeps it out of MCP and Files', async () => {
  vi.stubEnv('OPENROUTER_API_KEY', '');
  const check = vi
    .fn()
    .mockResolvedValueOnce(new Response('{}'))
    .mockResolvedValueOnce(new Response('', { status: 401 }));
  vi.stubGlobal('fetch', check);
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const { client, files, tool } = yield* tested;
        expect(yield* client.openrouter_status()).toBe('missing');
        const key = 'sk-or-test-example-only';
        expect(yield* client.set_openrouter_key({ key })).toBe('saved');
        const path = join(root, 'openrouter.key');
        expect(statSync(path).mode & 0o777).toBe(0o600);
        expect(
          yield* client.set_openrouter_key({ key: key + '-invalid' }),
        ).toBe('invalid');
        expect(yield* client.openrouter_status()).toBe('saved');
        expect(files()).toEqual([]);
        expect(
          (yield* Effect.exit(tool('set_openrouter_key', { key: null })))._tag,
        ).toBe('Failure');
        expect(yield* client.openrouter_status()).toBe('saved');
        expect(yield* client.set_openrouter_key({ key: null })).toBe('missing');
      }),
    ),
  );
});

it('shows all three previews through Connect Files without queuing a render', async () => {
  writeFileSync(
    join(root, 'retry-stories.json'),
    JSON.stringify({
      createdAt: 1,
      stories: ['Coast', 'Depot', 'Network'].map((title) => ({
        title,
        lines: ['First', 'Next'],
      })),
    }),
  );
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const { client } = yield* tested;
        const stories = yield* client.explainer_status({ id: 'retry-stories' });
        expect(stories?.lessons.map((lesson) => lesson.url)).toEqual(
          [0, 1, 2].map(
            (i) => '/c/test/files/lessons/retry-stories/' + i + '.mp4',
          ),
        );
        expect(stories?.state).toBe('ready');
        expect(renders).toBe(0);
      }),
    ),
  );
});

it('accepts continuous vector scenes and rejects external content', () => {
  const actor = {
    parts: [{ d: 'M0 0h80v20h-80Z', fill: '#aaddff' }],
    poses: [
      [0, 180, 200, 1, 0, 1],
      [7, 950, 210, 1, 10, 1],
    ],
  };
  const artwork = {
    sky: '#142345',
    horizon: '#428391',
    actors: [actor, actor, actor],
  };
  const data = JSON.stringify({
    ...plan,
    lessons: [
      {
        title: 'A journey',
        artwork,
        scenes: Array(7).fill({ narration: 'Watch the signal.' }),
      },
    ],
  });
  expect(parsePlan(data).lessons[0]).toHaveProperty('artwork', artwork);
  expect(() =>
    parsePlan(data.replace('#aaddff', 'url(https://example.org)')),
  ).toThrow();
});

it('runs setup once at startup without a request', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const { lines, client } = yield* tested;
        yield* Effect.sleep('20 millis');
        expect(setups).toBe(1);
        expect(lines()).toContain('Ready');
        expect(yield* client.list_explainers()).toEqual([]);
      }),
    ),
  ));

it('reports setup failure and automatically tries again before processing work', async () => {
  failOnce = true;
  await Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const { lines } = yield* tested;
        yield* TestClock.adjust('1 second');
        expect(lines().some((line) => line.includes('Download failed'))).toBe(
          true,
        );
        expect(lines()).not.toContain('Ready');
        yield* TestClock.adjust('1 minute');
        expect(lines()).toContain('Ready');
        expect(setups).toBe(2);
      }),
    ).pipe(Effect.provide(TestClock.layer())),
  );
});

it('starts the following course after a failed render, retaining each attempt and its artifacts', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.gen(function* () {
        const { client } = yield* tested;
        const one = yield* client.create_explainer(request);
        const two = yield* client.create_explainer({
          ...request,
          topic: 'Second',
          direction: {
            count: 2,
            goal: 'Learn',
            style: 'Ink',
            minutes: 2,
            music: false,
          },
        });
        yield* client.catalog().pipe(
          Stream.filter((rows) =>
            rows.some((r) => r.id === two.id && r.state === 'ready'),
          ),
          Stream.runHead,
          Effect.timeout('3 seconds'),
        );
        expect((yield* client.explainer_status({ id: one.id }))?.state).toBe(
          'failed',
        );
        const mark = yield* client.lesson_feedback({
          id: two.id,
          lesson: 0,
          text: 'More camera movement',
        });
        expect(mark.course).toBe(two.id);
        yield* client.playback_position({ id: two.id, lesson: 0, seconds: 12 });
        yield* client.journal().pipe(
          Stream.take(1),
          Stream.runForEach((rows) =>
            Effect.sync(() => {
              expect(
                rows.some(
                  (r) =>
                    r.course === one.id && r.title === 'Generation stopped',
                ),
              ).toBe(true);
              expect(
                rows.some((r) => r.course === two.id && r.kind === 'artifact'),
              ).toBe(true);
              expect(rows.some((r) => r.detail === mark.detail)).toBe(true);
              expect(rows.some((r) => r.kind === 'position')).toBe(false);
            }),
          ),
        );
      }),
    ),
  ));
it.each([2, 3])(
  'publishes the revised preview only when all files exist (%i ready)',
  async (count) => {
    const id = 'retry-stories';
    const dir = join(root, 'files', 'lessons', id, 'cut2');
    mkdirSync(dir, { recursive: true });
    for (let i = 0; i < count; i++)
      writeFileSync(join(dir, i + '.mp4'), 'movie');
    writeFileSync(
      join(root, id + '.json'),
      JSON.stringify({
        createdAt: 1,
        stories: ['A', 'B', 'C'].map((title) => ({ title, lines: ['old'] })),
      }),
    );
    writeFileSync(
      join(root, id + '-cut2.json'),
      JSON.stringify({
        at: 2,
        entries: [],
        lessons: ['A', 'B', 'C'].map((title) => ({ title, transcript: 'new' })),
      }),
    );
    await Effect.runPromise(
      Effect.scoped(
        Effect.gen(function* () {
          const { client } = yield* tested;
          const course = yield* client.explainer_status({ id });
          expect(course?.lessons[0]?.url).toBe(
            '/c/test/files/lessons/' +
              id +
              '/' +
              (count === 3 ? 'cut2/' : '') +
              '0.mp4',
          );
          if (count === 3) expect(course?.lessons[0]?.transcript).toBe('new');
        }),
      ),
    );
  },
);
