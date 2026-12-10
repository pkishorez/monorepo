import { Eye, EyeOff } from 'lucide-react';
import { Button, Switch } from '../../../view/shared/index.ts';
import { FRAME_SIZES } from '../../../logic/shared/index.ts';
import type { StageSize } from '../../../logic/shared/index.ts';

export function StageOptions({
  follow,
  onFollow,
  stageSize,
  pinned,
  hidden,
  playing,
  onStageSize,
  onPin,
  onHide,
}: {
  readonly follow: boolean;
  readonly onFollow: (follow: boolean) => void;
  readonly stageSize: StageSize;
  readonly pinned: boolean;
  readonly hidden: boolean;
  readonly playing: boolean;
  readonly onStageSize: (size: StageSize) => void;
  readonly onPin: (onTop: boolean) => void;
  readonly onHide: (hidden: boolean) => void;
}) {
  return (
    <section className="flex flex-col gap-3 border-t border-line px-4 pt-3.5 pb-4">
      <h2 className="text-[13px] font-semibold text-ink">Stage window</h2>
      <Switch
        wide
        checked={follow}
        onChange={onFollow}
        label="Follow focus"
        hint={
          follow
            ? 'Clicking a watched window shows it'
            : 'Only what you pick here shows'
        }
      />
      <div className="flex flex-col gap-1.5">
        <span className="flex flex-col">
          <span className="text-[13px] font-medium text-ink">Slides size</span>
          <span className="text-[11.5px] text-ink-faint">
            The Stage’s size for the slides
          </span>
        </span>
        <div
          role="radiogroup"
          aria-label="Slides size"
          className="grid grid-cols-3 gap-0.5 rounded-lg bg-sunken p-0.5 shadow-[inset_0_0_0_1px_var(--color-line)]"
        >
          {FRAME_SIZES.map((each) => {
            const chosen =
              each.width === stageSize.width &&
              each.height === stageSize.height;
            return (
              <button
                key={each.label}
                type="button"
                role="radio"
                aria-checked={chosen}
                onClick={() =>
                  onStageSize({ width: each.width, height: each.height })
                }
                className={`tabular rounded-md py-1 text-[11.5px] font-medium transition-colors duration-100 ${chosen ? 'bg-raised text-ink shadow-[inset_0_0_0_1px_var(--color-line-strong)]' : 'text-ink-faint hover:text-ink'}`}
              >
                {each.label}
              </button>
            );
          })}
        </div>
      </div>
      <Switch
        wide
        checked={pinned}
        onChange={onPin}
        label="Always on top"
        hint={
          pinned ? 'Stays above every window' : 'Other windows can cover it'
        }
      />
      {playing && (
        <div className="flex items-center justify-between gap-3">
          <span className="flex flex-col">
            <span className="text-[13px] font-medium text-ink">
              {hidden ? 'Stage is hidden' : 'Stage is showing'}
            </span>
            <span className="text-[11.5px] text-ink-faint">
              {hidden
                ? 'The call gets no new picture'
                : 'Hiding it pauses what the call sees'}
            </span>
          </span>
          <Button
            size="sm"
            icon={
              hidden ? (
                <Eye className="size-3.5" />
              ) : (
                <EyeOff className="size-3.5" />
              )
            }
            onClick={() => onHide(!hidden)}
          >
            {hidden ? 'Show' : 'Hide'}
          </Button>
        </div>
      )}
      <p className="text-[11.5px] leading-snug text-ink-faint">
        Right-click the Stage to switch what it shows. Drag a window anywhere,
        or the slides by their top edge, to move it.
      </p>
    </section>
  );
}
