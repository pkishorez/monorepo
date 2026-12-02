import { useId } from 'react';
import { Label } from '@kestack/web-platform/ui/components/field';
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import {
  EFFORTS,
  type Effort,
  HARNESS_NAMES,
  type HarnessCard,
  type Level,
  LEVEL_ABOUT,
  LEVEL_NAMES,
  levelsOf,
} from '@kestack/connect-plugin-code/api';
import { type Choice, fitChoice } from '../../../logic/shared/index.ts';

const DEFAULT_EFFORT = 'default' as const;
type EffortPick = Effort | typeof DEFAULT_EFFORT;

const EFFORT_NAMES: Readonly<Record<EffortPick, string>> = {
  default: 'Default',
  low: 'Low',
  medium: 'Med',
  high: 'High',
  xhigh: 'XHigh',
  max: 'Max',
};

export type ChoicesProps = {
  readonly cards: ReadonlyArray<HarnessCard>;
  readonly choice: Choice;
  readonly onChoice: (choice: Choice) => void;
  readonly harnessLocked: boolean;
};

const valueOf = (harness: string, model: string) => `${harness} ${model}`;

export function Choices({
  cards,
  choice,
  onChoice,
  harnessLocked,
}: ChoicesProps) {
  const shown = harnessLocked
    ? cards.filter((card) => card.harness === choice.harness)
    : cards;
  const picks = new Map(
    shown.flatMap((card) =>
      card.models.map(
        (model) =>
          [
            valueOf(card.harness, model.id),
            { harness: card.harness, model: model.id },
          ] as const,
      ),
    ),
  );
  const levels = levelsOf(choice.harness);
  const effortId = useId();
  const permissionId = useId();
  return (
    <div className="flex flex-col gap-5">
      <RadioGroup
        aria-label="Model"
        value={valueOf(choice.harness, choice.model)}
        onValueChange={(value) => {
          const pick = value === null ? undefined : picks.get(value);
          if (pick === undefined) return;
          const next = fitChoice({ ...choice, ...pick }, cards);
          if (next !== null) onChoice(next);
        }}
        className="gap-4"
      >
        {shown.map((card) => (
          <div
            key={card.harness}
            role="group"
            aria-label={HARNESS_NAMES[card.harness]}
            className="flex flex-col gap-4 pointer-fine:gap-2"
          >
            <span className="text-caption text-muted-foreground">
              {HARNESS_NAMES[card.harness]}
            </span>
            {card.models.map((model) => (
              <Label key={model.id}>
                <Radio value={valueOf(card.harness, model.id)} />
                {model.name}
              </Label>
            ))}
          </div>
        ))}
      </RadioGroup>
      <div className="flex flex-col gap-2">
        <span id={effortId} className="text-label">
          Effort
        </span>
        <SegmentedControl<EffortPick>
          aria-labelledby={effortId}
          size="sm"
          value={choice.effort ?? DEFAULT_EFFORT}
          onValueChange={(effort) => {
            if (effort === null) return;
            onChoice({
              ...choice,
              effort: effort === DEFAULT_EFFORT ? null : effort,
            });
          }}
        >
          {[DEFAULT_EFFORT, ...EFFORTS[choice.harness]].map((effort) => (
            <SegmentedControlItem key={effort} value={effort}>
              {EFFORT_NAMES[effort]}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </div>
      <div className="flex flex-col gap-2">
        <span id={permissionId} className="text-label">
          Permission
        </span>
        <SegmentedControl<Level>
          aria-labelledby={permissionId}
          size="sm"
          value={choice.permission}
          onValueChange={(permission) => {
            if (permission !== null) onChoice({ ...choice, permission });
          }}
        >
          {levels.map((level) => (
            <SegmentedControlItem key={level} value={level}>
              {LEVEL_NAMES[level]}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
        <span className="text-caption text-pretty text-muted-foreground">
          {LEVEL_ABOUT[choice.permission]}
        </span>
      </div>
    </div>
  );
}
