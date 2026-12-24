import { Equal, Schema } from 'effect';
import { computersSeen, linkTo } from '../../../../../shared/index.ts';
import type { Connections, Known } from '../../../../../shared/index.ts';
import type { Place } from '../../../shared/index.ts';

export const Outcome = Schema.Struct({
  refused: Schema.NullOr(Schema.String),
  later: Schema.Array(Schema.String),
});

export type Outcome = typeof Outcome.Type;

interface Page extends Known {
  readonly model: {
    readonly refused: string | null;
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
      }
    : { refused: null, later: [] };
