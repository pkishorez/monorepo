import { useState } from 'react';
import { Effect } from 'effect';
import { CircleAlertIcon } from 'lucide-react';
import {
  List,
  ListCaption,
  ListDot,
  ListItem,
  ListText,
  ListTitle,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import { statusLine } from '@kestack/connect-protocol/heartbeat';
import type { Computer } from '../transport.js';
import { PageShell } from './page-shell.js';
import { whyOf } from '../working.js';

type Reload = (computer: string) => Effect.Effect<void, string>;

const useReload = (reload: Reload) => {
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState<string | null>(null);
  const start = (computers: ReadonlyArray<string>) => {
    setBusy(true);
    setRefused(null);
    const each = Effect.forEach(
      computers,
      (computer) =>
        reload(computer).pipe(
          Effect.as(null),
          Effect.catch((why) => Effect.succeed(why)),
        ),
      { concurrency: 'unbounded' },
    );
    void Effect.runPromise(each).then((answers) => {
      const whys = [...new Set(answers.filter((why) => why !== null))];
      setRefused(whys.length === 0 ? null : whys.join(' '));
      setBusy(false);
    });
  };
  return { busy, refused, start };
};

function Row({ computer }: { readonly computer: Computer }) {
  const why = whyOf(computer);
  const stopped = computer.status?._tag === 'Stopped';
  return (
    <ListItem divider="dot">
      <div className={rowClass({ lines: 2, press: false })}>
        <ListDot tone={why !== null ? 'failed' : stopped ? 'idle' : 'busy'} />
        <ListText>
          <ListTitle>{computer.name}</ListTitle>
          <ListCaption>
            {why !== null ? 'Not working' : statusLine(computer.status ?? null)}
          </ListCaption>
        </ListText>
      </div>
      {why !== null && (
        <p className="pr-(--gutter) pb-3 pl-[calc(var(--gutter)+20px)] text-caption text-pretty wrap-break-word whitespace-pre-line text-muted-foreground select-text">
          {why}
        </p>
      )}
    </ListItem>
  );
}

export function NotWorking({
  title,
  computers,
  reload,
}: {
  readonly title: string;
  readonly computers: ReadonlyArray<Computer>;
  readonly reload: Reload;
}) {
  const { busy, refused, start } = useReload(reload);
  const broken = computers.filter((computer) => whyOf(computer) !== null);
  const reloading = busy || broken.length === 0;
  return (
    <PageShell title={title}>
      <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 py-6">
        <div className="flex flex-col gap-1.5 text-center">
          <h2 className="text-bar text-balance">{title} isn’t working</h2>
          <p className="text-body text-pretty text-muted-foreground">
            {computers.length === 1
              ? 'Fix what’s below on your Computer, then reload.'
              : 'Fix what’s below on any of your Computers, then reload.'}
          </p>
        </div>
        <List
          className="-mx-2 [--gutter:0.5rem]"
          aria-label={`Where ${title} is on`}
        >
          {computers.map((computer) => (
            <Row key={computer.id} computer={computer} />
          ))}
        </List>
        {refused !== null && (
          <p
            role="alert"
            className="flex items-start gap-2 text-label text-pretty"
          >
            <CircleAlertIcon aria-hidden className="mt-0.5 size-4 shrink-0" />
            <span className="min-w-0 wrap-break-word">
              Couldn’t reload it. {refused}
            </span>
          </p>
        )}
        <Button
          className="self-center"
          disabled={reloading}
          onClick={() => start(broken.map(({ id }) => id))}
        >
          {reloading ? 'Reloading…' : 'Reload'}
        </Button>
      </div>
    </PageShell>
  );
}
