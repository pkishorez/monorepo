import { View } from '@kestack/kabuki/react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { BellIcon, XIcon } from 'lucide-react';
import { DELAYS, NOTIFICATION_TARGETS, Pages } from '../../pages/index.ts';
import { DOCS } from './shared/docs/index.ts';
import { cn } from '@kestack/web-platform/ui/foundations';
import { CARD, Card, Empty, Feature, Hint, Section } from './shared/index.ts';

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
        subtitle="A note now, or later with the app closed."
        support={model.support}
        doc={DOCS.notifications}
      >
        <div {...root} className="space-y-6">
          {level === 'permission' && (
            <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-label text-pretty">
                Asked only when you press, never on the way in.
              </p>
              <Button onClick={() => send({ _tag: 'AllowPressed' })}>
                Allow notifications
              </Button>
            </Card>
          )}
          <form
            className={cn(CARD, 'space-y-4')}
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
            <Field>
              <FieldLabel>Opens screen when tapped</FieldLabel>
              <div className="flex flex-wrap gap-2">
                {NOTIFICATION_TARGETS.map((target) => {
                  const selected = model.deepLink === target.path;
                  return (
                    <Button
                      key={target.path}
                      type="button"
                      variant={selected ? 'primary' : 'secondary'}
                      disabled={!sends}
                      aria-pressed={selected}
                      onClick={() =>
                        send({ _tag: 'TargetPicked', deepLink: target.path })
                      }
                    >
                      {target.label}
                    </Button>
                  );
                })}
              </div>
              <Hint className="font-mono">{model.deepLink}</Hint>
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
                className="w-full sm:ml-auto sm:w-auto"
              >
                <BellIcon aria-hidden /> Send
              </Button>
            </div>
          </form>
          {model.failure !== null && (
            <Hint role="alert" tone="error">
              {model.failure}
            </Hint>
          )}
          <Section
            title={`Waiting · ${model.pending.length}${model.sent > 0 ? ` · ${model.sent} sent` : ''}`}
          >
            <div aria-live="polite">
              {model.pending.length === 0 ? (
                <Empty>Nothing waiting. Send one for later.</Empty>
              ) : (
                <ul className="divide-y divide-border rounded-2xl bg-card shadow-card">
                  {model.pending.map((note) => (
                    <li
                      key={note.id}
                      className="flex min-h-row items-center gap-3 py-1 pl-4 pr-2"
                    >
                      <span className="min-w-0 flex-1 truncate text-control">
                        {note.title}
                      </span>
                      {note.at !== null && (
                        <span className="text-caption text-muted-foreground tabular-nums">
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
            </div>
          </Section>
        </div>
      </Feature>
    );
  },
);
