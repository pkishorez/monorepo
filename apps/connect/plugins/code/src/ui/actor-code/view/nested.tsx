import type { ReactNode } from 'react';
import { SettingsIcon, SquarePenIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/routing';
import {
  Nested,
  NestedNote,
  useShortcut,
} from '@kestack/web-platform/ui/blocks/app-shell';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  hasInstances,
  heardOf,
  listedOf,
  settingsRoute,
  type CodeShape,
} from '../logic/shared/index.ts';

type NestedBodyProps = ViewPropsOf<typeof CodeShape> & {
  readonly sessions: ReactNode;
};

export function NestedBody(self: NestedBodyProps) {
  const { send } = self;
  const startable = hasInstances(self);
  const newSession = () => send({ _tag: 'NewSessionAsked' });
  useShortcut('n', newSession, startable);
  const none = heardOf(self) && listedOf(self).length === 0;
  return (
    <Nested
      title="Sessions"
      loading={!heardOf(self)}
      end={
        <>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Code settings"
            title="Code settings"
            render={<Router.Link to={settingsRoute} />}
          >
            <SettingsIcon aria-hidden />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            aria-label="New session"
            aria-keyshortcuts="n"
            title="New session (N)"
            disabled={!startable}
            onClick={newSession}
          >
            <SquarePenIcon aria-hidden />
          </Button>
        </>
      }
    >
      {none && (
        <NestedNote>
          No Computer runs Code. Add Code to one of your Computers, then come
          back to start a Session there.
        </NestedNote>
      )}
      {self.sessions}
    </Nested>
  );
}
