import { useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronDownIcon } from 'lucide-react';
import { Pressable } from '@kestack/web-platform/ui/components/button';
import { RadioGroup } from '@kestack/web-platform/ui/components/radio-group';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { Slider } from '@kestack/web-platform/ui/components/slider';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import { cn } from '@kestack/web-platform/ui/foundations';
import type {
  AgentSeen,
  ChatSettings,
} from '../../../../../../../../replica/index.ts';
import {
  AUTOMATIC,
  EFFORTS,
  effortsOf,
  modelName,
  modelsByAge,
  modelsToChoose,
  speedsOf,
} from '../../../../../shared/index.ts';
import { goneModel, withModel } from '../../../shared/index.ts';
import { CARD_CLASS, OptionRow, ROW_CLASS } from './rows.tsx';

const STANDARD = 'Standard';

const SEARCHES = [
  { value: null, name: 'Auto' },
  { value: true, name: 'On' },
  { value: false, name: 'Off' },
];

interface Setting {
  readonly agent: AgentSeen;
  readonly settings: ChatSettings;
  readonly onSettings: (settings: ChatSettings) => void;
}

export function AgentSetup({
  isChosen,
  isOff,
  ...setting
}: Setting & { readonly isChosen: boolean; readonly isOff: boolean }) {
  const { agent, settings } = setting;
  const gone = isChosen ? goneModel(agent, settings) : null;
  const isPlain =
    effortsOf(agent, settings.model).length === 0 &&
    settings._tag === 'Antigravity';
  return (
    <fieldset disabled={isOff} className="contents">
      {gone !== null && (
        <p role="alert" className="text-label text-pretty text-destructive">
          {gone} Pick another model.
        </p>
      )}
      <Models {...setting} isChosen={isChosen} />
      <How {...setting} />
      {isPlain && (
        <p className="m-auto max-w-64 py-2 text-center text-label font-normal text-balance text-muted-foreground">
          {agent.name} decides the rest by itself.
        </p>
      )}
    </fieldset>
  );
}

function Models({
  agent,
  settings,
  isChosen,
  onSettings,
}: Setting & { readonly isChosen: boolean }) {
  const { model } = settings;
  const { newest, older } = modelsByAge(agent);
  const [hasOlder, setHasOlder] = useState(() =>
    older.some(({ id }) => id === model),
  );
  const options = [
    { value: null, name: AUTOMATIC },
    ...[...newest, ...(hasOlder ? older : [])].map(({ id, name }) => ({
      value: id,
      name,
    })),
  ];
  return (
    <div className={CARD_CLASS}>
      <RadioGroup
        aria-label="Model"
        className="gap-0 pointer-fine:gap-0"
        value={isChosen ? String(model) : ''}
        onValueChange={(picked) => {
          const option = options.find(({ value }) => String(value) === picked);
          if (option !== undefined)
            onSettings(withModel(agent, settings, option.value));
        }}
      >
        {options.map(({ value, name }) => (
          <OptionRow
            key={String(value)}
            value={String(value)}
            label={`${agent.name}, ${name}`}
          >
            <span className="truncate">{name}</span>
            {value === null && (
              <span className="text-label font-normal text-muted-foreground">
                {agent.name} picks
              </span>
            )}
          </OptionRow>
        ))}
      </RadioGroup>
      {!hasOlder && older.length > 0 && (
        <Pressable
          haptic="light"
          className={cn(
            ROW_CLASS,
            'text-muted-foreground before:border-t-(length:--hairline)',
          )}
          onClick={() => setHasOlder(true)}
        >
          <span className="flex-1 text-left">
            {older.length === 1
              ? '1 older model'
              : `${older.length} older models`}
          </span>
          <ChevronDownIcon aria-hidden className="size-4" />
        </Pressable>
      )}
    </div>
  );
}

function How({ agent, settings, onSettings }: Setting) {
  const { model, effort } = settings;
  const efforts = effortsOf(agent, model);
  const steps = [null, ...efforts];
  const nameAt = (at: number) => {
    const step = steps[at] ?? null;
    return step === null ? AUTOMATIC : EFFORTS[step];
  };
  const at = Math.max(0, steps.indexOf(effort));
  const hasSpeeds =
    settings._tag !== 'Antigravity' &&
    (speedsOf(agent, model).length > 0 ||
      modelsToChoose(agent).some(({ speeds }) => speeds.length > 0));
  if (efforts.length === 0 && !hasSpeeds && settings._tag !== 'Codex')
    return null;
  return (
    <div className={CARD_CLASS}>
      {efforts.length > 0 && (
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
      )}
      {settings._tag !== 'Antigravity' && hasSpeeds && (
        <Speed agent={agent} settings={settings} onSettings={onSettings} />
      )}
      {settings._tag === 'Codex' && (
        <Row name="Web search">
          <SegmentedControl
            size="sm"
            aria-label="Web search"
            value={String(settings.webSearch)}
            onValueChange={(picked) => {
              const option = SEARCHES.find(
                ({ value }) => String(value) === picked,
              );
              if (option !== undefined)
                onSettings({ ...settings, webSearch: option.value });
            }}
          >
            {SEARCHES.map(({ value, name }) => (
              <SegmentedControlItem key={name} value={String(value)}>
                {name}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
        </Row>
      )}
    </div>
  );
}

function Speed({
  agent,
  settings,
  onSettings,
}: Omit<Setting, 'settings'> & {
  readonly settings: Exclude<ChatSettings, { readonly _tag: 'Antigravity' }>;
}) {
  const speeds = speedsOf(agent, settings.model);
  const [only] = speeds;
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
    <Row
      name="Faster"
      about={
        only === undefined
          ? `not with ${modelName(agent, settings.model)}`
          : 'uses more of your plan'
      }
      isOff={only === undefined}
    >
      <Switch
        aria-label="Faster"
        disabled={only === undefined}
        checked={only !== undefined && settings.speed === only.id}
        onCheckedChange={(isOn) =>
          onSettings({
            ...settings,
            speed: isOn === true && only !== undefined ? only.id : null,
          })
        }
      />
    </Row>
  );
}

function Row({
  name,
  about,
  isOff = false,
  children,
}: {
  readonly name: string;
  readonly about?: string;
  readonly isOff?: boolean;
  readonly children: ReactNode;
}) {
  return (
    <div className={ROW_CLASS}>
      <p
        aria-hidden
        className={cn('min-w-0 flex-1 truncate', isOff && 'opacity-50')}
      >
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
