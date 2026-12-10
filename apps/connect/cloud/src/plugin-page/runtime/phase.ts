import type { Reached } from '../../server/rpc/reach/contract/index.ts';
import type { Loaded } from './code.ts';
import type { Reaching } from './reach.ts';
import { computerCount } from './ui-host.ts';

export type PagePhase =
  | { readonly _tag: 'Opening' }
  | { readonly _tag: 'SignedOut'; readonly signIn: () => void }
  | { readonly _tag: 'NotAPage' }
  | { readonly _tag: 'Offline'; readonly retry: () => void }
  | { readonly _tag: 'NoComputer'; readonly title: string }
  | {
      readonly _tag: 'Unreachable';
      readonly title: string;
      readonly computers: ReadonlyArray<string>;
      readonly retry: () => void;
    }
  | {
      readonly _tag: 'Failed';
      readonly title: string;
      readonly why: string;
      readonly retry: () => void;
    }
  | { readonly _tag: 'Ready'; readonly title: string };

export type Loading =
  | { readonly _tag: 'Idle' }
  | { readonly _tag: 'Loading'; readonly hash: string }
  | { readonly _tag: 'Loaded'; readonly loaded: Loaded }
  | {
      readonly _tag: 'Failed';
      readonly hash: string;
      readonly why: string;
      readonly away: boolean;
      readonly crashed: boolean;
    };

export interface PhaseActions {
  readonly signIn: (url: string | null) => void;
  readonly retry: () => void;
}

const computersOf = (reached: Reached) =>
  reached.computers
    .filter((computer) =>
      computer.plugins.some(({ plugin }) => plugin === reached.plugin),
    )
    .map((computer) => computer.name);

export const phaseOf = (
  reaching: Reaching,
  loading: Loading,
  actions: PhaseActions,
): PagePhase => {
  switch (reaching._tag) {
    case 'Checking':
      return { _tag: 'Opening' };
    case 'SignedOut':
      return {
        _tag: 'SignedOut',
        signIn: () => actions.signIn(reaching.signIn),
      };
    case 'NotAPage':
      return { _tag: 'NotAPage' };
    case 'Offline':
      return { _tag: 'Offline', retry: actions.retry };
    case 'Reached': {
      const { reached } = reaching;
      const title = reached.title;
      if (computerCount(reached) === 0) return { _tag: 'NoComputer', title };
      if (
        reached.code === null &&
        !reached.computers.some((computer) => computer.reachable)
      )
        return {
          _tag: 'Unreachable',
          title,
          computers: computersOf(reached),
          retry: actions.retry,
        };
      if (reached.code === null)
        return {
          _tag: 'Failed',
          title,
          why: `${title} has no page to show.`,
          retry: actions.retry,
        };
      switch (loading._tag) {
        case 'Loaded':
          return { _tag: 'Ready', title };
        case 'Failed':
          return loading.away || !reaching.live
            ? {
                _tag: 'Unreachable',
                title,
                computers: computersOf(reached),
                retry: actions.retry,
              }
            : { _tag: 'Failed', title, why: loading.why, retry: actions.retry };
        default:
          return { _tag: 'Opening' };
      }
    }
  }
};
