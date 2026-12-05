import type {
  ActorOf,
  AnyActor,
  KidsIn,
  Tagged,
  Types,
} from '../core/actor/index.ts';
import type { Instance } from '../core/snapshot/index.ts';

/*
 * A Story is one moment in an app's life in fake mode: what happens, and
 * what must then be true. Stories form a tree that follows the Actor tree,
 * from the root Actor's openings: the ways the app is opened, whose steps
 * run on the world before the app starts, and so are controls alone.
 *
 * 1. Write  `Story.for(Actor)` gives `story`, typed by the Actor: each
 *           Story its name, its steps, its `expect` and what may follow.
 * 2. Step   a Message Sent to the Story's Instance or one of its Children,
 *           or a Fake's control run by name: the only ways a Story acts.
 * 3. List   every Story, each opening first and depth first, each with
 *           its id: the slugs of the names from its opening, a Child's
 *           slot (and key) between, joined by `/`.
 *
 * A Story is a description: playing one is `Story.play`'s.
 */

/** Where a Child's Stories are played, from the Instance of the Story that names them. */
export interface Place {
  readonly slot: string;
  /** Its key, for a Child of `each`. */
  readonly key?: string;
}

/** A Message a Story Sends, as `story.send` makes it. */
export interface SendStep {
  readonly _tag: 'Send';
  /** The Child of the Story's Instance it is Sent to; the Instance itself when absent. */
  readonly slot?: string;
  readonly key?: string;
  readonly message: Tagged;
}

/** A Fake's control a Story runs, as `Story.control` makes it. */
export interface ControlStep {
  readonly _tag: 'Control';
  readonly fake: string;
  readonly control: string;
  readonly payload: unknown;
}

/** One thing a Story does. */
export type Step = SendStep | ControlStep;

/**
 * One Story, as `story(name, { … })` makes it: typed by the Actor of the
 * Instance it is played on, and by the kinds of step it takes.
 */
export interface Story<A = any, S extends Step = Step> {
  readonly _tag: 'Story';
  /** What happens, written to continue its parent's sentence. */
  readonly name: string;
  readonly actor: A;
  readonly steps: ReadonlyArray<S>;
  /** What must then be true of its Instance, and of the world; nothing is checked when absent. */
  readonly expect:
    | ((instance: Instance<A>, world: World) => boolean)
    | undefined;
  /** What may follow: this Actor's Stories, and its Children's, by slot. */
  readonly next: ReadonlyArray<Story<A> | ChildStories<A>>;
}

/** A Child's own Stories, as `story.child` places them under a Story of its parent `A`. */
export interface ChildStories<A = any> extends Place {
  readonly _tag: 'Child';
  readonly stories: ReadonlyArray<Story>;
  /** The parent's Actor, for the type alone. */
  readonly parent?: A;
}

/** One way the app is opened: a Story of the root Actor, whose steps are controls, run before the app starts. */
export type Opening = Story<any, ControlStep>;

/**
 * The world a Story's `expect` sees beside its Instance: each Fake's state
 * now, by its name, unknown until the Story decodes what it reads.
 */
export interface World {
  readonly [fake: string]: unknown;
}

/** What `story` takes beside a name. */
export interface StoryOptions<A, S extends Step = Step> {
  readonly steps?: ReadonlyArray<S>;
  readonly expect?: (instance: Instance<A>, world: World) => boolean;
  readonly next?: ReadonlyArray<Story<A> | ChildStories<A>>;
}

/** One Story of a tree, as `Story.list` gives it. */
export interface ListedStory {
  readonly id: string;
  readonly name: string;
  /** How many Stories are above it: an opening's is 0. */
  readonly depth: number;
  /** The id of the Story whose `next` names it; none for an opening. */
  readonly parent: string | null;
  /** The name of the Actor it is played on. */
  readonly actor: string;
}

type Tags<A> = Types<A>['state']['_tag'];

/** Every slot of `A`, at the top or in any State. */
type SlotsOf<A> = { [T in Tags<A>]: keyof KidsIn<A, T> & string }[Tags<A>];

/** The Child written at a slot of `A`, in whichever level it is written. */
type ChildAt<A, S> = {
  [T in Tags<A>]: S extends keyof KidsIn<A, T> ? KidsIn<A, T>[S] : never;
}[Tags<A>];

/** The slots of `A` that hold a list, one Child per key. */
type EachSlots<A> = {
  [S in SlotsOf<A>]: ChildAt<A, S> extends { readonly each: Function }
    ? S
    : never;
}[SlotsOf<A>];

/** The slots of `A` that hold one Child. */
type OneSlots<A> = Exclude<SlotsOf<A>, EachSlots<A>>;

type MessageOf<A> = Types<A>['message'];

/** The Actor of the Child at a slot of `A`. */
type ChildOf<A, S> = ActorOf<ChildAt<A, S>>;

/** `story.send`: to the Story's Instance, or to one of its Children by slot, and key for an `each`. */
export interface StorySend<A> {
  (message: MessageOf<A>): SendStep;
  <S extends OneSlots<A>>(slot: S, message: MessageOf<ChildOf<A, S>>): SendStep;
  <S extends EachSlots<A>>(
    slot: S,
    key: string,
    message: MessageOf<ChildOf<A, S>>,
  ): SendStep;
}

/** `story.child`: a Child's own Stories, played on that Child's Instance. */
export interface StoryChild<A> {
  <S extends OneSlots<A>>(
    slot: S,
    stories: ReadonlyArray<Story<ChildOf<A, S>>>,
  ): ChildStories<A>;
  <S extends EachSlots<A>>(
    slot: S,
    key: string,
    stories: ReadonlyArray<Story<ChildOf<A, S>>>,
  ): ChildStories<A>;
}

/** What `Story.for` gives: `story(name, { … })`, with `send` and `child` beside it. */
export interface StoryOf<A> {
  <S extends Step = never>(
    name: string,
    options?: StoryOptions<A, S>,
  ): Story<A, S>;
  readonly send: StorySend<A>;
  readonly child: StoryChild<A>;
}

// 1. Write
const of = <A extends AnyActor>(actor: A): StoryOf<A> => {
  const story = (name: string, options: StoryOptions<A> = {}): Story<A> => ({
    _tag: 'Story',
    name,
    actor,
    steps: options.steps ?? [],
    expect: options.expect,
    next: options.next ?? [],
  });

  // 2. Step
  const send = (...args: ReadonlyArray<unknown>): SendStep => {
    const message = args.at(-1) as Tagged;
    if (args.length === 1) return { _tag: 'Send', message };
    const [slot, key] = args as [string, string];
    return args.length === 2
      ? { _tag: 'Send', slot, message }
      : { _tag: 'Send', slot, key, message };
  };

  const child = (...args: ReadonlyArray<unknown>): ChildStories<A> => {
    const stories = args.at(-1) as ReadonlyArray<Story>;
    const [slot, key] = args as [string, string];
    return args.length === 2
      ? { _tag: 'Child', slot, stories }
      : { _tag: 'Child', slot, key, stories };
  };

  return Object.assign(story, {
    send: send as StorySend<A>,
    child: child as StoryChild<A>,
  }) as StoryOf<A>;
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

// 3. List
/** A name as one segment of an id: lower case, letters and digits, `-` between. */
const slug = (name: string): string => {
  const made = name
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  if (made === '')
    throw new Error(
      `[@kestack/kabuki] Story: ${JSON.stringify(name)} has no letter or digit to make its id from`,
    );
  return made;
};

/** One Story, as playing it needs it: its id, and where its Instance is. */
export interface Placed extends ListedStory {
  readonly story: Story;
  /** The Child slots, and keys, from the root's Instance down to its own. */
  readonly place: ReadonlyArray<Place>;
}

/** Says when a segment of an id is taken already among one Story's, or the openings. */
const unique = (under: string | null) => {
  const taken = new Set<string>();
  return (segment: string) => {
    const id = under === null ? segment : `${under}/${segment}`;
    if (taken.has(segment))
      throw new Error(
        `[@kestack/kabuki] Story: two Stories ${under === null ? 'are openings' : `under ${under}`} with the id ${id}`,
      );
    taken.add(segment);
    return id;
  };
};

/** Every Story, each opening first and depth first. Throws when two siblings share an id. */
export const placed = (
  openings: ReadonlyArray<Story>,
): ReadonlyArray<Placed> => {
  const out: Array<Placed> = [];
  const walk = (
    story: Story,
    id: string,
    depth: number,
    parent: string | null,
    place: ReadonlyArray<Place>,
  ) => {
    out.push({
      id,
      name: story.name,
      depth,
      parent,
      actor: (story.actor as AnyActor).name,
      story,
      place,
    });
    const take = unique(id);
    for (const next of story.next) {
      if (next._tag === 'Story') {
        walk(next, take(slug(next.name)), depth + 1, id, place);
        continue;
      }
      const where: Place =
        next.key === undefined
          ? { slot: next.slot }
          : { slot: next.slot, key: next.key };
      const within = unique(
        take(next.key === undefined ? next.slot : `${next.slot}:${next.key}`),
      );
      for (const one of next.stories)
        walk(one, within(slug(one.name)), depth + 1, id, [...place, where]);
    }
  };
  const take = unique(null);
  for (const opening of openings)
    walk(opening, take(slug(opening.name)), 0, null, []);
  return out;
};

const list = (openings: ReadonlyArray<Story>): ReadonlyArray<ListedStory> =>
  placed(openings).map(({ id, name, depth, parent, actor }) => ({
    id,
    name,
    depth,
    parent,
    actor,
  }));

/**
 * Writing and listing Stories. `for` takes a built Actor and gives `story`,
 * typed by it; `control` is a step that runs a Fake's control by name;
 * `list` gives every Story from the openings, with its id.
 */
export const Written = { for: of, control, list };
