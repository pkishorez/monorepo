import type { ReactNode } from 'react';
import {
  type AnyCard,
  Card,
  type CardProps,
  Plugin,
} from '@kestack/connect-plugin/ui';
import {
  type Item,
  removeItem,
  retryItem,
  saveItem,
  trimItem,
  wantItem,
} from '../../../actions.ts';
import { cleanLink, isVideoLink, siteOf } from '../../../links.ts';
import { LibraryPlugin } from '../../../plugin.ts';
import type { Kind, Want } from '../../../tables.ts';
import { choicesOf, chosenOf } from './wants.ts';

const library = Plugin.client(LibraryPlugin);

const TRIMS: Readonly<Record<string, string>> = {
  fillers: 'Only ums and uhs',
  light: 'Light: fillers, long pauses and ads',
  normal: 'Normal: also small talk, repeats and tangents',
  heavy: 'Heavy: also anecdotes and long introductions',
};

const KINDS: Readonly<Record<Kind, string>> = {
  video: 'Video',
  bookmark: 'Bookmark',
};

function Rows({
  rows,
}: {
  readonly rows: ReadonlyArray<readonly [string, ReactNode]>;
}) {
  return (
    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-body">
      {rows.map(([label, value]) => (
        <div key={label} className="contents">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="min-w-0 break-words">{value}</dd>
        </div>
      ))}
    </dl>
  );
}

function Kept({ kind, want }: { readonly kind: Kind; readonly want: Want }) {
  const choice = choicesOf(kind).find(
    (each) => each.want === chosenOf(kind, want),
  );
  return choice === undefined ? (
    want
  ) : (
    <>
      {choice.title}
      <span className="block text-caption text-muted-foreground">
        {choice.text}
      </span>
    </>
  );
}

function Named({ item }: { readonly item: Item }) {
  return (
    <div className="min-w-0">
      <p className="text-label text-pretty">{item.title}</p>
      <p className="truncate text-caption text-muted-foreground">
        {KINDS[item.kind]} · {item.source || siteOf(item.url)}
      </p>
    </div>
  );
}

const placeOf = (next: boolean | undefined, folder: string | undefined) =>
  next === false ? `Vault, ${folder ?? 'Unsorted'}` : 'Up next';

function Saving({ input }: CardProps<typeof saveItem, undefined>) {
  const link = cleanLink(input.url);
  const kind: Kind =
    input.kind ?? (link !== null && isVideoLink(link) ? 'video' : 'bookmark');
  return (
    <div className="flex flex-col gap-3">
      <div className="min-w-0">
        <p className="text-label">
          {KINDS[kind]} · {link === null ? input.url : siteOf(link)}
        </p>
        <p className="truncate text-caption text-muted-foreground">
          {link ?? input.url}
        </p>
      </div>
      <Rows
        rows={[
          ['Keep', <Kept kind={kind} want={input.want ?? 'ready'} />],
          ['Save to', placeOf(input.next, input.folder)],
          ...(input.trim !== undefined && kind === 'video'
            ? ([['Trim', TRIMS[input.trim] ?? input.trim]] as const)
            : []),
        ]}
      />
    </div>
  );
}

const itemOf = (id: string, computer: string) =>
  library.on(computer).item_info({ id });

export const cards: ReadonlyArray<AnyCard> = [
  Card.for(saveItem, { render: (props) => <Saving {...props} /> }),
  Card.for(removeItem, {
    load: ({ id }, { computer }) => itemOf(id, computer),
    render: ({ data }) => (
      <div className="flex flex-col gap-2">
        <Named item={data} />
        <p className="text-caption text-muted-foreground">
          {data.kind === 'video'
            ? 'Its video, transcript and summary are deleted from the Computer.'
            : 'Its text and summary are deleted from the Computer.'}
        </p>
      </div>
    ),
  }),
  Card.for(wantItem, {
    load: ({ id }, { computer }) => itemOf(id, computer),
    render: ({ input, data }) => (
      <div className="flex flex-col gap-3">
        <Named item={data} />
        <Rows
          rows={[
            ['Now', <Kept kind={data.kind} want={data.want} />],
            ['Keep', <Kept kind={data.kind} want={input.want} />],
          ]}
        />
      </div>
    ),
  }),
  Card.for(trimItem, {
    load: ({ id }, { computer }) => itemOf(id, computer),
    render: ({ input, data }) => (
      <div className="flex flex-col gap-3">
        <Named item={data} />
        <Rows rows={[['Trim', TRIMS[input.choice] ?? input.choice]]} />
      </div>
    ),
  }),
  Card.for(retryItem, {
    load: ({ id }, { computer }) => itemOf(id, computer),
    render: ({ data }) => (
      <div className="flex flex-col gap-2">
        <Named item={data} />
        {data.error !== null && (
          <p className="text-caption text-muted-foreground">
            Last time: {data.error}
          </p>
        )}
      </div>
    ),
  }),
];
