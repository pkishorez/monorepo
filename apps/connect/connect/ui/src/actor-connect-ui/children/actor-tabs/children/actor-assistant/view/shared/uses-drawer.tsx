import { useId, useState } from 'react';
import type { ReactNode } from 'react';
import { CheckIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import type {
  AgentSeen,
  ChatSettings,
} from '../../../../../../../replica/index.ts';
import {
  AUTOMATIC,
  EFFORTS,
  effortsOf,
  modelsByAge,
  speedsOf,
} from '../../../../shared/index.ts';
import type { YourApp } from '../../../../shared/index.ts';
import { goneModel, withModel } from '../../shared/index.ts';

const STANDARD = 'Standard';

const SEARCHES = [
  { value: null, name: AUTOMATIC },
  { value: true, name: 'On' },
  { value: false, name: 'Off' },
];

interface Choosing {
  readonly agent: AgentSeen;
  readonly settings: ChatSettings;
  readonly isOff: boolean;
  readonly onSettings: (settings: ChatSettings) => void;
}

export function UsesDrawer({
  isOpen,
  title,
  line,
  agent,
  settings,
  agents,
  apps,
  without,
  isOff,
  onAgent,
  onSettings,
  onApp,
  onClose,
}: Omit<Choosing, 'agent' | 'settings'> & {
  readonly isOpen: boolean;
  readonly title: string;
  readonly line: string;
  readonly agent: AgentSeen | null;
  readonly settings: ChatSettings | null;
  readonly agents: ReadonlyArray<AgentSeen>;
  readonly apps: ReadonlyArray<YourApp>;
  readonly without: ReadonlyArray<string>;
  readonly onAgent: (agentId: string) => void;
  readonly onApp: (app: string, isOn: boolean) => void;
  readonly onClose: () => void;
}) {
  return (
    <Drawer
      open={isOpen}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DrawerContent>
        <DrawerTitle>{title}</DrawerTitle>
        <DrawerDescription>{line}</DrawerDescription>
        <div className="flex flex-col gap-5 py-2">
          {agent !== null && agents.length > 1 && (
            <OneOf
              title="Agent"
              chosen={agent.agentId}
              options={agents.map(({ agentId, name }) => ({
                value: agentId,
                name,
              }))}
              isOff={isOff}
              onChoose={onAgent}
            />
          )}
          {agent !== null && settings !== null && (
            <Settings
              key={agent.agentId}
              agent={agent}
              settings={settings}
              isOff={isOff}
              onSettings={onSettings}
            />
          )}
          {apps.length > 0 && (
            <Apps apps={apps} without={without} isOff={isOff} onApp={onApp} />
          )}
        </div>
        <DrawerActions>
          <DrawerClose render={<Button variant="secondary" />}>
            Done
          </DrawerClose>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}

function Settings({ agent, settings, isOff, onSettings }: Choosing) {
  const { model, effort } = settings;
  const { newest, older } = modelsByAge(agent);
  const [hasOlder, setHasOlder] = useState(() =>
    older.some(({ id }) => id === model),
  );
  const efforts = effortsOf(agent, model);
  const speeds = speedsOf(agent, model);
  const gone = goneModel(agent, settings);
  const models = [...newest, ...(hasOlder ? older : [])];
  return (
    <>
      {models.length > 0 && (
        <OneOf
          title="Model"
          chosen={model}
          options={[
            { value: null, name: AUTOMATIC },
            ...models.map(({ id, name }) => ({ value: id, name })),
          ]}
          isOff={isOff}
          onChoose={(picked) => onSettings(withModel(agent, settings, picked))}
          more={
            !hasOlder &&
            older.length > 0 && (
              <Button
                variant="ghost"
                className="rounded-full text-muted-foreground"
                onClick={() => setHasOlder(true)}
              >
                {older.length === 1
                  ? '1 older model'
                  : `${older.length} older models`}
              </Button>
            )
          }
          problem={gone === null ? null : `${gone} Pick another model.`}
        />
      )}
      {efforts.length > 0 && (
        <OneOf
          title="Thinking"
          chosen={effort}
          options={[
            { value: null, name: AUTOMATIC },
            ...efforts.map((value) => ({ value, name: EFFORTS[value] })),
          ]}
          isOff={isOff}
          onChoose={(picked) => onSettings({ ...settings, effort: picked })}
        />
      )}
      {settings._tag !== 'Antigravity' && speeds.length > 0 && (
        <OneOf
          title="Speed"
          chosen={settings.speed}
          options={[
            { value: null, name: STANDARD },
            ...speeds.map(({ id, name }) => ({ value: id, name })),
          ]}
          isOff={isOff}
          onChoose={(speed) => onSettings({ ...settings, speed })}
        />
      )}
      {settings._tag === 'Codex' && (
        <OneOf
          title="Web search"
          chosen={settings.webSearch}
          options={SEARCHES}
          isOff={isOff}
          onChoose={(webSearch) => onSettings({ ...settings, webSearch })}
        />
      )}
    </>
  );
}

const CHIPS_CLASS = 'flex flex-row flex-wrap gap-2 pointer-fine:gap-2';

const CHIP_CLASS =
  'relative inline-flex h-11 max-w-full items-center gap-1.5 rounded-full bg-foreground/8 px-4 text-control transition-colors duration-150 ease-out has-data-checked:bg-foreground has-data-checked:text-background has-data-disabled:opacity-50 has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-ring pointer-fine:h-9 pointer-fine:px-3.5';

const OVER_CHIP_CLASS =
  'absolute inset-0 size-full rounded-full opacity-0 data-disabled:opacity-0 pointer-fine:size-full';

function OneOf<T extends string | boolean | null>({
  title,
  chosen,
  options,
  isOff,
  onChoose,
  more,
  problem = null,
}: {
  readonly title: string;
  readonly chosen: T;
  readonly options: ReadonlyArray<{ readonly value: T; readonly name: string }>;
  readonly isOff: boolean;
  readonly onChoose: (value: T) => void;
  readonly more?: ReactNode;
  readonly problem?: string | null;
}) {
  const label = useId();
  return (
    <div className="flex flex-col gap-2">
      <p id={label} className="text-label text-muted-foreground">
        {title}
      </p>
      <RadioGroup
        aria-labelledby={label}
        className={CHIPS_CLASS}
        disabled={isOff}
        value={String(chosen)}
        onValueChange={(picked) => {
          const option = options.find(({ value }) => String(value) === picked);
          if (option !== undefined) onChoose(option.value);
        }}
      >
        {options.map(({ value, name }) => (
          <span key={String(value)} className={CHIP_CLASS}>
            <span aria-hidden className="truncate">
              {name}
            </span>
            <Radio
              value={String(value)}
              aria-label={`${title}, ${name}`}
              className={OVER_CHIP_CLASS}
            />
          </span>
        ))}
        {more}
      </RadioGroup>
      {problem !== null && (
        <p role="alert" className="text-caption text-pretty text-destructive">
          {problem}
        </p>
      )}
    </div>
  );
}

function Apps({
  apps,
  without,
  isOff,
  onApp,
}: {
  readonly apps: ReadonlyArray<YourApp>;
  readonly without: ReadonlyArray<string>;
  readonly isOff: boolean;
  readonly onApp: (app: string, isOn: boolean) => void;
}) {
  const label = useId();
  return (
    <div className="flex flex-col gap-2">
      <p id={label} className="text-label text-muted-foreground">
        Apps it may use
      </p>
      <div role="group" aria-labelledby={label} className={CHIPS_CLASS}>
        {apps.map(({ id, name }) => {
          const isOn = !without.includes(id);
          return (
            <span key={id} className={CHIP_CLASS}>
              {isOn && <CheckIcon aria-hidden className="size-4 shrink-0" />}
              <span aria-hidden className="truncate">
                {name}
              </span>
              <Checkbox
                aria-label={name}
                checked={isOn}
                disabled={isOff}
                className={OVER_CHIP_CLASS}
                onCheckedChange={(checked) => onApp(id, checked === true)}
              />
            </span>
          );
        })}
      </div>
    </div>
  );
}
