import { type ReactNode, useEffect, useRef } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Trash2Icon } from 'lucide-react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { CopyButton } from '@kestack/web-platform/ui/components/copy-button';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { cn } from '@kestack/web-platform/ui/foundations';
import { runnerName } from '../../../logic/shared/index.ts';
import {
  List,
  ListCaption,
  ListItem,
  ListSection,
  ListText,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { usePendingPress } from '../../../view/shared/index.ts';
import { SlashBreaks } from './slash-breaks.tsx';
import {
  cloudWhy,
  computerOf,
  dataPathOf,
  hashOf,
  instanceOf,
  isErrorLine,
  linesOf,
  shownFor,
  type StatusShape,
} from '../logic/shared/index.ts';
import { failureWords } from './card.tsx';

type Self = ViewPropsOf<typeof StatusShape>;

function Fact({
  term,
  lines = 1,
  children,
}: {
  readonly term: string;
  readonly lines?: 1 | 2;
  readonly children: ReactNode;
}) {
  return (
    <ListItem>
      <div className={rowClass({ lines, press: false })}>
        <span className="w-20 shrink-0 self-start text-control text-muted-foreground">
          {term}
        </span>
        <span className="flex min-w-0 flex-1 items-center gap-2 text-control">
          {children}
        </span>
      </div>
    </ListItem>
  );
}

export function Details(self: Self) {
  const instance = instanceOf(self)!;
  const shown = shownFor(self);
  const hash = hashOf(self);
  const path = dataPathOf(self);
  const dockerMissing =
    instance.runner === 'docker' &&
    shown?._tag === 'Failed' &&
    /docker/i.test(shown.why);
  return (
    <ListSection title="Details">
      <List>
        <Fact term="Runner">
          <span>
            {runnerName(instance.runner)}
            {dockerMissing && (
              <>
                {' · '}
                <span className="text-failed-foreground">not available</span>
              </>
            )}
          </span>
        </Fact>
        <Fact term="Release">
          {hash === null ? (
            <span className="text-muted-foreground">Not downloaded yet</span>
          ) : (
            <span>
              <span className="tabular-nums">{hash.short}</span>
              {' · '}
              {hash.latest ? 'latest' : 'updating'}
            </span>
          )}
        </Fact>
        <Fact term="Data" lines={2}>
          <ListText>
            <span>
              <SlashBreaks path={path} />
            </span>
            <ListCaption>
              In ke-connect’s folder on {computerOf(self)!.name}
            </ListCaption>
          </ListText>
          <CopyButton
            text={path}
            label="Copy the data folder’s path"
            flush="end"
          />
        </Fact>
      </List>
    </ListSection>
  );
}

export function Log(self: Self) {
  const lines = linesOf(self);
  const block = useRef<HTMLPreElement>(null);
  const text = lines?.join('\n') ?? '';
  useEffect(() => {
    const at = block.current;
    if (at) at.scrollTop = at.scrollHeight;
  }, [text]);
  return (
    <ListSection
      title="Log"
      end={
        lines !== null &&
        lines.length > 0 && (
          <CopyButton text={text} label="Copy the log" flush="end">
            Copy
          </CopyButton>
        )
      }
    >
      {lines === null ? (
        <p className="text-caption text-muted-foreground">Reading the log…</p>
      ) : lines.length === 0 ? (
        <p className="text-caption text-muted-foreground">
          Nothing logged yet.
        </p>
      ) : (
        <pre
          ref={block}
          tabIndex={0}
          aria-label="Log"
          className="h-60 overflow-y-auto overscroll-contain rounded-xl bg-muted px-3 py-2.5 font-mono text-[12px] leading-[18px] break-words whitespace-pre-wrap"
        >
          {lines.map((line, at) => (
            <span
              key={at}
              className={cn(
                'block',
                isErrorLine(line)
                  ? 'text-failed-foreground'
                  : 'text-muted-foreground',
              )}
            >
              {line}
            </span>
          ))}
        </pre>
      )}
    </ListSection>
  );
}

export function DeleteDialog(self: Self) {
  const { model, send } = self;
  const computer = computerOf(self)!;
  const path = dataPathOf(self);
  const press = usePendingPress(model.asking === 'Delete');
  const blocked = cloudWhy(self, 'Deleting it');
  return (
    <>
      <div className="mt-8 flex flex-col items-start gap-2">
        <Button
          variant="destructive"
          disabled={blocked !== null}
          onClick={() => send({ _tag: 'DeleteOpened' })}
        >
          <Trash2Icon aria-hidden />
          Delete instance
        </Button>
        <p className="text-caption text-pretty text-muted-foreground">
          {blocked !== null ? (
            blocked
          ) : (
            <>
              Deleting stops it and keeps its data. Add an Instance called{' '}
              <span className="text-foreground">{model.instance}</span> again to
              get it back.
            </>
          )}
        </p>
      </div>
      <Dialog
        open={model.deleting}
        onOpenChange={(open) => {
          if (!open) send({ _tag: 'DeleteClosed' });
        }}
      >
        <DialogContent>
          <DialogTitle>Delete {model.instance}?</DialogTitle>
          <DialogDescription>
            It stops on {computer.name}. Its data stays there, in ke-connect’s
            folder at{' '}
            <span className="text-foreground">
              <SlashBreaks path={path} />
            </span>
            . Add an Instance called{' '}
            <span className="text-foreground">{model.instance}</span> again to
            get it back.
          </DialogDescription>
          {model.failed?.action === 'Delete' && (
            <p role="alert" className="text-caption text-failed-foreground">
              Couldn’t delete it: {failureWords(model.failed.reason)}
            </p>
          )}
          <DialogActions>
            <DialogClose render={<Button variant="secondary" />}>
              Keep it
            </DialogClose>
            <Button
              variant="destructive"
              onClick={press(() => send({ _tag: 'Asked', action: 'Delete' }))}
            >
              Delete instance
            </Button>
          </DialogActions>
        </DialogContent>
      </Dialog>
    </>
  );
}
