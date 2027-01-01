import { existsSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, layer } from '@effect/vitest';
import { Effect, type Layer } from 'effect';
import type { Question } from '../../projection/index.ts';
import { checkRecords, unfinished } from '../../projection/tests/check.ts';
import {
  Agent,
  type AgentService,
  type SendInput,
  type StartInput,
} from '../index.ts';
import {
  background,
  ESSAY,
  RECALL,
  remember,
  STOP_ESSAY,
  SUBAGENT,
  touch,
} from './fixtures/prompts.ts';
import {
  ending,
  firstAsked,
  firstChoice,
  lastText,
  listen as listenTo,
  only,
  statuses,
  types,
  type Log,
  type OnAsked,
} from './kit.ts';

const TIMEOUT = 120_000;

type Base = Omit<StartInput, 'prompt' | 'native'>;

export interface RealOptions {
  readonly base: Base;
  readonly wakes: boolean;
  readonly nests: boolean;
}

const allow = (question: Question) => Effect.succeed(firstChoice(question));

const refuse = (question: Question) =>
  Effect.succeed({
    decision: { choices: [question.items[0]?.choices.at(-1)?.id ?? 'deny'] },
  });

const firstText = (log: Log, run: string) =>
  log.until((event) =>
    event.type === 'record' &&
    event.run === run &&
    event.data.type === 'text' &&
    event.data.channel === 'text'
      ? true
      : undefined,
  );

const LOOKS = 3;

const quiet = (log: Log, session: string) =>
  Effect.gen(function* () {
    let looks = 0;
    while (looks < LOOKS) {
      yield* Effect.sleep('200 millis');
      const last = log.sessions(session).at(-1);
      looks = last?.status === 'idle' && last.jobs.length === 0 ? looks + 1 : 0;
    }
  });

const expectCommand = (log: Log, session: string) =>
  expect(
    checkRecords(log.records(session)).items.some(
      (item) => item.type === 'tool' && item.tool.kind === 'command',
    ),
    'the model ran no command',
  ).toBe(true);

const checked = (log: Log, session: string) => {
  const shown = checkRecords(log.records(session));
  expect(unfinished(shown)).toEqual([]);
  return shown;
};

export const describeReal = <E>(
  name: string,
  agent: Layer.Layer<Agent, E>,
  { base, nests, wakes }: RealOptions,
): void => {
  describe.runIf(process.env['AI_TOOLKIT_E2E'] === '1')(name, () => {
    layer(agent, { timeout: TIMEOUT, excludeTestServices: true })((it) => {
      let heard: Log | undefined;

      const listen = (service: AgentService, onAsked?: OnAsked) =>
        listenTo(service, onAsked).pipe(
          Effect.tap((log) => Effect.sync(() => void (heard = log))),
        );

      const saveEvents = (title: string) =>
        Effect.sync(() => {
          const file = join(tmpdir(), `${name} ${title}.jsonl`);
          const lines = heard?.events.map((event) => JSON.stringify(event));
          writeFileSync(file, lines?.join('\n') ?? '');
          console.error(`The events of "${title}" are in ${file}`);
        });

      const check = (
        title: string,
        body: (service: AgentService) => Effect.Effect<void, unknown, never>,
      ) =>
        it.effect(
          title,
          () =>
            Effect.flatMap(Agent, body).pipe(
              Effect.onError(() => saveEvents(title)),
            ),
          TIMEOUT,
        );

      const input = (prompt: string): Omit<StartInput, 'native'> => ({
        ...base,
        prompt,
      });

      const next = (
        session: string,
        prompt: string,
        extra: Partial<Pick<SendInput, 'mode'>> = {},
      ): Omit<SendInput, 'native'> => ({ ...input(prompt), session, ...extra });

      check('streams one text in saved pieces, and goes idle', (service) =>
        Effect.gen(function* () {
          const log = yield* listen(service);
          const played = yield* log.play(service.start(input(ESSAY)));
          expect(ending(played).status).toBe('completed');
          expect(types(played).slice(0, 2)).toEqual(['started', 'prompted']);
          const pieces = only(played, 'text').filter(
            ({ channel }) => channel === 'text',
          );
          expect(pieces.length).toBeGreaterThan(3);
          yield* quiet(log, played.session);
          const seen = statuses(log.sessions(played.session));
          expect(seen).toContain('working');
          expect(seen.at(-1)).toBe('idle');
          const drawn = checked(log, played.session).items.flatMap((item) =>
            item.type === 'text' && item.channel === 'text' ? [item.text] : [],
          );
          expect(drawn.at(-1)).toBe(lastText(played));
          expect(lastText(played).split(' ').length).toBeGreaterThan(100);
        }).pipe(Effect.scoped),
      );

      check('queues a prompt behind the reply in progress', (service) =>
        Effect.gen(function* () {
          const log = yield* listen(service);
          const first = yield* service.start(input(ESSAY));
          yield* firstText(log, first.run);
          const second = yield* service.send(
            next(first.session, remember(4711)),
          );
          expect(second.session).toBe(first.session);
          expect(second.run).not.toBe(first.run);
          const later = yield* log.played(second);
          const before = yield* log.played(first);
          expect(ending(before).status).toBe('completed');
          expect(ending(later).status).toBe('completed');
          expect(lastText(later).toLowerCase()).toContain('ok');
          yield* quiet(log, first.session);
          expect(
            log.sessions(first.session).some(({ queued }) => queued === 1),
          ).toBe(true);
          const kinds = log
            .records(first.session)
            .filter(
              ({ data }) => data.type === 'ended' || data.type === 'began',
            )
            .map(({ run, data }) => [run, data.type]);
          expect(kinds).toEqual([
            [first.run, 'ended'],
            [second.run, 'began'],
            [second.run, 'ended'],
          ]);
          checked(log, first.session);
        }).pipe(Effect.scoped),
      );

      check('steers the reply in progress', (service) =>
        Effect.gen(function* () {
          const log = yield* listen(service);
          const first = yield* service.start(input(ESSAY));
          yield* firstText(log, first.run);
          const steered = yield* service.send(
            next(first.session, STOP_ESSAY, { mode: 'steer' }),
          );
          expect(steered).toEqual(first);
          const played = yield* log.played(first);
          expect(only(played, 'steered')).toHaveLength(1);
          expect(ending(played).status).toBe('completed');
          expect(lastText(played).toLowerCase()).toContain('steered');
          yield* quiet(log, first.session);
          const prompts = checked(log, first.session).items.flatMap((item) =>
            item.type === 'prompt' ? [item.steered] : [],
          );
          expect(prompts).toEqual([false, true]);
        }).pipe(Effect.scoped),
      );

      check('one cancel ends the reply and the steer after it', (service) =>
        Effect.gen(function* () {
          const log = yield* listen(service);
          const first = yield* service.start(input(ESSAY));
          yield* firstText(log, first.run);
          yield* service.send(
            next(first.session, STOP_ESSAY, { mode: 'steer' }),
          );
          yield* Effect.sleep('300 millis');
          yield* service.cancel(first.session);
          expect(ending(yield* log.played(first)).status).toBe('cancelled');
          yield* quiet(log, first.session);
          const shown = checked(log, first.session);
          expect(
            shown.items.filter((item) => item.type === 'prompt'),
          ).toHaveLength(2);
          const ends = log
            .records(first.session)
            .flatMap(({ data }) =>
              data.type === 'ended' ? [data.status] : [],
            );
          expect(new Set(ends)).toEqual(new Set(['cancelled']));
        }).pipe(Effect.scoped),
      );

      check('forks, and leaves the first session alone', (service) =>
        Effect.gen(function* () {
          const log = yield* listen(service);
          const first = yield* log.play(service.start(input(remember(4711))));
          const { session } = first;
          const { at } = ending(first);
          if (service.capabilities.fork === 'any')
            yield* log.play(service.send(next(session, remember(5822))));
          const fork = yield* log.play(
            service.fork({
              ...input(RECALL),
              session,
              ...(service.capabilities.fork === 'any' && at !== undefined
                ? { at }
                : {}),
            }),
          );
          expect(fork.session).not.toBe(session);
          expect(lastText(fork)).toContain('4711');
          yield* log.play(service.send(next(fork.session, remember(6933))));
          const back = yield* log.play(service.send(next(session, RECALL)));
          expect(lastText(back)).toContain(
            service.capabilities.fork === 'any' ? '5822' : '4711',
          );
          checked(log, session);
          checked(log, fork.session);
        }).pipe(Effect.scoped),
      );

      check('waits for an approval, then runs the command', (service) =>
        Effect.gen(function* () {
          const log = yield* listen(service, allow);
          const played = yield* log.play(
            service.start(input(touch('allowed.txt'))),
          );
          expect(only(played, 'asked').length).toBeGreaterThan(0);
          expect((yield* firstAsked(log)).kind).toBe('approval');
          expect(only(played, 'answered')).toHaveLength(
            only(played, 'asked').length,
          );
          expect(existsSync(join(base.cwd, 'allowed.txt'))).toBe(true);
          expect(statuses(log.sessions(played.session))).toContain('waiting');
          yield* quiet(log, played.session);
          const tools = checked(log, played.session).items.flatMap((item) =>
            item.type === 'tool' && item.tool.kind === 'command'
              ? [item.status]
              : [],
          );
          expect(tools).toContain('completed');
        }).pipe(Effect.scoped),
      );

      check('does not run what was refused', (service) =>
        Effect.gen(function* () {
          const log = yield* listen(service, refuse);
          const played = yield* log.play(
            service.start(input(touch('refused.txt'))),
          );
          expect(only(played, 'asked').length).toBeGreaterThan(0);
          expect(existsSync(join(base.cwd, 'refused.txt'))).toBe(false);
          yield* quiet(log, played.session);
          checked(log, played.session);
        }).pipe(Effect.scoped),
      );

      check('cancels a reply, and goes on after it', (service) =>
        Effect.gen(function* () {
          const log = yield* listen(service);
          const first = yield* log.play(service.start(input(remember(4711))));
          const { session } = first;
          const essay = yield* service.send(next(session, ESSAY));
          yield* firstText(log, essay.run);
          yield* service.cancel(session);
          expect(ending(yield* log.played(essay)).status).toBe('cancelled');
          const after = yield* log.play(service.send(next(session, RECALL)));
          expect(ending(after).status).toBe('completed');
          expect(lastText(after)).toContain('4711');
          yield* quiet(log, session);
          checked(log, session);
        }).pipe(Effect.scoped),
      );

      check('closes a session, and a send opens it again', (service) =>
        Effect.gen(function* () {
          const log = yield* listen(service);
          const { session } = yield* log.play(
            service.start(input(remember(4711))),
          );
          yield* service.close(session);
          yield* log.until((event) =>
            event.type === 'session' &&
            event.session === session &&
            event.status === 'stopped'
              ? true
              : undefined,
          );
          const after = yield* log.play(service.send(next(session, RECALL)));
          expect(lastText(after)).toContain('4711');
          checked(log, session);
        }).pipe(Effect.scoped),
      );

      check('keeps a background job past its reply, to its end', (service) =>
        Effect.gen(function* () {
          if (!service.capabilities.jobs) return;
          const log = yield* listen(service, allow);
          const played = yield* log.play(
            service.start(input(background('sleep 15'))),
          );
          const { session } = played;
          expect(ending(played).status).toBe('completed');
          expectCommand(log, session);
          const jobs = yield* log.until((event) =>
            event.type === 'session' &&
            event.session === session &&
            event.status === 'idle' &&
            event.jobs.length > 0
              ? event.jobs
              : undefined,
          );
          expect(jobs).toMatchObject([{ kind: 'command' }]);
          yield* log.until((event) =>
            event.type === 'record' &&
            event.session === session &&
            event.data.type === 'jobEnded'
              ? true
              : undefined,
          );
          if (wakes)
            yield* log.until((event) =>
              event.type === 'record' &&
              event.session === session &&
              event.data.type === 'started' &&
              event.data.by === 'agent'
                ? true
                : undefined,
            );
          yield* quiet(log, session);
          expect(checked(log, session).jobs).toMatchObject([
            { kind: 'command', status: 'completed' },
          ]);
        }).pipe(Effect.scoped),
      );

      check('stops a background job when asked', (service) =>
        Effect.gen(function* () {
          if (!service.capabilities.jobs) return;
          const log = yield* listen(service, allow);
          const { session } = yield* log.play(
            service.start(input(background('sleep 600'))),
          );
          expectCommand(log, session);
          const job = yield* log.until((event) =>
            event.type === 'session' && event.session === session
              ? event.jobs[0]?.id
              : undefined,
          );
          yield* service.stopJob(session, job);
          yield* quiet(log, session);
          expect(checked(log, session).jobs).toMatchObject([
            { id: job, status: 'stopped' },
          ]);
        }).pipe(Effect.scoped),
      );

      check("shows a subagent's own work", (service) =>
        Effect.gen(function* () {
          const log = yield* listen(service, allow);
          const { session } = yield* log.play(service.start(input(SUBAGENT)));
          yield* quiet(log, session);
          const shown = checked(log, session);
          const agents = Object.values(shown.agents);
          expect(agents).toHaveLength(1);
          expect(agents[0]).toMatchObject({ parent: null });
          expect(agents[0]?.prompt ?? agents[0]?.title).toBeTruthy();
          if (nests) expect(agents[0]?.items.length).toBeGreaterThan(0);
          expect(
            shown.items.some(
              (item) =>
                (item.type === 'tool' || item.type === 'agent') &&
                item.agent === agents[0]?.id,
            ),
          ).toBe(true);
        }).pipe(Effect.scoped),
      );
    });
  });
};
