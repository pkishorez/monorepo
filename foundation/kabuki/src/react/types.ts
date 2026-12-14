import type { Defined, Only } from '../core/index.ts';
import type { Root } from './draw/index.ts';

export type {
  AppProps,
  AppRuntime,
  Attachment,
  Failure,
  ReopenOptions,
} from './app.tsx';
export type { Left, Watcher } from './registry.ts';
export type {
  ChildData,
  Drawing,
  Handle,
  Root,
  ViewOf,
  ViewProps,
} from './draw/index.ts';
export type { KabukiProps } from './kabuki.tsx';

/**
 * What a View draws from, typed from the Actor's Shape alone, `typeof
 * FolderViewerShape`: `ViewProps` without its Children and Path, which only
 * the built Actor knows.
 *
 * For a component the View renders and hands each Child's View to as a prop of
 * its own.
 */
export type ViewPropsOf<S> =
  S extends Defined<
    any,
    any,
    infer Props,
    infer Model,
    infer State,
    infer Msg,
    any,
    any,
    any,
    infer D
  >
    ? {
        [T in State['_tag']]: {
          readonly _tag: T;
          readonly model: Model;
          readonly state: Only<State, T>;
          /** What its parent hands it now. */
          readonly props: Props;
          /** Each data entry, as its status and value. */
          readonly data: D;
          readonly send: (message: Msg) => void;
          /** Spread on the element drawn as its root: `<li {...root}>`. */
          readonly root: Root;
        };
      }[State['_tag']]
    : never;
