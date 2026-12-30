import { Button } from '@kestack/web-platform/ui/components/button';
import type { PossibleMove } from '../../../../../../../../server/rpc/session/contract/index.ts';
import type { MoveGroup } from '../shape.ts';

function Playing({
  name,
  says,
  onStop,
}: {
  readonly name: string;
  readonly says: string;
  readonly onStop: () => void;
}) {
  return (
    <div className="flex min-h-control items-center gap-3">
      <span className="flex min-w-0 flex-1 flex-col">
        <span className="truncate text-control">{name}</span>
        <span
          role="status"
          title={says}
          className="truncate text-caption text-muted-foreground tabular-nums"
        >
          {says}
        </span>
      </span>
      <Button variant="secondary" size="sm" onClick={onStop}>
        Stop
      </Button>
    </div>
  );
}

function One({
  move: { name, about },
  isBusy,
  onPlay,
}: {
  readonly move: PossibleMove;
  readonly isBusy: boolean;
  readonly onPlay: () => void;
}) {
  return (
    <div className="flex flex-col gap-1.5">
      <Button
        variant="secondary"
        disabled={isBusy}
        className="w-full"
        onClick={onPlay}
      >
        <span className="truncate" title={name}>
          {name}
        </span>
      </Button>
      {about !== null && (
        <p className="text-center text-caption text-pretty text-muted-foreground">
          {about}
        </p>
      )}
    </div>
  );
}

export function Moves({
  groups,
  playing,
  isBusy,
  onPlay,
  onStop,
}: {
  readonly groups: ReadonlyArray<MoveGroup>;
  readonly playing: { readonly id: string; readonly says: string } | null;
  readonly isBusy: boolean;
  readonly onPlay: (id: string) => void;
  readonly onStop: () => void;
}) {
  if (groups.length === 0)
    return (
      <p className="text-caption text-pretty text-muted-foreground">
        Nothing to play here. Use the app, and what can happen next shows here.
      </p>
    );
  return groups.map(({ id, title, moves }) => (
    <section key={id} aria-label={title} className="flex flex-col gap-3">
      {groups.length > 1 && (
        <h4 className="text-caption text-muted-foreground">{title}</h4>
      )}
      {moves.map((move) =>
        move.id === playing?.id ? (
          <Playing
            key={move.id}
            name={move.name}
            says={playing.says}
            onStop={onStop}
          />
        ) : (
          <One
            key={move.id}
            move={move}
            isBusy={isBusy}
            onPlay={() => onPlay(move.id)}
          />
        ),
      )}
    </section>
  ));
}
