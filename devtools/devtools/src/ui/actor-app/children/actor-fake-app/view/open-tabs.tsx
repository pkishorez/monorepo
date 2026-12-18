import { ExternalLinkIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import {
  List,
  ListCaption,
  ListChevron,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { routes } from '../../../../routes.js';
import { appOf, pathIn, tabsOf } from '../logic/shared/index.js';
import type { FakeAppShape } from '../logic/shared/index.js';

export function OpenTabs(self: ViewPropsOf<typeof FakeAppShape>) {
  const { props } = self;
  const tabs = tabsOf(self);
  const open = (
    <Button
      size="sm"
      variant="secondary"
      render={<a href={appOf(self)?.url} target="_blank" rel="noreferrer" />}
    >
      <ExternalLinkIcon aria-hidden /> Open in a new tab
    </Button>
  );
  if (tabs.length === 0) return <div className="mt-2">{open}</div>;
  return (
    <ListSection title="Open tabs" end={open} className="mt-2">
      <List navigable aria-label="Open tabs">
        {tabs.map(({ name, url, leftAt }) => (
          <ListItem key={name}>
            {leftAt === null ? (
              <Router.Link
                {...ROW_DATA}
                to={routes.FakeApp.Tab({ id: props.id, name })}
                className={rowClass({ lines: 2 })}
              >
                <ListText>
                  <ListTitle>{name}</ListTitle>
                  <ListCaption>{pathIn(url)}</ListCaption>
                </ListText>
                <ListChevron />
              </Router.Link>
            ) : (
              <div className={rowClass({ lines: 2, press: false })}>
                <div className="min-w-0 flex-1 opacity-50">
                  <ListText>
                    <ListTitle>{name}</ListTitle>
                    <ListCaption>Not answering</ListCaption>
                  </ListText>
                </div>
              </div>
            )}
          </ListItem>
        ))}
      </List>
    </ListSection>
  );
}
