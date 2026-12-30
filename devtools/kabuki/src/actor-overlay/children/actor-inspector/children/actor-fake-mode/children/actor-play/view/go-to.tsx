import { CheckIcon, ChevronDownIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';

const INDENT = 14;

export function GoTo({
  places,
  isGoing,
  isBusy,
  onGo,
}: {
  readonly places: ReadonlyArray<{
    readonly id: string;
    readonly name: string;
    readonly depth: number;
    readonly isLast: boolean;
  }>;
  readonly isGoing: boolean;
  readonly isBusy: boolean;
  readonly onGo: (id: string) => void;
}) {
  if (places.length === 0) return null;
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button variant="quiet" size="sm" flush="start" disabled={isBusy} />
        }
      >
        {isGoing ? 'Going…' : 'Go to'}
        <ChevronDownIcon aria-hidden />
      </MenuTrigger>
      <MenuContent>
        {places.map(({ id, name, depth, isLast }) => (
          <MenuItem key={id} onSelect={() => onGo(id)}>
            <span style={{ paddingInlineStart: depth * INDENT }}>{name}</span>
            {isLast && (
              <CheckIcon aria-label="Last gone to" className="ms-auto" />
            )}
          </MenuItem>
        ))}
      </MenuContent>
    </Menu>
  );
}
