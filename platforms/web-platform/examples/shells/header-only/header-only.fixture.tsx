import { ArrowLeftIcon, MoreHorizontalIcon } from 'lucide-react';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { Dock, Page } from '@kestack/web-platform/ui/blocks/page';
import { Button } from '@kestack/web-platform/ui/components/button';

export default function HeaderOnly() {
  return (
    <div className="h-dvh">
      <Page
        header={
          <Header>
            <Button variant="ghost" size="icon" aria-label="Back">
              <ArrowLeftIcon aria-hidden />
            </Button>
            <HeaderTitle subtitle="Step 2 of 3">Your details</HeaderTitle>
            <HeaderActions>
              <Button variant="ghost" size="icon" aria-label="More">
                <MoreHorizontalIcon aria-hidden />
              </Button>
            </HeaderActions>
          </Header>
        }
        dock={
          <Dock bar shortcut="n">
            <Button>Continue</Button>
          </Dock>
        }
      >
        <div className="space-y-4 pt-2">
          {Array.from({ length: 8 }, (_, at) => (
            <div key={at} className="space-y-1.5">
              <div className="h-4 w-24 rounded bg-foreground/10" />
              <div className="h-11 rounded-lg border border-border" />
            </div>
          ))}
        </div>
      </Page>
    </div>
  );
}
