import { useId } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { TriangleAlertIcon } from 'lucide-react';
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
  Label,
} from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import { pluginTitle, type Runner } from '../../../logic/shared/index.ts';
import { usePendingPress } from '../../../view/shared/index.ts';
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
} from '../logic/shared/index.ts';

type Self = ViewPropsOf<typeof ComputerShape>;

const CARD =
  'flex w-full cursor-pointer items-start gap-3 rounded-xl px-3.5 py-3 font-normal ring-1 ring-border ring-inset transition-colors duration-150 has-[[data-checked]]:ring-2 has-[[data-checked]]:ring-foreground';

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
            className="flex min-h-0 flex-col gap-6 overflow-y-auto overscroll-contain"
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
          <Button
            className="w-full"
            onClick={press(() => send({ _tag: 'AddSubmitted' }))}
          >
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
        {plugins.map((plugin) => (
          <Label key={plugin.name} className={CARD}>
            <Radio value={plugin.name} className="mt-0.5" />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-label">{pluginTitle(plugin.name)}</span>
              <span className="text-caption text-muted-foreground">
                {plugin.about}
              </span>
            </span>
          </Label>
        ))}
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
        className="font-mono"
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
      return (
        <>
          Give it a name, like <code className="font-mono">work</code>.
        </>
      );
    case 'Shape':
      return (
        <>
          Use lowercase letters, digits and dashes, like{' '}
          <button
            type="button"
            onClick={() => onFix(problem.suggestion)}
            className="relative font-mono underline underline-offset-2 after:absolute after:-inset-x-1 after:-inset-y-3 after:content-['']"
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
          <code className="font-mono">{adding.name}</code> on {computer}.
        </>
      );
  }
}

const RUNNERS: ReadonlyArray<{
  readonly runner: Runner;
  readonly title: string;
}> = [
  { runner: 'process', title: 'Process' },
  { runner: 'docker', title: 'Docker' },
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
  return (
    <FieldSet>
      <FieldLegend>Runner</FieldLegend>
      <RadioGroup
        value={adding.runner}
        onValueChange={(runner) => {
          if (runner)
            self.send({ _tag: 'RunnerPicked', runner: runner as Runner });
        }}
        className="gap-2"
      >
        {RUNNERS.map(({ runner, title }) => (
          <Label key={runner} className={CARD}>
            <Radio value={runner} className="mt-0.5" />
            <span className="flex min-w-0 flex-col gap-0.5">
              <span className="text-label">{title}</span>
              <span className="text-caption text-muted-foreground">
                {runner === 'process'
                  ? `Runs with node on ${computer.name}. Quickest to start.`
                  : 'A fresh container on every start, with its data folder mounted in.'}
              </span>
              {runner === 'docker' && docker === 'missing' && (
                <span className="mt-1.5 flex gap-1.5 text-caption text-stale-foreground">
                  <TriangleAlertIcon
                    aria-hidden
                    className="mt-px size-3.5 shrink-0"
                  />
                  Docker isn’t running on {computer.name}. This Instance fails
                  until it is.
                </span>
              )}
              {runner === 'docker' && !online && (
                <span className="mt-1.5 text-caption text-stale-foreground">
                  {computer.name} is offline, so we can’t tell if it has Docker.
                </span>
              )}
            </span>
          </Label>
        ))}
      </RadioGroup>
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
