import { GestureProvider } from '@kestack/use-gesture';
import { Header, HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import {
  List,
  ListChevron,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { Stack, StackBack } from '@kestack/web-platform/ui/blocks/stack';
import { useState } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

const LETTERS = [
  { title: 'From the bank', text: 'Your new card is on its way.' },
  { title: 'From Ada', text: 'The train is at nine. Bring the maps.' },
  { title: 'From the library', text: 'Two books are due on Friday.' },
];

export function Letters() {
  const [opened, setOpened] = useState<(typeof LETTERS)[number] | null>(null);
  return (
    <Panel>
      <div className="flex h-96 overflow-hidden rounded-card border border-border">
        <GestureProvider>
          <Stack
            wide="panel"
            onBack={() => setOpened(null)}
            over={
              opened && (
                <Page
                  header={
                    <Header>
                      <StackBack label="Back to letters" />
                      <HeaderTitle>{opened.title}</HeaderTitle>
                    </Header>
                  }
                >
                  <p className="pt-3 text-body">{opened.text}</p>
                </Page>
              )
            }
          >
            <Page
              header={
                <Header>
                  <HeaderTitle>Letters</HeaderTitle>
                </Header>
              }
            >
              <List aria-label="Letters">
                {LETTERS.map((letter) => (
                  <ListItem key={letter.title}>
                    <button
                      type="button"
                      className={rowClass()}
                      onClick={() => setOpened(letter)}
                    >
                      <ListText>
                        <ListTitle>{letter.title}</ListTitle>
                      </ListText>
                      <ListChevron />
                    </button>
                  </ListItem>
                ))}
              </List>
            </Page>
          </Stack>
        </GestureProvider>
      </div>
    </Panel>
  );
}
