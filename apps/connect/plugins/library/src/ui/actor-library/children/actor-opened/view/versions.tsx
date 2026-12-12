import { ChevronDownIcon, ScissorsIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuRadioGroup,
  MenuRadioItem,
  MenuSeparator,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import type { Version } from '../../../../../actions.ts';
import { isShort } from '../../../logic/shared/index.ts';
import { clock } from '../../../view/shared/index.ts';
import type { Self } from './props.ts';
import type { Player } from './use-player.ts';

const named = (name: string, length: number | null) =>
  length === null ? name : `${name} ${clock(length)}`;

export function Versions({
  self,
  version,
  player,
}: {
  readonly self: Self;
  readonly version: Version;
  readonly player: Player;
}) {
  const { item } = self.props;
  if (item.want !== 'ready' || item.edit?.state !== 'ready') return null;
  const short = named('Short', item.edit.length);
  const full = named('Full', item.duration);
  return (
    <Menu>
      <MenuTrigger
        render={
          <Button
            variant="ghost"
            size="sm"
            flush="end"
            className="shrink-0 tabular-nums"
            aria-label={`Playing: ${version === 'trimmed' ? short : full}`}
          />
        }
      >
        {version === 'trimmed' ? short : full}
        <ChevronDownIcon aria-hidden />
      </MenuTrigger>
      <MenuContent align="end">
        <MenuRadioGroup
          aria-label="Which video plays"
          value={version}
          onValueChange={(next: Version) => player.turn(next)}
        >
          {isShort(item) && (
            <MenuRadioItem value="trimmed">{short}</MenuRadioItem>
          )}
          <MenuRadioItem value="original">{full}</MenuRadioItem>
        </MenuRadioGroup>
        <MenuSeparator />
        <MenuItem onClick={() => self.send({ _tag: 'CutsOpened' })}>
          <ScissorsIcon aria-hidden /> What was cut
        </MenuItem>
      </MenuContent>
    </Menu>
  );
}
