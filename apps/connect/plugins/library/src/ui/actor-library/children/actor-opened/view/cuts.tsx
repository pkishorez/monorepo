import { PlayIcon } from 'lucide-react';
import { useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Menu,
  MenuContent,
  MenuRadioGroup,
  MenuRadioItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import type { Cut, Cuts as Cutting } from '../../../../../actions.ts';
import type { Choice } from '../../../../../tables.ts';
import { clock, span } from '../../../view/shared/index.ts';
import { Quiet } from './absent.tsx';
import { type Kind, KINDS, kindOf, secondsOf } from './cut-times.ts';
import type { Self } from './props.ts';
import type { Player } from './use-player.ts';

const CHOICES: Readonly<Record<Choice, string>> = {
  fillers: 'Only fillers',
  light: 'Light',
  normal: 'Normal',
  heavy: 'Heavy',
};

function CutAgain({
  choice,
  disabled,
  onPick,
}: {
  readonly choice: Choice;
  readonly disabled: boolean;
  readonly onPick: (choice: Choice) => void;
}) {
  return (
    <div className="flex items-center justify-between gap-2">
      <p className="text-caption text-muted-foreground">
        How much was cut: {CHOICES[choice].toLowerCase()}
      </p>
      <Menu>
        <MenuTrigger
          render={<Button variant="ghost" size="sm" disabled={disabled} />}
        >
          Cut again
        </MenuTrigger>
        <MenuContent align="end">
          <MenuRadioGroup
            aria-label="How much to cut"
            value={choice}
            onValueChange={(next: Choice) => onPick(next)}
          >
            {(Object.keys(CHOICES) as Array<Choice>).map((each) => (
              <MenuRadioItem key={each} value={each}>
                {CHOICES[each]}
              </MenuRadioItem>
            ))}
          </MenuRadioGroup>
        </MenuContent>
      </Menu>
    </div>
  );
}

function Dot({ kind }: { readonly kind: Kind }) {
  return (
    <span
      aria-hidden
      className="size-2 shrink-0 rounded-full"
      style={{ background: kindOf(kind).color }}
    />
  );
}

function Strip({
  cuts,
  length,
  picked,
}: {
  readonly cuts: ReadonlyArray<Cut>;
  readonly length: number;
  readonly picked: Kind | null;
}) {
  return (
    <div
      aria-hidden
      className="relative h-7 overflow-hidden rounded-md bg-muted"
    >
      {cuts.map(({ start, end, kind }) => (
        <span
          key={start}
          className={`absolute inset-y-0 min-w-[1.5px] transition-opacity duration-150 ease-out ${picked === null || picked === kind ? '' : 'opacity-15'}`}
          style={{
            left: `${(start / length) * 100}%`,
            width: `${((end - start) / length) * 100}%`,
            background: kindOf(kind).color,
          }}
        />
      ))}
    </div>
  );
}

function CutRow({
  cut,
  onPlay,
}: {
  readonly cut: Cut;
  readonly onPlay: (() => void) | null;
}) {
  return (
    <li className="flex items-start gap-3 border-b-(length:--hairline) border-border py-2.5 last:border-transparent">
      <span className="mt-1.5 flex">
        <Dot kind={cut.kind} />
      </span>
      <div className="min-w-0 flex-1">
        <p className="text-label">
          {kindOf(cut.kind).one}{' '}
          <span className="font-normal text-muted-foreground tabular-nums">
            {clock(cut.start)} · {span(cut.end - cut.start)}
          </span>
        </p>
        {cut.reason !== null && (
          <p className="text-caption text-pretty">{cut.reason}</p>
        )}
        {cut.text !== null && (
          <p className="line-clamp-2 text-caption text-pretty text-muted-foreground">
            “{cut.text}”
          </p>
        )}
      </div>
      {onPlay !== null && (
        <Button
          variant="quiet"
          size="icon-sm"
          flush="end"
          aria-label={`Play the cut at ${clock(cut.start)}`}
          onClick={onPlay}
        >
          <PlayIcon aria-hidden />
        </Button>
      )}
    </li>
  );
}

function Cuts({
  cuts,
  length,
  onPlay,
}: {
  readonly cuts: ReadonlyArray<Cut>;
  readonly length: number;
  readonly onPlay: ((cut: Cut) => void) | null;
}) {
  const [picked, setPicked] = useState<Kind | null>(null);
  const shown = cuts.filter(({ kind }) => picked === null || kind === picked);
  if (cuts.length === 0) return <Quiet>There was nothing worth cutting.</Quiet>;
  return (
    <div className="flex flex-col gap-3">
      <Strip cuts={cuts} length={length} picked={picked} />
      <div className="flex flex-wrap gap-2">
        <Button
          size="sm"
          variant={picked === null ? 'primary' : 'secondary'}
          aria-pressed={picked === null}
          onClick={() => setPicked(null)}
        >
          All {cuts.length}
        </Button>
        {KINDS.map(({ kind, many }) => {
          const own = cuts.filter((cut) => cut.kind === kind);
          if (own.length === 0) return null;
          return (
            <Button
              key={kind}
              size="sm"
              variant={picked === kind ? 'primary' : 'secondary'}
              aria-pressed={picked === kind}
              onClick={() => setPicked(picked === kind ? null : kind)}
            >
              <Dot kind={kind} />
              {many}
              <span className="tabular-nums opacity-60">
                {span(secondsOf(own))}
              </span>
            </Button>
          );
        })}
      </div>
      <ol aria-label="Cuts">
        {shown.map((cut) => (
          <CutRow
            key={cut.start}
            cut={cut}
            onPlay={onPlay === null ? null : () => onPlay(cut)}
          />
        ))}
      </ol>
    </div>
  );
}

export function WhatWasCut({
  self,
  player,
  cuts: { ready, cuts },
}: {
  readonly self: Self;
  readonly player: Player;
  readonly cuts: Cutting;
}) {
  const { item } = self.props;
  const { edit, online, copy } = item;
  return (
    <section
      aria-label="What was cut"
      className="-mx-4 flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-contain px-4 pb-8 @3xl/page:-mx-8 @3xl/page:px-8"
    >
      <div className="sticky top-0 z-sticky flex items-center justify-between gap-2 bg-background pt-3 pb-1">
        <h2 className="text-lede font-medium">
          What was cut
          {cuts.length > 0 && (
            <span className="ml-2 text-caption font-normal text-muted-foreground tabular-nums">
              {span(secondsOf(cuts))}
            </span>
          )}
        </h2>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => self.send({ _tag: 'CutsClosed' })}
        >
          Close
        </Button>
      </div>
      {ready ? (
        <Cuts
          cuts={cuts}
          length={item.duration ?? cuts.at(-1)?.end ?? 1}
          onPlay={online || copy?.state === 'kept' ? player.playCut : null}
        />
      ) : (
        <Quiet>What is cut shows here once it is done.</Quiet>
      )}
      {edit !== null && (
        <CutAgain
          choice={edit.choice}
          disabled={!online || edit.state !== 'ready'}
          onPick={(choice) => self.send({ _tag: 'ShortenAsked', choice })}
        />
      )}
    </section>
  );
}
