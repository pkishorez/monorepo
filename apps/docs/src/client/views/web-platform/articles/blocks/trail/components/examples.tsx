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
import { Trail, TrailBack } from '@kestack/web-platform/ui/blocks/trail';
import { useState } from 'react';
import type { ReactNode } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

const SHELVES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  Travel: {
    'The long way north': 'A year on foot, from the coast to the ice.',
    'Slow trains': 'Twelve lines that take their time.',
  },
  Cooking: {
    'One good pan': 'Forty suppers, and one thing to wash.',
    'Bread at home': 'Flour, water, salt, and a free morning.',
  },
  Gardens: {
    'A small green yard': 'What grows in shade, and what only says it does.',
  },
};

function Rows({
  label,
  names,
  shown,
  onOpen,
}: {
  readonly label: string;
  readonly names: ReadonlyArray<string>;
  readonly shown: string | null;
  readonly onOpen: (name: string) => void;
}) {
  return (
    <List aria-label={label}>
      {names.map((name) => (
        <ListItem key={name}>
          <button
            type="button"
            aria-current={name === shown ? 'page' : undefined}
            className={rowClass()}
            onClick={() => onOpen(name)}
          >
            <ListText>
              <ListTitle>{name}</ListTitle>
            </ListText>
            <ListChevron />
          </button>
        </ListItem>
      ))}
    </List>
  );
}

function Screen({
  title,
  back,
  children,
}: {
  readonly title: string;
  readonly back?: string;
  readonly children: ReactNode;
}) {
  return (
    <Page
      header={
        <Header>
          {back !== undefined && <TrailBack label={`Back to ${back}`} />}
          <HeaderTitle>{title}</HeaderTitle>
        </Header>
      }
    >
      {children}
    </Page>
  );
}

export function Library({
  align = 'start',
}: {
  readonly align?: 'start' | 'center';
}) {
  const [shelf, setShelf] = useState<string | null>(null);
  const [book, setBook] = useState<string | null>(null);
  const books = shelf === null ? {} : (SHELVES[shelf] ?? {});
  return (
    <Panel>
      <div className="flex h-96 overflow-hidden rounded-card border border-border">
        <GestureProvider>
          <Trail
            name="Shelves"
            align={align}
            onBack={() => {
              setShelf(null);
              setBook(null);
            }}
            over={
              shelf !== null && (
                <Trail
                  name={shelf}
                  onBack={() => setBook(null)}
                  over={
                    book !== null && (
                      <Trail name={book}>
                        <Screen title={book} back={shelf}>
                          <p className="pt-3 text-body">{books[book]}</p>
                        </Screen>
                      </Trail>
                    )
                  }
                >
                  <Screen title={shelf} back="shelves">
                    <Rows
                      label={shelf}
                      names={Object.keys(books)}
                      shown={book}
                      onOpen={setBook}
                    />
                  </Screen>
                </Trail>
              )
            }
          >
            <Screen title="Shelves">
              <Rows
                label="Shelves"
                names={Object.keys(SHELVES)}
                shown={shelf}
                onOpen={(name) => {
                  setShelf(name);
                  setBook(null);
                }}
              />
            </Screen>
          </Trail>
        </GestureProvider>
      </div>
    </Panel>
  );
}
