import { Snapshot } from '@kestack/kabuki';
import type { AnyActor, Change, Instance } from '@kestack/kabuki/types';
import type { Outcome } from '../../../server/rpc/session/contract/index.ts';
import type { Recorded, Recorder } from './recorder/index.ts';

interface Played {
  readonly outcome: Outcome;
  readonly before: Snapshot;
  readonly after: Snapshot;
  readonly changes: ReadonlyArray<Change>;
  readonly commands: ReadonlyArray<Asked>;
  readonly emits: ReadonlyArray<Emit>;
}

interface Emit {
  readonly event: { readonly _tag: string };
  readonly becomes?: { readonly to: string; readonly tag: string };
}

interface Asked {
  readonly name: string;
  readonly args: unknown;
}

const played = new WeakMap<Recorded, Played>();

export const playedOf = (
  actor: AnyActor,
  recorder: Recorder,
  recorded: Recorded,
): Played => {
  const kept = played.get(recorded);
  if (kept) return kept;
  const { before, after, played: result } = recorder.replayed(recorded.id);
  const made: Played = {
    outcome: result.outcome,
    before,
    after,
    changes: Snapshot.changes(actor, before, after),
    commands: result.commands as ReadonlyArray<Asked>,
    emits: result.emits.map((event) => {
      const turned = result.emitted.find(
        ({ from }) => from.name === event._tag,
      );
      return turned
        ? { event, becomes: { to: turned.to, tag: turned.message._tag } }
        : { event };
    }),
  };
  played.set(recorded, made);
  return made;
};

export const childrenOf = (instance: Instance): ReadonlyArray<Instance> =>
  Object.values(instance.children).flatMap((held) =>
    Snapshot.isMany(held) ? held : [held],
  );

const under = (instance: Instance): ReadonlyArray<Instance> => [
  instance,
  ...childrenOf(instance).flatMap(under),
];

export const instancesOf = (snapshot: Snapshot): ReadonlyArray<Instance> =>
  under(snapshot.root);
