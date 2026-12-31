import { FolderIcon } from 'lucide-react';
import {
  ListCaption,
  ListGlyph,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { AppGlyph } from '../../../../../../../view/shared/index.ts';
import type { Waiting } from '../shared/index.ts';

export function WaitingRow({
  app: { name, icon, line, verb, adds },
  isOff,
  onAdd,
}: {
  readonly app: Waiting;
  readonly isOff: boolean;
  readonly onAdd: (adds: NonNullable<Waiting['adds']>) => void;
}) {
  return (
    <ListItem divider="glyph">
      <div className={rowClass({ lines: 2, press: false })}>
        <span className="opacity-50">
          {icon === null ? (
            <ListGlyph>
              <FolderIcon aria-hidden />
            </ListGlyph>
          ) : (
            <AppGlyph icon={icon} />
          )}
        </span>
        <ListText>
          <ListTitle>{name}</ListTitle>
          <ListCaption>{line}</ListCaption>
        </ListText>
        {adds !== null && (
          <Button
            size="sm"
            variant="secondary"
            aria-label={`${verb} ${name}`}
            disabled={isOff}
            onClick={() => onAdd(adds)}
          >
            {verb}
          </Button>
        )}
      </div>
    </ListItem>
  );
}
