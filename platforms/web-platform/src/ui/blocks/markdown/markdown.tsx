import {
  createContext,
  Fragment,
  memo,
  useContext,
  useMemo,
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
} from 'react';
import ReactMarkdown, {
  type Components,
  type ExtraProps,
} from 'react-markdown';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';
import { cn } from '../../foundations/index.ts';
import { Code } from '../code/index.ts';
import { Gallery, GalleryItem } from '../gallery/index.ts';
import { blocksOf, listsApart } from './blocks.ts';
import {
  CODE_CLASS,
  IMAGE_CLASS,
  LINK_CLASS,
  MEDIA_CLASS,
  ROOT_CLASS,
  TABLE_CLASS,
  TABLE_SCROLL_CLASS,
  TD_CLASS,
  TH_CLASS,
  VIDEO_CLASS,
  WRAPPED_CLASS,
} from './styles.ts';

/*
 * Markdown, drawn again only when its text or its look changes, and then
 * a block at a time (`blocks.ts`): words streaming in at its end parse
 * and draw again only its last block, however long it is. What draws it
 * may wrap each block (`block`), and leave its first ones out (`from`),
 * as a list that draws only what is near the view does; the blocks are
 * `blocksOf` its text. Its plugins and components are the same on every
 * draw: a component made anew each time is a new kind of element to
 * React, which would take down and build again everything under it, its
 * code blocks highlighted again from nothing. What a link click does,
 * and whether a block is still arriving, reach them through context. A
 * list a model wrote straight under a label line is set apart from it
 * first (`listsApart`), so it reads as a list.
 *
 * With `breaks`, a single newline breaks the line, as it does in a
 * letter and in MarkdownEditor, instead of running on as a space.
 *
 * Code is the Code block, highlighted once its block has finished
 * arriving. Pictures open in the Gallery; a picture whose address is a
 * video's plays where it is.
 */

type OnLinkClick = (href: string) => boolean | void;

const LinkClick = createContext<OnLinkClick | undefined>(undefined);

/** Whether the block drawn is the last one, while more of it is arriving. */
const Streaming = createContext(false);

const remarkPlugins = [remarkGfm];

const breakingPlugins = [remarkGfm, remarkBreaks];

/** Whether a single newline breaks the line. */
const Breaks = createContext(false);

/** A link that leaves the app: it opens in a new tab, and tells the page nothing. */
const AWAY = /^(?:[a-z][a-z\d+.-]*:)?\/\//i;

/** An address of a video, by its extension: it plays in place of a picture. */
const VIDEO = /\.(mp4|webm|mov|m4v|ogv)(?:[?#].*)?$/i;

type Node = ExtraProps['node'];

/** The parts of a paragraph, leaving out the spaces between them. */
const partsOf = (node: Node) =>
  (node?.children ?? []).filter(
    (child) => !(child.type === 'text' && child.value.trim() === ''),
  );

/*
 * A paragraph that is only bold words, with a colon at most after them, is
 * how a model writes a section's label: it is drawn as a small heading,
 * further from what is above it than from what it leads.
 */
const isLabel = (node: Node) => {
  const parts = partsOf(node);
  const [first, after] = parts;
  return (
    first?.type === 'element' &&
    first.tagName === 'strong' &&
    (parts.length === 1 ||
      (parts.length === 2 &&
        after?.type === 'text' &&
        after.value.trim() === ':'))
  );
};

/** A paragraph that holds a picture: drawn as a row of them, not a line of words. */
const holdsMedia = (node: Node) =>
  partsOf(node).some(
    (part) => part.type === 'element' && part.tagName === 'img',
  );

const components: Components = {
  a: function MarkdownLink({ href, children, node: _node, ...rest }) {
    const onLinkClick = useContext(LinkClick);
    const away = href !== undefined && AWAY.test(href);
    return (
      <a
        href={href}
        {...rest}
        target={away ? '_blank' : undefined}
        rel={away ? 'noreferrer' : undefined}
        onClick={(event: MouseEvent<HTMLAnchorElement>) => {
          if (href !== undefined && onLinkClick?.(href) === true) {
            event.preventDefault();
          }
        }}
        className={LINK_CLASS}
      >
        {children}
      </a>
    );
  },
  p: function MarkdownParagraph({ children, node }) {
    if (holdsMedia(node)) return <div className={MEDIA_CLASS}>{children}</div>;
    return isLabel(node) ? <p data-label="">{children}</p> : <p>{children}</p>;
  },
  img: function MarkdownImage({ src, alt }) {
    if (typeof src !== 'string' || src === '') return null;
    if (VIDEO.test(src))
      return (
        <video
          src={src}
          aria-label={alt || undefined}
          controls
          playsInline
          preload="metadata"
          className={VIDEO_CLASS}
        />
      );
    return (
      <GalleryItem
        aria-label={alt || 'Picture'}
        caption={alt || undefined}
        view={<img src={src} alt={alt ?? ''} />}
      >
        <img src={src} alt={alt ?? ''} className={IMAGE_CLASS} />
      </GalleryItem>
    );
  },
  pre: function MarkdownPre({ children }) {
    return <>{children}</>;
  },
  code: MarkdownCode,
  table: function MarkdownTable({ children }) {
    return (
      <div className={TABLE_SCROLL_CLASS}>
        <table className={TABLE_CLASS}>{children}</table>
      </div>
    );
  },
  th: function MarkdownTh({ children }) {
    return <th className={TH_CLASS}>{children}</th>;
  },
  td: function MarkdownTd({ children }) {
    return <td className={TD_CLASS}>{children}</td>;
  },
};

export type MarkdownProps = {
  /** The Markdown. */
  readonly children: string;
  /** For placing it, and setting how its words break. Added last. */
  readonly className?: string;
  /** Return true to take over the navigation for that href. */
  readonly onLinkClick?: OnLinkClick;
  /** Wraps each block drawn, by its place among them all. */
  readonly block?: (at: number, drawn: ReactNode) => ReactNode;
  /** The first block drawn; those before it are left out. */
  readonly from?: number;
  /** More is arriving at its end: its last block's code stays plain until it stops. */
  readonly streaming?: boolean;
  /** A single newline breaks the line, as in a letter, instead of running on. */
  readonly breaks?: boolean;
};

export const Markdown = memo(function Markdown({
  children,
  className,
  onLinkClick,
  block,
  from = 0,
  streaming = false,
  breaks = false,
}: MarkdownProps) {
  const blocks = useMemo(() => blocksOf(listsApart(children)), [children]);
  const last = blocks.length - 1;
  return (
    <div className={cn(ROOT_CLASS, block && WRAPPED_CLASS, className)}>
      <LinkClick.Provider value={onLinkClick}>
        <Breaks.Provider value={breaks}>
          <Gallery>
            {blocks.slice(from).map((text, each) => {
              const at = from + each;
              const drawn = (
                <Streaming.Provider key={at} value={streaming && at === last}>
                  <Block text={text} />
                </Streaming.Provider>
              );
              return block ? (
                <Fragment key={at}>{block(at, drawn)}</Fragment>
              ) : (
                drawn
              );
            })}
          </Gallery>
        </Breaks.Provider>
      </LinkClick.Provider>
    </div>
  );
});

/** One top-level block, parsed and drawn again only as its own text changes. */
const Block = memo(function Block({ text }: { readonly text: string }) {
  const breaks = useContext(Breaks);
  return (
    <ReactMarkdown
      remarkPlugins={breaks ? breakingPlugins : remarkPlugins}
      components={components}
    >
      {text}
    </ReactMarkdown>
  );
});

/*
 * Code: inline, a chip in the line; a block, fenced or indented, with a
 * language or without, the Code block, flush with the text's edge. A
 * block's text always ends in a newline; inline code never holds one, so
 * that is what tells them apart, since the `pre` around a block is
 * dropped.
 */
function MarkdownCode({ className, children }: ComponentProps<'code'>) {
  const streaming = useContext(Streaming);
  const text = String(children);
  const language = /language-([\w+#.-]+)/.exec(className ?? '')?.[1];
  if (language === undefined && !text.includes('\n')) {
    return <code className={className}>{children}</code>;
  }
  return (
    <div className={CODE_CLASS}>
      <Code language={language} streaming={streaming}>
        {text}
      </Code>
    </div>
  );
}
