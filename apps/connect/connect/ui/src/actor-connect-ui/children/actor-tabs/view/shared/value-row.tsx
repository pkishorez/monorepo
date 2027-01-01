import {
  ListChevron,
  ListItem,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';

import { RowSaving, SavingRow } from './saving.tsx';

export function ValueRow({
  name,
  value,
  isOff,
  saving = null,
  onPress,
}: {
  readonly name: string;
  readonly value: string;
  readonly isOff: boolean;
  readonly saving?: { readonly about: string; readonly name: string } | null;
  readonly onPress: () => void;
}) {
  const row = (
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
      {saving !== null && <RowSaving about={saving.about} />}
      {!isOff && <ListChevron />}
    </button>
  );
  return (
    <ListItem>
      {saving === null ? row : <SavingRow {...saving}>{row}</SavingRow>}
    </ListItem>
  );
}
