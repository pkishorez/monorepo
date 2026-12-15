import { useRef, type ReactNode } from 'react';
import type { Shown } from '../../../pages/index.ts';
import { Notice, buttonClass } from '../ui/index.ts';
import { Frame } from './frame.tsx';

export type Unsettled =
  | { readonly _tag: 'Pending' }
  | { readonly _tag: 'Failure'; readonly fetching: boolean };

export interface UnreadyProps {
  readonly result: Unsettled;
  readonly retry: () => void;
}

export function Unready({
  result,
  title,
  retry,
  layout = 'task',
  children,
}: {
  result: Unsettled;
  title: string;
  retry: () => void;
  layout?: 'account' | 'task';
  children: ReactNode;
}) {
  return (
    <Frame data={null} title={title} layout={layout}>
      {result._tag === 'Failure' && !result.fetching ? (
        <Notice>
          <p>This page didn't load. Check your connection, then try again.</p>
          <button
            type="button"
            onClick={retry}
            className={buttonClass('ghost', 'sm', '-ml-3 mt-1 text-danger')}
          >
            Try again
          </button>
        </Notice>
      ) : (
        <div aria-busy="true">{children}</div>
      )}
    </Frame>
  );
}

export const useWaited = (shown: Shown<unknown>) => {
  const unready = useRef(false);
  if (shown._tag !== 'Success') unready.current = true;
  return unready.current;
};
