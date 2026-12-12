import { useRef, type ReactNode } from 'react';
import { Router } from '@kestack/kabuki/routing';
import type { LoaderEntry } from '@kestack/kabuki/routing/types';
import { Notice, buttonClass } from '../ui/index.ts';
import { Frame } from './frame.tsx';

export function Unready({
  result,
  layout = 'task',
  children,
}: {
  result:
    | { readonly _tag: 'Pending' }
    | { readonly _tag: 'Failure'; readonly fetching: boolean };
  layout?: 'account' | 'task';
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

export const useWaited = (loader: LoaderEntry<unknown>) => {
  const unready = useRef(false);
  if (loader.value._tag !== 'Success') unready.current = true;
  return unready.current;
};
