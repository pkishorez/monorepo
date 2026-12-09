import { View } from '@kestack/kabuki/react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { BellIcon, XIcon } from 'lucide-react';
import { DELAYS, Pages } from '../../shared/pages/index.ts';
import { DOCS } from '../docs/index.ts';
import { Feature } from '../components/index.ts';

/*
 * Allow, then a note to send now or in a few seconds, and the ones still
 * waiting for their time, each with a way to cancel it.
 */

const WHEN: Record<(typeof DELAYS)[number], string> = {
  0: 'Now',
  10: 'In 10 s',
  60: 'In 1 min',
};

export const NotificationsView = View.make(
  Pages.NotificationsLive,
  ({ root, model, send }) => {
    const level = model.support?.level;
    const later = model.support?.variant === 'Ready';
    const sends = level === 'ready' || level === 'limited';
    return (
      <Feature
        title="Notifications"
        subtitle="A note now, or later with the app closed"
        support={model.support}
        doc={DOCS.notifications}
      >
        <div {...root} className="space-y-6">
          {level === 'permission' && (
            <div className="flex flex-col gap-3 rounded-xl border border-border p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-body text-pretty">
                Asked only when you press, never on the way in.
              </p>
              <Button onClick={() => send({ _tag: 'AllowPressed' })}>
                Allow notifications
              </Button>
            </div>
          )}
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault();
              send({ _tag: 'SendPressed' });
            }}
          >
            <Field>
              <FieldLabel>What it says</FieldLabel>
              <Input
                value={model.title}
                disabled={!sends}
                onChange={(event) =>
                  send({ _tag: 'TitleTyped', title: event.currentTarget.value })
                }
              />
            </Field>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
              <SegmentedControl
                aria-label="When"
                value={String(model.delay)}
                disabled={!later}
                onValueChange={(value) =>
                  send({
                    _tag: 'DelayPicked',
                    delay: Number(value) as (typeof DELAYS)[number],
                  })
                }
              >
                {DELAYS.map((delay) => (
                  <SegmentedControlItem key={delay} value={String(delay)}>
                    {WHEN[delay]}
                  </SegmentedControlItem>
                ))}
              </SegmentedControl>
              <Button
                type="submit"
                disabled={!sends || model.title.trim() === ''}
                className="sm:ml-auto"
              >
                <BellIcon aria-hidden /> Send
              </Button>
            </div>
            {!later && sends && (
              <p className="text-sm text-muted-foreground">
                Later needs the iOS or Android app; here a note shows at once.
              </p>
            )}
          </form>
          {model.failure !== null && (
            <p role="alert" className="text-sm text-destructive">
              {model.failure}
            </p>
          )}
          <section className="space-y-2" aria-live="polite">
            <h2 className="text-sm font-medium text-muted-foreground tabular-nums">
              Waiting · {model.pending.length}
              {model.sent > 0 && ` · ${model.sent} sent`}
            </h2>
            {model.pending.length === 0 ? (
              <p className="flex min-h-row items-center rounded-xl border border-dashed border-border px-4 text-sm text-muted-foreground">
                Nothing waiting. Send one for later, then close the app.
              </p>
            ) : (
              <ul className="divide-y divide-border rounded-xl border border-border">
                {model.pending.map((note) => (
                  <li
                    key={note.id}
                    className="flex min-h-row items-center gap-3 py-1 pl-4 pr-2"
                  >
                    <span className="min-w-0 flex-1 truncate text-control">
                      {note.title}
                    </span>
                    {note.at !== null && (
                      <span className="text-sm text-muted-foreground tabular-nums">
                        {new Date(note.at).toLocaleTimeString()}
                      </span>
                    )}
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Cancel ${note.title}`}
                      onClick={() =>
                        send({ _tag: 'CancelPressed', id: note.id })
                      }
                    >
                      <XIcon aria-hidden />
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </Feature>
    );
  },
);
