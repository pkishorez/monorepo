import type { ReactNode } from 'react';
import { MessageSquareIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Page } from '@kestack/web-platform/ui/blocks/app-shell';
import {
  Empty,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import type { BotShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof BotShape> & {
  readonly chat: ReactNode;
  readonly newChat: ReactNode;
};

export function Body({ chat, newChat }: BodyProps) {
  return (
    <>
      {chat ?? (
        <Page title="Bot" scroll={false}>
          <Empty className="flex-1">
            <EmptyIcon>
              <MessageSquareIcon aria-hidden />
            </EmptyIcon>
            <EmptyTitle>Pick a chat</EmptyTitle>
            <EmptyDescription>Or press N to start a new one.</EmptyDescription>
          </Empty>
        </Page>
      )}
      {newChat}
    </>
  );
}
