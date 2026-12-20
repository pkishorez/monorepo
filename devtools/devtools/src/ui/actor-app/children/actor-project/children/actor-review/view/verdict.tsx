import { CheckIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogActions,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Textarea } from '@kestack/web-platform/ui/components/input';
import { Kbd } from '@kestack/web-platform/ui/components/kbd';
import {
  Radio,
  RadioGroup,
} from '@kestack/web-platform/ui/components/radio-group';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { cn } from '@kestack/web-platform/ui/foundations';
import type { Verdict } from '../../../../../../../server/rpc/contract/index.js';
import { MyReviewSaid } from '../../../../../view/shared/index.js';
import type { ReviewShape } from '../shape.js';
import type { VerdictPanel } from '../shared/index.js';

type Self = ViewPropsOf<typeof ReviewShape> & {
  readonly panel: VerdictPanel;
};

export function ReviewButton({ panel, send }: Self) {
  return (
    <>
      {panel.latest !== null && (
        <MyReviewSaid
          review={panel.latest}
          ago
          className="max-sm:[&>span]:sr-only"
        />
      )}
      <Button
        size="sm"
        variant={panel.ready ? 'primary' : 'secondary'}
        onClick={() => send({ _tag: 'VerdictAsked' })}
      >
        Review
      </Button>
    </>
  );
}

export function Ready({ panel, send }: Self) {
  return (
    <div className="flex shrink-0 items-center gap-2 border-t-(length:--hairline) border-border px-3 py-2">
      <CheckIcon aria-hidden className="size-4 text-(--change-added)" />
      <span className="min-w-0 flex-1 text-label">{panel.finished}</span>
      <Button
        size="sm"
        variant="secondary"
        onClick={() => send({ _tag: 'VerdictAsked' })}
      >
        Approve or comment
      </Button>
    </div>
  );
}

export function VerdictDialog(self: Self) {
  const { panel, send } = self;
  return (
    <Dialog
      phone="top"
      open={panel.open}
      onOpenChange={(next: boolean) => {
        if (!next) send({ _tag: 'VerdictDismissed' });
      }}
    >
      <DialogContent>
        <form
          className="flex flex-col gap-4"
          onSubmit={(event) => {
            event.preventDefault();
            if (panel.canSend) send({ _tag: 'VerdictSent' });
          }}
          onKeyDown={(event) => {
            if (event.key !== 'Enter' || !(event.metaKey || event.ctrlKey))
              return;
            event.preventDefault();
            if (panel.canSend) send({ _tag: 'VerdictSent' });
          }}
        >
          <div className="flex flex-col gap-1">
            <DialogTitle>{panel.title}</DialogTitle>
            <DialogDescription>{panel.said}</DialogDescription>
          </div>
          <Choices {...self} />
          <Field>
            <FieldLabel>
              Comment
              <span className="font-normal text-muted-foreground">
                {' '}
                · {panel.textLabel}
              </span>
            </FieldLabel>
            <Textarea
              rows={4}
              value={panel.text}
              disabled={panel.pending}
              onChange={(event) =>
                send({ _tag: 'VerdictTyped', text: event.currentTarget.value })
              }
            />
          </Field>
          {panel.failed !== null && (
            <p
              role="alert"
              className="text-label font-normal [overflow-wrap:anywhere] text-destructive"
            >
              {panel.failed}
            </p>
          )}
          <DialogActions className="sm:items-center">
            <span className="mr-auto flex items-center gap-1 text-caption text-muted-foreground max-sm:hidden">
              <Kbd keys="mod+enter" /> to send
            </span>
            <Button
              type="button"
              variant="ghost"
              onClick={() => send({ _tag: 'VerdictDismissed' })}
            >
              Cancel
            </Button>
            <Send panel={panel} />
          </DialogActions>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Choices({ panel, send }: Self) {
  return (
    <RadioGroup<Verdict>
      aria-label="Your review"
      value={panel.chosen}
      onValueChange={(verdict: Verdict | null) => {
        if (verdict !== null) send({ _tag: 'VerdictChosen', verdict });
      }}
      className="gap-1"
    >
      {panel.choices.map(({ value, label, said, blocked }) => (
        <label
          key={value}
          className={cn(
            'flex items-start gap-3 rounded-md px-2 py-2',
            blocked ? 'opacity-50' : 'hover:bg-muted',
          )}
        >
          <Radio
            value={value}
            disabled={blocked || panel.pending}
            className="mt-0.5"
          />
          <span className="flex min-w-0 flex-col">
            <span className="text-control font-medium">{label}</span>
            <span className="text-caption text-muted-foreground">{said}</span>
          </span>
        </label>
      ))}
    </RadioGroup>
  );
}

function Send({ panel }: { readonly panel: VerdictPanel }) {
  return (
    <Button type="submit" disabled={!panel.canSend} aria-busy={panel.pending}>
      <span className="grid place-items-center">
        <span
          className={cn(
            'col-start-1 row-start-1',
            (panel.pending || panel.retry) && 'invisible',
          )}
        >
          {panel.send}
        </span>
        <span
          className={cn(
            'col-start-1 row-start-1',
            (panel.pending || !panel.retry) && 'invisible',
          )}
        >
          Retry
        </span>
        {panel.pending && (
          <span className="col-start-1 row-start-1 flex items-center justify-center">
            <Spinner label="Sending" />
          </span>
        )}
      </span>
    </Button>
  );
}
