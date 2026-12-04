import { Effect } from 'effect';
import { NotForkable, type Session } from '../../contract/index.ts';
import type { Point, Segment, Target } from './types.ts';
import { records } from './records.ts';
import { sessions } from './rows.ts';

export const targetOf = ({ id, harness, native }: Session): Target => ({
  session: id,
  harness,
  native,
});

const lower = (one: string | null, other: string) =>
  one === null || other < one ? other : one;

export const chainOf = (session: Session) =>
  Effect.gen(function* () {
    const chain: Array<Segment & { readonly session: Session }> = [
      { session, target: targetOf(session), upTo: null },
    ];
    const seen = new Set([session.id]);
    let at = session;
    let upTo: string | null = null;
    while (at.forkedFrom !== null && !seen.has(at.forkedFrom.session)) {
      const parent = yield* sessions.get(at.forkedFrom.session);
      if (parent === null) break;
      upTo = lower(upTo, at.forkedFrom.record);
      seen.add(parent.value.id);
      chain.push({
        session: parent.value,
        target: targetOf(parent.value),
        upTo,
      });
      at = parent.value;
    }
    return chain;
  });

const endAt = (text: string): string | null | undefined => {
  try {
    const out: unknown = JSON.parse(text);
    if (typeof out !== 'object' || out === null) return undefined;
    if (!('_tag' in out) || out._tag !== 'Ended') return undefined;
    return 'at' in out && typeof out.at === 'string' ? out.at : null;
  } catch {
    return undefined;
  }
};

const refuse = (session: string, why: string) =>
  Effect.fail(new NotForkable({ session, why }));

export const forkPoint = (session: Session, record: string) =>
  Effect.gen(function* () {
    for (const segment of yield* chainOf(session)) {
      if (segment.upTo !== null && record > segment.upTo) continue;
      const found = yield* records.get(segment.target.session, record);
      if (found === null) continue;
      const at = found.writer === 'code' ? undefined : endAt(found.record);
      if (at === undefined)
        return yield* refuse(session.id, 'A Fork starts at the end of a turn.');
      if (at === null || segment.session.native === null)
        return yield* refuse(
          session.id,
          'That turn ended without a point to fork from.',
        );
      return { native: segment.session.native, at } satisfies Point;
    }
    return yield* refuse(session.id, 'This Session has no such turn.');
  });
