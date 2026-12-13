import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { SwitchRow } from '@kestack/web-platform/ui/components/switch';
import { useFakeMode } from '../../../../shared/index.js';
import {
  type AboutShape,
  keptRowsOf,
  totalOf,
  type VersionRow,
  versionRowOf,
} from '../logic/shared/index.js';

type BodyProps = ViewPropsOf<typeof AboutShape>;

function Row({
  title,
  caption,
  more,
  end,
}: {
  readonly title: ReactNode;
  readonly caption?: string | null;
  readonly more?: ReactNode;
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
        {more}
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

function FakeModeRow() {
  const { turnOn } = useFakeMode();
  if (turnOn === null) return null;
  return (
    <li className="border-b-(length:--hairline) border-border last:border-transparent">
      <SwitchRow
        title="Fake mode"
        caption="Play its stories on fake data, to try every case. It ends when Connect closes."
        checked={false}
        onCheckedChange={(next) => {
          if (next) turnOn();
        }}
        className="-mx-2 rounded-control px-2"
      />
    </li>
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

const BUILT =
  'relative shrink-0 rounded-inset underline decoration-muted-foreground/50 decoration-dotted underline-offset-2 outline-none select-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-opacity duration-150 ease-out before:absolute before:-inset-x-2 before:-inset-y-3 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring active:opacity-60';

function Released({
  row,
  onSwitch,
}: {
  readonly row: VersionRow;
  readonly onSwitch: () => void;
}) {
  const { note, caption, built } = row;
  return (
    <>
      {note !== null && (
        <p className="truncate text-caption text-muted-foreground">{note}</p>
      )}
      {(caption !== null || built !== null) && (
        <p className="flex h-5 min-w-0 items-center gap-1.5 text-caption/5 text-muted-foreground tabular-nums">
          {caption !== null && <span className="truncate">{caption}</span>}
          {caption !== null && built !== null && <span aria-hidden>·</span>}
          {built !== null && (
            <button
              type="button"
              aria-label={built.label}
              onClick={onSwitch}
              className={BUILT}
            >
              <time dateTime={built.iso}>{built.text}</time>
            </button>
          )}
        </p>
      )}
    </>
  );
}

function Version({ self }: { readonly self: BodyProps }) {
  const row = versionRowOf(self);
  return (
    <Row
      title={
        row.release === null ? (
          row.title
        ) : (
          <>
            {row.title}{' '}
            <span className="font-mono tabular-nums select-all">
              {row.release}
            </span>
          </>
        )
      }
      caption={row.release === null ? row.caption : null}
      more={
        row.release !== null && (
          <Released
            row={row}
            onSwitch={() => self.send({ _tag: 'BuiltSwitched' })}
          />
        )
      }
      end={
        row.busy ? (
          <Spinner aria-hidden />
        ) : row.action === 'update' ? (
          <Button size="sm" onClick={() => self.send({ _tag: 'UpdateAsked' })}>
            Update now
          </Button>
        ) : row.action === 'check' ? (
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
        <FakeModeRow />
      </ul>
      <button
        ref={opener}
        type="button"
        onClick={() => self.send({ _tag: 'ClearAsked' })}
        className="mt-1 min-h-11 rounded-control text-left text-label text-(--failed-foreground,var(--destructive)) outline-none select-none touch-manipulation [-webkit-tap-highlight-color:transparent] transition-opacity duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring active:opacity-60"
      >
        Clear saved data…
      </button>
    </>
  );
}
