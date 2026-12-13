import {
  TabBar,
  TabBarGroup,
  TabBarItem,
} from '@kestack/web-platform/ui/blocks/tab-bar';
import { LibraryIcon, BookmarkIcon } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { Button } from '@kestack/web-platform/ui/components/button';
import { IFrame } from '@kestack/web-platform/ui/components/iframe';
import { ImmersiveView } from '@kestack/web-platform/ui/blocks/immersive-view';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import { FileTextIcon, PlayIcon, XIcon } from 'lucide-react';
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
        className={`flex w-full gap-4 rounded-xl py-3 text-left transition-opacity active:opacity-70 disabled:opacity-50 ${large ? 'flex-col' : 'items-center'}`}
      >
        <span
          data-thumb
          className={`relative grid aspect-video shrink-0 place-items-center overflow-hidden rounded-xl bg-muted ${large ? 'w-full' : 'w-28'}`}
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
            <FileTextIcon
              aria-hidden
              className="size-8 text-muted-foreground"
            />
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
          </div>
          <div
            className={`transition-transform duration-200 motion-reduce:transition-none ${item ? 'translate-y-full' : ''}`}
          >
            <TabBar aria-label="Places">
              <TabBarGroup>
                <TabBarItem
                  aria-label="Library"
                  current={!bookmarks}
                  onClick={() => showBookmarks(false)}
                >
                  <LibraryIcon aria-hidden />
                  Library
                </TabBarItem>
                <TabBarItem
                  aria-label="Saved"
                  current={bookmarks}
                  onClick={() => showBookmarks(true)}
                >
                  <BookmarkIcon aria-hidden />
                  Saved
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
          onClose={() => open(null)}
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
              <>
                <IFrame
                  title={item.title}
                  sandbox=""
                  className="min-h-0 flex-1"
                  src="/field-notes.html"
                />
                <div className="flex justify-between border-t border-border p-2">
                  <Button variant="ghost" onClick={close}>
                    <XIcon />
                    Close
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() =>
                      save(
                        saved.includes(item.title)
                          ? saved.filter((t) => t !== item.title)
                          : [...saved, item.title],
                      )
                    }
                  >
                    {saved.includes(item.title) ? 'Unsave' : 'Save'}
                  </Button>
                </div>
              </>
            )
          }
        </ImmersiveView>
      )}
    </>
  );
}
