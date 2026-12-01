import type { ReactNode } from 'react';
import { SquarePenIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Nested,
  NestedNote,
  useShortcut,
} from '@kestack/web-platform/ui/blocks/app-shell';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  canStart,
  heardOf,
  listedOf,
  type BotShape,
} from '../logic/shared/index.ts';

type NestedBodyProps = ViewPropsOf<typeof BotShape> & {
  readonly chats: ReactNode;
};

export function NestedBody(self: NestedBodyProps) {
  const { send } = self;
  const startable = canStart(self);
  const newChat = () =>
    send({ _tag: 'NewChatOpened', id: crypto.randomUUID() });
  useShortcut('n', newChat, startable);
  const none = heardOf(self) && listedOf(self).length === 0;
  return (
    <Nested
      title="Chats"
      loading={!heardOf(self)}
      end={
        <Button
          variant="ghost"
          size="icon"
          aria-label="New chat"
          aria-keyshortcuts="n"
          title="New chat (N)"
          disabled={!startable}
          onClick={newChat}
        >
          <SquarePenIcon aria-hidden />
        </Button>
      }
    >
      {none && (
        <NestedNote>
          No Computer runs bot. Add bot to one of your Computers, then come back
          to chat with Claude Code there.
        </NestedNote>
      )}
      {self.chats}
    </Nested>
  );
}
