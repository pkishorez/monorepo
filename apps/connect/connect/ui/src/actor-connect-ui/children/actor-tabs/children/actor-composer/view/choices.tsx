import { ChevronDownIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { AppIcon } from '../../../view/shared/index.ts';
import type { appsNow } from '../shared/index.ts';

const MOST_ICONS = 3;

const ICON_CLASS =
  'grid size-6.5 place-items-center rounded-control bg-foreground/10 text-[0.6875rem] font-semibold text-foreground [&>svg]:size-3.5';

export function Choices({
  title,
  line,
  apps,
  appsTitle,
  appsLine,
  onModel,
  onApps,
}: {
  readonly title: string;
  readonly line: string;
  readonly apps: ReturnType<typeof appsNow>;
  readonly appsTitle: string;
  readonly appsLine: string;
  readonly onModel: () => void;
  readonly onApps: () => void;
}) {
  const used = apps.filter(({ isOn }) => isOn);
  return (
    <div className="flex h-11 items-center justify-between gap-2 px-1">
      <Button
        type="button"
        variant="quiet"
        className="min-w-0 rounded-full px-3 font-normal"
        aria-label={`${title}: ${line}`}
        onClick={onModel}
      >
        <span className="truncate">{line}</span>
        <ChevronDownIcon aria-hidden />
      </Button>
      {apps.length > 0 && (
        <Button
          type="button"
          variant="quiet"
          className="rounded-full px-3 font-normal"
          aria-label={`${appsTitle}: ${appsLine}`}
          onClick={onApps}
        >
          {used.length === 0 && 'No Apps'}
          <span className="flex gap-1 empty:hidden">
            {used.slice(0, MOST_ICONS).map(({ id, icon }) => (
              <span key={id} className={ICON_CLASS}>
                <AppIcon icon={icon} />
              </span>
            ))}
            {used.length > MOST_ICONS && (
              <span className={ICON_CLASS}>+{used.length - MOST_ICONS}</span>
            )}
          </span>
          {used.length === 1 && appsLine}
          <ChevronDownIcon aria-hidden />
        </Button>
      )}
    </div>
  );
}
