import { LocateFixedIcon, ZapIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Badge } from '@kestack/web-platform/ui/components/badge';
import {
  TrayDrawer,
  TrayScroll,
} from '@kestack/web-platform/ui/components/tray';
import { cn } from '@kestack/web-platform/ui/foundations';
import { Actions } from '../../../view/shared/index.ts';
import { actionsOf, headingOf, rowsOf } from '../shared/index.ts';
import type { Entry, InsideShape, Offer } from '../shape.ts';
import { Row } from './row.tsx';

type BodyProps = ViewPropsOf<typeof InsideShape>;

function End({
  label,
  pressed,
  disabled = false,
  className,
  children,
  onPress,
}: {
  readonly label: string;
  readonly pressed?: boolean;
  readonly disabled?: boolean;
  readonly className?: string;
  readonly children: ReactNode;
  readonly onPress: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={pressed}
      aria-label={label}
      title={label}
      disabled={disabled}
      onClick={onPress}
      className={cn(
        'flex shrink-0 touch-manipulation items-center justify-center rounded-control text-muted-foreground outline-offset-[-2px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring enabled:active:bg-foreground/6 disabled:opacity-40 pointer-fine:enabled:hover:bg-foreground/4 pointer-fine:enabled:hover:text-foreground',
        className,
      )}
    >
      {children}
    </button>
  );
}

function State({
  tone,
  children,
}: {
  readonly tone: Entry['tone'];
  readonly children: string;
}) {
  if (children === '') return null;
  return (
    <Badge
      variant={tone === 'failed' ? 'destructive' : 'secondary'}
      className={cn('h-5', tone === 'busy' && 'text-changed')}
    >
      {children}
    </Badge>
  );
}

const titleOf = ({ name, detail }: Entry) =>
  detail === null ? name : `${name} ${detail}`;

function Nothing({ under }: { readonly under: number }) {
  return (
    <div className="flex flex-col items-center gap-1 px-6 py-10 text-center">
      <ZapIcon aria-hidden className="mb-2 size-5 text-muted-foreground" />
      <p className="text-control">No actions here</p>
      <p className="text-caption text-balance text-muted-foreground">
        {under > 0
          ? `It only shows things. The Actors under it have ${under} that can run now.`
          : 'It only shows things.'}
      </p>
    </div>
  );
}

function Offers({
  name,
  problem,
  actions,
  onRun,
}: {
  readonly name: string;
  readonly problem: string | null;
  readonly actions: ReadonlyArray<Offer>;
  readonly onRun: (tag: string, payload: unknown) => void;
}) {
  const now = actions.filter(({ can }) => can);
  const later = actions.filter(({ can }) => !can);
  return (
    <div className="flex flex-col gap-6">
      {problem !== null && (
        <p role="alert" className="px-1 text-caption text-destructive">
          {problem}
        </p>
      )}
      {now.length > 0 && (
        <Actions name={name} title="Now" actions={now} onRun={onRun} />
      )}
      {later.length > 0 && (
        <Actions name={name} title="Not now" actions={later} onRun={onRun} />
      )}
    </div>
  );
}

export function Body(self: BodyProps) {
  const { model, send } = self;
  const opened = headingOf(self);
  const actions = actionsOf(self);
  return (
    <>
      <TrayScroll>
        <ul aria-label="Actors" className="px-2 pt-1 pb-2">
          {rowsOf(self).map((entry) => {
            const { id, address, drawn, marked } = entry;
            return (
              <Row
                key={id}
                guides={entry.guides}
                last={entry.last}
                open={entry.open}
                name={entry.name}
                detail={entry.detail}
                lit={marked}
                note={<State tone={entry.tone}>{entry.note}</State>}
                end={
                  address !== null && (
                    <span className="flex shrink-0 items-center">
                      {!drawn && <span aria-hidden className="w-11" />}
                      {drawn && (
                        <End
                          pressed={marked}
                          label={
                            marked
                              ? `Clear the box around ${titleOf(entry)}`
                              : `Show ${titleOf(entry)} on the screen`
                          }
                          className={cn(
                            'size-11',
                            marked &&
                              'text-located pointer-fine:enabled:hover:text-located',
                          )}
                          onPress={() =>
                            send(
                              marked
                                ? { _tag: 'Cleared' }
                                : { _tag: 'Located', address },
                            )
                          }
                        >
                          <LocateFixedIcon aria-hidden className="size-4" />
                        </End>
                      )}
                      {entry.actions === null && (
                        <span aria-hidden className="w-12" />
                      )}
                      {entry.actions !== null && (
                        <End
                          label={`Actions of ${titleOf(entry)}: ${entry.actions.can} of ${entry.actions.all} can run now`}
                          disabled={entry.actions.can === 0}
                          className="h-11 w-12 text-caption tabular-nums"
                          onPress={() => send({ _tag: 'Opened', address })}
                        >
                          <span
                            className={cn(
                              entry.actions.can > 0 && 'text-foreground',
                            )}
                          >
                            {entry.actions.can}
                          </span>
                          /{entry.actions.all}
                        </End>
                      )}
                    </span>
                  )
                }
                onTurn={() => send({ _tag: 'Turned', id })}
              />
            );
          })}
        </ul>
      </TrayScroll>
      <TrayDrawer
        title={opened?.name ?? ''}
        note={
          opened !== null && <State tone={opened.tone}>{opened.note}</State>
        }
        open={model.acting && opened !== null}
        onClose={() => send({ _tag: 'Closed' })}
      >
        <TrayScroll className="px-4 pt-1 pb-[calc(var(--tray-under)+1rem)]">
          {actions?.length === 0 && <Nothing under={opened?.under ?? 0} />}
          {actions !== null && actions.length > 0 && (
            <Offers
              name={opened?.name ?? ''}
              problem={model.problem}
              actions={actions}
              onRun={(tag, payload) =>
                send({
                  _tag: 'Ran',
                  message: { ...(payload as object), _tag: tag },
                })
              }
            />
          )}
        </TrayScroll>
      </TrayDrawer>
    </>
  );
}
