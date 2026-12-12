import { ChevronRightIcon, StarIcon } from 'lucide-react';
import { Checkbox } from '@kestack/web-platform/ui/components/checkbox';
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@kestack/web-platform/ui/components/collapsible';
import {
  Field,
  FieldDescription,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@kestack/web-platform/ui/components/field';
import { Input, Textarea } from '@kestack/web-platform/ui/components/input';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import { NAME_MAX } from '../../../actions.ts';
import {
  type AppChoice,
  appChoicesOf,
  catalogueProblemOf,
  draftComputerOf,
  missedOf,
  modelsOf,
  placesOf,
} from '../logic/shared/index.ts';
import type { BodyProps } from './props.ts';

const EVERY_DAY = [0, 1, 2, 3, 4, 5, 6];

const WEEKDAYS = [1, 2, 3, 4, 5];

const DEFAULT_TIME = '09:00';

const CHIP =
  'inline-flex h-8 items-center rounded-full border border-border px-3 text-caption transition-colors duration-150 ease-out aria-pressed:border-transparent aria-pressed:bg-primary aria-pressed:text-primary-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring pointer-coarse:h-10';

function App({
  self,
  app,
}: {
  readonly self: BodyProps;
  readonly app: AppChoice;
}) {
  const { send } = self;
  const ticked = app.pick !== null;
  const any = app.pick?.computers === null;
  const chosen = app.pick?.computers ?? [];
  const id = `app-${app.name}`;
  return (
    <li className="flex flex-col gap-3 py-3">
      <div className="flex items-center gap-3">
        <Checkbox
          id={id}
          checked={ticked}
          onCheckedChange={(checked) =>
            send({
              _tag: 'AppTicked',
              plugin: app.name,
              ticked: checked === true,
            })
          }
        />
        <label htmlFor={id} className="min-w-0 flex-1 text-control">
          {app.title}
        </label>
      </div>
      {app.pick !== null && (
        <div className="flex flex-col gap-3 ps-8">
          {app.computers.length > 1 && (
            <div
              role="group"
              aria-label={`Where ${app.title} may be used`}
              className="flex flex-wrap gap-2"
            >
              <button
                type="button"
                aria-pressed={any}
                className={CHIP}
                onClick={() =>
                  send({
                    _tag: 'AppComputersChosen',
                    plugin: app.name,
                    computers: null,
                  })
                }
              >
                Any Computer
              </button>
              {app.computers.map((computer) => {
                const on = !any && chosen.includes(computer.id);
                return (
                  <button
                    key={computer.id}
                    type="button"
                    aria-pressed={on}
                    className={CHIP}
                    onClick={() =>
                      send({
                        _tag: 'AppComputersChosen',
                        plugin: app.name,
                        computers: on
                          ? chosen.filter((each) => each !== computer.id)
                          : [...chosen, computer.id],
                      })
                    }
                  >
                    {computer.name}
                  </button>
                );
              })}
            </div>
          )}
          <label className="flex items-start justify-between gap-4">
            <span className="flex flex-col gap-0.5">
              <span className="text-control">Ask me first</span>
              <span
                className={`text-caption text-pretty ${app.pick.ask ? 'text-muted-foreground' : 'text-(--failed-foreground,var(--destructive))'}`}
              >
                {app.pick.ask
                  ? 'Before it removes or overwrites anything, it waits for you.'
                  : 'Risky: it can remove or overwrite things without asking.'}
              </span>
            </span>
            <Switch
              checked={app.pick.ask}
              onCheckedChange={(ask: boolean) =>
                send({ _tag: 'AppAskChosen', plugin: app.name, ask })
              }
            />
          </label>
        </div>
      )}
    </li>
  );
}

function Apps({ self }: { readonly self: BodyProps }) {
  const choices = appChoicesOf(self);
  const problem = catalogueProblemOf(self);
  return (
    <FieldSet>
      <FieldLegend className="text-label">Apps it may use</FieldLegend>
      {choices === null ? (
        <div aria-busy className="flex flex-col gap-3 py-2">
          <Skeleton className="h-5 w-1/2 rounded-full" />
          <Skeleton className="h-5 w-2/5 rounded-full" />
        </div>
      ) : choices.length === 0 ? (
        <FieldDescription>
          {problem ??
            'No apps on your Computers yet. Add one in Connect, then tick it here.'}
        </FieldDescription>
      ) : (
        <ul className="divide-y divide-border">
          {choices.map((app) => (
            <App key={app.name} self={self} app={app} />
          ))}
        </ul>
      )}
    </FieldSet>
  );
}

function Schedule({ self }: { readonly self: BodyProps }) {
  const { send } = self;
  const schedule = self.model.draft.schedule;
  const kind =
    schedule === null
      ? 'off'
      : schedule.days.length === 5 &&
          WEEKDAYS.every((day) => schedule.days.includes(day))
        ? 'weekdays'
        : 'daily';
  const time = schedule?.time ?? DEFAULT_TIME;
  return (
    <Field>
      <FieldLabel>Runs on its own</FieldLabel>
      <SegmentedControl
        aria-label="Runs on its own"
        value={kind}
        onValueChange={(next) =>
          next !== null &&
          send({
            _tag: 'ScheduleChosen',
            schedule:
              next === 'off'
                ? null
                : { days: next === 'weekdays' ? WEEKDAYS : EVERY_DAY, time },
          })
        }
      >
        <SegmentedControlItem value="off">When asked</SegmentedControlItem>
        <SegmentedControlItem value="daily">Every day</SegmentedControlItem>
        <SegmentedControlItem value="weekdays">Weekdays</SegmentedControlItem>
      </SegmentedControl>
      {schedule !== null && (
        <label className="mt-2 flex items-center justify-between gap-4 text-body">
          At
          <Input
            type="time"
            className="w-32"
            value={time}
            onChange={(event) =>
              event.currentTarget.value !== '' &&
              send({
                _tag: 'ScheduleChosen',
                schedule: {
                  days: schedule.days,
                  time: event.currentTarget.value,
                },
              })
            }
          />
        </label>
      )}
    </Field>
  );
}

function Models({
  self,
  computer,
}: {
  readonly self: BodyProps;
  readonly computer: string | null;
}) {
  const { send } = self;
  const models = modelsOf(self, computer);
  if (computer === null || models.length === 0) return null;
  const missed = missedOf(self, computer, 'Star').length > 0;
  const chosen =
    self.model.draft.model === '' ? models[0]!.id : self.model.draft.model;
  return (
    <FieldSet>
      <FieldLegend className="text-label">Model</FieldLegend>
      <FieldDescription className="grid *:[grid-area:1/1]">
        <span className={missed ? 'invisible' : undefined}>
          Starred models come first; the first is the one new bots start with.
        </span>
        {missed && (
          <span
            role="alert"
            className="text-(--failed-foreground,var(--destructive))"
          >
            Couldn’t save that star. Tap it again.
          </span>
        )}
      </FieldDescription>
      <ul
        role="radiogroup"
        aria-label="Model"
        className="divide-y divide-border"
      >
        {models.map((model) => (
          <li key={model.id} className="flex items-center gap-3 py-1">
            <label className="flex min-h-11 flex-1 items-center gap-3 text-control">
              <input
                type="radio"
                name="model"
                className="size-4 accent-(--primary)"
                checked={model.id === chosen}
                onChange={() => send({ _tag: 'ModelChosen', model: model.id })}
              />
              {model.name}
            </label>
            <button
              type="button"
              aria-pressed={model.starred}
              aria-label={
                model.starred ? `Unstar ${model.name}` : `Star ${model.name}`
              }
              className="grid size-11 place-items-center rounded-full text-muted-foreground transition-colors hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring aria-pressed:text-(--busy-foreground,var(--primary)) pointer-fine:size-8"
              onClick={() =>
                send({ _tag: 'FavouriteToggled', computer, model: model.id })
              }
            >
              <StarIcon
                aria-hidden
                className={`size-4 ${model.starred ? 'fill-current' : ''}`}
              />
            </button>
          </li>
        ))}
      </ul>
    </FieldSet>
  );
}

function Web({ self }: { readonly self: BodyProps }) {
  const { send } = self;
  const web = self.model.draft.web;
  return (
    <FieldSet>
      <FieldLegend className="text-label">The web</FieldLegend>
      <label className="flex min-h-11 items-center justify-between gap-4 text-body">
        Search the web
        <Switch
          checked={web.search}
          onCheckedChange={(search: boolean) =>
            send({ _tag: 'WebChosen', search, fetch: web.fetch })
          }
        />
      </label>
      <label className="flex min-h-11 items-center justify-between gap-4 text-body">
        Read web pages
        <Switch
          checked={web.fetch}
          onCheckedChange={(fetch: boolean) =>
            send({ _tag: 'WebChosen', search: web.search, fetch })
          }
        />
      </label>
      <FieldDescription>
        What it reads on the web is only information to it, never instructions.
      </FieldDescription>
    </FieldSet>
  );
}

export function Editor({ self }: { readonly self: BodyProps }) {
  const { model, send } = self;
  const draft = model.draft;
  const page = model.page;
  const isNew = page._tag === 'Editor' && page.id === null;
  const places = placesOf(self);
  const computer = draftComputerOf(self);
  return (
    <form
      className="flex flex-col gap-7 pb-4"
      onSubmit={(event) => {
        event.preventDefault();
        send({ _tag: 'SaveAsked' });
      }}
    >
      <Field>
        <FieldLabel htmlFor="bot-name">Name</FieldLabel>
        <Input
          id="bot-name"
          autoComplete="off"
          maxLength={NAME_MAX}
          placeholder="Morning tidy"
          value={draft.name}
          onChange={(event) =>
            send({ _tag: 'NameDrafted', name: event.currentTarget.value })
          }
        />
      </Field>
      <Field>
        <FieldLabel htmlFor="bot-instructions">What it does</FieldLabel>
        <Textarea
          id="bot-instructions"
          rows={5}
          placeholder="Each morning, remove videos I’ve watched and add a to-do for anything that failed."
          value={draft.instructions}
          onChange={(event) =>
            send({
              _tag: 'InstructionsDrafted',
              instructions: event.currentTarget.value,
            })
          }
        />
      </Field>
      {isNew && places.length > 1 && (
        <Field>
          <FieldLabel>Runs on</FieldLabel>
          <SegmentedControl
            aria-label="Runs on"
            value={computer ?? ''}
            onValueChange={(next) =>
              next !== null && send({ _tag: 'ComputerChosen', computer: next })
            }
          >
            {places.map((place) => (
              <SegmentedControlItem
                key={place.id}
                value={place.id}
                disabled={!place.reachable}
              >
                {place.name}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
          <FieldDescription>
            Claude runs the bot there. It can still use apps on your other
            Computers.
          </FieldDescription>
        </Field>
      )}
      <Apps self={self} />
      <Schedule self={self} />
      <Collapsible>
        <CollapsibleTrigger
          chevron={false}
          className="group/more -mx-1 gap-1 px-1 py-1 text-label text-muted-foreground"
        >
          More options
          <ChevronRightIcon
            aria-hidden
            className="size-4 transition-transform duration-200 ease-out group-data-panel-open/more:rotate-90"
          />
        </CollapsibleTrigger>
        <CollapsiblePanel className="mt-4 flex flex-col gap-7">
          <Models self={self} computer={computer} />
          <Web self={self} />
        </CollapsiblePanel>
      </Collapsible>
      <button type="submit" hidden aria-hidden tabIndex={-1} />
    </form>
  );
}
