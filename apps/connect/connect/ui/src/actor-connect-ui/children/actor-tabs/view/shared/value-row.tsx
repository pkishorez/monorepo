import {
  ListChevron,
  ListItem,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';

export function ValueRow({
  name,
  value,
  isOff,
  onPress,
}: {
  readonly name: string;
  readonly value: string;
  readonly isOff: boolean;
  readonly onPress: () => void;
}) {
  return (
    <ListItem>
      <button
        type="button"
        {...ROW_DATA}
        aria-label={`${name}, ${value}`}
        disabled={isOff}
        className={rowClass()}
        onClick={onPress}
      >
        <span className="shrink-0 text-control font-medium">{name}</span>
        <span className="min-w-0 flex-1 truncate text-right text-label text-muted-foreground">
          {value}
        </span>
        {!isOff && <ListChevron />}
      </button>
    </ListItem>
  );
}
