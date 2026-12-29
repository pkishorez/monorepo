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
  failure,
  isReading,
  onReload,
  onConnect,
}: {
  readonly isLoading: boolean;
  readonly failure: string | null;
  readonly isReading: boolean;
  readonly onReload: () => void;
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
      {failure !== null && (
        <Empty className="pt-16">
          <EmptyIcon>
            <MessageCircleIcon />
          </EmptyIcon>
          <EmptyTitle>Couldn’t find your Computers</EmptyTitle>
          <EmptyDescription role="alert">{failure}.</EmptyDescription>
          <EmptyActions>
            <Button variant="secondary" disabled={isReading} onClick={onReload}>
              Try again
            </Button>
          </EmptyActions>
        </Empty>
      )}
      {!isLoading && failure === null && (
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
