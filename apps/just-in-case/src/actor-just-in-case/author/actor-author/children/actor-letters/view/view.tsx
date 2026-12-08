import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { List, ListSection } from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Empty,
  EmptyActions,
  EmptyDescription,
  EmptyTitle,
} from '@kestack/web-platform/ui/components/empty';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import {
  isLoading,
  lettersOf,
  syncProblemOf,
  type LettersShape,
} from '../logic/shared/index.ts';
import { Editor } from './editor.tsx';
import { Row } from './row.tsx';

type BodyProps = ViewPropsOf<typeof LettersShape>;

function Loading() {
  return (
    <div aria-busy className="flex flex-col gap-4">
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
  const { model, send } = self;
  if (self._tag === 'Writing') {
    const { id, to, body } = self.state;
    return (
      <Editor
        isNew={id === null}
        to={to}
        body={body}
        problem={model.problem}
        onTo={(next) => send({ _tag: 'ToTyped', to: next })}
        onBody={(next) => send({ _tag: 'BodyTyped', body: next })}
        onKeep={() => send({ _tag: 'SaveChosen' })}
        onDiscard={() => send({ _tag: 'DiscardChosen' })}
        onRemove={() => id !== null && send({ _tag: 'RemoveChosen', id })}
      />
    );
  }
  const letters = lettersOf(self);
  const write = () => send({ _tag: 'WriteChosen' });
  const problem = model.problem ?? syncProblemOf(self);
  return (
    <ListSection
      title="Your letters"
      end={
        letters.length > 0 ? (
          <Button size="sm" onClick={write}>
            Write a letter
          </Button>
        ) : undefined
      }
    >
      {isLoading(self) ? (
        <Loading />
      ) : letters.length === 0 ? (
        <Empty>
          <EmptyTitle>No letters yet</EmptyTitle>
          <EmptyDescription>
            Start with one person. A few honest lines are enough.
          </EmptyDescription>
          <EmptyActions>
            <Button onClick={write}>Write your first letter</Button>
          </EmptyActions>
        </Empty>
      ) : (
        <List aria-label="Your letters" navigable>
          {letters.map((letter) => (
            <Row
              key={letter.id}
              letter={letter}
              onOpen={() => send({ _tag: 'LetterChosen', id: letter.id })}
            />
          ))}
        </List>
      )}
      {problem !== null && (
        <p role="alert" className="text-caption text-destructive">
          {problem}
        </p>
      )}
    </ListSection>
  );
}
