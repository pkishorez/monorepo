import { Equal } from 'effect';
import { Runtime, Snapshot, heldFor, heldOf } from '../../core/index.ts';
import type {
  ActorDefinition,
  AnyActor,
  Instance,
  Tagged,
} from '../../core/index.ts';
import { messageOf, show } from './show.ts';
import type { Running, StoryRecord, Transition } from './types.ts';

type From = Parameters<Runtime['apply']>[0]['from'];

interface Asked {
  readonly name: string;
  readonly args: unknown;
  readonly acknowledged: boolean;
}

export interface State {
  readonly snapshot: Snapshot;
  readonly asked: ReadonlyArray<Asked>;
  readonly emits: ReadonlyArray<Tagged>;
}

const placed = (definition: ActorDefinition, instance: Instance) => {
  const held = heldOf(definition, instance);
  const children: Record<string, unknown> = {};
  for (const [slot, made] of Object.entries(
    definition.children[instance.state._tag] ?? {},
  )) {
    const listed = made.lists(held);
    const one = (key: string, at: number) => {
      const given = heldFor(held, listed, at);
      return {
        ...(made.kind === 'each' || made.keyed ? { key } : {}),
        input: made.input(given, key),
        props: made.props(given, key),
      };
    };
    if (made.kind === 'each') children[slot] = listed.keys.map(one);
    else if (listed.keys.length > 0) children[slot] = one(listed.keys[0]!, 0);
  }
  return children;
};

export class Cursor {
  readonly actor: AnyActor;
  readonly updates: Array<Transition<any>> = [];
  private readonly runtime: Runtime;
  private asked: ReadonlyArray<Asked>;
  private emits: ReadonlyArray<Tagged>;

  constructor(actor: AnyActor, runtime: Runtime, state?: State) {
    this.actor = actor;
    this.runtime = runtime;
    this.asked = state?.asked ?? [];
    this.emits = state?.emits ?? [];
  }

  static at(actor: AnyActor, state: State): Cursor {
    return new Cursor(
      actor,
      Runtime.make(actor, { snapshot: state.snapshot, mode: 'snapshot' }),
      state,
    );
  }

  get saved(): State {
    return { snapshot: this.snapshot, asked: this.asked, emits: this.emits };
  }

  get snapshot(): Snapshot {
    return this.runtime.snapshot;
  }

  private get root(): Instance {
    return this.snapshot.root;
  }

  get state(): Tagged {
    return this.root.state;
  }

  get model(): unknown {
    return this.root.model;
  }

  get children(): Record<string, unknown> {
    return placed(this.actor.definition, this.root);
  }

  get running(): ReadonlyArray<Running> {
    return [
      ...Snapshot.workers(this.actor, this.snapshot, this.root.path).map(
        (worker) => ({ kind: 'worker' as const, ...worker }),
      ),
      ...this.asked.map(({ name, args }) => ({
        kind: 'command' as const,
        name,
        args,
      })),
    ];
  }

  get current(): StoryRecord<any> {
    const root = this.root;
    return {
      state: root.state,
      model: root.model,
      props: root.props,
      children: this.children,
      running: this.running,
      snapshot: this.snapshot,
    };
  }

  get unacknowledged(): ReadonlyArray<Tagged> {
    return this.emits;
  }

  send(message: Tagged): this {
    const step = `send(${show(message)})`;
    this.acting(step);
    this.play(step, message, { kind: 'outside', name: 'Story' });
    return this;
  }

  resolve(name: string, ...rest: [] | [Tagged] | [string, Tagged]): this {
    const [key, message] =
      typeof rest[0] === 'string' ? rest : [undefined, rest[0]];
    const step = `resolve(${[name, ...rest].map(show).join(', ')})`;
    this.acting(step);
    const path = this.root.path;
    const asked =
      key === undefined
        ? this.asked.findIndex((each) => each.name === name)
        : -1;
    if (asked >= 0) {
      this.asked = this.asked.filter((_, at) => at !== asked);
      if (message !== undefined)
        this.play(step, message, { kind: 'command', instance: path, name });
      return this;
    }
    const worker = Snapshot.workers(this.actor, this.snapshot, path).find(
      (each) => each.name === name && (key === undefined || each.key === key),
    );
    if (!worker) throw this.refused(step, `${name} is not running`);
    if (message === undefined)
      throw new Error(`Story: ${step}: a Worker reports a Message`);
    this.play(step, message, {
      kind: 'worker',
      instance: path,
      name,
      ...(worker.key === undefined ? {} : { key: worker.key }),
    });
    return this;
  }

  props(next: unknown): this {
    const step = `props(${show(next)})`;
    this.acting(step);
    try {
      this.runtime.setProps(next as never);
    } catch (error) {
      throw new Error(`Story: ${step}: ${messageOf(error)}`, { cause: error });
    }
    return this;
  }

  childEmit(slot: string, ...rest: [Tagged] | [string, Tagged]): this {
    const [key, emit] = rest.length === 2 ? rest : [undefined, rest[0]];
    const step = `childEmit(${[slot, ...rest].map(show).join(', ')})`;
    this.acting(step);
    const root = this.root;
    const made = this.actor.definition.children[root.state._tag]?.[slot];
    const held = root.children[slot];
    const child = Array.isArray(held)
      ? held.find((each) => each.key === key)
      : key === undefined
        ? (held as Instance | undefined)
        : undefined;
    if (!made || !child)
      throw new Error(
        `Story: ${step}: no Child is at ${slot}${key === undefined ? '' : ` with the key ${key}`} in ${root._tag}`,
      );
    try {
      made.definition.check.emits(emit, `what ${child.path} Emitted`);
    } catch (error) {
      throw new Error(`Story: ${step}: ${messageOf(error)}`, { cause: error });
    }
    const turn = made.emits[emit._tag];
    if (!turn)
      throw new Error(
        `Story: ${step}: ${this.actor.name} does not hear ${emit._tag} from ${slot}`,
      );
    this.play(step, turn(emit, child.key ?? ''), {
      kind: 'emit',
      instance: child.path,
      name: emit._tag,
    });
    return this;
  }

  expectRunning(name: string, key?: string): this {
    const step = `expectRunning(${show(name)}${key === undefined ? '' : `, ${show(key)}`})`;
    const asked =
      key === undefined
        ? this.asked.findIndex(
            (each) => each.name === name && !each.acknowledged,
          )
        : -1;
    if (asked >= 0) {
      this.asked = this.asked.map((each, at) =>
        at === asked ? { ...each, acknowledged: true } : each,
      );
      return this;
    }
    const wanted = Snapshot.workers(this.actor, this.snapshot, this.root.path);
    if (
      !wanted.some(
        (worker) =>
          worker.name === name && (key === undefined || worker.key === key),
      )
    )
      throw this.refused(step, 'it is not running');
    return this;
  }

  emitted(emit: Tagged): this {
    const step = `emitted(${show(emit)})`;
    const [oldest, ...rest] = this.emits;
    if (oldest === undefined)
      throw new Error(`Story: ${step}: nothing was Emitted`);
    if (!Equal.equals(oldest, emit))
      throw new Error(`Story: ${step}: the oldest Emit is ${show(oldest)}`);
    this.emits = rest;
    return this;
  }

  finish(): void {
    const problems = [
      ...this.emits.map(
        (emit) =>
          `the Emit ${show(emit)} was not acknowledged with \`emitted\``,
      ),
      ...this.asked
        .filter((each) => !each.acknowledged)
        .map(
          ({ name, args }) =>
            `the Command ${name} ${show(args)} was neither resolved nor acknowledged with \`expectRunning\``,
        ),
    ];
    if (problems.length > 0)
      throw new Error(`Story: at the end, ${problems.join('; ')}`);
  }

  private acting(step: string): void {
    const [oldest] = this.emits;
    if (oldest !== undefined)
      throw new Error(
        `Story: ${step}: acknowledge the Emit ${show(oldest)} with \`emitted\` first`,
      );
  }

  private refused(step: string, reason: string): Error {
    const running = this.running.map(({ name }) => name);
    return new Error(
      `Story: ${step}: ${reason}; running: ${running.length === 0 ? 'nothing' : running.join(', ')}`,
    );
  }

  private play(step: string, message: Tagged, from: From): void {
    const before = this.root;
    let played;
    try {
      played = this.runtime.apply({
        to: before.path,
        message,
        from,
        at: this.snapshot.at,
      });
    } catch (error) {
      throw new Error(`Story: ${step}: ${messageOf(error)}`, { cause: error });
    }
    if (played.outcome === 'handled')
      this.updates.push({ before, message, after: this.root });
    this.asked = [
      ...this.asked,
      ...played.commands.map((command) => {
        const { name, args } = command as { name: string; args: unknown };
        return { name, args, acknowledged: false };
      }),
    ];
    this.emits = [...this.emits, ...played.emits];
  }
}

export const start = (
  actor: AnyActor,
  mounted: { readonly input?: unknown; readonly props?: unknown } = {},
): Cursor =>
  new Cursor(
    actor,
    Runtime.make(actor, { mode: 'snapshot', ...mounted } as never),
  );
