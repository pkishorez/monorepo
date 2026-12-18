import { LocateFixedIcon, ZapIcon } from 'lucide-react';
import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  TrayDrawer,
  TrayScroll,
} from '@kestack/web-platform/ui/components/tray';
import { cn } from '@kestack/web-platform/ui/foundations';
import { Actions, Note, Row } from '../../../view/shared/index.ts';
import { actionsOf, headingOf, rowsOf } from '../logic/shared/index.ts';
import type { Entry, Offered, OutlineShape } from '../logic/shared/index.ts';

type BodyProps = ViewPropsOf<typeof OutlineShape>;

function End({
  label,
  pressed,
  className,
  children,
  onPress,
}: {
  readonly label: string;
  readonly pressed?: boolean;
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
      onClick={onPress}
      className={cn(
        'flex shrink-0 touch-manipulation items-center justify-center gap-1 rounded-control text-muted-foreground outline-offset-[-2px] transition-colors duration-150 ease-out focus-visible:outline-2 focus-visible:outline-ring active:bg-foreground/4 pointer-fine:hover:bg-foreground/4 pointer-fine:hover:text-foreground',
        className,
      )}
    >
      {children}
    </button>
  );
}

const titleOf = ({ name, detail }: Entry) =>
  detail === null ? name : `${name} ${detail}`;

const saying = ({ can, all, under }: Offered) =>
  `${can} of ${all} can run now${under > 0 ? `, ${under} more under it` : ''}`;

function Count({ can, all, under }: Offered) {
  return (
    <>
      <ZapIcon
        aria-hidden
        className={cn('size-3.5', can > 0 ? 'text-foreground' : 'opacity-50')}
      />
      <span className="text-caption tabular-nums">
        <span className={cn(can > 0 ? 'text-foreground' : 'opacity-50')}>
          {all === 0 ? 0 : `${can}/${all}`}
        </span>
        {under > 0 && ` +${under}`}
      </span>
    </>
  );
}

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

export function Body(self: BodyProps) {
  const { model, send } = self;
  const opened = headingOf(self);
  const actions = actionsOf(self);
  return (
    <>
      <TrayScroll>
        <ul aria-label="Actors" className="px-2 pb-2">
          {rowsOf(self).map((entry) => {
            const { id, address, note, tone, drawn, marked } = entry;
            return (
              <Row
                key={id}
                guides={entry.guides}
                last={entry.last}
                open={entry.open}
                name={entry.name}
                detail={entry.detail}
                lit={marked}
                note={note !== '' && <Note tone={tone}>{note}</Note>}
                end={
                  address !== null && (
                    <>
                      {drawn && (
                        <End
                          pressed={marked}
                          label={
                            marked
                              ? `Clear the box around ${titleOf(entry)}`
                              : `Show ${titleOf(entry)} on the screen`
                          }
                          className={cn(
                            'w-11',
                            marked &&
                              'text-located pointer-fine:hover:text-located',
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
                      {entry.actions !== null && (
                        <End
                          label={`Actions of ${titleOf(entry)}: ${saying(entry.actions)}`}
                          className="min-w-16 px-2"
                          onPress={() => send({ _tag: 'Opened', address })}
                        >
                          <Count {...entry.actions} />
                        </End>
                      )}
                    </>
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
          opened !== null &&
          opened.note !== '' && <Note tone={opened.tone}>{opened.note}</Note>
        }
        open={model.acting && opened !== null}
        onClose={() => send({ _tag: 'Closed' })}
      >
        <TrayScroll className="px-4 pb-[calc(var(--tray-under)+1rem)]">
          {actions?.length === 0 && <Nothing under={opened?.under ?? 0} />}
          {actions !== null && actions.length > 0 && (
            <Actions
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
