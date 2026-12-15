import { TriangleAlert, WifiOff } from 'lucide-react';
import { useRef, useSyncExternalStore, type ReactNode } from 'react';
import type { Accounts } from '../../../pages/api/index.ts';
import { shownOf } from '../../../pages/index.ts';
import type { Read, Shown, Trouble } from '../../../pages/index.ts';
import { Button, Notice } from '../ui/index.ts';
import { useRoot } from '../root.ts';
import { Frame } from './frame.tsx';
import { TaskHeading } from './heading.tsx';

export type Unsettled = Exclude<Shown<unknown>, { readonly _tag: 'Success' }>;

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
      {result._tag === 'Failure' ? (
        <div className={layout === 'account' ? 'max-w-[448px]' : undefined}>
          <TaskHeading
            mark={
              result.offline ? (
                <WifiOff aria-hidden="true" className="size-5" />
              ) : (
                <TriangleAlert aria-hidden="true" className="size-5" />
              )
            }
            tone="warning"
            title={result.offline ? "You're offline" : "This page didn't load"}
            lead={
              result.offline
                ? 'This page needs a connection to load. It loads by itself once you’re back online.'
                : result.message
            }
          />
          <Button
            tone="secondary"
            size="lg"
            className="mt-8"
            busy={result.retrying && 'Trying again…'}
            onClick={retry}
          >
            Try again
          </Button>
        </div>
      ) : (
        <div aria-busy="true">{children}</div>
      )}
    </Frame>
  );
}

export function Stale({
  trouble,
  retrying,
  retry,
}: {
  trouble: Trouble | null;
  retrying: boolean;
  retry: () => void;
}) {
  if (trouble === null) return null;
  return (
    <Notice tone="warning" className="mb-8 sm:items-center sm:[&>svg]:mt-0">
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <p>
          {trouble.offline
            ? "You're offline. This is what this page showed last."
            : "Couldn't update this page. This is what it showed last."}
        </p>
        <button
          type="button"
          disabled={retrying}
          onClick={retry}
          className="-my-2.5 min-h-11 font-medium underline underline-offset-2 disabled:no-underline disabled:opacity-70"
        >
          {retrying ? 'Trying again…' : 'Try again'}
        </button>
      </div>
    </Notice>
  );
}

export const useShown = <D extends { readonly accounts: Accounts }>(
  read: Read<D>,
): Shown<D> => {
  const { known } = useRoot();
  const held = useRef<D | null>(null);
  const shown = shownOf(read, known, held.current);
  if (shown._tag === 'Success') held.current = shown.value;
  return shown;
};

export const useWaited = (shown: Shown<unknown>) => {
  const unready = useRef(false);
  if (shown._tag !== 'Success') unready.current = true;
  return unready.current;
};

const onlineListeners = (listener: () => void) => {
  window.addEventListener('online', listener);
  window.addEventListener('offline', listener);
  return () => {
    window.removeEventListener('online', listener);
    window.removeEventListener('offline', listener);
  };
};

export const useOnline = (): boolean =>
  useSyncExternalStore(
    onlineListeners,
    () => navigator.onLine,
    () => true,
  );
