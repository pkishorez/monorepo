import { View } from '@kestack/kabuki/react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import { MapPinIcon } from 'lucide-react';
import { Pages } from '../../shared/pages/index.ts';
import { DOCS } from '../docs/index.ts';
import { Feature } from '../components/index.ts';

/*
 * Allow, then read where the device is once or follow it, with how close
 * the fix is and the last few positions a watch reported.
 */

const degrees = (value: number) => value.toFixed(5);
const time = (at: number) => new Date(at).toLocaleTimeString();

export const LocationView = View.make(
  Pages.LocationLive,
  ({ root, model, send }) => {
    const level = model.support?.level;
    const ready = level === 'ready';
    return (
      <Feature
        title="Location"
        subtitle="Where the device is, with your permission"
        support={model.support}
        doc={DOCS.location}
      >
        <div {...root} className="space-y-6">
          {level === 'permission' && (
            <div className="flex flex-col gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-body text-pretty">
                The app asks only when you press, so you know why.
              </p>
              <Button onClick={() => send({ _tag: 'AllowPressed' })}>
                Allow location
              </Button>
            </div>
          )}
          <label className="flex min-h-row items-center justify-between gap-4">
            <span className="space-y-0.5">
              <span className="block text-control font-medium">Precise</span>
              <span className="block text-sm text-muted-foreground">
                GPS: closer, slower, and harder on the battery.
              </span>
            </span>
            <Switch
              checked={model.precise}
              disabled={model.watching}
              onCheckedChange={(precise) =>
                send({ _tag: 'PrecisionPicked', precise })
              }
            />
          </label>
          <div className="flex flex-col gap-2 sm:flex-row">
            <Button
              variant="secondary"
              disabled={!ready || model.watching}
              onClick={() => send({ _tag: 'WatchToggled' })}
              className="sm:flex-1"
            >
              Follow as it moves
            </Button>
            {model.watching ? (
              <Button
                onClick={() => send({ _tag: 'WatchToggled' })}
                className="sm:flex-1"
              >
                Stop following
              </Button>
            ) : (
              <Button
                disabled={!ready || model.locating}
                onClick={() => send({ _tag: 'LocatePressed' })}
                className="sm:flex-1"
              >
                {model.locating ? 'Locating…' : 'Find me'}
              </Button>
            )}
          </div>
          {model.failure !== null && (
            <p role="alert" className="text-sm text-destructive">
              {model.failure}
            </p>
          )}
          <section
            aria-label="Position"
            aria-live="polite"
            className="rounded-xl border border-border p-4"
          >
            {model.position === null ? (
              <p className="flex items-center gap-2 text-sm text-muted-foreground">
                <MapPinIcon aria-hidden className="size-4" />
                {ready
                  ? 'Press Find me, or follow as you move.'
                  : 'A position shows here once location is allowed.'}
              </p>
            ) : (
              <dl className="grid grid-cols-2 gap-x-4 gap-y-3 tabular-nums sm:grid-cols-4">
                {[
                  ['Latitude', degrees(model.position.latitude)],
                  ['Longitude', degrees(model.position.longitude)],
                  ['Within', `${Math.round(model.position.accuracy)} m`],
                  ['At', time(model.position.timestamp)],
                ].map(([term, value]) => (
                  <div key={term} className="space-y-0.5">
                    <dt className="text-xs text-muted-foreground">{term}</dt>
                    <dd className="text-control font-medium">{value}</dd>
                  </div>
                ))}
              </dl>
            )}
          </section>
          {model.trail.length > 0 && (
            <section className="space-y-2">
              <h2 className="text-sm font-medium text-muted-foreground">
                Followed{model.watching ? ', live' : ''}
              </h2>
              <ol className="divide-y divide-border rounded-xl border border-border text-sm tabular-nums">
                {model.trail.map((position) => (
                  <li
                    key={position.timestamp}
                    className="flex min-h-row items-center justify-between gap-4 px-4"
                  >
                    <span>
                      {degrees(position.latitude)},{' '}
                      {degrees(position.longitude)}
                    </span>
                    <span className="text-muted-foreground">
                      ±{Math.round(position.accuracy)} m ·{' '}
                      {time(position.timestamp)}
                    </span>
                  </li>
                ))}
              </ol>
            </section>
          )}
        </div>
      </Feature>
    );
  },
);
