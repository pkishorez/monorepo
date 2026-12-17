import type { ViewPropsOf as SharedViewPropsOf } from '../../../shared/app/index.ts';
import type { Own } from './draw/index.ts';

export type { ChildData, Drawing, Handle } from '../../../shared/app/index.ts';
export type { AppProps } from './app.tsx';
export type { LazyView, Root, ViewOf, ViewProps } from './draw/index.ts';
export type { KabukiProps } from './kabuki.tsx';

/**
 * What a View draws from, typed from the Actor's Shape alone, `typeof
 * FolderViewerShape`: `ViewProps` without its Children and Path, which only
 * the built Actor knows.
 *
 * For a component the View renders and hands each Child's View to as a prop of
 * its own.
 */
export type ViewPropsOf<S> = SharedViewPropsOf<S, Own>;
