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
import { Feature } from '../components/index.ts';

/*
 * A note and how the API Worker should treat it, then two columns: the
 * outbox on this device, each job with its state and attempts, and what
 * the Worker received, each key with its attempts and deliveries.
 */

const time = (at: number) => new Date(at).toLocaleTimeString();

export const SyncView = View.make(Pages.SyncLive, ({ root, model, send }) => (
  <Feature
    title="Sync"
    subtitle="An outbox that sends when the network allows"
    support={model.support}
    doc={DOCS.sync}
  >
    <div {...root} className="space-y-8">
      <form
        aria-label="Send a note"
        className="space-y-3 rounded-xl border border-border p-4"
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
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-sm text-muted-foreground">
            Server refuses the first
          </span>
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
          <span className="text-sm text-muted-foreground">with</span>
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
          <Button type="submit" size="sm" className="ml-auto">
            <SendIcon aria-hidden /> Enqueue
          </Button>
        </div>
        {model.refused !== null && (
          <p role="alert" className="text-sm text-destructive">
            {model.refused}
          </p>
        )}
      </form>
      <div className="grid gap-8 xl:grid-cols-2">
        <section className="space-y-3">
          <header className="flex items-center gap-2">
            <h2 className="text-lg font-semibold tracking-tight">Outbox</h2>
            <Button
              variant="secondary"
              size="xs"
              className="ml-auto"
              onClick={() => send({ _tag: 'Flushed' })}
            >
              <RotateCwIcon aria-hidden /> Flush
            </Button>
          </header>
          {model.jobs.length === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nothing in the outbox.
            </p>
          ) : (
            <ul className="space-y-2">
              {model.jobs.map((job) => (
                <li
                  key={job.id}
                  className="flex flex-wrap items-center gap-2 rounded-lg border border-border p-3 text-sm"
                >
                  <span className="font-mono text-xs">{job.id}</span>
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
                  <span className="text-muted-foreground tabular-nums">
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
                    <p className="w-full text-xs text-destructive">
                      {job.error}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
        <section className="space-y-3">
          <header className="flex items-center gap-2">
            <h2 className="text-lg font-semibold tracking-tight">
              Received by the server
            </h2>
            <Button
              variant="ghost"
              size="xs"
              className="ml-auto"
              onClick={() => send({ _tag: 'ServerReset' })}
            >
              Reset
            </Button>
          </header>
          {model.received === null ? (
            <p className="text-sm text-muted-foreground">
              Asking the API Worker…
            </p>
          ) : model.received.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nothing received.</p>
          ) : (
            <ul className="space-y-2">
              {model.received.map((receipt) => (
                <li
                  key={receipt.key}
                  className="flex flex-wrap items-center gap-2 rounded-lg border border-border p-3 text-sm"
                >
                  <span className="font-mono text-xs">{receipt.key}</span>
                  {receipt.deliveries > 1 && (
                    <Badge variant="secondary">
                      {receipt.deliveries - 1} duplicate(s) dropped
                    </Badge>
                  )}
                  <span className="ml-auto text-muted-foreground tabular-nums">
                    {receipt.attempts} tried · {receipt.deliveries} delivered ·{' '}
                    {time(receipt.lastAt)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  </Feature>
));
