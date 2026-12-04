import { Context, type Effect } from 'effect';
import type { NotForkable, Session } from '../../../../../contract/index.ts';
import type { Point, RawRecord, Writer } from '../../../../db/index.ts';

export class Store extends Context.Service<Store, StoreService>()(
  'Code/capability/Store',
) {}

export interface StoreService {
  readonly session: (id: string) => Effect.Effect<Session | null>;
  readonly forkPoint: (
    session: Session,
    record: string,
  ) => Effect.Effect<Point, NotForkable>;
  readonly append: (
    session: string,
    writer: Writer,
    record: unknown,
  ) => Effect.Effect<RawRecord>;
  readonly update: (
    session: string,
    patch: Partial<Omit<Session, 'id'>>,
  ) => Effect.Effect<void>;
  readonly inTurn: (
    session: string,
  ) => <A, E>(effect: Effect.Effect<A, E>) => Effect.Effect<A, E>;
  readonly isNew: (record: object) => boolean;
}
