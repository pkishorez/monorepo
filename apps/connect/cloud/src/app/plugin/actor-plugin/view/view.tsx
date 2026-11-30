import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { StackBack, StackScreen } from '@kestack/web-platform/ui/blocks/stack';
import { pluginTitle } from '../../../logic/shared/index.ts';
import { RowsSkeleton, SignedOut } from '../../../view/shared/index.ts';
import {
  knownPlugin,
  type PluginShape,
  savedOf,
} from '../logic/shared/index.ts';

export function Body(
  self: ViewPropsOf<typeof PluginShape> & { readonly ui: ReactNode },
) {
  const saved = savedOf(self);
  if (knownPlugin(self) && saved.account !== null) return self.ui;
  return (
    <StackScreen
      start={
        <StackBack onUp={() => self.send({ _tag: 'Upped' })}>Connect</StackBack>
      }
      title={pluginTitle(self.model.plugin)}
    >
      {!saved.heard ? (
        <RowsSkeleton />
      ) : !knownPlugin(self) ? (
        <p className="pt-2 text-body text-muted-foreground">
          This App has no Plugin called {self.model.plugin}.
        </p>
      ) : (
        <SignedOut />
      )}
    </StackScreen>
  );
}
