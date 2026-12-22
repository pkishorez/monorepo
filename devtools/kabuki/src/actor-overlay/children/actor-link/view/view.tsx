import { ExternalLinkIcon } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogActions,
  DialogBar,
  DialogContent,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Input } from '@kestack/web-platform/ui/components/input';
import { cn } from '@kestack/web-platform/ui/foundations';
import { DEVTOOLS_PATH } from '../../../../server/rpc/contract/index.ts';
import type { LinkShape, Status } from '../shape.ts';

type BodyProps = ViewPropsOf<typeof LinkShape>;

const placeShown = (url: string | null) =>
  url === null || url === DEVTOOLS_PATH ? `this site’s ${DEVTOOLS_PATH}` : url;

const DOT: Record<Status, string> = {
  Connected: 'bg-linked',
  Looking: 'bg-changed',
  Unreachable: 'bg-changed',
  Refused: 'bg-destructive',
  Taken: 'bg-changed',
  TakenOver: 'bg-muted-foreground',
  Off: 'bg-muted-foreground',
  SwitchedOff: 'bg-muted-foreground',
};

const statusLine = (
  status: Status,
  name: string | null,
  url: string | null,
) => {
  switch (status) {
    case 'Connected':
      return name ?? 'Connected';
    case 'Looking':
      return `Looking for DevTools at ${placeShown(url)}…`;
    case 'Unreachable':
      return `DevTools isn’t running at ${placeShown(url)}.`;
    case 'Refused':
      return 'DevTools refused this page.';
    case 'Taken':
      return `${name ?? 'This name'} is open in another tab`;
    case 'TakenOver':
      return 'Moved to another tab';
    case 'Off':
    case 'SwitchedOff':
      return 'Not connected to DevTools.';
  }
};

const underLine = (
  status: Status,
  url: string | null,
  reason: string | null,
) => {
  switch (status) {
    case 'Connected':
      return placeShown(url);
    case 'Refused':
      return reason;
    case 'SwitchedOff':
      return 'Open this page with ?devtools=… to connect.';
    default:
      return null;
  }
};

function Changing({
  url,
  onMove,
}: {
  readonly url: string;
  readonly onMove: (asked: { url?: string; token?: string }) => void;
}) {
  const [given, setGiven] = useState(url);
  const [token, setToken] = useState('');
  return (
    <form
      className="flex flex-col gap-4"
      onSubmit={(event) => {
        event.preventDefault();
        onMove({
          ...(given.trim() === '' ? {} : { url: given.trim() }),
          ...(token.trim() === '' ? {} : { token: token.trim() }),
        });
      }}
    >
      <DialogBar>
        <DialogTitle>DevTools URL</DialogTitle>
        <Button type="submit" size="sm">
          Save
        </Button>
      </DialogBar>
      <Field>
        <FieldLabel>URL</FieldLabel>
        <Input
          value={given}
          inputMode="url"
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => setGiven(event.target.value)}
        />
      </Field>
      <Field>
        <FieldLabel>Token, if DevTools asks for one</FieldLabel>
        <Input
          value={token}
          type="password"
          spellCheck={false}
          autoComplete="off"
          onChange={(event) => setToken(event.target.value)}
        />
      </Field>
      <DialogActions>
        <Button type="button" variant="ghost" onClick={() => onMove({})}>
          Use default
        </Button>
      </DialogActions>
    </form>
  );
}

export function Body({ model, send }: BodyProps) {
  const { status, name, devtools, url, reason } = model.link;
  const { problem } = model;
  const [layer, setLayer] = useState<HTMLElement | null>(null);
  const [changing, setChanging] = useState(false);
  const under = problem ?? underLine(status, url, reason);
  const change = (
    <Button size="sm" variant="ghost" onClick={() => setChanging(true)}>
      Change URL
    </Button>
  );
  const retryOrChange = (
    <>
      <Button
        size="sm"
        variant="ghost"
        onClick={() => send({ _tag: 'Retried' })}
      >
        Retry
      </Button>
      {change}
    </>
  );
  const actions: Record<Status, ReactNode> = {
    Connected: change,
    Looking: change,
    Unreachable: retryOrChange,
    Refused: retryOrChange,
    Taken: (
      <>
        <Button size="sm" onClick={() => send({ _tag: 'TookOver' })}>
          Take over
        </Button>
        <Button
          size="sm"
          variant="secondary"
          onClick={() => send({ _tag: 'Renamed' })}
        >
          Use a new name
        </Button>
      </>
    ),
    TakenOver: (
      <Button size="sm" onClick={() => send({ _tag: 'TookOver' })}>
        Take back
      </Button>
    ),
    Off: null,
    SwitchedOff: null,
  };
  return (
    <section
      ref={setLayer}
      aria-label="DevTools link"
      className="flex h-20 min-w-0 flex-1 flex-col justify-center"
    >
      <div className="flex h-10 min-w-0 items-center gap-2">
        <span
          aria-hidden
          className={cn('size-2 shrink-0 rounded-full', DOT[status])}
        />
        <p role="status" className="min-w-0 flex-1 truncate text-label">
          {statusLine(status, name, url)}
        </p>
        {status === 'Connected' && devtools !== null && (
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label="Open in DevTools"
            render={<a href={devtools} target="_blank" rel="noreferrer" />}
          >
            <ExternalLinkIcon aria-hidden />
          </Button>
        )}
      </div>
      <div className="flex h-9 min-w-0 items-center gap-2 pl-4">
        <p
          title={under ?? undefined}
          role={problem === null ? undefined : 'alert'}
          className={cn(
            'min-w-0 flex-1 truncate text-caption',
            problem === null ? 'text-muted-foreground' : 'text-destructive',
          )}
        >
          {under}
        </p>
        <div className="flex shrink-0 gap-1">{actions[status]}</div>
      </div>
      <Dialog phone="top" open={changing} onOpenChange={setChanging}>
        <DialogContent container={layer}>
          {changing && (
            <Changing
              url={url ?? DEVTOOLS_PATH}
              onMove={(asked) => {
                setChanging(false);
                send({ _tag: 'Moved', ...asked });
              }}
            />
          )}
        </DialogContent>
      </Dialog>
    </section>
  );
}
