import { Context, Deferred, Effect, Exit, Layer, Scope } from 'effect';
import type {
  ActorDefinition,
  AnyHeld,
  ProvideDefinition,
} from '../../../actor/index.ts';
import { runCommands } from './errand.ts';
import { forkIn, makeOwn } from './host.ts';
import type { Host, Own, Services, Target } from './host.ts';
import { Asked, ask } from './operation.ts';
import type { Answering } from './operation.ts';
import { makeReads } from './reads.ts';
import type {
  CommandStatus,
  InstanceWork,
  ProvideStatus,
  WorkerStatus,
} from './status.ts';
import { makeWorkers } from './worker.ts';

export interface Place {
  readonly scope: Scope.Scope;
  readonly services: Services;
}

interface Opened extends Place {
  readonly scope: Scope.Closeable;
  readonly provides?: () => ProvideStatus;
}

export interface Effects {
  readonly own: Own;
  readonly top: Opened;
  state: Opened | undefined;
  readonly workers: () => ReadonlyArray<WorkerStatus>;
  readonly sync: (held: AnyHeld, own: boolean) => void;
  readonly command: (commands: ReadonlyArray<unknown>) => void;
  readonly operation: (name: string, args: unknown) => Answering;
  readonly work: () => InstanceWork;
  readonly cancel: () => void;
}

export const begin = (
  host: Host,
  definition: ActorDefinition,
  target: Target,
  parent: Place,
): Effects => {
  const own = makeOwn(target, host, parent.services);
  const top = open(host, parent, definition.provides, own);
  const commands = new Set<CommandStatus>();
  const asked = new Asked();
  const reads = makeReads(definition.data, own, top.scope);
  const workers = makeWorkers(definition.workers, own, top.scope);
  reads.sync(target.held);
  workers.sync(target.held);
  const effects: Effects = {
    own,
    top,
    state: undefined,
    workers: workers.statuses,
    sync: (held, changed) => {
      own.set(held);
      if (changed) reads.sync(held);
      workers.sync(held);
    },
    command: (asking) => {
      if (asking.length > 0) runCommands(asking, own, top.scope, commands);
    },
    operation: (name, args) => {
      const operation = definition.operations[name];
      if (!operation)
        return Effect.die(
          new Error(
            `[@kestack/kabuki] ${definition.name} has no Operation "${name}"`,
          ),
        );
      return ask(own, operation, name, args, asked);
    },
    work: () => ({
      workers: workers.statuses(),
      reads: reads.statuses(),
      commands: [...commands],
      provides: [top.provides, effects.state?.provides].flatMap((provides) =>
        provides ? [provides()] : [],
      ),
    }),
    cancel: () => asked.cancel(),
  };
  return effects;
};

export const enter = (
  host: Host,
  definition: ActorDefinition,
  effects: Effects,
  state: string,
): Place =>
  (effects.state = open(
    host,
    effects.top,
    definition.stateProvides[state],
    effects.own,
    state,
  ));

export const leave = (effects: Effects): void => {
  const state = effects.state;
  effects.state = undefined;
  if (state) Effect.runFork(Scope.close(state.scope, Exit.void));
};

export const end = (effects: Effects): Effect.Effect<void> =>
  Effect.suspend(() => {
    effects.cancel();
    return Scope.close(effects.top.scope, Exit.void);
  });

const open = (
  host: Host,
  outer: Place,
  provide: ProvideDefinition | undefined,
  own: Own,
  state?: string,
): Opened => {
  const scope = Scope.forkUnsafe(outer.scope);
  if (!provide) return { scope, services: outer.services };
  const services = Deferred.makeUnsafe<Context.Context<never>>();
  const at = state === undefined ? {} : { state };
  let status: ProvideStatus = { ...at, status: 'building' };
  forkIn(
    host,
    scope,
    `${own.path} provides`,
    Deferred.await(outer.services).pipe(
      Effect.flatMap((above) =>
        Layer.buildWithScope(
          provide.layer(own.self) as Layer.Layer<never>,
          scope,
        ).pipe(
          Effect.provideContext(above),
          Effect.map((built) =>
            Context.merge(above, Context.pick(...provide.capabilities)(built)),
          ),
        ),
      ),
      Effect.flatMap((below) => Deferred.succeed(services, below)),
      Effect.tap(() =>
        Effect.sync(() => void (status = { ...at, status: 'built' })),
      ),
    ),
    (failure) => {
      status = { ...at, status: 'failed', failure };
      host.failed({
        path: own.path,
        kind: 'provides',
        name: state ?? '',
        failure,
        at: host.now(),
      });
    },
  );
  return { scope, services, provides: () => status };
};
