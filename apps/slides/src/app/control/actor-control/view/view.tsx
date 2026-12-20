import { useCallback, useEffect } from 'react';
import { LayoutGrid, Play, Square } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';

import { Button, Pill } from '../../../view/shared/index.ts';
import type { ControlShape } from '../shape.ts';
import {
  isWatched,
  type unwatchedSources,
  type selectedWindow,
  type watchedSources,
} from '../shared/index.ts';
import { Console } from './console.tsx';
import { Framer } from './framer.tsx';
import { DeckSwitcher } from './deck-switcher.tsx';
import { SlideList } from './slide-list.tsx';
import { SetupDeck, SetupWindowsOnly } from './setup.tsx';
import { StageOptions } from './stage-options.tsx';
import { WindowsPanel } from './windows-panel.tsx';

type BodyProps = ViewPropsOf<typeof ControlShape> & {
  readonly live: string | null;
  readonly current: number;
  readonly summary: string;
  readonly unwatched: ReturnType<typeof unwatchedSources>;
  readonly watchedList: ReturnType<typeof watchedSources>;
  readonly framing: ReturnType<typeof selectedWindow>;
};

export function Body({
  root,
  model,
  state,
  send,
  live,
  current,
  summary,
  unwatched,
  watchedList,
  framing,
}: BodyProps) {
  const playing = state._tag === 'Playing';
  const report = state._tag === 'Playing' ? state.report : null;
  const reload = useCallback(() => send({ _tag: 'Reloaded' }), [send]);
  const closeFramer = useCallback(
    () => send({ _tag: 'Selected', id: null }),
    [send],
  );

  useEffect(() => {
    const pressed = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement) return;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown')
        send({ _tag: 'Stepped', by: 1 });
      else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp')
        send({ _tag: 'Stepped', by: -1 });
      else return;
      event.preventDefault();
    };
    window.addEventListener('keydown', pressed);
    return () => window.removeEventListener('keydown', pressed);
  }, [send]);

  return (
    <div {...root} className="flex h-full flex-col">
      <header className="drag relative z-10 flex h-[60px] shrink-0 items-center justify-between gap-4 border-b border-line pr-4 pl-[84px]">
        <div className="flex min-w-0 items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            icon={<LayoutGrid className="size-3.5" />}
            onClick={() => send({ _tag: 'DecksOpened' })}
            title="Open the Library"
          >
            Decks
          </Button>
          <span className="h-5 w-px bg-line" />
          <DeckSwitcher
            deck={model.deck}
            title={model.title}
            summary={summary}
            decks={model.decks}
            onSwitch={(deck) => send({ _tag: 'Switched', deck })}
          />
        </div>
        <div className="flex shrink-0 items-center gap-3">
          {playing &&
            (live !== null ? (
              <Pill tone="live">
                Live ·{' '}
                {watchedList.find((each) => each.id === live)?.app ?? 'window'}
              </Pill>
            ) : report?.showing._tag === 'Waiting' ? (
              <Pill>Waiting for a window</Pill>
            ) : (
              <Pill tone="spot">
                <span className="tabular">
                  On Stage · slide {(report?.slide ?? 0) + 1}
                </span>
              </Pill>
            ))}
          {playing ? (
            <Button
              variant="danger"
              icon={<Square className="size-3" fill="currentColor" />}
              onClick={() => send({ _tag: 'Ended' })}
            >
              End Show
            </Button>
          ) : (
            <Button
              variant="primary"
              icon={<Play className="size-3.5" fill="currentColor" />}
              onClick={() => send({ _tag: 'Started' })}
              disabled={model.deck === null && model.watched.length === 0}
            >
              Open Stage
            </Button>
          )}
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        {model.deck !== null && framing === null && (
          <nav
            aria-label="Slides"
            className="w-56 shrink-0 overflow-y-auto border-r border-line px-2 py-3"
          >
            <SlideList
              slides={model.slides}
              current={current}
              onPick={(slide) =>
                send(
                  playing
                    ? { _tag: 'Went', slide, step: 0 }
                    : { _tag: 'Previewed', slide },
                )
              }
            />
          </nav>
        )}

        <main className="flex min-w-0 flex-1 flex-col">
          {framing !== null ? (
            <Framer
              key={`${framing.id}:${framing.open}`}
              id={framing.id}
              app={framing.app}
              title={framing.source?.title ?? framing.title}
              open={framing.open}
              frame={framing.frame}
              live={live === framing.id}
              playing={playing}
              onFrame={(frame) =>
                send({ _tag: 'Framed', id: framing.id, frame })
              }
              onShow={() => send({ _tag: 'Picked', id: framing.id })}
              onClose={closeFramer}
            />
          ) : model.deck === null ? (
            <SetupWindowsOnly count={model.watched.length} playing={playing} />
          ) : playing ? (
            <Console
              deck={model.deck}
              slides={model.slides}
              slide={report?.slide ?? 0}
              step={report?.step ?? 0}
              live={live}
            />
          ) : (
            <SetupDeck
              deck={model.deck}
              slides={model.slides}
              preview={model.preview}
              onLoaded={(title, slides) =>
                send({ _tag: 'Loaded', title, slides })
              }
            />
          )}
        </main>

        <aside className="flex w-[340px] shrink-0 flex-col border-l border-line bg-[oklch(0.17_0.004_270)]">
          <WindowsPanel
            playing={playing}
            hasDeck={model.deck !== null}
            live={live}
            follow={model.follow}
            watched={watchedList}
            unwatched={unwatched}
            permission={model.permission}
            isWatched={(id) => isWatched(model.watched, id)}
            selected={model.selected}
            onPick={(id) =>
              send(playing ? { _tag: 'Picked', id } : { _tag: 'Selected', id })
            }
            onToggle={(source) => send({ _tag: 'Toggled', source })}
            onSettings={() => send({ _tag: 'SettingsOpened' })}
            reloading={model.reloading}
            onReload={reload}
          />
          <StageOptions
            follow={model.follow}
            onFollow={(follow) => send({ _tag: 'Followed', follow })}
            stageSize={model.stageSize}
            pinned={model.onTop}
            hidden={model.hidden}
            playing={playing}
            onStageSize={(size) => send({ _tag: 'Resized', size })}
            onPin={(onTop) => send({ _tag: 'Pinned', onTop })}
            onHide={(hidden) => send({ _tag: 'Hid', hidden })}
          />
        </aside>
      </div>
    </div>
  );
}
