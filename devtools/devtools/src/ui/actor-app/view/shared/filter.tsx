import { SearchIcon } from 'lucide-react';
import type { KeyboardEvent } from 'react';
import {
  Input,
  InputClear,
  InputGroup,
} from '@kestack/web-platform/ui/components/input';
import { paletteKeyOf } from './palette.js';

export interface Palette {
  readonly list: string;
  readonly active: string | undefined;
  readonly onMove: (by: 1 | -1) => void;
  readonly onChoose: () => void;
  readonly onBack: () => void;
  readonly onOpen?: () => void;
}

export function Filter({
  label,
  value,
  onChange,
  palette,
}: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
  readonly palette: Palette;
}) {
  return (
    <InputGroup className="min-w-0 shrink-0">
      <SearchIcon aria-hidden />
      <Input
        type="search"
        role="combobox"
        aria-label={label}
        aria-expanded
        aria-autocomplete="list"
        aria-controls={palette.list}
        aria-activedescendant={palette.active}
        placeholder={label}
        value={value}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        enterKeyHint="go"
        onValueChange={(next: string) => onChange(next)}
        onKeyDown={(event: KeyboardEvent<HTMLInputElement>) => {
          if (event.nativeEvent.isComposing) return;
          const pressed = paletteKeyOf(event, value === '');
          if (pressed === null) return;
          if (pressed === 'open' && palette.onOpen === undefined) return;
          event.preventDefault();
          if (pressed === 'down') palette.onMove(1);
          if (pressed === 'up') palette.onMove(-1);
          if (pressed === 'choose') palette.onChoose();
          if (pressed === 'open') palette.onOpen?.();
          if (pressed === 'back') palette.onBack();
        }}
      />
      <InputClear aria-label="Clear the filter" />
    </InputGroup>
  );
}
