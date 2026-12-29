import {
  TabBar,
  TabBarGroup,
  TabBarItem,
} from '@kestack/web-platform/ui/blocks/tab-bar';
import { LibraryIcon, BookmarkIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { IFrame } from '@kestack/web-platform/ui/components/iframe';
import {
  DismissRegion,
  ImmersiveView,
} from '@kestack/web-platform/ui/blocks/immersive-view';
import { THEME_ATTRIBUTE } from '@kestack/web-platform/ui/foundations';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import { ChevronDownIcon, PlayIcon } from 'lucide-react';
import { Player } from './player.tsx';

const titles = [
  'First light',
  'Finding a horizon',
  'The blue hour',
  'Framing the sky',
  'Reading color',
  'Finding a silhouette',
  'Tracing the ridge',
  'Making space',
  'Slow exposure',
  'Light and shadow',
  'A quiet landscape',
  'The last frame',
];
type Item = {
  readonly title: string;
  readonly video: boolean;
  readonly image: string;
  readonly source: HTMLElement;
};
type Mode = 'offline' | 'video' | 'reader' | 'library';

export function Library({ mode }: { readonly mode: Mode }) {
  const [item, open] = useState<Item | null>(null);
  const [leaving, leave] = useState(false);
  const positions = useRef(new Map<string, number>());
  const [bookmarks, showBookmarks] = useState(false);
  const [saved, save] = useState<readonly string[]>([]);
  const [online, connect] = useState(true);
  const [progress, setProgress] = useState(0);
  const [working, run] = useState(false);
  useEffect(() => {
    if (!working || !online) return;
    if (progress >= 100) {
      run(false);
      return;
    }
    const timer = setTimeout(() => setProgress(progress + 5), 250);
    return () => clearTimeout(timer);
  }, [progress, online, working]);
  function card(title: string, video: boolean) {
    const large = mode !== 'library';
    const image = large
      ? '/first-light.jpg'
      : '/study-' + (titles.indexOf(title) % 3) + '.jpg';
    return (
      <button
        key={title}
        type="button"
        disabled={!online && progress < 100}
        onClick={(event) =>
          open({
            title,
            video,
            image,
            source:
              event.currentTarget.querySelector<HTMLElement>('[data-thumb]') ??
              event.currentTarget,
          })
        }
        className={`group flex w-full gap-4 rounded-xl py-3 text-left outline-none [-webkit-tap-highlight-color:transparent] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring disabled:opacity-50 ${large ? 'flex-col' : 'items-center'}`}
      >
        <span
          data-thumb
          {...(video ? {} : { [THEME_ATTRIBUTE]: 'paper' })}
          className={`relative grid aspect-video shrink-0 place-items-center overflow-hidden rounded-xl bg-muted shadow-[0_0_0_1px_oklch(0_0_0/0.06)] transition-[scale] duration-150 ease-out group-active:scale-97 ${large ? 'w-full' : 'w-28'}`}
        >
          {video ? (
            <>
              <img
                alt=""
                src={image}
                className="absolute inset-0 size-full object-cover"
              />
              <PlayIcon
                aria-hidden
                className={`relative rounded-full bg-black/40 fill-white text-white backdrop-blur-md ${large ? 'size-14 p-4' : 'size-8 p-2'}`}
              />
            </>
          ) : (
            <span
              aria-hidden
              className={`absolute inset-0 bg-background font-serif text-foreground ${large ? 'p-6' : 'p-2.5'}`}
            >
              <span
                className={`block font-sans font-semibold tracking-wide text-muted-foreground uppercase ${large ? 'text-xs' : 'text-[0.5rem]'}`}
              >
                Field notes
              </span>
              <span
                className={`mt-1 block leading-none tracking-tight ${large ? 'text-4xl' : 'text-sm'}`}
              >
                {title}
              </span>
            </span>
          )}
        </span>
        <span>
          <span className="block text-label">{title}</span>
          <span className="text-caption text-muted-foreground">
            {video ? 'Video · 0:24' : 'Article · 2 min'}
            {saved.includes(title) ? ' · Saved' : ''}
          </span>
        </span>
      </button>
    );
  }
  return (
    <>
      {mode === 'library' ? (
        <>
          <div hidden={bookmarks} className="flex min-h-0 flex-1 flex-col">
            <Tabs fill defaultValue="next">
              <TabsList aria-label="Library" className="w-full">
                <TabsTab value="next">Up next</TabsTab>
                <TabsTab value="vault">Vault</TabsTab>
              </TabsList>
              <TabsPanels>
                {['next', 'vault'].map((name, i) => (
                  <TabsPanel key={name} value={name}>
                    {titles.map((_, index) =>
                      card(
                        titles[i ? titles.length - 1 - index : index]!,
                        (index + i) % 2 === 0,
                      ),
                    )}
                    <div aria-hidden className="h-28" />
                  </TabsPanel>
                ))}
              </TabsPanels>
            </Tabs>
          </div>
          <div hidden={!bookmarks} className="min-h-0 flex-1 overflow-y-auto">
            <h2 className="text-label">Saved articles</h2>
            {saved.length ? (
              saved.map((title) => card(title, false))
            ) : (
              <p className="py-5 text-muted-foreground">
                Open an article in Library and choose Save to find it here.
              </p>
            )}
            <div aria-hidden className="h-28" />
          </div>
          <div
            className={`pointer-events-none absolute inset-x-0 bottom-0 transition-[translate] duration-300 ease-out motion-reduce:transition-none ${item && !leaving ? 'translate-y-full' : ''}`}
          >
            <div
              aria-hidden
              className="absolute inset-x-0 bottom-0 h-32 bg-linear-to-t from-background from-30% to-transparent"
            />
            <TabBar
              aria-label="Places"
              className="pointer-events-none relative bg-transparent"
            >
              <TabBarGroup className="pointer-events-auto">
                <TabBarItem
                  aria-label="Library"
                  current={!bookmarks}
                  onClick={() => showBookmarks(false)}
                >
                  <LibraryIcon aria-hidden />
                </TabBarItem>
                <TabBarItem
                  aria-label="Saved"
                  current={bookmarks}
                  onClick={() => showBookmarks(true)}
                >
                  <BookmarkIcon aria-hidden />
                </TabBarItem>
              </TabBarGroup>
            </TabBar>
          </div>
        </>
      ) : (
        <div className="overflow-y-auto">
          {card(
            mode === 'reader' ? 'Finding a horizon' : 'First light',
            mode !== 'reader',
          )}
          {mode === 'offline' && (
            <div className="mt-4 space-y-4 border-t border-border pt-4">
              <p role="status">
                {progress === 100
                  ? 'Available offline'
                  : !online
                    ? 'Offline · Reconnect to resume'
                    : working
                      ? 'Downloading…'
                      : progress
                        ? 'Download paused'
                        : 'Keep this lesson on your device'}
              </p>
              <progress
                className="w-full"
                aria-label="Download"
                max={100}
                value={progress}
              />
              <div className="flex flex-wrap gap-2">
                {progress === 100 ? (
                  <Button variant="secondary" onClick={() => setProgress(0)}>
                    Remove download
                  </Button>
                ) : (
                  <Button disabled={!online} onClick={() => run(!working)}>
                    {working ? 'Pause' : progress ? 'Resume' : 'Download'}
                  </Button>
                )}
                <Button
                  variant="secondary"
                  onClick={() => {
                    connect(!online);
                    run(false);
                  }}
                >
                  {online ? 'Go offline' : 'Reconnect'}
                </Button>
              </div>
              <p className="text-caption text-muted-foreground">
                This simulates a download. Your network settings and files stay
                unchanged.
              </p>
            </div>
          )}
        </div>
      )}
      {item && (
        <ImmersiveView
          title={item.title}
          source={item.source}
          onCloseStart={() => leave(true)}
          onClose={() => {
            open(null);
            leave(false);
          }}
        >
          {(close) =>
            item.video ? (
              <Player
                title={item.title}
                poster={item.image}
                start={positions.current.get(item.title) ?? 0}
                remember={(time) => positions.current.set(item.title, time)}
                close={close}
              />
            ) : (
              <div
                {...{ [THEME_ATTRIBUTE]: 'paper' }}
                className="flex min-h-0 flex-1 flex-col bg-background text-foreground"
              >
                <DismissRegion>
                  <header className="flex items-center gap-2 px-2 pt-1">
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Close article"
                      onClick={close}
                    >
                      <ChevronDownIcon />
                    </Button>
                    <p className="min-w-0 flex-1 truncate text-center text-label">
                      {item.title}
                    </p>
                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Save"
                      aria-pressed={saved.includes(item.title)}
                      onClick={() =>
                        save(
                          saved.includes(item.title)
                            ? saved.filter((t) => t !== item.title)
                            : [...saved, item.title],
                        )
                      }
                    >
                      <BookmarkIcon
                        className={
                          saved.includes(item.title)
                            ? 'fill-current text-foreground'
                            : undefined
                        }
                      />
                    </Button>
                  </header>
                </DismissRegion>
                <IFrame
                  title={item.title}
                  sandbox=""
                  className="min-h-0 flex-1"
                  src="/field-notes.html"
                />
              </div>
            )
          }
        </ImmersiveView>
      )}
    </>
  );
}
