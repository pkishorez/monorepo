import { PlayIcon, RotateCcwIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import { Spinner } from '@kestack/web-platform/ui/components/spinner';
import { TrayScroll } from '@kestack/web-platform/ui/components/tray';
import { cn } from '@kestack/web-platform/ui/foundations';
import { scenesOf, whereOf } from '../shared/index.ts';
import type { Card, ScenesShape, Told } from '../shape.ts';

type BodyProps = ViewPropsOf<typeof ScenesShape>;

const PRESS =
  'touch-manipulation text-left outline-offset-[-2px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring disabled:cursor-default enabled:active:bg-foreground/6 pointer-fine:enabled:hover:bg-foreground/4';

const HERE = 'bg-primary/8 pointer-fine:enabled:hover:bg-primary/10';

function Mark({
  here,
  playing,
  reason,
}: {
  readonly here: boolean;
  readonly playing: boolean;
  readonly reason: string | null;
}) {
  if (here && playing) return <Spinner label="Playing" />;
  if (reason !== null)
    return (
      <span className="shrink-0 text-control text-destructive">
        <span aria-hidden>✗</span>
        <span className="sr-only">Failed</span>
      </span>
    );
  if (here)
    return (
      <span className="grid size-4 shrink-0 place-items-center">
        <span aria-hidden className="size-2 rounded-full bg-primary" />
        <span className="sr-only">Here</span>
      </span>
    );
  return null;
}

const INDENT = 16;

function Row({
  scene,
  start,
  playing,
  onPlay,
}: {
  readonly scene: Told;
  readonly start: number;
  readonly playing: boolean;
  readonly onPlay: () => void;
}) {
  const inset = start + INDENT * scene.depth;
  return (
    <li
      className="relative before:absolute before:top-0 before:right-0 before:border-t before:border-border before:[left:var(--inset)]"
      style={{ ['--inset' as string]: `${inset}px` }}
    >
      <button
        type="button"
        aria-label={`Play ${scene.name}`}
        aria-current={scene.here || undefined}
        disabled={playing}
        onClick={onPlay}
        className={cn(
          'flex min-h-11 w-full items-center gap-3 py-2 pr-4 text-control',
          PRESS,
          scene.here && HERE,
        )}
        style={{ paddingInlineStart: inset }}
      >
        <span className="flex min-w-0 flex-1 flex-col">
          <span className="text-pretty">{scene.name}</span>
          {scene.reason !== null && (
            <span className="text-caption text-pretty text-destructive">
              {scene.reason}
            </span>
          )}
        </span>
        <Mark here={scene.here} playing={playing} reason={scene.reason} />
      </button>
    </li>
  );
}

function Frame({
  head,
  label,
  children,
}: {
  readonly head: ReactNode;
  readonly label: string;
  readonly children: ReactNode;
}) {
  return (
    <section
      aria-label={label}
      className="overflow-hidden rounded-card ring-1 ring-border"
    >
      {head}
      <ul>{children}</ul>
    </section>
  );
}

const PLAY_START = 56;

function Opening({
  card,
  playing,
  onPlay,
}: {
  readonly card: Card;
  readonly playing: boolean;
  readonly onPlay: (id: string) => void;
}) {
  const head = card.head!;
  return (
    <Frame
      label={card.name}
      head={
        <button
          type="button"
          aria-label={`Play ${card.name}`}
          aria-current={head.here || undefined}
          disabled={playing}
          onClick={() => onPlay(card.id)}
          className={cn(
            'flex min-h-14 w-full items-center gap-3 px-4 py-2.5 text-control font-medium',
            PRESS,
            head.here && HERE,
          )}
        >
          <span className="grid size-7 shrink-0 place-items-center rounded-full bg-primary text-primary-foreground">
            <PlayIcon aria-hidden className="size-3 fill-current" />
          </span>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="text-pretty">{card.name}</span>
            {head.reason !== null && (
              <span className="text-caption font-normal text-pretty text-destructive">
                {head.reason}
              </span>
            )}
          </span>
          <Mark here={head.here} playing={playing} reason={head.reason} />
        </button>
      }
    >
      {card.rows.map((scene) => (
        <Row
          key={scene.id}
          scene={scene}
          start={PLAY_START}
          playing={playing}
          onPlay={() => onPlay(scene.id)}
        />
      ))}
    </Frame>
  );
}

function Alone({
  card,
  playing,
  onPlay,
}: {
  readonly card: Card;
  readonly playing: boolean;
  readonly onPlay: (id: string) => void;
}) {
  return (
    <Frame
      label={`${card.name} Scenes`}
      head={
        <h4 className="flex min-h-11 items-center px-4 text-control font-medium">
          {card.name}
        </h4>
      }
    >
      {card.rows.map((scene) => (
        <Row
          key={scene.id}
          scene={scene}
          start={INDENT}
          playing={playing}
          onPlay={() => onPlay(scene.id)}
        />
      ))}
    </Frame>
  );
}

export function Body(self: BodyProps) {
  const { model, send } = self;
  const where = whereOf(self);
  const { openings, actors } = scenesOf(self);
  const onPlay = (id: string) => send({ _tag: 'Played', id });
  const startOver = (
    <Button
      size="sm"
      variant={where.said === null ? 'ghost' : 'secondary'}
      disabled={where.playing}
      onClick={() => send({ _tag: 'StartedOver' })}
    >
      <RotateCcwIcon aria-hidden />
      Start over
    </Button>
  );
  return (
    <TrayScroll className="px-3 pt-1 pb-[calc(var(--tray-under)+0.75rem)]">
      <div className="flex flex-col gap-4">
        {where.said === null ? (
          <div className="flex justify-end">{startOver}</div>
        ) : (
          <div
            role="status"
            className="flex min-h-14 items-center gap-3 rounded-card py-2 pr-2 pl-4 ring-1 ring-border"
          >
            <p className="min-w-0 flex-1 text-control text-pretty">
              <span className="text-muted-foreground">{where.said}: </span>
              {where.name}
            </p>
            {startOver}
          </div>
        )}
        {model.problem !== null && (
          <p role="alert" className="px-1 text-caption text-destructive">
            {model.problem}
          </p>
        )}
        {openings.map((card) => (
          <Opening
            key={card.id}
            card={card}
            playing={where.playing}
            onPlay={onPlay}
          />
        ))}
        {actors.length > 0 && (
          <div className="flex flex-col gap-2 pt-2">
            <h3 className="px-1 text-caption text-muted-foreground">Actors</h3>
            <div className="flex flex-col gap-3">
              {actors.map((card) => (
                <Alone
                  key={card.id}
                  card={card}
                  playing={where.playing}
                  onPlay={onPlay}
                />
              ))}
            </div>
          </div>
        )}
        {openings.length === 0 && actors.length === 0 && (
          <p className="px-1 py-8 text-center text-caption text-balance text-muted-foreground">
            No Scenes. Scenes given to the app’s FakeWorld show here, each a
            moment to take the app to.
          </p>
        )}
      </div>
    </TrayScroll>
  );
}
