import type { ViewPropsOf as SharedViewPropsOf } from '../../../shared/app/index.ts';
import type { Self } from './draw/index.ts';

export type { ChildData, Drawing, Handle } from '../../../shared/app/index.ts';
export type { AppOf, AppProps } from './app.ts';
export type {
  Follow,
  LazyView,
  Place,
  Self,
  ViewOf,
  ViewProps,
} from './draw/index.ts';
export type { KabukiProps } from './kabuki.ts';

/**
 * What a View draws from, typed from the Actor's Shape alone, `typeof
 * FolderViewerShape`: `ViewProps` without its Children and Path, which only
 * the built Actor knows.
 *
 * For a function the View calls for part of its template, handed each Child's
 * View beside it.
 */
export type ViewPropsOf<S> = SharedViewPropsOf<S, Self>;
