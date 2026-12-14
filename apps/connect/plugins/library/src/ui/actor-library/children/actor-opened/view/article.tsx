import { GlobeIcon } from 'lucide-react';
import {
  type ReactNode,
  useEffect,
  useState,
  useSyncExternalStore,
} from 'react';
import { Schema } from 'effect';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Drawer,
  DrawerContent,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import { IFrame } from '@kestack/web-platform/ui/components/iframe';
import {
  Tabs,
  TabsList,
  TabsPanel,
  TabsPanels,
  TabsTab,
} from '@kestack/web-platform/ui/components/tabs';
import type { Block, Notes } from '../../../../../actions.ts';
import { Link } from '@kestack/connect-plugin/ui';
import { Poster } from '../../../view/shared/index.ts';
import { Tab, tabOf, tabsOf } from '../logic/shared/index.ts';
import { Absent, Quiet } from './absent.tsx';
import type { Self } from './props.ts';
import { Status } from './status.tsx';
import { Summary } from './summary.tsx';

const isTab = Schema.is(Tab);

const SANDBOX =
  'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms';

const canFrame = (link: string) => new URL(link).protocol === 'https:';

const FRAMES = /^(frame|child)-src/;

const useFramesRefused = () => {
  const [refused, setRefused] = useState(false);
  useEffect(() => {
    const seen = (event: SecurityPolicyViolationEvent) => {
      if (FRAMES.test(event.effectiveDirective)) setRefused(true);
    };
    document.addEventListener('securitypolicyviolation', seen);
    return () => document.removeEventListener('securitypolicyviolation', seen);
  }, []);
  return refused;
};

const watchConnected = (changed: () => void) => {
  window.addEventListener('online', changed);
  window.addEventListener('offline', changed);
  return () => {
    window.removeEventListener('online', changed);
    window.removeEventListener('offline', changed);
  };
};

const useConnected = () =>
  useSyncExternalStore(
    watchConnected,
    () => navigator.onLine,
    () => true,
  );

const COLUMN = 'mx-auto w-full max-w-2xl';

const BLOCKS: Readonly<Record<Block['kind'], (text: string) => ReactNode>> = {
  heading: (text) => (
    <h2 className="pt-4 text-lede font-semibold text-balance">{text}</h2>
  ),
  text: (text) => <p>{text}</p>,
  item: (text) => (
    <p className="relative pl-5 before:absolute before:left-1 before:text-muted-foreground before:content-['•']">
      {text}
    </p>
  ),
  quote: (text) => (
    <blockquote className="border-l-2 border-border pl-4 text-muted-foreground">
      {text}
    </blockquote>
  ),
  code: (text) => (
    <pre className="overflow-x-auto rounded-lg bg-muted p-3 text-caption">
      <code>{text}</code>
    </pre>
  ),
};

function Reading({ text }: { readonly text: Notes['text'] }) {
  if (!text.ready)
    return <Quiet>{text.why ?? 'There is no text to read.'}</Quiet>;
  return (
    <div className="flex flex-col gap-4 text-[1.0625rem]/7 text-pretty wrap-anywhere">
      {text.blocks.map(({ kind, text: said }, index) => (
        <div key={`${index}:${kind}`}>{BLOCKS[kind](said)}</div>
      ))}
    </div>
  );
}

function OpenPage({ url }: { readonly url: string }) {
  return (
    <Button variant="secondary" size="sm" render={<Link href={url} />}>
      <GlobeIcon aria-hidden /> Open the web page
    </Button>
  );
}

function Column({ children }: { readonly children: ReactNode }) {
  return (
    <div className="-mx-4 min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 pt-3 pb-8 @3xl/page:-mx-8 @3xl/page:px-8">
      <div className={`${COLUMN} flex flex-col gap-5`}>{children}</div>
    </div>
  );
}

function Words({ self }: { readonly self: Self }) {
  const { item } = self.props;
  const notes = self.data.read.value?.notes ?? null;
  return (
    <Column>
      <Poster
        computer={item.computer}
        file={item.pictureUrl}
        className="aspect-video w-full rounded-2xl bg-muted object-cover"
      />
      <div className="flex flex-col items-start gap-3">
        {item.about !== '' && (
          <p className="text-body text-pretty text-muted-foreground">
            {item.about}
          </p>
        )}
        <OpenPage url={item.url} />
      </div>
      {item.state !== 'ready' ? null : notes === null ? (
        <Absent self={self} what="summary and text" />
      ) : item.want === 'summary' ? (
        <Summary summary={notes.summary} version="original" onSeek={null} />
      ) : (
        <Reading text={notes.text} />
      )}
    </Column>
  );
}

const NOTES = 'px-(--surface-gutter) pb-4';

function NotesDrawer({
  self,
  tabs,
}: {
  readonly self: Self;
  readonly tabs: ReadonlyArray<Tab>;
}) {
  const notes = self.data.read.value?.notes ?? null;
  const picked = tabOf(self);
  const tab = tabs.includes(picked) ? picked : 'summary';
  return (
    <Drawer
      open={self.props.noted}
      onOpenChange={(open) => {
        if (!open) self.send({ _tag: 'NotesLeft' });
      }}
    >
      <DrawerContent className="sm:max-w-2xl">
        <DrawerTitle className={tabs.length > 1 ? 'sr-only' : ''}>
          Summary
        </DrawerTitle>
        <Tabs
          fill
          value={tab}
          onValueChange={(next) => {
            if (isTab(next)) self.send({ _tag: 'TabPicked', tab: next });
          }}
          className="min-h-[50dvh]"
        >
          {tabs.length > 1 && (
            <TabsList aria-label="What to show">
              <TabsTab value="summary">Summary</TabsTab>
              <TabsTab value="read">Text</TabsTab>
            </TabsList>
          )}
          <TabsPanels className="-mx-(--surface-gutter)">
            <TabsPanel value="summary" className={NOTES}>
              {notes === null ? (
                <Absent self={self} what="summary and text" />
              ) : (
                <Summary
                  summary={notes.summary}
                  version="original"
                  onSeek={null}
                />
              )}
            </TabsPanel>
            {tabs.length > 1 && (
              <TabsPanel value="read" className={NOTES}>
                {notes === null ? (
                  <Absent self={self} what="summary and text" />
                ) : (
                  <Reading text={notes.text} />
                )}
              </TabsPanel>
            )}
          </TabsPanels>
        </Tabs>
      </DrawerContent>
    </Drawer>
  );
}

export function Article({ self }: { readonly self: Self }) {
  const { item } = self.props;
  const connected = useConnected();
  const refused = useFramesRefused();
  const framed =
    item.state === 'ready' &&
    item.framed &&
    connected &&
    !refused &&
    canFrame(item.url);
  return (
    <>
      <div className={COLUMN}>
        <Status self={self} />
      </div>
      {framed ? (
        <IFrame
          src={item.url}
          title={item.title}
          sandbox={SANDBOX}
          referrerPolicy="no-referrer"
          className="-mx-4 min-h-0 flex-1 @3xl/page:-mx-8"
        />
      ) : (
        <Words self={self} />
      )}
      <NotesDrawer self={self} tabs={framed ? tabsOf(self) : ['summary']} />
    </>
  );
}
