import type { AnyActor, Tagged, Types, Instance } from '../core/index.ts';
import type { Locator, Seen } from './locator.ts';
import type { ChildOf, EachSlots, OneSlots } from './story/index.ts';

/** Where a Child's Scenes are played, from the Instance of the Scene that names them. */
export interface Place {
  readonly slot: string;
  /** Its key, for a Child of `each`. */
  readonly key?: string;
}

/** A Message a Scene Sends, as `scene.send` makes it. */
export interface SendStep {
  readonly _tag: 'Send';
  /** The Child of the Scene's Instance it is Sent to; the Instance itself when absent. */
  readonly slot?: string;
  readonly key?: string;
  readonly message: Tagged;
}

/** A Fake's control a Scene runs, as `Scene.control` makes it. */
export interface ControlStep {
  readonly _tag: 'Control';
  readonly fake: string;
  readonly control: string;
  readonly payload: unknown;
}

/** New Props for the Actor of an isolated Scene, as `scene.props` makes it. */
export interface PropsStep {
  readonly _tag: 'Props';
  readonly props: unknown;
}

/** A click on what a Locator finds, as `scene.click` makes it. */
export interface ClickStep {
  readonly _tag: 'Click';
  readonly locator: Locator;
}

/** Text typed into the field a Locator finds, as `scene.type` makes it. */
export interface TypeStep {
  readonly _tag: 'Type';
  readonly locator: Locator;
  readonly text: string;
}

/** One thing a Scene does. */
export type Step = SendStep | ControlStep | PropsStep | ClickStep | TypeStep;

/** How an isolated Scene mounts its Actor alone: the Input and Props a parent would give it. */
export interface Mounting {
  readonly input: unknown;
  readonly props: unknown;
}

/**
 * One Scene, as `scene(name, { … })` makes it: typed by the Actor of the
 * Instance it is played on, and by the kinds of step it takes.
 */
export interface Scene<
  A = any,
  S extends Step = Step,
  O extends boolean = boolean,
> {
  readonly _tag: 'Scene';
  /** What happens, written to continue its parent's sentence. */
  readonly name: string;
  /** Why the Scene is there, in a sentence or two, for whoever picks it; none when its name says enough. */
  readonly about: string | undefined;
  readonly actor: A;
  /** The View its Actor is drawn with alone, as `Scene.for` was given it: none when it was not. */
  readonly view: unknown;
  /** Whether it is one way the app is opened, as `scene.opens` makes it. */
  readonly opens: O;
  /** How its Actor is mounted alone, for one `scene.isolated` makes; none for any other. */
  readonly isolated: Mounting | undefined;
  readonly steps: ReadonlyArray<S>;
  /** What must then be true of its Instance, and of the world; nothing is checked when absent. */
  readonly expect:
    | ((instance: Instance<A>, world: World) => boolean)
    | undefined;
  /** What must then be on the screen. */
  readonly see: ReadonlyArray<Seen>;
  /** What the Actor mounted alone must have Emitted by then, in order, among the rest. */
  readonly emitted: ReadonlyArray<EmitOf<A>>;
  /** What may follow: this Actor's Scenes, and its Children's, by slot. */
  readonly next: ReadonlyArray<Scene<A> | ChildScenes<A>>;
}

/** A Child's own Scenes, as `scene.child` places them under a Scene of its parent `A`. */
export interface ChildScenes<A = any> extends Place {
  readonly _tag: 'Child';
  readonly scenes: ReadonlyArray<Scene>;
  /** The parent's Actor, for the type alone. */
  readonly parent?: A;
}

/**
 * One way the app is opened, as `scene.opens` makes it: a Scene of the root
 * Actor, whose steps are controls, run before the app starts.
 */
export type Opening<A = any> = Scene<A, ControlStep, true>;

/**
 * A non-root Actor mounted alone, as `scene.isolated` makes it.
 *
 * It is the root of a Runtime of its own, given its Input and Props, its Emits
 * recorded. Its steps are controls, run before it starts.
 */
export type Isolated<A = any> = Scene<A, ControlStep, false> & {
  readonly isolated: Mounting;
};

/**
 * The world a Scene's `expect` sees beside its Instance: each Fake's state
 * now, by its name, unknown until the Scene decodes what it reads.
 */
export interface World {
  readonly [fake: string]: unknown;
}

/** What `scene` takes beside a name. */
export interface SceneOptions<A, S extends Step = Step> {
  readonly about?: string;
  readonly steps?: ReadonlyArray<S>;
  readonly expect?: (instance: Instance<A>, world: World) => boolean;
  /** What must then be on the screen: a Locator there, or one of its checks. */
  readonly see?: ReadonlyArray<Seen>;
  /** What the Actor mounted alone must have Emitted by then: in an isolated Scene's path, on its Actor. */
  readonly emitted?: ReadonlyArray<EmitOf<A>>;
  readonly next?: ReadonlyArray<Scene<A> | ChildScenes<A>>;
}

type Owed<T> = [T] extends [void] ? false : undefined extends T ? false : true;

/** What `scene.isolated` takes beside a name: the Input and Props a parent would give its Actor, and controls for steps. */
export type IsolatedOptions<A> = SceneOptions<A, ControlStep> &
  (Owed<Types<A>['input']> extends true
    ? { readonly input: Types<A>['input'] }
    : { readonly input?: Types<A>['input'] }) &
  (Owed<Types<A>['props']> extends true
    ? { readonly props: Types<A>['props'] }
    : { readonly props?: Types<A>['props'] });

/** One Scene of a tree, as `Scene.list` gives it. */
export interface ListedScene {
  readonly id: string;
  readonly name: string;
  /** How many Scenes are above it: an opening's is 0. */
  readonly depth: number;
  /** The id of the Scene whose `next` names it; none for an opening. */
  readonly parent: string | null;
  /** The name of the Actor it is played on. */
  readonly actor: string;
  /** Whether it is played in the app, from an opening, or on an Actor mounted alone, from an isolated Scene. */
  readonly kind: 'app' | 'isolated';
}

type MessageOf<A> = Types<A>['message'];

type EmitOf<A> = Types<A>['emits'];

/** `scene.send`: to the Scene's Instance, or to one of its Children by slot, and key for an `each`. */
export interface SceneSend<A> {
  (message: MessageOf<A>): SendStep;
  <S extends OneSlots<A>>(slot: S, message: MessageOf<ChildOf<A, S>>): SendStep;
  <S extends EachSlots<A>>(
    slot: S,
    key: string,
    message: MessageOf<ChildOf<A, S>>,
  ): SendStep;
}

/** `scene.child`: a Child's own Scenes, played on that Child's Instance. */
export interface SceneChild<A> {
  <S extends OneSlots<A>>(
    slot: S,
    scenes: ReadonlyArray<Scene<ChildOf<A, S>>>,
  ): ChildScenes<A>;
  <S extends EachSlots<A>>(
    slot: S,
    key: string,
    scenes: ReadonlyArray<Scene<ChildOf<A, S>>>,
  ): ChildScenes<A>;
}

/**
 * `scene.route`: the Scenes of the Actor of a Route under this one, by the
 * Route's name in `Router.define`, played on the Instance the URL shows.
 */
export type SceneRoute<A> = (
  route: string,
  scenes: ReadonlyArray<Scene>,
) => ChildScenes<A>;

/**
 * What `Scene.for` gives: `scene(name, { … })`, with `opens`, `isolated`,
 * the steps `send`, `props`, `click` and `type`, and `child` and `route`
 * beside it.
 */
export interface SceneOf<A> {
  <S extends Step = never>(
    name: string,
    options?: SceneOptions<A, S>,
  ): Scene<A, S, false>;
  /** One way the app is opened: only at the top of the list given to `FakeWorld.make`. */
  readonly opens: (
    name: string,
    options?: SceneOptions<A, ControlStep>,
  ) => Opening<A>;
  /**
   * The Actor mounted alone, with the Input and Props given: only at the top
   * of a Child's list, placed with `scene.child`, and never the root's.
   */
  readonly isolated: (name: string, options: IsolatedOptions<A>) => Isolated<A>;
  readonly send: SceneSend<A>;
  /** New Props for the Actor mounted alone, as a parent hands them: in an isolated Scene's path, on its Actor. */
  readonly props: (props: Types<A>['props']) => PropsStep;
  /** A click on what the Locator finds: it must be there and not disabled. */
  readonly click: (locator: Locator) => ClickStep;
  /** `text` typed into the field the Locator finds, in place of what it held. */
  readonly type: (locator: Locator, text: string) => TypeStep;
  readonly child: SceneChild<A>;
  readonly route: SceneRoute<A>;
}

/** What `Scene.for` takes beside the Actor. */
export interface SceneFor {
  /**
   * The Actor's View, for a browser to draw it alone.
   *
   * Its isolated Scenes play in a browser only with it. Any renderer's View:
   * Scenes never draw it themselves.
   */
  readonly view?: unknown;
}

const of = <A extends AnyActor>(
  actor: A,
  { view }: SceneFor = {},
): SceneOf<A> => {
  const made = <O extends boolean>(
    opens: O,
    isolated: Mounting | undefined,
    name: string,
    options: SceneOptions<A> = {},
  ) => ({
    _tag: 'Scene' as const,
    name,
    about: options.about,
    actor,
    view,
    opens,
    isolated,
    steps: options.steps ?? [],
    expect: options.expect,
    see: options.see ?? [],
    emitted: options.emitted ?? [],
    next: options.next ?? [],
  });

  const scene = (name: string, options?: SceneOptions<A>) =>
    made(false, undefined, name, options);

  const opens = (
    name: string,
    options?: SceneOptions<A, ControlStep>,
  ): Opening<A> => made(true, undefined, name, options) as Opening<A>;

  const isolated = (name: string, options: IsolatedOptions<A>): Isolated<A> =>
    made(
      false,
      { input: options.input, props: options.props },
      name,
      options as SceneOptions<A>,
    ) as Isolated<A>;

  const send = (...args: ReadonlyArray<unknown>): SendStep => {
    const message = args.at(-1) as Tagged;
    if (args.length === 1) return { _tag: 'Send', message };
    const [slot, key] = args as [string, string];
    return args.length === 2
      ? { _tag: 'Send', slot, message }
      : { _tag: 'Send', slot, key, message };
  };

  const child = (...args: ReadonlyArray<unknown>): ChildScenes<A> => {
    const scenes = args.at(-1) as ReadonlyArray<Scene>;
    const [slot, key] = args as [string, string];
    return args.length === 2
      ? { _tag: 'Child', slot, scenes }
      : { _tag: 'Child', slot, key, scenes };
  };

  const route: SceneRoute<A> = (slot, scenes) => ({
    _tag: 'Child',
    slot,
    scenes,
  });

  return Object.assign(scene, {
    opens,
    isolated,
    send: send as SceneSend<A>,
    props: (props: unknown): PropsStep => ({ _tag: 'Props', props }),
    click: (locator: Locator): ClickStep => ({ _tag: 'Click', locator }),
    type: (locator: Locator, text: string): TypeStep => ({
      _tag: 'Type',
      locator,
      text,
    }),
    child: child as SceneChild<A>,
    route,
  }) as SceneOf<A>;
};

const control = (
  fake: string,
  control: string,
  payload: unknown,
): ControlStep => ({
  _tag: 'Control',
  fake,
  control,
  payload,
});

const slug = (name: string): string => {
  const made = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (made === '')
    throw new Error(
      `[@kestack/kabuki] Scene: ${JSON.stringify(name)} has no letter or digit to make its id from`,
    );
  return made;
};

export interface Placed extends ListedScene {
  readonly scene: Scene;
  readonly place: ReadonlyArray<Place>;
}

const unique = (under: string | null, what = 'are openings') => {
  const taken = new Set<string>();
  return (segment: string) => {
    const id = under === null ? segment : `${under}/${segment}`;
    if (taken.has(segment))
      throw new Error(
        `[@kestack/kabuki] Scene: two Scenes ${under === null ? what : `under ${under}`} with the id ${id}`,
      );
    taken.add(segment);
    return id;
  };
};

/** The tree of Scenes a world holds, as it was given them. */
export interface Scenes {
  readonly scenes: ReadonlyArray<Opening>;
}

export const placed = ({ scenes }: Scenes): ReadonlyArray<Placed> => {
  const out: Array<Placed> = [];
  const isolated: Array<Scene> = [];
  const walk = (
    scene: Scene,
    id: string,
    depth: number,
    parent: string | null,
    place: ReadonlyArray<Place>,
    kind: Placed['kind'],
  ) => {
    const name = JSON.stringify(scene.name);
    if (parent !== null && scene.opens)
      throw new Error(
        `[@kestack/kabuki] Scene: ${name} is written with scene.opens, so it goes at the top of the list FakeWorld.make takes, not under ${parent}`,
      );
    if (parent !== null && scene.isolated)
      throw new Error(
        `[@kestack/kabuki] Scene: ${name} is written with scene.isolated, so it goes at the top of a Child's list placed with scene.child, not under ${parent}`,
      );
    out.push({
      id,
      name: scene.name,
      depth,
      parent,
      actor: (scene.actor as AnyActor).name,
      kind,
      scene,
      place,
    });
    const take = unique(id);
    for (const next of scene.next) {
      if (next._tag === 'Scene') {
        walk(next, take(slug(next.name)), depth + 1, id, place, kind);
        continue;
      }
      const where: Place =
        next.key === undefined
          ? { slot: next.slot }
          : { slot: next.slot, key: next.key };
      const within = unique(
        take(next.key === undefined ? next.slot : `${next.slot}:${next.key}`),
      );
      for (const one of next.scenes) {
        if (one.isolated) {
          if (!isolated.includes(one)) isolated.push(one);
          continue;
        }
        walk(
          one,
          within(slug(one.name)),
          depth + 1,
          id,
          [...place, where],
          kind,
        );
      }
    }
  };
  const take = unique(null);
  for (const opening of scenes) {
    const name = JSON.stringify(opening.name);
    if (opening.isolated)
      throw new Error(
        `[@kestack/kabuki] Scene: ${name} is written with scene.isolated, but the root mounted alone is the app: write it with scene.opens`,
      );
    if (!opening.opens)
      throw new Error(
        `[@kestack/kabuki] Scene: ${name} is an opening, so it is written with scene.opens`,
      );
    walk(opening, take(slug(opening.name)), 0, null, [], 'app');
  }
  const alone = unique(null, 'are isolated');
  for (let i = 0; i < isolated.length; i++) {
    const one = isolated[i]!;
    const id = alone(`${(one.actor as AnyActor).name}:${slug(one.name)}`);
    walk(one, id, 0, null, [], 'isolated');
  }
  return out;
};

/** One Scene of a tree, as `Scene.details` gives it: what a person picking it reads. */
export interface SceneDetails extends ListedScene {
  readonly about: string | null;
  readonly steps: ReadonlyArray<Step>;
  /** Whether it has an `expect`, a `see` or an `emitted` to check. */
  readonly checks: boolean;
  /** How many Scenes may follow it. */
  readonly next: number;
}

const details = (world: Scenes): ReadonlyArray<SceneDetails> => {
  const all = placed(world);
  return all.map(({ id, name, depth, parent, actor, kind, scene }) => ({
    id,
    name,
    depth,
    parent,
    actor,
    kind,
    about: scene.about ?? null,
    steps: scene.steps,
    checks:
      scene.expect !== undefined ||
      scene.see.length > 0 ||
      scene.emitted.length > 0,
    next: all.filter((one) => one.parent === id).length,
  }));
};

const list = (world: Scenes): ReadonlyArray<ListedScene> =>
  placed(world).map(({ id, name, depth, parent, actor, kind }) => ({
    id,
    name,
    depth,
    parent,
    actor,
    kind,
  }));

/**
 * Writing and listing Scenes.
 *
 * `for` takes a built Actor, and its View to draw it alone, and gives `scene`,
 * typed by it; `control` is a step
 * that runs a Fake's control by name; `list` gives every Scene a world holds,
 * with its id and kind: the app's, from its openings, then each isolated one
 * reached through `scene.child`; `details` gives each with what it does.
 */
export const Written = { for: of, control, list, details };
