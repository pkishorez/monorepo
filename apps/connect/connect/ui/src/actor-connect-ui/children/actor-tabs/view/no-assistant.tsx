import { MessageCircleIcon } from 'lucide-react';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyIcon,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';

export function NoAssistant({
  isLoading,
  onConnect,
}: {
  readonly isLoading: boolean;
  readonly onConnect: () => void;
}) {
  return (
    <Page
      header={
        <Header>
          <HeaderTitle>Assistant</HeaderTitle>
        </Header>
      }
    >
      {!isLoading && (
        <Empty className="pt-16">
          <EmptyIcon>
            <MessageCircleIcon />
          </EmptyIcon>
          <EmptyTitle>It works on your own Computer</EmptyTitle>
          <EmptyDescription>
            Connect one, and ask the Assistant for anything there.
          </EmptyDescription>
          <EmptyActions>
            <Button onClick={onConnect}>Go to Computers</Button>
          </EmptyActions>
        </Empty>
      )}
    </Page>
  );
}
