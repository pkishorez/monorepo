import { Equal, Schema } from 'effect';
import { NewLocalApp } from '../../../../../../replica/index.ts';
import {
  computersSeen,
  linkTo,
  localAppsSeen,
} from '../../../../../shared/index.ts';
import type { Connections, Known } from '../../../../../shared/index.ts';
import { allApps } from '../../../shared/index.ts';
import type { Place } from '../../../shared/index.ts';

export const RemovedApp = Schema.Struct({
  computerId: Schema.String,
  id: Schema.String,
  name: Schema.String,
  local: Schema.NullOr(NewLocalApp),
});

export const removedApp = (known: Known, id: string) => {
  const local = localAppsSeen(known).find((app) => app.id === id);
  if (local === undefined)
    return {
      name: allApps(known).find((app) => app.id === id)?.name ?? id,
      local: null,
    };
  const { name, icon, description, folder } = local;
  return {
    name,
    local: { folder, app: { id: local.package, name, icon, description } },
  };
};

export const Outcome = Schema.Struct({
  refused: Schema.NullOr(Schema.String),
  later: Schema.Array(Schema.String),
  removed: Schema.NullOr(RemovedApp),
});

export type Outcome = typeof Outcome.Type;

interface Page extends Known {
  readonly model: {
    readonly refused: string | null;
    readonly removed: typeof RemovedApp.Type | null;
    readonly changed: ReadonlyArray<string>;
    readonly saidAt: Place;
  };
  readonly props: { readonly connections: Connections; readonly at: Place };
}

const unreachedComputers = (page: Page, computerIds: ReadonlyArray<string>) =>
  computersSeen(page).filter(
    (computer) =>
      computerIds.includes(computer.computerId) &&
      linkTo(page.props.connections, computer) === 'Unreached',
  );

export const unreached = (page: Page, computerIds: ReadonlyArray<string>) =>
  unreachedComputers(page, computerIds).map(({ computerId }) => computerId);

export const pageOutcome = (page: Page): Outcome =>
  Equal.equals(page.model.saidAt, page.props.at)
    ? {
        refused: page.model.refused,
        later: unreachedComputers(page, page.model.changed).map(
          ({ name }) => name,
        ),
        removed: page.model.removed,
      }
    : { refused: null, later: [], removed: null };
