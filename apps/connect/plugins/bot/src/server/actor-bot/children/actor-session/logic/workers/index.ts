import { Clock, Effect, Exit, Cause, Stream } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import type {
  ApprovalStored,
  SessionStored,
} from '../../../../../../tables.ts';
import {
  type Entry,
  Harness,
  HarnessFailed,
  type Request,
} from '../../../../../services/harness/contract/index.ts';
import { Ids } from '../../../../../services/ids/contract/index.ts';
import {
  actionOf,
  approvalsOf,
  askedOf,
  botNow,
  entriesAfter,
  putApproval,
  putEntry,
  putSession,
  seqOf,
  sessionNow,
} from '../../../../logic/shared/index.ts';
import type { SessionShape } from '../shared/index.ts';
import { aboutOf } from './about.ts';
import { canonical, makeGate, pluginOf } from './gate.ts';
import { noteFor, promptFor, systemFor } from './prompt.ts';

const LAST_MAX = 160;

const WAIT =
  'Waiting for the person to approve this in Connect. Do not try it again: finish your turn with one short line saying what you are waiting for.';

interface Tell {
  readonly saved: (session: SessionStored) => Effect.Effect<void>;
  readonly asked: (approval: ApprovalStored) => Effect.Effect<void>;
}

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const toolOf = (request: Request) => {
  const native = request.native;
  if (!isObject(native) || typeof native['toolName'] !== 'string') return null;
  return {
    name: native['toolName'],
    input: isObject(native['input']) ? native['input'] : {},
  };
};

const MARKER = /^\s*(?:[-*+>]|\d+[.)]|#{1,6})\s+/;

const plain = (line: string) =>
  line
    .replace(MARKER, '')
    .replaceAll(/[*_`]+/g, '')
    .trim();

const lineOf = (text: string) => {
  const line = plain(text.trim().split('\n').filter(Boolean).at(-1) ?? '');
  return line.length > LAST_MAX ? `${line.slice(0, LAST_MAX - 1)}…` : line;
};

const whyOf = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  if (error instanceof HarnessFailed) return error.why;
  return error instanceof Error ? error.message : String(error);
};

export const turn = (id: string, number: number, tell: Tell) =>
  Effect.gen(function* () {
    const harness = yield* Harness;
    const first = yield* sessionNow(id);
    if (first === null) return;
    const ahead = yield* entriesAfter(id, first.entries - 1);
    let session: SessionStored = {
      ...first,
      turn: number,
      state: 'running',
      entries: first.entries + ahead.length,
    };
    const save = (edit: Partial<SessionStored>) =>
      Effect.gen(function* () {
        session = {
          ...session,
          ...edit,
          updatedAt: yield* Clock.currentTimeMillis,
        };
        yield* putSession(session);
        yield* tell.saved(session);
      });
    const note = (kind: 'agent' | 'bot', data: unknown) =>
      Effect.gen(function* () {
        const at = yield* Clock.currentTimeMillis;
        yield* putEntry({
          id: seqOf(session.entries),
          session: id,
          kind,
          at,
          data: JSON.stringify(data),
        });
        session = { ...session, entries: session.entries + 1 };
      });
    const bot = yield* botNow(session.bot);
    if (bot === null)
      return yield* save({ state: 'stopped', error: 'Its bot was removed.' });
    yield* save({ last: 'Working…' });
    const { gate, check, places, settle } = yield* makeGate({
      bot: bot.id,
      asked: tell.asked,
    });
    for (const approved of (yield* approvalsOf(id))
      .filter((row) => row.state === 'approved')
      .sort((a, b) => a.askedAt - b.askedAt))
      yield* settle(approved);
    const answered = (yield* approvalsOf(id))
      .filter((row) => row.state === 'called' || row.state === 'declined')
      .sort((a, b) => a.askedAt - b.askedAt);
    const prompt = promptFor(answered, session.next);
    if (prompt === null)
      return yield* save({
        state: 'stopped',
        error:
          'Bot stopped while this was running. Send a message to carry on.',
      });
    for (const approval of answered) {
      yield* note('bot', { type: 'note', text: noteFor(approval) });
      const told: ApprovalStored = { ...approval, state: 'told' };
      yield* putApproval(told);
      yield* tell.asked(told);
    }
    if (session.next !== null) yield* note('bot', askedOf(session.next));
    yield* save({ next: null, error: null, last: 'Working…' });
    const now = yield* Clock.currentTimeMillis;
    let ended: Extract<Entry['event'], { _tag: 'Ended' }> | null = null;
    let said = '';
    const decide = (request: Request) =>
      Effect.gen(function* () {
        const native = session.native;
        if (native === null) return;
        const asked = toolOf(request);
        if (asked === null)
          return yield* harness.respond(
            native,
            request,
            false,
            'Only the apps this bot may use are allowed.',
          );
        if (!asked.name.startsWith(Harness.PREFIX)) {
          const allowed = (yield* botNow(bot.id))?.web;
          const web =
            (asked.name === Harness.WEB_SEARCH && allowed?.search === true) ||
            (asked.name === Harness.WEB_FETCH && allowed?.fetch === true);
          return yield* harness.respond(
            native,
            request,
            web,
            web ? '' : 'This bot has no such tool.',
          );
        }
        const name = asked.name.slice(Harness.PREFIX.length);
        if (name === 'computers')
          return yield* harness.respond(native, request, true, '');
        const checked = yield* check(name, asked.input);
        if (checked._tag === 'Refused')
          return yield* harness.respond(native, request, false, checked.why);
        if (!checked.ask)
          return yield* harness.respond(native, request, true, '');
        const input = canonical(checked.args);
        const already = (yield* approvalsOf(id)).some(
          (row) =>
            (row.state === 'waiting' || row.state === 'approved') &&
            row.tool === name &&
            row.input === input,
        );
        if (!already) {
          const where = yield* places;
          const plugin = pluginOf(name);
          const approval: ApprovalStored = {
            id: yield* (yield* Ids).next('approval'),
            session: id,
            bot: bot.id,
            tool: name,
            app:
              where
                .flatMap((place) => place.apps)
                .find((app) => app.name === plugin)?.title ?? plugin,
            computer: checked.computer,
            computerName:
              checked.computer === null
                ? null
                : (where.find((place) => place.id === checked.computer)?.name ??
                  checked.computer),
            input,
            about: aboutOf(checked.args, yield* entriesAfter(id, -1)),
            state: 'waiting',
            result: null,
            failed: false,
            askedAt: yield* Clock.currentTimeMillis,
            answeredAt: null,
          };
          yield* putApproval(approval);
          yield* tell.asked(approval);
        }
        yield* harness.respond(native, request, false, WAIT);
      });
    const exit = yield* harness
      .run({
        native: session.native,
        prompt,
        system: systemFor(bot, now),
        model: bot.model,
        web: bot.web,
        gate,
      })
      .pipe(
        Stream.runForEach((entry) =>
          Effect.gen(function* () {
            yield* note('agent', entry);
            const event = entry.event;
            if (session.native === null)
              session = { ...session, native: entry.session };
            if (
              event._tag === 'Text' &&
              event.channel === 'text' &&
              event.agent === null
            )
              said += event.text;
            if (event._tag === 'Ended') ended = event;
            yield* save({ last: lineOf(said) || session.last });
            if (event._tag === 'Requested') yield* decide(event.request);
          }),
        ),
        Effect.exit,
      );
    const now2 = yield* sessionNow(id);
    if (now2 === null || now2.state !== 'running') return;
    const waiting = (yield* approvalsOf(id)).filter(
      (row) => row.state === 'waiting',
    );
    const end = ended as Extract<Entry['event'], { _tag: 'Ended' }> | null;
    if (end?.status === 'cancelled')
      return yield* save({ state: 'stopped', error: null, last: lineOf(said) });
    if (waiting.length > 0) {
      const first = waiting[0]!;
      return yield* save({
        state: 'waiting',
        last: `${actionOf(first.tool)}${first.about === null ? '' : ` “${first.about}”`} in ${first.app}?`,
      });
    }
    if (Exit.isFailure(exit))
      return yield* save({
        state: 'failed',
        error: whyOf(exit.cause),
        last: lineOf(said),
      });
    if (end === null || end.status === 'failed')
      return yield* save({
        state: 'failed',
        error: end?.error ?? 'Claude stopped before it finished.',
        last: lineOf(said),
      });
    return yield* save({
      state: 'done',
      error: null,
      last: lineOf(end.text ?? said) || lineOf(said),
    });
  });

export const workers: WorkersOf<typeof SessionShape> = {
  turn: {
    run: (self) =>
      Effect.gen(function* () {
        const { model } = yield* self.get;
        yield* turn(model.session, model.turn, {
          saved: (session) => self.send({ _tag: 'Wrote', session }),
          asked: (approval) => self.send({ _tag: 'ApprovalWrote', approval }),
        });
      }),
  },
};
