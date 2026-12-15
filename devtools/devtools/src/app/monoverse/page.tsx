import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Navigation, Router } from '@kestack/kabuki/routing';
import { routes } from '../routes.js';
import {
  Monoverse,
  MonoverseView,
  PlaceSchema,
  type Place,
} from './actor-monoverse/index.js';

interface Query {
  readonly project?: string;
  readonly package?: string;
  readonly branch?: string;
  readonly base?: string;
  readonly view?: string;
  readonly file?: string;
  readonly shots?: string;
}

export const placeOf = (query: Query): Place => ({
  project: query.project ?? null,
  package: query.package ?? null,
  branch: query.branch ?? null,
  base: query.base ?? null,
  mode:
    query.view === 'changes' || query.view === 'explore' ? query.view : 'files',
  file: query.file ?? null,
  shots: query.shots === '1',
});

const queryOf = (place: Place): Query => ({
  ...(place.project === null ? {} : { project: place.project }),
  ...(place.package === null ? {} : { package: place.package }),
  ...(place.branch === null ? {} : { branch: place.branch }),
  ...(place.base === null ? {} : { base: place.base }),
  ...(place.mode === 'files' ? {} : { view: place.mode }),
  ...(place.file === null ? {} : { file: place.file }),
  ...(place.shots ? { shots: '1' } : {}),
});

const depthOf = ({ project, package: path, file, shots }: Place): number =>
  [project !== null, path !== null, file !== null || shots].filter(Boolean)
    .length;

export const MonoversePage = Actor.define('MonoversePage', {
  requires: [Navigation],
  props: { place: PlaceSchema },
  message: { Moved: { place: PlaceSchema } },
}).build({
  init: () => ({}),
  children: {
    tool: Actor.child(Monoverse, {
      input: ({ props }) => props.place,
      props: ({ props }) => props.place,
      emits: {
        Moved: ({ _tag, ...place }) => ({ _tag: 'Moved', place }),
      },
    }),
  },
  on: {
    Moved: ({ place }, { props }) => {
      const query = queryOf(place);
      if (JSON.stringify(query) === JSON.stringify(queryOf(props.place)))
        return {};
      const route = routes.Monoverse(query);
      return {
        command:
          depthOf(place) !== depthOf(props.place)
            ? Router.push(route)
            : Router.replace(route),
      };
    },
  },
});

export const MonoversePageView = View.make(MonoversePage, ({ children }) => (
  <MonoverseView instance={children.tool} />
));
