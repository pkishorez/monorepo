import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  Header,
  HeaderActions,
  HeaderTitle,
} from '@kestack/web-platform/ui/blocks/header';
import { Page } from '@kestack/web-platform/ui/blocks/page';
import { List, ListSection } from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { PlusIcon } from 'lucide-react';
import {
  isLoading,
  isDraftOpen,
  isOpenNow,
  letterOf,
  lettersOf,
  openingsOf,
  syncProblemOf,
  type LettersShape,
} from '../logic/shared/index.ts';
import { Editor } from './editor.tsx';
import { Row } from './row.tsx';

type BodyProps = ViewPropsOf<typeof LettersShape> & {
  readonly forYou: ReactNode;
  readonly sharedWithMe: boolean;
  readonly reading: boolean;
};

function Loading() {
  return (
    <div aria-busy className="flex flex-col gap-6 pt-3">
      {[0.5, 0.65].map((width) => (
        <div key={width} className="flex flex-col gap-2">
          <Skeleton className="h-4 w-24" />
          <Skeleton className="h-4" style={{ width: `${width * 100}%` }} />
        </div>
      ))}
    </div>
  );
}

export function Body(self: BodyProps) {
  const { model, send, forYou, sharedWithMe, reading } = self;
  if (self._tag === 'Writing') {
    const { id, to, body, opensAt, recipients, recipient, refused } =
      self.state;
    return (
      <Editor
        letter={id === null ? null : letterOf(self, id)}
        to={to}
        body={body}
        opensAt={opensAt}
        open={isDraftOpen(self)}
        shared={self.state.public}
        recipients={recipients}
        recipient={recipient}
        refused={refused}
        openings={openingsOf(self)}
        problem={model.problem}
        onTo={(next) => send({ _tag: 'ToTyped', to: next })}
        onBody={(next) => send({ _tag: 'BodyTyped', body: next })}
        onOpensAt={(next) => send({ _tag: 'OpensAtChosen', opensAt: next })}
        onShared={(next) => send({ _tag: 'PublicChosen', public: next })}
        onRecipient={(next) =>
          send({ _tag: 'RecipientTyped', recipient: next })
        }
        onAddRecipient={(email) => send({ _tag: 'RecipientAdded', email })}
        onRemoveRecipient={(email) => send({ _tag: 'RecipientRemoved', email })}
        onKeep={() => send({ _tag: 'SaveChosen' })}
        onDiscard={() => send({ _tag: 'DiscardChosen' })}
        onRemove={() => id !== null && send({ _tag: 'RemoveChosen', id })}
      />
    );
  }
  if (reading) return forYou;
  const letters = lettersOf(self);
  const write = () => send({ _tag: 'WriteChosen' });
  const problem = model.problem ?? syncProblemOf(self);
  const mine = (
    <List aria-label="Your letters" navigable>
      {letters.map((letter) => (
        <Row
          key={letter.id}
          letter={letter}
          open={isOpenNow(self, letter)}
          onOpen={() => send({ _tag: 'LetterChosen', id: letter.id })}
        />
      ))}
    </List>
  );
  return (
    <Page
      header={
        <Header>
          <HeaderTitle>Letters</HeaderTitle>
          {letters.length > 0 && (
            <HeaderActions className="pr-1 md:pr-2">
              <Button size="sm" onClick={write}>
                <PlusIcon aria-hidden />
                New letter
              </Button>
            </HeaderActions>
          )}
        </Header>
      }
    >
      {forYou}
      {isLoading(self) ? (
        <Loading />
      ) : sharedWithMe ? (
        <ListSection title="Yours">
          {letters.length === 0 ? (
            <div className="flex flex-col items-start gap-3 pt-1">
              <p className="text-body text-muted-foreground">
                You haven’t written any letters yet.
              </p>
              <Button variant="secondary" onClick={write}>
                Write your first letter
              </Button>
            </div>
          ) : (
            mine
          )}
        </ListSection>
      ) : letters.length === 0 ? (
        <Empty className="min-h-[60dvh]">
          <EmptyTitle>No letters yet</EmptyTitle>
          <EmptyDescription>
            Start with one person. A few honest lines are enough.
          </EmptyDescription>
          <EmptyActions>
            <Button onClick={write}>Write your first letter</Button>
          </EmptyActions>
        </Empty>
      ) : (
        mine
      )}
      {problem !== null && (
        <p role="alert" className="pt-4 text-caption text-destructive">
          {problem}
        </p>
      )}
    </Page>
  );
}
