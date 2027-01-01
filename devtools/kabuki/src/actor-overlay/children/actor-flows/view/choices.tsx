import {
  List,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import type { ChoiceGroup, ChoiceRow } from '../shape.ts';
import { Fold } from './lead.tsx';

function Choice({
  choice: { name, about },
  isInFold,
  onPick,
}: {
  readonly choice: ChoiceRow;
  readonly isInFold: boolean;
  readonly onPick: () => void;
}) {
  return (
    <ListItem divider={isInFold ? 'check' : 'text'}>
      <button
        {...ROW_DATA}
        type="button"
        aria-label={name}
        onClick={onPick}
        className={rowClass({ lines: about === null ? 1 : 2 })}
      >
        {isInFold && <span aria-hidden className="w-6 shrink-0" />}
        <ListText>
          <ListTitle>
            <span className="text-pretty whitespace-normal">{name}</span>
          </ListTitle>
          {about !== null && (
            <span className="text-caption text-pretty text-muted-foreground">
              {about}
            </span>
          )}
        </ListText>
      </button>
    </ListItem>
  );
}

export function Choices({
  groups,
  onFold,
  onPick,
}: {
  readonly groups: ReadonlyArray<ChoiceGroup>;
  readonly onFold: (id: string, isOpen: boolean) => void;
  readonly onPick: (id: string) => void;
}) {
  return groups.map(({ id, name, choices, isFolding, isOpen }) => (
    <ListSection key={id} className="mt-0" title={isFolding ? undefined : name}>
      <List card navigable aria-label={name}>
        {isFolding && (
          <ListItem>
            <button
              {...ROW_DATA}
              type="button"
              aria-label={name}
              aria-expanded={isOpen}
              onClick={() => onFold(id, !isOpen)}
              className={rowClass()}
            >
              <Fold isOpen={isOpen} />
              <ListText>
                <ListTitle>{name}</ListTitle>
              </ListText>
              <span className="text-caption text-muted-foreground tabular-nums">
                {choices.length}
              </span>
            </button>
          </ListItem>
        )}
        {isOpen &&
          choices.map((choice) => (
            <Choice
              key={choice.id}
              choice={choice}
              isInFold={isFolding}
              onPick={() => onPick(choice.id)}
            />
          ))}
      </List>
    </ListSection>
  ));
}
