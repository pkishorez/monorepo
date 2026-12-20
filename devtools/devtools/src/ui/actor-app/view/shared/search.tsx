import { SearchIcon } from 'lucide-react';
import {
  Input,
  InputClear,
  InputGroup,
} from '@kestack/web-platform/ui/components/input';

export function Search({
  label,
  value,
  onChange,
}: {
  readonly label: string;
  readonly value: string;
  readonly onChange: (value: string) => void;
}) {
  return (
    <InputGroup className="min-w-0 flex-1">
      <SearchIcon aria-hidden />
      <Input
        type="search"
        aria-label={label}
        placeholder={label}
        value={value}
        autoComplete="off"
        autoCapitalize="off"
        spellCheck={false}
        onValueChange={(next: string) => onChange(next)}
      />
      <InputClear aria-label="Clear the filter" />
    </InputGroup>
  );
}
