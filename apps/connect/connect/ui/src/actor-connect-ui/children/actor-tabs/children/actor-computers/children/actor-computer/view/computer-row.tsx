import { LaptopIcon } from 'lucide-react';
import {
  ListCaption,
  ListChevron,
  ListGlyph,
  ListItem,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { StatusDot } from '@kestack/web-platform/ui/blocks/status-dot';
import type { StatusTone } from '@kestack/web-platform/ui/blocks/status-dot';
import {
  AppIcon,
  RowSaving,
  SavingRow,
} from '../../../../../view/shared/index.ts';

const MOST_SHOWN = 3;

export function ComputerRow({
  name,
  about,
  tone,
  line,
  icons,
  isCurrent,
  news,
  onOpen,
}: {
  readonly name: string;
  readonly about: string;
  readonly tone: StatusTone;
  readonly line: string;
  readonly icons: ReadonlyArray<string>;
  readonly isCurrent: boolean;
  readonly news: string | null;
  readonly onOpen: () => void;
}) {
  return (
    <ListItem divider="glyph">
      <SavingRow about={about} name={name}>
        <button
          type="button"
          {...ROW_DATA}
          aria-label={name}
          aria-description={news ?? line}
          aria-current={isCurrent ? 'page' : undefined}
          className={rowClass({ lines: 2 })}
          onClick={onOpen}
        >
          <ListGlyph>
            <LaptopIcon aria-hidden />
          </ListGlyph>
          <ListText>
            <ListTitle>{name}</ListTitle>
            <ListCaption>
              <span className="flex items-center gap-1.5">
                <StatusDot tone={tone} />
                {line}
              </span>
            </ListCaption>
          </ListText>
          <span
            aria-hidden
            className="flex shrink-0 gap-1.5 text-muted-foreground [&_svg]:size-4"
          >
            {icons.slice(0, MOST_SHOWN).map((icon) => (
              <AppIcon key={icon} icon={icon} />
            ))}
          </span>
          {news !== null && <StatusDot tone="waiting" />}
          <RowSaving about={about} />
          <ListChevron />
        </button>
      </SavingRow>
    </ListItem>
  );
}
