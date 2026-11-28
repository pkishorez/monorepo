import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { isBuiltIn } from '../logic/shared/index.ts';
import type { PluginShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof PluginShape> & {
  readonly ui: ReactNode;
};

export function Body(self: BodyProps) {
  if (self.model.account === null)
    return (
      <p className="text-sm text-muted-foreground">
        Sign in to use {self.model.plugin}.
      </p>
    );
  if (!isBuiltIn(self))
    return (
      <p className="text-sm text-muted-foreground">
        This App has no Plugin {self.model.plugin}.
      </p>
    );
  return <>{self.ui}</>;
}
