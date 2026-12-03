import { Effect } from 'effect';
import type { Harness, Session, SessionState } from '../../../../../plugin.ts';
import type { RawRecord } from '../../../../db/index.ts';
import type { StoreService } from '../../../store/contract/index.ts';
import { type Prompt, resumed } from './prompts.ts';

const STATES: Readonly<Record<string, SessionState>> = {
  completed: 'idle',
  cancelled: 'cancelled',
  failed: 'failed',
};

const parsed = (record: RawRecord): Record<string, unknown> | null => {
  try {
    const value: unknown = JSON.parse(record.record);
    return typeof value === 'object' && value !== null
      ? (value as Record<string, unknown>)
      : null;
  } catch {
    return null;
  }
};

const endedAs = (record: RawRecord | null): SessionState | null => {
  if (record === null || record.writer === 'code') return null;
  const out = parsed(record);
  return out?.['_tag'] === 'Ended' && typeof out['status'] === 'string'
    ? (STATES[out['status']] ?? null)
    : null;
};

const isPrompt = (record: RawRecord) =>
  record.writer === 'code' && parsed(record)?.['type'] === 'prompt';

export interface Sweeping {
  readonly store: StoreService;
  readonly isEnabled: (harness: Harness) => Effect.Effect<boolean>;
  readonly send: (session: Session, prompt: Prompt) => Effect.Effect<unknown>;
}

const sweepOne = ({ store, isEnabled, send }: Sweeping, session: Session) =>
  Effect.gen(function* () {
    if (session.state !== 'running') {
      if (session.needsYou)
        yield* store.sessions.update(session.id, { needsYou: false });
      return;
    }
    const ended = endedAs(
      yield* store.records.findLast(session.id, () => true),
    );
    if (ended !== null) {
      yield* store.sessions.update(session.id, {
        state: ended,
        needsYou: false,
      });
      return;
    }
    yield* store.records.append(session.id, 'code', { type: 'interrupted' });
    const cut = yield* store.sessions.update(session.id, {
      state: 'interrupted',
      needsYou: false,
    });
    const last = yield* store.records.findLast(session.id, isPrompt);
    const again = last !== null && parsed(last)?.['resumed'] === true;
    const resume =
      !again && session.native !== null && (yield* isEnabled(session.harness));
    yield* Effect.logWarning(
      `Session ${session.id} was cut off by Code stopping${resume ? '; resuming it' : ''}`,
    );
    if (resume) yield* send(cut.value, resumed);
  });

export const sweep = (sweeping: Sweeping) =>
  Effect.flatMap(sweeping.store.sessions.all, (sessions) =>
    Effect.forEach(sessions, (session) => sweepOne(sweeping, session), {
      discard: true,
    }),
  );
