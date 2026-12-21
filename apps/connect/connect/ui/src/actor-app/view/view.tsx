import type { ReactNode } from 'react';
import { GestureProvider } from '@kestack/use-gesture';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import type { AppShape } from '../shape.ts';

const COLUMN_CLASS =
  'mx-auto flex min-h-full w-full max-w-3xl flex-col gap-5 px-[max(1rem,env(safe-area-inset-left))] pt-[calc(1.5rem+env(safe-area-inset-top))] pb-[max(1.5rem,env(safe-area-inset-bottom))]';

export function Body({
  root,
  state,
  send,
  apps,
  computers,
}: ViewPropsOf<typeof AppShape> & {
  readonly apps: ReactNode;
  readonly computers: ReactNode;
}) {
  return (
    <GestureProvider>
      <main {...root} className={COLUMN_CLASS}>
        <h1 className="text-screen">Connect</h1>
        {state._tag === 'SignedIn' && (
          <Tabs defaultValue="apps" className="gap-0">
            <TabsList aria-label="Connect">
              <TabsTab value="apps">Apps</TabsTab>
              <TabsTab value="computers">Computers</TabsTab>
            </TabsList>
            <TabsPanels>
              <TabsPanel value="apps">{apps}</TabsPanel>
              <TabsPanel value="computers">{computers}</TabsPanel>
            </TabsPanels>
          </Tabs>
        )}
        {(state._tag === 'SignedOut' || state._tag === 'SigningIn') && (
          <Empty>
            <EmptyTitle>Sign in to see your Computers</EmptyTitle>
            <EmptyDescription>
              {(state._tag === 'SignedOut' ? state.why : null) ??
                'Use the account you signed in with on each Computer.'}
            </EmptyDescription>
            <EmptyActions>
              <Button
                disabled={state._tag === 'SigningIn'}
                onClick={() => send({ _tag: 'SignInAsked' })}
              >
                Sign in
              </Button>
            </EmptyActions>
          </Empty>
        )}
      </main>
    </GestureProvider>
  );
}
