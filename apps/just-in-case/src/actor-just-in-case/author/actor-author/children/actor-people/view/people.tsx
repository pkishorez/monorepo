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

export interface Row {
  readonly from: string;
  readonly name: string;
  readonly initials: string;
  readonly seen: string;
  readonly located: boolean;
}

export function PeopleList({
  rows,
  selected,
  onChoose,
}: {
  readonly rows: ReadonlyArray<Row>;
  readonly selected: string | null;
  readonly onChoose: (from: string) => void;
}) {
  return (
    <ListSection title="Sharing with you" className="mt-0">
      <List aria-label="People sharing their location with you" navigable>
        {rows.map(({ from, name, initials, seen, located }) => (
          <ListItem key={from} divider="glyph">
            <button
              type="button"
              {...ROW_DATA}
              aria-current={from === selected || undefined}
              disabled={!located}
              className={rowClass({ lines: 2, press: located })}
              onClick={() => onChoose(from)}
            >
              <span
                aria-hidden
                data-chosen={from === selected || undefined}
                className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-[0.8125rem] leading-none font-medium text-foreground transition-colors duration-150 ease-out data-chosen:bg-foreground data-chosen:text-background"
              >
                {initials}
              </span>
              <ListText>
                <ListTitle>{name}</ListTitle>
                <ListCaption>{seen}</ListCaption>
              </ListText>
            </button>
          </ListItem>
        ))}
      </List>
    </ListSection>
  );
}
