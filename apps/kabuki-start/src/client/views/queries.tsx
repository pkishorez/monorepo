import type { ReactNode } from 'react';
import { View } from '@kestack/kabuki/react';
import type { ViewProps } from '@kestack/kabuki/react/types';
import { Badge } from '@kestack/web-platform/ui-deprecated/components/badge';
import { Button } from '@kestack/web-platform/ui-deprecated/components/button';
import { Spinner } from '@kestack/web-platform/ui-deprecated/components/spinner';
import { Switch } from '@kestack/web-platform/ui-deprecated/components/switch';
import { CircleXIcon, MinusIcon, PlusIcon, RotateCwIcon } from 'lucide-react';
import { CITIES, Pages } from '../../shared/pages/index.ts';
import { PageIntro, clock } from '../components/index.ts';

/*
 * The weather of the city picked, as the Query cache gives it: its
 * `data.weather` entry's status (initial, changing, ready) and the
 * QueryResult inside (Pending, Success, Failure), the Success's freshness
 * and whether it is loading again behind it. Below, a report of a
 * temperature: a Mutation the page runs from a Command, its Save button
 * spinning while the page's State is Saving, and a switch that makes the
 * service refuse the next one, to see the change taken back.
 */

type Self = ViewProps<typeof Pages.QueriesLive>;
type Weather = Self['data']['weather'];

function Label({ children }: { readonly children: ReactNode }) {
  return (
    <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
      {children}
    </h3>
  );
}

/** The entry's status and its result's tag, as two badges. */
function Status({ weather }: { readonly weather: Weather }) {
  return (
    <div className="flex items-center gap-2">
      <Badge variant="outline" className="font-mono">
        {weather.status}
      </Badge>
      <Badge variant="secondary" className="font-mono">
        {weather.value._tag}
      </Badge>
    </div>
  );
}

/** What the Query cache gives for the city, or what it is waiting for. */
function Reading({
  city,
  weather,
  reload,
}: {
  readonly city: string;
  readonly weather: Weather;
  readonly reload: () => void;
}) {
  const result = weather.value;
  const changing = weather.status === 'changing';
  if (result._tag === 'Pending' || (changing && result._tag === 'Failure'))
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <Spinner /> Asking the Forecasts service about {city}…
      </p>
    );
  if (result._tag === 'Failure')
    return (
      <div role="alert" className="space-y-3">
        <p className="flex items-center gap-2 text-sm font-medium text-destructive">
          <CircleXIcon className="size-4" />{' '}
          {result.error._tag === 'QueryDefect'
            ? `The Forecasts service broke: ${result.error.message}`
            : result.error.reason}
        </p>
        <p className="text-sm text-muted-foreground">
          {result.failures} {result.failures === 1 ? 'try' : 'tries'} in a row
          failed.
          {result.fetching && ' Trying again…'}
        </p>
        <Button variant="outline" size="sm" onClick={reload}>
          <RotateCwIcon /> Try again
        </Button>
      </div>
    );
  return (
    <div className="space-y-4">
      <div
        aria-busy={changing || result.fetching ? true : undefined}
        className={`flex items-baseline gap-4 transition-opacity duration-150 ease-out motion-reduce:transition-none ${changing ? 'opacity-50' : ''}`}
      >
        <p className="text-5xl font-semibold tracking-tight tabular-nums">
          {result.value.temp}°
        </p>
        <div>
          <p className="font-medium">{result.value.city}</p>
          <p className="text-sm text-muted-foreground">{result.value.sky}</p>
        </div>
      </div>
      <p className="flex min-h-5 items-center gap-2 text-sm text-muted-foreground">
        {changing ? (
          <>
            <Spinner className="size-3" /> Loading {city}; {result.value.city}{' '}
            stays until it arrives
          </>
        ) : result.fetching ? (
          <>
            <Spinner className="size-3" /> Loading again behind it
          </>
        ) : (
          <>
            Arrived at{' '}
            <span className="font-mono text-[13px] tabular-nums">
              {clock(result.at)}
            </span>
            · {result.stale ? 'stale: read again, it loads behind' : 'fresh'}
          </>
        )}
      </p>
    </div>
  );
}

/** The report of a temperature: a draft, Save, and the switch that makes it fail. */
function Report({
  model,
  state,
  send,
}: {
  readonly model: Self['model'];
  readonly state: Self['state'];
  readonly send: Self['send'];
}) {
  const saving = state._tag === 'Saving';
  return (
    <section
      aria-label="Report a temperature"
      className="space-y-4 rounded-xl border border-border bg-card p-5"
    >
      <div className="space-y-1">
        <Label>Report a temperature</Label>
        <p className="text-sm text-muted-foreground">
          A Mutation: the new temperature shows at once, everywhere {model.city}{' '}
          is read; once the service accepts it, its weather loads again.
        </p>
      </div>
      <div className="flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="One degree colder"
            disabled={saving}
            onClick={() => send({ _tag: 'Adjusted', by: -1 })}
          >
            <MinusIcon />
          </Button>
          <span className="w-14 text-center font-mono text-sm tabular-nums">
            {model.draft === null ? '—' : `${model.draft}°`}
          </span>
          <Button
            variant="outline"
            size="icon-sm"
            aria-label="One degree warmer"
            disabled={saving}
            onClick={() => send({ _tag: 'Adjusted', by: 1 })}
          >
            <PlusIcon />
          </Button>
        </div>
        <Button
          size="sm"
          disabled={saving || model.draft === null}
          onClick={() => send({ _tag: 'Reported' })}
        >
          {saving && <Spinner />} Save
        </Button>
        <label className="flex min-h-8 cursor-pointer touch-manipulation items-center gap-2 text-sm text-muted-foreground select-none pointer-coarse:min-h-11">
          <Switch
            size="sm"
            checked={model.refuseNext}
            disabled={saving}
            onCheckedChange={(refuse) =>
              send({ _tag: 'RefusalToggled', refuse })
            }
          />
          Refuse the next save
        </label>
      </div>
      {model.refused !== null && (
        <p role="status" className="text-sm text-destructive">
          Refused: {model.refused}. The change was taken back.
        </p>
      )}
    </section>
  );
}

export const QueriesView = View.make(
  Pages.QueriesLive,
  ({ root, model, state, data, send }) => (
    <div {...root} className="space-y-6">
      <PageIntro title="Queries">
        A weather service in your browser that takes a second to answer, read
        through the Query cache. Pick a city, come back to one, reload, and
        report a temperature that the service may refuse.
      </PageIntro>
      <div
        role="group"
        aria-label="City"
        className="flex flex-wrap items-center gap-2"
      >
        {CITIES.map((city) => (
          <Button
            key={city}
            variant={city === model.city ? 'secondary' : 'outline'}
            size="sm"
            aria-pressed={city === model.city}
            onClick={() => send({ _tag: 'Picked', city })}
          >
            {city}
          </Button>
        ))}
      </div>
      <section
        aria-label={`Weather in ${model.city}`}
        className="space-y-5 rounded-xl border border-border bg-card p-5"
      >
        <header className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2">
          <div className="space-y-1">
            <Label>GetWeather</Label>
            <p className="font-mono text-[13px]">
              {`{ city: '${model.city}' }`} · fresh for 10 s · tags weather,
              weather:{model.city}
            </p>
          </div>
          <Status weather={data.weather} />
        </header>
        <Reading
          city={model.city}
          weather={data.weather}
          reload={() => send({ _tag: 'Reloaded' })}
        />
        <div className="flex flex-wrap gap-2 border-t border-border pt-4">
          <Button
            variant="outline"
            size="sm"
            onClick={() => send({ _tag: 'Reloaded' })}
          >
            <RotateCwIcon /> Reload {model.city}
          </Button>
          <Button
            variant="outline"
            size="sm"
            onClick={() => send({ _tag: 'ReloadedAll' })}
          >
            <RotateCwIcon /> Reload every city
          </Button>
        </div>
      </section>
      <Report model={model} state={state} send={send} />
    </div>
  ),
);
