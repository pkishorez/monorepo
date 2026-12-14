import type { ShapeName } from '../../field/index.ts';
import type { Story } from '../../shared/landing/index.ts';

export const IDEAS: ReadonlyArray<Story> = [
  {
    shape: 'actor',
    label: 'actors',
    title: 'Actor is the building block.',
    body: 'Each piece of logic gets an Actor of its own: the Model it holds, the Messages that change it, and the View that draws it. The View sends a Message, the Actor updates, and the View follows.',
  },
  {
    shape: 'states',
    label: 'states',
    title: 'States decide what runs.',
    body: 'Give an Actor a State machine. What it draws, and the Children and Workers it runs, exist only in the State that owns them. Leave the State and they stop, with nothing to clean up.',
  },
  {
    shape: 'compose',
    label: 'children',
    title: 'Actors compose.',
    body: 'Put Actors inside Actors. Some Children last as long as their parent; others only while it is in a given State. The parent draws whichever exist through `children`.',
  },
  {
    shape: 'renders',
    label: 'renders',
    title: 'Surgical updates only.',
    body: 'React draws; kabuki decides when. A Message re-renders the one Actor whose Model it changed, and nothing else. No memo, no selectors, nothing to tune.',
  },
  {
    shape: 'rewind',
    label: 'rewind',
    title: 'Rewind anything.',
    body: 'The whole app is plain data, and only Messages change it. Record them, and DevTools steps back to any one while the app keeps running. Carry on from there, and the app becomes that moment.',
  },
];

export const PRIOR_ART = {
  shape: 'lineage',
  label: 'inspiration',
  title: 'Inspiration.',
  pitch:
    'kabuki is built from ideas that already work. Here is what it took from each.',
  sources: [
    {
      name: 'Elm',
      href: 'https://elm-lang.org',
      line: 'The architecture, and its names: Model, Message, Update, Command, View.',
    },
    {
      name: 'Foldkit',
      href: 'https://github.com/foldkit/foldkit',
      line: 'The Elm architecture on Effect, the way kabuki builds it.',
    },
    {
      name: 'statecharts',
      href: 'https://statecharts.dev',
      line: 'State. A tree of Actors is a statechart, written as plain functions.',
    },
    {
      name: 'the actor model',
      line: 'One mailbox. Messages are the only way an Actor changes.',
    },
    {
      name: 'Effect',
      href: 'https://effect.website',
      line: 'All the work, in scopes, with typed capabilities.',
    },
    {
      name: 'React',
      line: 'The drawing, and nothing else.',
    },
  ],
} as const satisfies {
  readonly shape: ShapeName;
  readonly label: string;
  readonly title: string;
  readonly pitch: string;
  readonly sources: ReadonlyArray<{
    readonly name: string;
    readonly href?: string;
    readonly line: string;
  }>;
};

export const ENDING = {
  label: 'start here',
  title: 'Start building.',
  pitch: 'Five parts, read in order. Or jump straight in.',
} as const;
