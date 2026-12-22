import type { Path, Runtime } from '@kestack/kabuki';
import type { Instance, InstanceWork } from '@kestack/kabuki/types';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import type { Branch } from '../../../../../server/rpc/session/contract/index.ts';
import { actionsAt } from './actions.ts';
import { blueprintAt, keyOf } from '../shapes/encode.ts';
import { following } from './follow.ts';
import { drawnAt } from './place.ts';
import { childrenOf } from '../time/played.ts';
import { slotOf } from '../time/step.ts';

const failureOf = (work: InstanceWork | undefined): string | undefined =>
  [...(work?.workers ?? []), ...(work?.provides ?? [])].find(
    ({ status }) => status === 'failed',
  )?.failure;

const branchOf = (
  runtime: Runtime,
  works: Readonly<Record<string, InstanceWork>>,
  instance: Instance,
): Branch => {
  const { path, actor, state } = instance;
  const key = keyOf(path);
  const failure = failureOf(works[path]);
  const actions = actionsAt(runtime, path);
  const print = blueprintAt(runtime.actor.blueprint, path);
  return {
    address: path,
    actor,
    slot: slotOf(path),
    ...(key === undefined ? {} : { key }),
    state: state._tag,
    states: Object.keys(print?.state ?? {}).length,
    busy: (works[path]?.commands.length ?? 0) > 0,
    ...(failure === undefined ? {} : { failure }),
    drawn: drawnAt(runtime.at(path as Path)).length > 0,
    actions: {
      can: actions.filter(({ can }) => can).length,
      all: actions.length,
    },
    children: childrenOf(instance).map((child) =>
      branchOf(runtime, works, child),
    ),
  };
};

export const outlineOf = (app: AppRuntime) =>
  following(app, () =>
    app.runtime
      ? branchOf(
          app.runtime,
          app.runtime.work().instances,
          app.runtime.snapshot.root,
        )
      : undefined,
  );
