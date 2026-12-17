import type { ViewPropsOf as SharedViewPropsOf } from '../../../shared/app/index.ts';
import type { Self } from './shared/index.ts';

export type { ChildData, Drawing, Handle } from '../../../shared/app/index.ts';
export type { AppProps } from './app.ts';
export type { Mounted, MountOptions } from './dom/index.ts';
export type { LazyView, ViewOf, ViewProps } from './draw/index.ts';
export type { KabukiProps } from './kabuki.ts';
export type { Drawn, Self } from './shared/index.ts';

/**
 * What a View draws from, typed from the Actor's Shape alone, `typeof
 * FolderViewerShape`: `ViewProps` without its Children and Path, which only
 * the built Actor knows.
 *
 * For a function the View calls and hands each Child's View to as an argument
 * of its own.
 */
export type ViewPropsOf<S> = SharedViewPropsOf<S, Self>;
