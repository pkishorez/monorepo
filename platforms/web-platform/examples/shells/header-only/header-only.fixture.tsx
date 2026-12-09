import { ArrowLeftIcon, MoreHorizontalIcon } from 'lucide-react';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { Dock, Page } from '@kestack/web-platform/ui/blocks/page';
import { Button } from '@kestack/web-platform/ui/components/button';

/*
 * A header and nothing else: the shape of a small app, a settings screen,
 * a sign-up or any one focused task.
 *
 * Every size: a header with a back button, the title and a menu, then the
 * content, which alone scrolls, in a column no wider than reads well. The
 * page's one action is a `Dock`: at the foot under the thumb on a phone,
 * in the header from `md`, where a mouse looks for it.
 *
 * To adapt: drop the back button, put more in `HeaderActions`, give the
 * `Page` no dock, or `scroll={false}` for content that scrolls itself.
 */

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
