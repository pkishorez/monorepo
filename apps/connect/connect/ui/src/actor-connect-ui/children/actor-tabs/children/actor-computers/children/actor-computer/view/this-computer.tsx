import { useState } from 'react';
import {
  List,
  ListCaption,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { cn } from '@kestack/web-platform/ui/foundations';
import { about } from '../../../../../shared/index.ts';
import { RowSaving, SavingRow } from '../../../../../view/shared/index.ts';
import type { DataLeft } from '../shared/index.ts';

interface Question {
  readonly title: string;
  readonly line: string;
  readonly verb: string;
  readonly onAnswer: () => void;
}

export function ThisComputer({
  computer,
  computerId,
  isStopped,
  left,
  onStart,
  onStop,
  onRemove,
  onDelete,
}: {
  readonly computer: string;
  readonly computerId: string;
  readonly isStopped: boolean;
  readonly left: ReadonlyArray<DataLeft>;
  readonly onStart: () => void;
  readonly onStop: () => void;
  readonly onRemove: () => void;
  readonly onDelete: (app: string) => void;
}) {
  const [question, setQuestion] = useState<Question | null>(null);
  const [isAsking, setAsking] = useState(false);
  const ask = (asked: Question) => () => {
    setQuestion(asked);
    setAsking(true);
  };
  return (
    <>
      <ListSection title="This Computer">
        <List card settles navigable aria-label="This Computer">
          {left.map(({ app, name, isDeleting }) => (
            <Action
              key={app}
              saving={{
                about: about.data(computerId, app),
                name: `${name}’s data`,
              }}
              name={
                isDeleting
                  ? `Deleting ${name}’s data…`
                  : `Delete ${name}’s data…`
              }
              line={`${name} was removed. What it kept is still here`}
              isDestructive
              isDisabled={isDeleting}
              onPress={ask({
                title: `Delete ${name}’s data?`,
                line: `Everything ${name} kept on ${computer} goes for good.`,
                verb: 'Delete',
                onAnswer: () => onDelete(app),
              })}
            />
          ))}
          <Action
            key="power"
            saving={{ about: about.computer(computerId), name: computer }}
            name={isStopped ? 'Start this Computer' : 'Stop this Computer'}
            line={
              isStopped
                ? 'Its Apps run again'
                : 'Its Apps rest until you start it'
            }
            onPress={isStopped ? onStart : onStop}
          />
          {isStopped && (
            <Action
              key="remove"
              name="Remove from Connect…"
              isDestructive
              onPress={ask({
                title: `Remove ${computer}?`,
                line: 'It leaves this list. Everything its Apps kept stays on the Computer.',
                verb: 'Remove',
                onAnswer: onRemove,
              })}
            />
          )}
        </List>
      </ListSection>
      <Drawer open={isAsking} onOpenChange={setAsking}>
        {question !== null && (
          <DrawerContent>
            <DrawerTitle>{question.title}</DrawerTitle>
            <DrawerDescription>{question.line}</DrawerDescription>
            <DrawerActions>
              <DrawerClose
                render={<Button variant="destructive" />}
                onClick={question.onAnswer}
              >
                {question.verb}
              </DrawerClose>
            </DrawerActions>
          </DrawerContent>
        )}
      </Drawer>
    </>
  );
}

function Action({
  saving = null,
  name,
  line,
  isDestructive = false,
  isDisabled = false,
  onPress,
}: {
  readonly saving?: { readonly about: string; readonly name: string } | null;
  readonly name: string;
  readonly line?: string;
  readonly isDestructive?: boolean;
  readonly isDisabled?: boolean;
  readonly onPress: () => void;
}) {
  const row = (
    <button
      type="button"
      {...ROW_DATA}
      disabled={isDisabled}
      className={cn(
        rowClass({ lines: line === undefined ? 1 : 2 }),
        'disabled:opacity-50',
      )}
      onClick={onPress}
    >
      <ListText>
        <ListTitle>
          <span className={cn(isDestructive && 'text-destructive')}>
            {name}
          </span>
        </ListTitle>
        {line !== undefined && <ListCaption>{line}</ListCaption>}
      </ListText>
      {saving !== null && <RowSaving about={saving.about} />}
    </button>
  );
  return (
    <ListItem>
      {saving === null ? row : <SavingRow {...saving}>{row}</SavingRow>}
    </ListItem>
  );
}
