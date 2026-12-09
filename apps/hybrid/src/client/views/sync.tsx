import { View } from '@kestack/kabuki/react';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Textarea } from '@kestack/web-platform/ui/components/input';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { RotateCwIcon, SendIcon, Trash2Icon } from 'lucide-react';
import { FAILS, Pages } from '../../shared/pages/index.ts';
import { DOCS } from '../docs/index.ts';
import { cn } from '@kestack/web-platform/ui/foundations';
import {
  CARD,
  Empty,
  Feature,
  Hint,
  ICONS,
  Section,
} from '../components/index.ts';

/*
 * A note and how the API Worker should treat it, then two columns: the
 * outbox on this device, each job with its state and attempts, and what
 * the Worker received, each key with its attempts and deliveries.
 */

const time = (at: number) => new Date(at).toLocaleTimeString();

export const SyncView = View.make(Pages.SyncLive, ({ root, model, send }) => (
  <Feature
    title="Sync"
    subtitle="An outbox that sends when the network allows."
    icon={ICONS.Sync}
    support={model.support}
    doc={DOCS.sync}
  >
    <div {...root} className="space-y-8">
      <form
        aria-label="Send a note"
        className={cn(CARD, 'space-y-4')}
        onSubmit={(event) => {
          event.preventDefault();
          send({ _tag: 'Enqueued' });
        }}
      >
        <Textarea
          aria-label="Note"
          placeholder="A note to send"
          rows={2}
          value={model.note}
          onChange={(event) =>
            send({ _tag: 'NoteTyped', note: event.target.value })
          }
          onKeyDown={(event) => {
            if (event.key === 'Enter' && (event.metaKey || event.ctrlKey)) {
              event.preventDefault();
              send({ _tag: 'Enqueued' });
            }
          }}
        />
        <div className="flex flex-wrap items-center gap-x-2 gap-y-3">
          <span className="text-label text-muted-foreground">Refuse</span>
          <SegmentedControl
            aria-label="Tries refused"
            size="sm"
            value={String(model.fail)}
            onValueChange={(value) =>
              send({
                _tag: 'FailPicked',
                fail: Number(value) as (typeof FAILS)[number],
              })
            }
          >
            {FAILS.map((fail) => (
              <SegmentedControlItem key={fail} value={String(fail)}>
                {fail}
              </SegmentedControlItem>
            ))}
          </SegmentedControl>
          <span className="text-label text-muted-foreground">with</span>
          <SegmentedControl
            aria-label="Refused with"
            size="sm"
            value={String(model.status)}
            onValueChange={(value) =>
              send({
                _tag: 'StatusPicked',
                status: value === '400' ? 400 : 503,
              })
            }
          >
            <SegmentedControlItem value="503">503, retry</SegmentedControlItem>
            <SegmentedControlItem value="400">
              400, give up
            </SegmentedControlItem>
          </SegmentedControl>
          <Button type="submit" className="w-full sm:ml-auto sm:w-auto">
            <SendIcon aria-hidden /> Enqueue
          </Button>
        </div>
        {model.refused !== null && (
          <Hint role="alert" tone="error">
            {model.refused}
          </Hint>
        )}
      </form>
      <div className="grid gap-8 xl:grid-cols-2">
        <Section
          title="Outbox"
          action={
            <Button
              variant="ghost"
              size="xs"
              onClick={() => send({ _tag: 'Flushed' })}
            >
              <RotateCwIcon aria-hidden /> Flush
            </Button>
          }
        >
          {model.jobs.length === 0 ? (
            <Empty>The outbox is empty.</Empty>
          ) : (
            <ul className="divide-y divide-border rounded-2xl bg-card shadow-card">
              {model.jobs.map((job) => (
                <li
                  key={job.id}
                  className="flex flex-wrap items-center gap-2 py-2 pr-2 pl-4 text-label"
                >
                  <span className="font-mono text-caption">{job.id}</span>
                  <Badge
                    variant={
                      job.state === 'sent'
                        ? 'primary'
                        : job.state === 'failed'
                          ? 'destructive'
                          : 'outline'
                    }
                  >
                    {job.state}
                  </Badge>
                  <span className="text-caption text-muted-foreground tabular-nums">
                    {job.attempts} {job.attempts === 1 ? 'attempt' : 'attempts'}
                    {job.status !== null && ` · last ${job.status}`}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={`Remove ${job.id}`}
                    className="ml-auto"
                    onClick={() => send({ _tag: 'JobRemoved', id: job.id })}
                  >
                    <Trash2Icon aria-hidden />
                  </Button>
                  {job.error !== null && (
                    <Hint tone="error" className="w-full pb-1">
                      {job.error}
                    </Hint>
                  )}
                </li>
              ))}
            </ul>
          )}
        </Section>
        <Section
          title="Received by the server"
          action={
            <Button
              variant="ghost"
              size="xs"
              onClick={() => send({ _tag: 'ServerReset' })}
            >
              Reset
            </Button>
          }
        >
          {model.received === null ? (
            <Empty>Asking the API Worker…</Empty>
          ) : model.received.length === 0 ? (
            <Empty>Nothing received yet.</Empty>
          ) : (
            <ul className="divide-y divide-border rounded-2xl bg-card shadow-card">
              {model.received.map((receipt) => (
                <li
                  key={receipt.key}
                  className="flex flex-wrap items-center gap-2 px-4 py-3 text-label"
                >
                  <span className="font-mono text-caption">{receipt.key}</span>
                  {receipt.deliveries > 1 && (
                    <Badge variant="secondary">
                      {receipt.deliveries - 1} dropped
                    </Badge>
                  )}
                  <span className="ml-auto text-caption text-muted-foreground tabular-nums">
                    {receipt.attempts} tried · {receipt.deliveries} delivered ·{' '}
                    {time(receipt.lastAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </Section>
      </div>
    </div>
  </Feature>
));
