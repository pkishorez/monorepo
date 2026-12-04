import { Cause, Effect } from 'effect';
import type { WorkersOf } from '@kestack/kabuki/types';
import type {
  Harness,
  Session,
  SessionState,
} from '../../../contract/index.ts';
import { type RawRecord, records, sessions, settings } from '../../db/index.ts';
import type { CodeShape } from './shared/index.ts';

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

const sweepOne = (session: Session, enabled: ReadonlyArray<Harness>) =>
  Effect.gen(function* () {
    if (session.state !== 'running') {
      if (session.needsYou)
        yield* sessions.update(session.id, { needsYou: false });
      return false;
    }
    const ended = endedAs(yield* records.findLast(session.id, () => true));
    if (ended !== null) {
      yield* sessions.update(session.id, { state: ended, needsYou: false });
      return false;
    }
    yield* records.append(session.id, 'code', { type: 'interrupted' });
    yield* sessions.update(session.id, {
      state: 'interrupted',
      needsYou: false,
    });
    const last = yield* records.findLast(session.id, isPrompt);
    const again = last !== null && parsed(last)?.['resumed'] === true;
    const resume =
      !again && session.native !== null && enabled.includes(session.harness);
    yield* Effect.logWarning(
      `Session ${session.id} was cut off by Code stopping${resume ? '; resuming it' : ''}`,
    );
    return resume;
  });

const sweep = Effect.gen(function* () {
  const enabled = yield* settings.enabled;
  const resumes: Array<{ session: string; harness: Harness }> = [];
  for (const session of yield* sessions.all)
    if (yield* sweepOne(session, enabled))
      resumes.push({ session: session.id, harness: session.harness });
  return { enabled, resumes };
});

export const openingWorkers: WorkersOf<typeof CodeShape, 'Opening'> = {
  sweep: {
    run: (self) =>
      Effect.flatMap(sweep, ({ enabled, resumes }) =>
        self.send({ _tag: 'Opened', enabled: [...enabled], resumes }),
      ).pipe(
        Effect.catchCause((cause) =>
          Cause.hasInterruptsOnly(cause)
            ? Effect.void
            : self.send({ _tag: 'OpenFailed', why: Cause.pretty(cause) }),
        ),
      ),
  },
};
