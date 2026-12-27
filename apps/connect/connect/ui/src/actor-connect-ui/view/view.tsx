import type { ReactNode } from 'react';
import { MonitorSmartphoneIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { GestureProvider } from '@kestack/use-gesture';
import { PageMessage } from '@kestack/web-platform/ui/blocks/page-message';
import { Button } from '@kestack/web-platform/ui/components/button';
import type { ConnectUiShape } from '../shape.ts';

export function Body({
  root,
  state,
  send,
  tabs,
}: ViewPropsOf<typeof ConnectUiShape> & { readonly tabs: ReactNode }) {
  return (
    <GestureProvider>
      <div
        {...root}
        className="flex h-full flex-col bg-background text-foreground antialiased"
      >
        {state._tag === 'Open' && state.who.problem !== null && (
          <p
            role="alert"
            className="shrink-0 px-4 pt-[max(0.75rem,var(--safe-top))] pb-2 text-label text-pretty text-destructive"
          >
            {state.who.problem}
          </p>
        )}
        {tabs !== null && <div className="min-h-0 flex-1">{tabs}</div>}
        {state._tag === 'Failed' && (
          <main className="m-auto">
            <PageMessage
              icon={<MonitorSmartphoneIcon aria-hidden />}
              title="Connect couldn’t open"
              action={
                <Button onClick={() => send({ _tag: 'TryAsked' })}>
                  Try again
                </Button>
              }
            >
              {state.why}
            </PageMessage>
          </main>
        )}
      </div>
    </GestureProvider>
  );
}
