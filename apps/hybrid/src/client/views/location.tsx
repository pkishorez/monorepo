import { View } from '@kestack/kabuki/react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Switch } from '@kestack/web-platform/ui/components/switch';
import { MapPinIcon } from 'lucide-react';
import { Pages } from '../../shared/pages/index.ts';
import { DOCS } from '../docs/index.ts';
import {
  Card,
  Empty,
  Feature,
  Hint,
  ICONS,
  Section,
} from '../components/index.ts';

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
        subtitle="Where the device is, with your permission."
        icon={ICONS.Location}
        support={model.support}
        doc={DOCS.location}
      >
        <div {...root} className="space-y-6">
          {level === 'permission' && (
            <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-label text-pretty">
                The app asks only when you press, so you know why.
              </p>
              <Button onClick={() => send({ _tag: 'AllowPressed' })}>
                Allow location
              </Button>
            </Card>
          )}
          <Card className="space-y-4">
            <label className="flex items-center justify-between gap-4">
              <span className="space-y-0.5">
                <span className="block text-control font-medium">Precise</span>
                <span className="block text-caption text-muted-foreground">
                  GPS: closer, but slower.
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
          </Card>
          {model.failure !== null && (
            <Hint role="alert" tone="error">
              {model.failure}
            </Hint>
          )}
          <Section title="Position">
            <div aria-live="polite">
              {model.position === null ? (
                <Empty>
                  <MapPinIcon aria-hidden className="mr-2 inline size-4" />
                  {ready ? 'Press Find me.' : 'Shows once location is allowed.'}
                </Empty>
              ) : (
                <Card>
                  <dl className="grid grid-cols-2 gap-x-4 gap-y-3 tabular-nums sm:grid-cols-4">
                    {[
                      ['Latitude', degrees(model.position.latitude)],
                      ['Longitude', degrees(model.position.longitude)],
                      ['Within', `${Math.round(model.position.accuracy)} m`],
                      ['At', time(model.position.timestamp)],
                    ].map(([term, value]) => (
                      <div key={term} className="space-y-0.5">
                        <dt className="text-caption text-muted-foreground">
                          {term}
                        </dt>
                        <dd className="text-control font-medium">{value}</dd>
                      </div>
                    ))}
                  </dl>
                </Card>
              )}
            </div>
          </Section>
          {model.trail.length > 0 && (
            <Section title={model.watching ? 'Following, live' : 'Followed'}>
              <ol className="divide-y divide-border rounded-2xl bg-card text-label shadow-card tabular-nums">
                {model.trail.map((position) => (
                  <li
                    key={position.timestamp}
                    className="flex min-h-row items-center justify-between gap-4 px-4"
                  >
                    <span>
                      {degrees(position.latitude)},{' '}
                      {degrees(position.longitude)}
                    </span>
                    <span className="text-caption text-muted-foreground">
                      ±{Math.round(position.accuracy)} m ·{' '}
                      {time(position.timestamp)}
                    </span>
                  </li>
                ))}
              </ol>
            </Section>
          )}
        </div>
      </Feature>
    );
  },
);
