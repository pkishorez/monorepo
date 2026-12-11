import { type ReactNode, useState } from 'react';
import { IFrame } from '@kestack/web-platform/ui/components/iframe';
import type { Block, Notes } from '../../../../../actions.ts';
import { tabOf, tabsOf } from '../logic/shared/index.ts';
import { Absent, Quiet } from './absent.tsx';
import type { Self } from './props.ts';
import { Status } from './status.tsx';
import { Summary } from './summary.tsx';
import { Sections } from './sections.tsx';

const COLUMN = 'mx-auto w-full max-w-2xl';

const SANDBOX =
  'allow-scripts allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-forms';

const canFrame = (link: string) => {
  const { origin, protocol } = new URL(link);
  return protocol === 'https:' && origin !== window.location.origin;
};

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

function Opening({ self }: { readonly self: Self }) {
  const { item } = self.props;
  return (
    <>
      {item.picture !== null && (
        <img
          src={item.picture}
          alt=""
          referrerPolicy="no-referrer"
          className="aspect-video w-full rounded-2xl bg-muted object-cover"
        />
      )}
      {item.about !== '' && (
        <p className="text-body text-pretty text-muted-foreground">
          {item.about}
        </p>
      )}
    </>
  );
}

function Page({ self }: { readonly self: Self }) {
  const { item } = self.props;
  const shown = tabOf(self) === 'page';
  const [visited, setVisited] = useState(shown);
  if (shown && !visited) setVisited(true);
  return visited ? (
    <IFrame
      src={item.url}
      title={item.title}
      sandbox={SANDBOX}
      referrerPolicy="no-referrer"
      className="h-full"
    />
  ) : (
    <div className="h-full" />
  );
}

export function Article({ self }: { readonly self: Self }) {
  const { item } = self.props;
  const read = self.data.read.value;
  const notes = read?.notes ?? null;
  const tabs = tabsOf(self).filter(
    (tab) => tab !== 'page' || canFrame(item.url),
  );
  if (item.state !== 'ready')
    return (
      <div
        className={`${COLUMN} flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain py-3`}
      >
        <Status self={self} />
        <Opening self={self} />
      </div>
    );
  return (
    <>
      {item.online && item.error !== null && (
        <div className={COLUMN}>
          <Status self={self} />
        </div>
      )}
      <Sections
        self={self}
        tabs={tabs}
        column={COLUMN}
        panels={{
          summary: (
            <div className={`${COLUMN} flex flex-col gap-5`}>
              <Opening self={self} />
              {notes === null ? (
                <Absent self={self} what="summary and text" />
              ) : (
                <Summary
                  summary={notes.summary}
                  version="original"
                  onSeek={null}
                />
              )}
            </div>
          ),
          read: (
            <div className={COLUMN}>
              {notes === null ? (
                <Absent self={self} what="summary and text" />
              ) : (
                <Reading text={notes.text} />
              )}
            </div>
          ),
          page: <Page self={self} />,
        }}
      />
    </>
  );
}
