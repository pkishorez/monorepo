import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import { AppIcon } from '../../../view/shared/index.ts';
import type { AgentSeen } from '../../../../../../replica/index.ts';
import type { appsNow } from '../shared/index.ts';
import { AgentMark } from './shared/index.ts';

const MOST_ICONS = 2;

const CHOICE_CLASS =
  'h-12 min-w-11 rounded-full px-2 text-label font-normal text-muted-foreground';

const ICON_CLASS =
  'grid size-5.5 place-items-center rounded-inset bg-foreground/10 text-[0.6875rem] font-semibold text-foreground [&>svg]:size-3.5';

export function Choices({
  isShown,
  agent,
  model,
  modelLabel,
  apps,
  appsLabel,
  onModel,
  onApps,
}: {
  readonly isShown: boolean;
  readonly agent: AgentSeen | null;
  readonly model: string;
  readonly modelLabel: string;
  readonly apps: ReturnType<typeof appsNow>;
  readonly appsLabel: string;
  readonly onModel: () => void;
  readonly onApps: () => void;
}) {
  const used = apps.filter(({ isOn }) => isOn);
  const shown = used.slice(0, used.length > MOST_ICONS ? 1 : MOST_ICONS);
  return (
    <div className="flex min-w-0 shrink items-center">
      <Button
        type="button"
        variant="quiet"
        className={`${CHOICE_CLASS} max-w-36 shrink`}
        aria-label={modelLabel}
        data-opens={isShown ? 'model' : undefined}
        onClick={onModel}
      >
        <span className="flex min-w-0 items-center gap-1.5">
          {agent !== null && (
            <AgentMark kind={agent.kind} name={agent.name} size="tiny" />
          )}
          <span
            className={cn(
              'truncate text-foreground',
              agent !== null && '@max-[20rem]/bar:hidden',
            )}
          >
            {model}
          </span>
        </span>
      </Button>
      {apps.length > 0 && (
        <Button
          type="button"
          variant="quiet"
          className={CHOICE_CLASS}
          aria-label={appsLabel}
          data-opens={isShown ? 'apps' : undefined}
          onClick={onApps}
        >
          {used.length === 0 ? (
            'No Apps'
          ) : (
            <span className="flex gap-1">
              {shown.map(({ id, icon }) => (
                <span key={id} className={ICON_CLASS}>
                  <AppIcon icon={icon} />
                </span>
              ))}
              {used.length > shown.length && (
                <span className={ICON_CLASS}>
                  +{used.length - shown.length}
                </span>
              )}
            </span>
          )}
        </Button>
      )}
    </div>
  );
}
