import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Page } from '@kestack/web-platform/ui/blocks/app-shell';
import { heardOf, keysOf, type SettingsShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof SettingsShape> & {
  readonly computers: ReactNode;
};

export function Body(self: BodyProps) {
  const none = heardOf(self) && keysOf(self).length === 0;
  return (
    <Page title="Code settings">
      <p className="pt-4 text-body text-pretty text-muted-foreground">
        Each Computer runs Claude Code, Codex or Antigravity as it finds them
        there. None runs until you enable it.
      </p>
      {none ? (
        <p className="pt-6 text-body text-muted-foreground">
          No Computer runs Code. Add Code to one of your Computers first.
        </p>
      ) : (
        self.computers
      )}
    </Page>
  );
}
