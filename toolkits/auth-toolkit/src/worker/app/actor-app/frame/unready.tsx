import { useRef, type ReactNode } from 'react';
import { Router } from '@kestack/kabuki/routing';
import type { LoaderEntry } from '@kestack/kabuki/routing/types';
import { Notice, buttonClass } from '../../ui/index.ts';
import { Frame } from './frame.tsx';

/**
 * A page whose data is not there: loading, as one placeholder in the shape
 * the page will have, or failed with a way to try again. Trying again shows
 * the placeholder until the answer lands.
 */
export function Unready({
  result,
  layout = 'task',
  children,
}: {
  result:
    | { readonly _tag: 'Pending' }
    | { readonly _tag: 'Failure'; readonly fetching: boolean };
  layout?: 'account' | 'task';
  /** The page's placeholder, sized like what it will show. */
  children: ReactNode;
}) {
  return (
    <Frame data={null} layout={layout}>
      {result._tag === 'Failure' && !result.fetching ? (
        <Notice>
          <p>This page didn't load. Check your connection, then try again.</p>
          <Router.Retry
            className={buttonClass('ghost', 'sm', '-ml-3 mt-1 text-danger')}
          >
            Try again
          </Router.Retry>
        </Notice>
      ) : (
        <div aria-busy="true">{children}</div>
      )}
    </Frame>
  );
}

/**
 * Whether the page drew `Unready` before its data: the data then takes the
 * place of a loading screen, and fades in. Called before the page's first
 * return, so it sees every draw.
 */
export const useWaited = (loader: LoaderEntry<unknown>) => {
  const unready = useRef(false);
  if (loader.value._tag !== 'Success') unready.current = true;
  return unready.current;
};
