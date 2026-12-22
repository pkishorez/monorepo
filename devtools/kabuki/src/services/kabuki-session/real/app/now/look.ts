import { Effect } from 'effect';
import { Snapshot } from '@kestack/kabuki';
import type { Path } from '@kestack/kabuki';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import { InstanceNotFound } from '../../../../../server/rpc/session/contract/index.ts';
import type {
  LookAsked,
  Looked,
} from '../../../../../server/rpc/session/contract/index.ts';
import {
  blueprintAt,
  encodedData,
  encodedReads,
  keyOf,
} from '../shapes/encode.ts';
import { askedOf, providesOf, takesOf } from '../shapes/levels.ts';
import { instancesOf } from '../time/played.ts';
import { startRecorder } from '../time/recorder.ts';
import { replayed, resolve, runtimeOf } from '../time/running.ts';
import { slotOf } from '../time/step.ts';
import { workerOf } from '../shapes/work.ts';

export const lookAt = (app: AppRuntime, { at, address }: LookAsked) =>
  Effect.gen(function* () {
    const runtime = yield* runtimeOf(app);
    const { actor } = runtime;
    const recorder = startRecorder(app);
    const { id, step } = yield* resolve(recorder, at);
    const snapshot = yield* replayed(recorder, step, () =>
      recorder.snapshotAt(id),
    );
    const instances = instancesOf(snapshot);
    const instance = instances.find((one) => one.path === address);
    if (!instance)
      return yield* new InstanceNotFound({
        instance: address,
        at: step,
        available: instances.map((one) => one.path),
      });
    const print = blueprintAt(actor.blueprint, address);
    const tag = instance.state._tag;
    const live =
      id === recorder.head && runtime.running
        ? (runtime.at(address as Path)?.workers ?? [])
        : [];
    const { state, model, ...rest } = encodedData(instance, print);
    const key = keyOf(address);
    const reads = encodedReads(instance, print);
    const looked: Looked = {
      at: step,
      address,
      actor: instance.actor,
      ...(print?.description === undefined
        ? {}
        : { description: print.description }),
      slot: slotOf(address),
      ...(key === undefined ? {} : { key }),
      state: tag,
      states: print ? Object.keys(print.state) : [tag],
      data: state,
      model,
      ...('props' in rest ? { props: rest.props } : {}),
      ...(Object.keys(reads).length === 0 ? {} : { reads }),
      workers: askedOf(
        print,
        tag,
        Snapshot.workers(actor, snapshot, address as Path),
      ).map((asked) => {
        const found = live.find(
          (one) =>
            one.name === asked.name &&
            (asked.key === undefined || one.key === asked.key),
        );
        return found ? { ...asked, live: workerOf(found) } : asked;
      }),
      provides: providesOf(print, tag),
      takes: takesOf(print, tag),
    };
    return looked;
  });
