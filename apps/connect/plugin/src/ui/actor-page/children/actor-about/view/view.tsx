import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import {
  type AboutShape,
  installedOf,
  keptRowsOf,
  totalOf,
  versionOf,
} from '../logic/shared/index.js';

type BodyProps = ViewPropsOf<typeof AboutShape>;

function Row({
  title,
  caption,
  end,
}: {
  readonly title: string;
  readonly caption?: string | null;
  readonly end?: ReactNode;
}) {
  return (
    <li className="flex min-h-14 items-center gap-3 border-b-(length:--hairline) border-border py-2 last:border-transparent">
      <div className="min-w-0 flex-1">
        <p className="truncate text-control">{title}</p>
        {caption !== undefined && caption !== null && (
          <p className="text-caption text-pretty text-muted-foreground">
            {caption}
          </p>
        )}
      </div>
      {end !== undefined && (
        <div className="shrink-0 text-caption text-muted-foreground tabular-nums">
          {end}
        </div>
      )}
    </li>
  );
}

function Persist({ self }: { readonly self: BodyProps }) {
  const { asking, persisted, refused } = self.model;
  if (persisted !== false) return null;
  return (
    <Row
      title="The browser may clear it"
      caption={
        refused
          ? 'The browser said no. Adding the app to the Home Screen often helps.'
          : `When this ${self.props.device} runs low on space`
      }
      end={
        <Button
          variant="secondary"
          size="sm"
          disabled={asking}
          onClick={() => self.send({ _tag: 'KeepAsked' })}
        >
          {asking ? 'Asking…' : refused ? 'Ask again' : 'Keep it'}
        </Button>
      }
    />
  );
}

function Confirm({ self }: { readonly self: BodyProps }) {
  const { title, device } = self.props;
  const { clearing } = self.model;
  const cancel = useRef<HTMLButtonElement>(null);
  useEffect(() => cancel.current?.focus(), []);
  return (
    <section aria-labelledby="clear-title" className="flex flex-col pt-2">
      <h3 id="clear-title" className="text-control font-medium">
        Clear {title} on this {device}?
      </h3>
      <p className="mt-1 text-body text-pretty text-muted-foreground">
        Its saved copy goes, for every account. Everything stays on your
        Computers, and comes back the next time you’re online.
      </p>
      <div className="mt-5 flex gap-2">
        <Button
          ref={cancel}
          variant="secondary"
          className="flex-1"
          disabled={clearing}
          onClick={() => self.send({ _tag: 'ClearCancelled' })}
        >
          Cancel
        </Button>
        <Button
          variant="destructive"
          className="flex-1"
          disabled={clearing}
          onClick={() => self.send({ _tag: 'ClearConfirmed' })}
        >
          {clearing ? 'Clearing…' : 'Clear'}
        </Button>
      </div>
    </section>
  );
}

function Version({ self }: { readonly self: BodyProps }) {
  const installed = installedOf(self);
  const version = installed ?? versionOf(self);
  const action = installed?.action ?? null;
  return (
    <Row
      title={version.title}
      caption={version.caption}
      end={
        version.busy ? (
          <Spinner aria-hidden />
        ) : action === 'update' ? (
          <Button size="sm" onClick={() => self.send({ _tag: 'UpdateAsked' })}>
            Update now
          </Button>
        ) : action === 'check' ? (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => self.send({ _tag: 'UpdateCheckAsked' })}
          >
            Check for updates
          </Button>
        ) : undefined
      }
    />
  );
}

export function Body(self: BodyProps) {
  const opener = useRef<HTMLButtonElement>(null);
  const asked = useRef(false);
  const { confirming } = self.model;
  useEffect(() => {
    if (asked.current && !confirming) opener.current?.focus();
    asked.current = confirming;
  }, [confirming]);
  if (confirming) return <Confirm self={self} />;
  return (
    <>
      <ul aria-label={`About ${self.props.title}`}>
        <Version self={self} />
        <Row
          title={`Saved on this ${self.props.device}`}
          caption="Opens offline"
          end={totalOf(self) ?? <Spinner aria-label="Measuring" />}
        />
        {keptRowsOf(self).map((row) => (
          <Row key={row.id} title={row.name} end={row.size} />
        ))}
        <Persist self={self} />
      </ul>
      <button
        ref={opener}
        type="button"
        onClick={() => self.send({ _tag: 'ClearAsked' })}
        className="mt-1 min-h-11 rounded-md text-left text-label text-(--failed-foreground,var(--destructive)) outline-none select-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-opacity duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring active:opacity-60"
      >
        Clear saved data…
      </button>
    </>
  );
}
