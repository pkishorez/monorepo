import { Effect } from 'effect';
import { Path, Snapshot } from '@kestack/kabuki';
import type { Blueprint } from '@kestack/kabuki';
import type { AnyActor, Instance } from '@kestack/kabuki/types';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { trimmed } from '../../../../../server/rpc/contract/index.ts';
import type {
  Node,
  StepAsked,
  Stepped,
} from '../../../../../server/rpc/session/contract/index.ts';
import {
  blueprintAt,
  encodedChange,
  encodedData,
  encodedEntry,
  tagOf,
  keyOf,
} from '../shapes/encode.ts';
import { askedOf, providesOf } from '../shapes/levels.ts';
import { childrenOf, playedOf } from './played.ts';
import { replayed, resolve, runtimeOf } from './running.ts';
import { startRecorder } from './recorder.ts';
import type { Recorder } from './recorder.ts';
import { workOf } from '../shapes/work.ts';

const withoutTag = (state: unknown): unknown => {
  if (typeof state !== 'object' || state === null) return state;
  const { _tag: _, ...data } = state as Readonly<Record<string, unknown>>;
  return data;
};

export const slotOf = (address: string): string | null =>
  Path.parse(address as Path).path.at(-1)?.slot ?? null;

const nodeOf = (
  actor: AnyActor,
  snapshot: Snapshot,
  instance: Instance,
): Node => {
  const { path: address } = instance;
  const print = blueprintAt(actor.blueprint, address);
  const tag = instance.state._tag;
  const key = keyOf(address);
  const { state, model, ...rest } = encodedData(instance, print);
  return {
    address,
    actor: instance.actor,
    slot: slotOf(address),
    ...(key === undefined ? {} : { key }),
    state: tag,
    data: trimmed(withoutTag(state)),
    model: trimmed(model),
    ...('props' in rest ? { props: trimmed(rest.props) } : {}),
    workers: askedOf(
      print,
      tag,
      Snapshot.workers(actor, snapshot, instance.path),
    ),
    provides: providesOf(print, tag),
    children: childrenOf(instance).map((child) =>
      nodeOf(actor, snapshot, child),
    ),
  };
};

const whole = (
  actor: AnyActor,
  root: Blueprint,
  recorder: Recorder,
  id: number | null,
) => {
  const recorded = id === null ? undefined : recorder.entry(id);
  if (!recorded) {
    const snapshot = recorder.snapshotAt(null);
    return {
      tree: nodeOf(actor, snapshot, snapshot.root),
      message: null,
      changes: [],
    };
  }
  const { entry } = recorded;
  const { after, outcome, changes, commands, emits } = playedOf(
    actor,
    recorder,
    recorded,
  );
  return {
    tree: nodeOf(actor, after, after.root),
    message: {
      id: recorded.id,
      to: entry.to,
      tag: tagOf(entry),
      message: encodedEntry(root, entry),
      from: entry.from,
      at: entry.at,
      outcome,
      commands: commands.map(({ name, args }) =>
        args === undefined ? { name } : { name, args: trimmed(args) },
      ),
      emits: emits.map(({ event, becomes }) => ({
        tag: event._tag,
        payload: trimmed(withoutTag(event)),
        ...(becomes ? { becomes } : {}),
      })),
    },
    changes: changes.map((change) => encodedChange(root, change)),
  };
};

export const stepAt = (app: AppRuntime, { at }: StepAsked) =>
  Effect.gen(function* () {
    const runtime = yield* runtimeOf(app);
    const { actor } = runtime;
    const recorder = startRecorder(app);
    const { id, step } = yield* resolve(recorder, at);
    const made = yield* replayed(recorder, step, () =>
      whole(actor, actor.blueprint, recorder, id),
    );
    const stepped: Stepped = {
      at: step,
      ...made,
      ...(id === recorder.head ? { work: workOf(runtime) } : {}),
    };
    return stepped;
  });
