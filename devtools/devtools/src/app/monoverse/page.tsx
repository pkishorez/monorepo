import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Navigation, Router } from '@kestack/kabuki/next/routing';
import { Button } from '@kestack/web-platform/ui/components/button';
import { RefreshCwIcon } from 'lucide-react';
import { routes } from '../routes.js';
import { Toolbar } from '../view.js';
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
  readonly changes?: string;
}

export const placeOf = (query: Query): Place => ({
  project: query.project ?? null,
  package: query.package ?? null,
  branch: query.branch ?? null,
  base: query.base ?? null,
  changes: query.changes === '1',
});

const queryOf = (place: Place): Query => ({
  ...(place.project === null ? {} : { project: place.project }),
  ...(place.package === null ? {} : { package: place.package }),
  ...(place.branch === null ? {} : { branch: place.branch }),
  ...(place.base === null ? {} : { base: place.base }),
  ...(place.changes ? { changes: '1' } : {}),
});

export const MonoversePage = Actor.define('MonoversePage', {
  requires: [Navigation],
  props: { place: PlaceSchema },
  model: { reloads: Schema.Number },
  message: {
    Moved: { place: PlaceSchema },
    Reloaded: Schema.Struct({}).annotate({
      description:
        'Read the project again from disk and git: its Packages, branches, changes and the open file, keeping what is open and selected',
    }),
  },
}).build({
  init: () => ({ model: { reloads: 0 } }),
  children: {
    tool: Actor.child(Monoverse, {
      input: ({ props }) => props.place,
      props: ({ model, props }) => ({
        ...props.place,
        reloads: model.reloads,
      }),
      emits: {
        Moved: ({ _tag, ...place }) => ({ _tag: 'Moved', place }),
      },
    }),
  },
  on: {
    Reloaded: (_, { model }) => ({ model: { reloads: model.reloads + 1 } }),
    Moved: ({ place }, { props }) => {
      const named = props.place;
      const query = queryOf(place);
      if (JSON.stringify(query) === JSON.stringify(queryOf(named))) return {};
      const elsewhere =
        place.project !== named.project || place.package !== named.package;
      const found = place.project !== null;
      const route = routes.Monoverse(query);
      return {
        command:
          elsewhere && found ? Router.push(route) : Router.replace(route),
      };
    },
  },
});

export const MonoversePageView = View.make(
  MonoversePage,
  ({ children, send }) => (
    <>
      <Toolbar>
        <Button
          size="icon-sm"
          variant="quiet"
          aria-label="Reload this project"
          title="Reload this project"
          onClick={() => send({ _tag: 'Reloaded' })}
        >
          <RefreshCwIcon className="size-3.5" />
        </Button>
      </Toolbar>
      <MonoverseView instance={children.tool} />
    </>
  ),
);
