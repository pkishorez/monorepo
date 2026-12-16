import { execFile } from 'node:child_process';
import {
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  writeFileSync,
} from 'node:fs';
import { homedir } from 'node:os';
import { delimiter, dirname, join } from 'node:path';
import { promisify } from 'node:util';
import { Effect, Stream } from 'effect';
import { clean } from './clean.ts';
import {
  makeAgent,
  type AgentService,
  type Harness,
  type RunInput,
  type Answer,
} from '@kestack/ai-toolkit/agent';
import { makeClaude } from '@kestack/ai-toolkit/harness/claude/real';
import { makeCodex } from '@kestack/ai-toolkit/harness/codex/real';
import type { ModelChoice } from '@kestack/connect-plugin/server';
import type { Request, Series } from '../../../../actions.ts';
import { parsePlan, skill, type Plan } from './lesson.ts';
import { answerOf, remember } from './series.ts';
import { type Chosen, chooseModel } from './model.ts';
import { composition, render } from './remotion.ts';

const KEYS_PLACE = 'Settings → Computers → Keys';

const path = [
  process.env['PATH'],
  dirname(process.execPath),
  join(homedir(), '.local/bin'),
  join(homedir(), 'local/share/.n/bin'),
  '/opt/homebrew/bin',
  '/usr/local/bin',
].join(delimiter);
const childEnv = {
  PATH: path,
  CONNECT_TOKEN: '',
  CONNECT_CREDENTIAL: '',
  OPENROUTER_API_KEY: '',
  CONNECT_KEY_OPENROUTER: '',
};
const executable = (name: string) =>
  path
    .split(delimiter)
    .map((folder) =>
      join(folder, process.platform === 'win32' ? name + '.exe' : name),
    )
    .find(existsSync);
type Log = (title: string, detail: string) => Effect.Effect<void>;
const collect = <H extends Harness>(
  agent: AgentService<H>,
  input: RunInput<H>,
  log: Log,
  worked: Effect.Effect<void>,
) =>
  Effect.gen(function* () {
    let answer: Answer | undefined;
    yield* agent.run({ ...input, stream: 'raw' }).pipe(
      Stream.tap((entry) =>
        Effect.gen(function* () {
          const e = entry.event;
          if (e._tag === 'Requested')
            yield* agent
              .respond(entry.session, e.request.id, {
                decision: { choices: ['deny'] },
              })
              .pipe(Effect.ignore);
          if (e._tag === 'Ended')
            answer = {
              session: entry.session,
              status: e.status,
              text: e.text ?? '',
              ...(e.error ? { error: e.error } : {}),
            };
        }),
      ),
      Stream.groupedWithin(100, '2 seconds'),
      Stream.tap(() => worked),
      Stream.map((batch) =>
        batch.filter(
          ({ event: e }) =>
            e._tag !== 'Record' &&
            (e._tag !== 'Text' || e.channel !== 'reasoning'),
        ),
      ),
      Stream.filter((batch) => batch.length > 0),
      Stream.runForEach((batch) =>
        log(
          batch.some((x) => x.event._tag === 'Requested')
            ? 'Tool request'
            : batch.some((x) => x.event._tag === 'Ended')
              ? 'Agent finished'
              : batch.some((x) => x.event._tag === 'Text')
                ? 'Writing storyboard'
                : batch.some((x) => x.event._tag === 'Prompted')
                  ? 'Brief sent'
                  : 'Agent activity',
          clean(batch),
        ),
      ),
    );
    if (!answer) throw Error('The agent closed without an answer.');
    return answer;
  });
const research = (
  request: Request,
  model: Chosen,
  cwd: string,
  log: Log,
  worked: Effect.Effect<void>,
) =>
  Effect.scoped(
    Effect.gen(function* () {
      const input = {
        cwd,
        prompt:
          skill +
          '\nTopic: ' +
          JSON.stringify(request.topic) +
          '\nCourse brief (count is exact, minutes per lesson, goal includes audience): ' +
          JSON.stringify(request.direction ?? 'automatic'),
        setup: { defaults: 'none' as const },
        policy: { level: 'ask' as const },
        ...(model.id === undefined ? {} : { model }),
      };
      const answer =
        request.agent === 'claude'
          ? yield* collect(
              yield* makeAgent(
                yield* makeClaude({
                  linger: 0,
                  executable: executable('claude') ?? 'claude',
                }),
              ),
              {
                ...input,
                native: {
                  tools: ['WebSearch', 'WebFetch'],
                  allowedTools: ['WebSearch', 'WebFetch'],
                  env: { ...process.env, ...childEnv },
                },
              },
              log,
              worked,
            )
          : yield* collect(
              yield* makeAgent(
                yield* makeCodex({
                  args: ['-c', 'web_search="live"'],
                  command: executable('codex') ?? 'codex',
                  env: childEnv,
                }),
              ),
              input,
              log,
              worked,
            );
      return answer;
    }),
  ).pipe(Effect.timeout('20 minutes'));

const run = (
  cwd: string,
  command: string,
  args: string[],
  key?: string,
  progress?: (line: string) => void,
) =>
  Effect.tryPromise(async (signal) => {
    const env: NodeJS.ProcessEnv = { ...process.env, PATH: path };
    delete env['CONNECT_TOKEN'];
    delete env['CONNECT_CREDENTIAL'];
    delete env['OPENROUTER_API_KEY'];
    delete env['CONNECT_KEY_OPENROUTER'];
    if (key) env['OPENROUTER_API_KEY'] = key;
    const child = promisify(execFile)(command, args, {
      cwd,
      env,
      signal,
      timeout: 1800000,
      maxBuffer: 4194304,
    });
    if (progress)
      child.child.stdout?.on('data', (chunk: Buffer) => {
        for (const line of chunk.toString().split('\n'))
          if (line.startsWith('stage:')) progress(line.slice(6));
      });
    await child;
  });
const save = (file: string, value: unknown) => {
  writeFileSync(file + '.writing', JSON.stringify(value));
  renameSync(file + '.writing', file);
};
export const production = (
  root: string,
  models: Effect.Effect<ReadonlyArray<ModelChoice>> = Effect.succeed([]),
  openRouterKey: Effect.Effect<string | undefined> = Effect.succeed(undefined),
) => {
  const studio = join(root, 'studio-v1');
  return {
    setup: () =>
      Effect.gen(function* () {
        mkdirSync(studio, { recursive: true });
        const packages = [
          'remotion@4.0.549',
          '@remotion/bundler@4.0.549',
          '@remotion/renderer@4.0.549',
          'react@19.2.3',
          'react-dom@19.2.3',
          'kokoro-js@1.2.1',
        ];
        const installed = packages.every((spec) => {
          const name = spec.slice(0, spec.lastIndexOf('@'));
          try {
            return (
              JSON.parse(
                readFileSync(
                  join(studio, 'node_modules', name, 'package.json'),
                  'utf8',
                ),
              ).version === spec.slice(spec.lastIndexOf('@') + 1)
            );
          } catch {
            return false;
          }
        });
        if (!installed) {
          const npm = executable('npm');
          if (!npm)
            throw new Error('Install Node.js with npm on this Computer.');
          save(join(studio, 'package.json'), { private: true });
          yield* run(studio, npm, [
            'install',
            '--ignore-scripts',
            '--no-audit',
            '--no-fund',
            ...packages,
          ]);
        }
        writeFileSync(join(studio, 'movie.jsx'), composition);
        writeFileSync(join(studio, 'render.mjs'), render);
        yield* run(studio, process.execPath, ['render.mjs', 'kokoro']);
      }),
    plan: (job: Series, log: Log, worked: Effect.Effect<void>) =>
      Effect.gen(function* () {
        if (job.voice === 'gemini' && !(yield* openRouterKey))
          throw new Error(
            'Add an OpenRouter key in ' + KEYS_PLACE + ', or choose Kokoro.',
          );
        const saved = yield* answerOf(job.id);
        if (saved) return parsePlan(saved);
        if (!executable(job.agent))
          throw new Error(
            'Install and sign in to ' +
              job.agent +
              ' on this Computer, then retry.',
          );
        const cwd = join(root, 'research', job.id);
        mkdirSync(cwd, { recursive: true });
        writeFileSync(join(cwd, 'SKILL.md'), skill);
        yield* log(
          'Director brief',
          clean({
            skill,
            topic: job.topic,
            direction: job.direction,
            agent: job.agent,
            model: job.model || chooseModel(job, yield* models).id || 'default',
          }),
        );
        const model = chooseModel(job, yield* models);
        const answer = yield* research(job, model, cwd, log, worked);
        if (answer.status !== 'completed') {
          yield* remember(
            job.id,
            answer.status,
            answer.text || answer.error || 'Research stopped',
          );
          throw new Error(answer.error ?? 'Research stopped');
        }
        const plan = yield* Effect.try(() => parsePlan(answer.text)).pipe(
          Effect.tapError(() => remember(job.id, 'invalid', answer.text)),
        );
        if (job.direction && plan.lessons.length !== job.direction.count) {
          yield* remember(job.id, 'invalid', answer.text);
          throw Error(
            'The agent returned ' +
              plan.lessons.length +
              ' of ' +
              job.direction.count +
              ' requested lessons. Retry to replan.',
          );
        }
        yield* remember(job.id, 'completed', answer.text);
        return plan;
      }),
    movie: (
      voice: Series['voice'],
      lesson: Plan['lessons'][number],
      output: string,
      log: Log,
      music = true,
    ) =>
      Effect.gen(function* () {
        mkdirSync(dirname(output), { recursive: true });
        save(join(studio, 'lesson.json'), { ...lesson, music });
        let logged = Promise.resolve();
        yield* run(
          studio,
          process.execPath,
          [
            'render.mjs',
            voice,
            'lesson.json',
            output + '.part.mp4',
            executable('whisper') ?? '',
          ],
          voice === 'gemini' ? yield* openRouterKey : undefined,
          (line) => {
            logged = logged
              .then(() => Effect.runPromise(log(line, '')))
              .catch(() => undefined);
          },
        );
        yield* Effect.promise(() => logged);
        const cover = join(studio, 'cover.json');
        if (existsSync(cover)) renameSync(cover, output + '.cover.json');
        const timed = join(studio, 'words.json');
        if (existsSync(timed)) renameSync(timed, output + '.words.json');
        yield* log('Verifying media', '');
        if (
          readFileSync(output + '.part.mp4')
            .subarray(4, 8)
            .toString() !== 'ftyp'
        )
          throw Error('Invalid MP4');
        renameSync(output + '.part.mp4', output);
      }),
  };
};
