import { type ReactNode, useId } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { ContainerIcon, CpuIcon, TriangleAlertIcon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerActions,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import {
  Field,
  FieldDescription,
  FieldError,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import { pluginTitle, type Runner } from '../../../logic/shared/index.ts';
import { PluginIcon, usePendingPress } from '../../../view/shared/index.ts';
import { prefersKeyboard } from './keyboard.ts';
import {
  type Adding,
  NAME_MAX,
  type NameProblem,
  computerOf,
  type ComputerShape,
  dockerFor,
  onlineOf,
  savedOf,
  shownProblemOf,
  takenOf,
} from '../logic/shared/index.ts';

type Self = ViewPropsOf<typeof ComputerShape>;

const CARD =
  'flex w-full cursor-pointer items-start gap-3 rounded-xl p-3 ring-1 ring-border ring-inset transition-[background-color,box-shadow] duration-150 ease-out pointer-fine:hover:bg-foreground/3 has-[[data-checked]]:bg-foreground/3 has-[[data-checked]]:ring-2 has-[[data-checked]]:ring-foreground';

const GLYPH =
  'grid size-9 shrink-0 place-items-center rounded-lg bg-muted text-foreground [&_svg]:size-4.5';

export function AddSheet(self: Self) {
  const { model, send } = self;
  const adding = model.adding;
  const press = usePendingPress(adding?.pending ?? false);
  const nameId = useId();
  const computer = computerOf(self)!;
  return (
    <Drawer
      open={adding !== null}
      onOpenChange={(open) => {
        if (!open) send({ _tag: 'AddClosed' });
      }}
    >
      <DrawerContent
        initialFocus={() =>
          prefersKeyboard() ? document.getElementById(nameId) : null
        }
      >
        <DrawerTitle>Add an instance</DrawerTitle>
        <DrawerDescription>
          {onlineOf(self)
            ? `On ${computer.name}. It starts a few seconds after you add it.`
            : `On ${computer.name}. It starts when ${computer.name} is back.`}
        </DrawerDescription>
        {adding && (
          <form
            noValidate
            onSubmit={(event) => {
              event.preventDefault();
              send({ _tag: 'AddSubmitted' });
            }}
            className="@container flex min-h-0 flex-col gap-6 overflow-y-auto overscroll-contain"
          >
            <Plugins self={self} adding={adding} />
            <Name self={self} adding={adding} id={nameId} />
            <Runners self={self} adding={adding} />
            {adding.failed !== null && (
              <p role="alert" className="text-caption text-failed-foreground">
                {failureCopy(adding, computer.name)}
              </p>
            )}
          </form>
        )}
        <DrawerActions>
          <Button onClick={press(() => send({ _tag: 'AddSubmitted' }))}>
            Add instance
          </Button>
        </DrawerActions>
      </DrawerContent>
    </Drawer>
  );
}

function Plugins({
  self,
  adding,
}: {
  readonly self: Self;
  readonly adding: Adding;
}) {
  const plugins = savedOf(self).plugins;
  return (
    <FieldSet>
      <FieldLegend>Plugin</FieldLegend>
      <RadioGroup
        value={adding.plugin}
        onValueChange={(plugin) => {
          if (plugin) self.send({ _tag: 'PluginPicked', plugin });
        }}
        className="gap-2"
      >
        {plugins.map((plugin) => {
          const count = takenOf(self, plugin.name).length;
          return (
            <label key={plugin.name} className={CARD}>
              <span className={GLYPH}>
                <PluginIcon plugin={plugin.name} />
              </span>
              <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex items-baseline gap-2">
                  <span className="text-label">{pluginTitle(plugin.name)}</span>
                  {count > 0 && (
                    <span className="text-caption text-muted-foreground tabular-nums">
                      {count} here
                    </span>
                  )}
                </span>
                <span className="line-clamp-2 text-caption text-muted-foreground">
                  {plugin.about}
                </span>
              </span>
              <Radio value={plugin.name} className="mt-0.5" />
            </label>
          );
        })}
      </RadioGroup>
    </FieldSet>
  );
}

function Name({
  self,
  adding,
  id,
}: {
  readonly self: Self;
  readonly adding: Adding;
  readonly id: string;
}) {
  const problem = shownProblemOf(self, adding);
  const computer = computerOf(self)!;
  return (
    <Field invalid={problem !== null}>
      <FieldLabel htmlFor={id}>Name</FieldLabel>
      <Input
        id={id}
        value={adding.name}
        onValueChange={(name) => self.send({ _tag: 'NameTyped', name })}
        onBlur={() => self.send({ _tag: 'NameLeft' })}
        maxLength={NAME_MAX}
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        autoComplete="off"
        enterKeyHint="done"
      />
      {problem === null ? (
        <FieldDescription>
          Lowercase letters, digits and dashes. A name you deleted before brings
          its data back.
        </FieldDescription>
      ) : (
        <FieldError>
          <ProblemCopy
            problem={problem}
            adding={adding}
            computer={computer.name}
            onFix={(name) => self.send({ _tag: 'NameTyped', name })}
          />
        </FieldError>
      )}
    </Field>
  );
}

function ProblemCopy({
  problem,
  adding,
  computer,
  onFix,
}: {
  readonly problem: NameProblem;
  readonly adding: Adding;
  readonly computer: string;
  readonly onFix: (name: string) => void;
}) {
  switch (problem._tag) {
    case 'Empty':
      return <>Give it a name, like work.</>;
    case 'Shape':
      return (
        <>
          Use lowercase letters, digits and dashes, like{' '}
          <button
            type="button"
            onClick={() => onFix(problem.suggestion)}
            className="relative underline underline-offset-2 after:absolute after:-inset-x-1 after:-inset-y-3 after:content-['']"
          >
            {problem.suggestion}
          </button>
          .
        </>
      );
    case 'Taken':
      return (
        <>
          {pluginTitle(adding.plugin)} already has an Instance called{' '}
          {adding.name} on {computer}.
        </>
      );
  }
}

const RUNNERS: ReadonlyArray<{
  readonly runner: Runner;
  readonly title: string;
  readonly about: string;
  readonly icon: ReactNode;
}> = [
  {
    runner: 'process',
    title: 'Process',
    about: 'Runs with node. Quickest to start.',
    icon: <CpuIcon aria-hidden />,
  },
  {
    runner: 'docker',
    title: 'Docker',
    about: 'A fresh container on every start.',
    icon: <ContainerIcon aria-hidden />,
  },
];

function Runners({
  self,
  adding,
}: {
  readonly self: Self;
  readonly adding: Adding;
}) {
  const computer = computerOf(self)!;
  const docker = dockerFor(self);
  const online = onlineOf(self);
  const warning = useId();
  const warned =
    docker === 'missing' || (adding.runner === 'docker' && !online);
  return (
    <FieldSet>
      <FieldLegend>Runner</FieldLegend>
      <RadioGroup
        value={adding.runner}
        onValueChange={(runner) => {
          if (runner)
            self.send({ _tag: 'RunnerPicked', runner: runner as Runner });
        }}
        className="grid gap-2 @sm:grid-cols-2"
      >
        {RUNNERS.map(({ runner, title, about, icon }) => (
          <label key={runner} className={CARD}>
            <span className="flex min-w-0 flex-1 flex-col gap-0.5">
              <span className="flex items-center gap-2 text-label [&_svg]:size-4 [&_svg]:text-muted-foreground">
                {icon}
                {title}
              </span>
              <span className="text-caption text-muted-foreground">
                {about}
              </span>
            </span>
            <Radio
              value={runner}
              aria-describedby={
                runner === 'docker' && warned ? warning : undefined
              }
              className="mt-0.5"
            />
          </label>
        ))}
      </RadioGroup>
      {docker === 'missing' && (
        <p
          id={warning}
          className="flex gap-1.5 text-caption text-stale-foreground"
        >
          <TriangleAlertIcon aria-hidden className="mt-px size-3.5 shrink-0" />
          Docker isn’t running on {computer.name}. A Docker Instance fails until
          it is.
        </p>
      )}
      {docker !== 'missing' && adding.runner === 'docker' && !online && (
        <p id={warning} className="text-caption text-stale-foreground">
          {computer.name} is offline, so we can’t tell if it has Docker.
        </p>
      )}
    </FieldSet>
  );
}

const failureCopy = (adding: Adding, computer: string) => {
  switch (adding.failed) {
    case 'InstanceExists':
      return `${pluginTitle(adding.plugin)} already has an Instance called ${adding.name} on ${computer}. Pick another name.`;
    case 'InvalidInstanceName':
      return 'Connect Cloud refused that name. Use lowercase letters, digits and dashes.';
    case 'PluginNotFound':
      return `Connect Cloud no longer offers ${pluginTitle(adding.plugin)}.`;
    case 'ConnectionNotFound':
      return `${computer} is no longer one of your Computers.`;
    default:
      return 'Couldn’t reach Connect Cloud, so nothing was added. Try again once you’re online.';
  }
};
