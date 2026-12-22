import { Context, Deferred, Effect, Exit, Layer, Scope } from 'effect';
import type {
  ActorDefinition,
  AnyHeld,
  ProvideDefinition,
} from '../../../actor/index.ts';
import { runCommands } from './errand.ts';
import { forkIn, makeOwn } from './host.ts';
import type { Host, Own, Services, Target } from './host.ts';
import { Cancels, ask } from './operation.ts';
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

class Lifetime implements Place {
  readonly #outer: Place;
  #scope: Scope.Closeable | undefined;
  services: Services;
  provides: ProvideStatus | undefined;

  constructor(outer: Place) {
    this.#outer = outer;
    this.services = outer.services;
  }

  get scope(): Scope.Closeable {
    return (this.#scope ??= Scope.forkUnsafe(this.#outer.scope));
  }

  get opened(): boolean {
    return this.#scope !== undefined;
  }

  close(): Effect.Effect<void> {
    return this.#scope ? Scope.close(this.#scope, Exit.void) : Effect.void;
  }
}

export class Effects {
  readonly #host: Host;
  readonly #definition: ActorDefinition;
  readonly #target: Target;
  readonly #parent: Place;
  readonly #reads: ReturnType<typeof makeReads> | undefined;
  readonly #workers: ReturnType<typeof makeWorkers> | undefined;
  #top: Lifetime | undefined;
  #state: Lifetime | undefined;
  #own: Own | undefined;
  #commands: Set<CommandStatus> | undefined;
  #cancels: Cancels | undefined;

  constructor(
    host: Host,
    definition: ActorDefinition,
    target: Target,
    parent: Place,
  ) {
    this.#host = host;
    this.#definition = definition;
    this.#target = target;
    this.#parent = parent;
    if (definition.provides)
      this.#top = this.#open(parent, definition.provides);
    if (!isEmpty(definition.data)) {
      this.#reads = makeReads(definition.data, this.own, this.top.scope);
      this.#reads.sync(target.held);
    }
    if (!isEmpty(definition.workers)) {
      this.#workers = makeWorkers(definition.workers, this.own, this.top.scope);
      this.#workers.sync(target.held);
    }
  }

  get own(): Own {
    return (this.#own ??= makeOwn(
      this.#target,
      this.#host,
      this.#parent.services,
    ));
  }

  get top(): Lifetime {
    return (this.#top ??= new Lifetime(this.#parent));
  }

  get state(): Place {
    return (this.#state ??= new Lifetime(this.top));
  }

  enter(state: string): void {
    const provide = this.#definition.stateProvides[state];
    if (provide) this.#state = this.#open(this.top, provide, state);
  }

  leave(): void {
    const state = this.#state;
    this.#state = undefined;
    if (state?.opened) Effect.runFork(state.close());
  }

  sync(held: AnyHeld, changed: boolean): void {
    this.#own?.set(held);
    if (changed) this.#reads?.sync(held);
    this.#workers?.sync(held);
  }

  command(asking: ReadonlyArray<unknown>): void {
    if (asking.length === 0) return;
    this.#commands ??= new Set();
    runCommands(asking, this.own, this.top.scope, this.#commands);
  }

  operation(name: string, args: unknown): Answering {
    const operation = this.#definition.operations[name];
    if (!operation)
      return Effect.die(
        new Error(
          `[@kestack/kabuki] ${this.#definition.name} has no Operation "${name}"`,
        ),
      );
    this.#cancels ??= new Cancels();
    return ask(this.own, operation, name, args, this.#cancels);
  }

  workers(): ReadonlyArray<WorkerStatus> {
    return this.#workers?.statuses() ?? [];
  }

  work(): InstanceWork {
    return {
      workers: this.workers(),
      reads: this.#reads?.statuses() ?? [],
      commands: [...(this.#commands ?? [])],
      provides: [this.#top, this.#state].flatMap(
        (each) => each?.provides ?? [],
      ),
    };
  }

  cancel(): void {
    this.#cancels?.cancel();
  }

  end(): void {
    if (this.#top?.opened) Effect.runFork(this.close());
  }

  close(): Effect.Effect<void> {
    return this.#top?.close() ?? Effect.void;
  }

  #open(outer: Place, provide: ProvideDefinition, state?: string): Lifetime {
    const lifetime = new Lifetime(outer);
    build(this.#host, lifetime, outer.services, provide, this.own, state);
    return lifetime;
  }
}

const build = (
  host: Host,
  lifetime: Lifetime,
  outer: Services,
  provide: ProvideDefinition,
  own: Own,
  state: string | undefined,
): void => {
  const { scope } = lifetime;
  const services = Deferred.makeUnsafe<Context.Context<never>>();
  const at = state === undefined ? {} : { state };
  lifetime.services = services;
  lifetime.provides = { ...at, status: 'building' };
  forkIn(
    host,
    scope,
    `${own.path} provides`,
    Deferred.await(outer).pipe(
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
        Effect.sync(
          () => void (lifetime.provides = { ...at, status: 'built' }),
        ),
      ),
    ),
    (failure) => {
      lifetime.provides = { ...at, status: 'failed', failure };
      host.failed({
        path: own.path,
        kind: 'provides',
        name: state ?? '',
        failure,
        at: host.now(),
      });
    },
  );
};

const isEmpty = (record: object): boolean => {
  for (const _ in record) return false;
  return true;
};
