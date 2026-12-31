import type { Schema } from 'effect';
import type { ComponentType } from 'react';
import type {
  AppContract,
  AppParts,
  Collection,
  Mutation,
} from '../app-contract/index.ts';

type Named<Parts extends AppParts, Part> = {
  [Name in keyof Parts & string]: Parts[Name] extends Part ? Name : never;
}[keyof Parts & string];

type RowOf<Part> = Part extends Collection<infer E> ? E['Type'] : never;

type InputOf<Part> =
  Part extends Mutation<infer I, any>
    ? Schema.Struct<I>['~type.make.in']
    : never;

/** What a card is given: the rows it shows, and the way to change them. */
export interface CardProps<Parts extends AppParts, Row> {
  readonly rows: ReadonlyArray<Row>;
  /**
   * Does one of the contract's mutations that an AI may do too.
   *
   * The rows it names change at once, and back when the App refuses.
   */
  readonly change: <Name extends Named<Parts, Mutation<any, any>>>(
    mutation: Name,
    input: InputOf<Parts[Name]>,
  ) => void;
}

export interface AppCardsDefinition<Parts extends AppParts = any> {
  readonly contract: AppContract<Parts>;
  readonly cards: {
    readonly [Name in Named<Parts, Collection>]: ComponentType<
      CardProps<Parts, RowOf<Parts[Name]>>
    >;
  };
}

/** How the rows of an App's collections look in a chat, and what a press there does. */
export const defineAppCards = <Parts extends AppParts>(
  definition: AppCardsDefinition<Parts>,
): AppCardsDefinition<Parts> => definition;
