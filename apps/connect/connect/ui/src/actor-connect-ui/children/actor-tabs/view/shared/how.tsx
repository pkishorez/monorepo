import type { ReactNode } from 'react';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { Slider } from '@kestack/web-platform/ui/components/slider';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import type { AgentSeen, ChatSettings } from '../../../../../replica/index.ts';
import { AUTOMATIC, EFFORTS, effortsOf, speedsOf } from '../../shared/index.ts';
import { CARD_CLASS, CARD_ROW_CLASS } from './card.ts';

const STANDARD = 'Standard';

interface Setting {
  readonly agent: AgentSeen;
  readonly settings: ChatSettings;
  readonly onSettings: (settings: ChatSettings) => void;
}

export function How({
  isOff = false,
  ...setting
}: Setting & { readonly isOff?: boolean }) {
  const { agent, settings } = setting;
  const hasEfforts = effortsOf(agent, settings.model).length > 0;
  const hasSpeeds = speedsOf(agent, settings.model).length > 0;
  if (!hasEfforts && !hasSpeeds) return null;
  return (
    <fieldset disabled={isOff} className={CARD_CLASS}>
      {hasEfforts && <Thinking {...setting} />}
      {hasSpeeds && <Speed {...setting} />}
    </fieldset>
  );
}

function Thinking({ agent, settings, onSettings }: Setting) {
  const efforts = effortsOf(agent, settings.model);
  const steps = [null, ...efforts];
  const nameAt = (at: number) => {
    const step = steps[at] ?? null;
    return step === null ? AUTOMATIC : EFFORTS[step];
  };
  const at = Math.max(0, steps.indexOf(settings.effort));
  return (
    <div className="px-4 pt-3 pb-1">
      <p aria-hidden className="flex justify-between text-control">
        Thinking
        <span className="text-muted-foreground">{nameAt(at)}</span>
      </p>
      <Slider
        aria-label="Thinking"
        hasStops
        value={at}
        max={efforts.length}
        format={nameAt}
        onValueChange={(next) =>
          onSettings({ ...settings, effort: steps[next] ?? null })
        }
      />
    </div>
  );
}

function Speed({ agent, settings, onSettings }: Setting) {
  const speeds = speedsOf(agent, settings.model);
  const [only] = speeds;
  if (only === undefined) return null;
  if (speeds.length > 1)
    return (
      <Row name="Speed">
        <SegmentedControl
          size="sm"
          aria-label="Speed"
          value={settings.speed ?? STANDARD}
          onValueChange={(picked) =>
            onSettings({
              ...settings,
              speed: picked === STANDARD ? null : picked,
            })
          }
        >
          {[{ id: STANDARD, name: STANDARD }, ...speeds].map(({ id, name }) => (
            <SegmentedControlItem key={id} value={id}>
              {name}
            </SegmentedControlItem>
          ))}
        </SegmentedControl>
      </Row>
    );
  return (
    <Row name="Faster" about="uses more of your plan">
      <Switch
        aria-label="Faster"
        checked={settings.speed === only.id}
        onCheckedChange={(isOn) =>
          onSettings({ ...settings, speed: isOn === true ? only.id : null })
        }
      />
    </Row>
  );
}

function Row({
  name,
  about,
  children,
}: {
  readonly name: string;
  readonly about?: string;
  readonly children: ReactNode;
}) {
  return (
    <div className={CARD_ROW_CLASS}>
      <p aria-hidden className="min-w-0 flex-1 truncate">
        {name}
        {about !== undefined && (
          <span className="ml-2 text-label font-normal text-muted-foreground">
            {about}
          </span>
        )}
      </p>
      {children}
    </div>
  );
}
