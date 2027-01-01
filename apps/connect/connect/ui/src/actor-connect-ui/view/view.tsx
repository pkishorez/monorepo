import type { ReactNode } from 'react';
import { MonitorSmartphoneIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { GestureProvider } from '@kestack/use-gesture';
import { PageMessage } from '@kestack/web-platform/ui/blocks/page-message';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Toaster } from '@kestack/web-platform/ui/components/toast';
import { cn, useReduceMotion } from '@kestack/web-platform/ui/foundations';
import type { ConnectUiShape } from '../shape.ts';
import { Talking } from './shared/index.ts';

const ABOVE_TAB_BAR =
  'max-md:mb-[calc(4.75rem+max(0.75rem,var(--safe-bottom)))]';

const ABOVE_COMPOSER =
  'group-has-data-composing/connect:mb-[calc(18rem+max(0.75rem,var(--safe-bottom)))] md:group-has-data-composing/connect:mb-42';

export function Body({
  root,
  state,
  send,
  tabs,
}: ViewPropsOf<typeof ConnectUiShape> & {
  readonly tabs: ReactNode;
}) {
  return (
    <GestureProvider reducedMotion={useReduceMotion()}>
      <div
        {...root}
        aria-busy={state._tag === 'Opening' || undefined}
        className="group/connect flex h-full flex-col bg-background text-foreground antialiased"
      >
        {tabs !== null && (
          <Talking
            talk={state._tag === 'Open' ? state.talk : null}
            onDrop={() => send({ _tag: 'TalkDropped' })}
          >
            <div className="min-h-0 flex-1">{tabs}</div>
          </Talking>
        )}
        <Toaster className={cn(ABOVE_TAB_BAR, ABOVE_COMPOSER)} />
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
