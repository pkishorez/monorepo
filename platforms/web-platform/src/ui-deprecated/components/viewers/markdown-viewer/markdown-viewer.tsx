import { CheckIcon, CopyIcon, XIcon } from 'lucide-react';
import {
  createContext,
  Fragment,
  memo,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ComponentProps,
  type MouseEvent,
  type ReactNode,
} from 'react';
import ReactMarkdown, {
  type Components,
  type ExtraProps,
} from 'react-markdown';
import remarkGfm from 'remark-gfm';

import { SourceViewer } from '../source-viewer/index';
import { blocksOf, listsApart } from './blocks';
import { scrollbarStyles } from '#kit/scroll-styles';
import { cn } from '#kit/class-names';

/*
 * Markdown, drawn again only when its text or its look changes, and then
 * a block at a time (`blocks.ts`): words streaming in at its end parse
 * and draw again only its last block, however long it is. What draws it
 * may wrap each block (`block`), and leave its first ones out (`from`),
 * as a list that draws only what is near the view does; the blocks are
 * `blocksOf` its text. Its plugins and
 * components are the same on every draw: a component made anew each time
 * is a new kind of element to React, which would take down and build
 * again everything under it, its code blocks highlighted again from
 * nothing. What a link click does reaches them through context. A list a
 * model wrote straight under a label line is set apart from it first
 * (`listsApart`), so it reads as a list.
 */

type OnLinkClick = (href: string) => boolean | void;

const LinkClick = createContext<OnLinkClick | undefined>(undefined);

const remarkPlugins = [remarkGfm];

/** A link that leaves the app: it opens in a new tab, and tells the page nothing. */
const AWAY = /^(?:[a-z][a-z\d+.-]*:)?\/\//i;

/*
 * A paragraph that is only bold words, with a colon at most after them, is
 * how a model writes a section's label: it is drawn as a small heading,
 * further from what is above it than from what it leads.
 */
const isLabel = (node: ExtraProps['node']) => {
  const parts = (node?.children ?? []).filter(
    (child) => !(child.type === 'text' && child.value.trim() === ''),
  );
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
        className="rounded-[2px] font-semibold text-(--tw-prose-links) underline decoration-current/45 decoration-1 underline-offset-[0.16em] transition-[text-decoration-color] duration-150 ease-out hover:decoration-current focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring motion-reduce:transition-none"
      >
        {children}
      </a>
    );
  },
  p: function MarkdownParagraph({ children, node }) {
    return isLabel(node) ? <p data-label="">{children}</p> : <p>{children}</p>;
  },
  pre: function MarkdownPre({ children }) {
    return <>{children}</>;
  },
  code: MarkdownCode,
  table: function MarkdownTable({ children }) {
    return (
      <div
        className={cn('not-prose my-[1.25em] overflow-x-auto', scrollbarStyles)}
      >
        <table className="w-full border-collapse text-[0.875em] leading-[1.5] wrap-normal text-(--tw-prose-body) tabular-nums">
          {children}
        </table>
      </div>
    );
  },
  th: function MarkdownTh({ children }) {
    return (
      <th className="border-b border-border px-3 py-2 text-start font-medium whitespace-nowrap text-(--tw-prose-headings) first:ps-0">
        {children}
      </th>
    );
  },
  td: function MarkdownTd({ children }) {
    return (
      <td className="border-b border-border/60 px-3 py-2 align-top first:ps-0 [tr:last-child>&]:border-b-0">
        {children}
      </td>
    );
  },
};

const PALETTE = [
  '[--tw-prose-body:color-mix(in_oklab,var(--color-foreground)_86%,transparent)]',
  '[--tw-prose-headings:var(--color-foreground)]',
  '[--tw-prose-lead:var(--color-muted-foreground)]',
  '[--tw-prose-links:var(--color-foreground)]',
  '[--tw-prose-bold:var(--color-foreground)]',
  '[--tw-prose-counters:var(--color-muted-foreground)]',
  '[--tw-prose-bullets:var(--color-muted-foreground)]',
  '[--tw-prose-hr:var(--color-border)]',
  '[--tw-prose-quotes:var(--tw-prose-body)]',
  '[--tw-prose-quote-borders:var(--color-border)]',
  '[--tw-prose-captions:var(--color-muted-foreground)]',
  '[--tw-prose-kbd:var(--color-foreground)]',
  '[--tw-prose-code:var(--color-foreground)]',
  '[--tw-prose-pre-code:var(--color-foreground)]',
  '[--tw-prose-pre-bg:var(--color-muted)]',
  '[--tw-prose-th-borders:var(--color-border)]',
  '[--tw-prose-td-borders:var(--color-border)]',
].join(' ');

export const MarkdownViewer = memo(function MarkdownViewer({
  children,
  className,
  onLinkClick,
  block,
  from = 0,
}: {
  readonly children: string;
  readonly className?: string;
  // Return true to take over the navigation for that href.
  readonly onLinkClick?: OnLinkClick;
  /** Wraps each block drawn, by its place among them all. */
  readonly block?: (at: number, drawn: ReactNode) => ReactNode;
  /** The first block drawn; those before it are left out. */
  readonly from?: number;
}) {
  const blocks = useMemo(() => blocksOf(listsApart(children)), [children]);
  return (
    <div
      className={cn(
        'prose max-w-none',
        // Its colors are the theme's: prose words a step below the ink, so
        // what is bold, a heading or a link stands a step above them, and
        // what only marks, as a list's numbers and rules, is muted.
        PALETTE,
        // A reading measure: 16px on a 27px line; paragraphs further
        // apart than lines, so each reads as one; a list's items nearer
        // than paragraphs, a list inside one a little apart from it.
        'text-[1rem] leading-[1.7] text-pretty',
        'prose-p:my-[1.25em] prose-ul:my-[1.25em] prose-ol:my-[1.25em] prose-li:my-[0.625em] [&_li:first-child]:mt-0 [&_li:last-child]:mb-0 [&_li>:is(ul,ol)]:mt-[0.625em] [&_li>:is(ul,ol)]:mb-0',
        // Headings, and a paragraph of bold words alone, which is how a
        // model writes one: a step or two up in size, not in weight, and
        // three times as far from what they end as from what they lead.
        'prose-headings:font-normal prose-headings:text-balance prose-headings:tracking-[-0.01em] prose-headings:leading-[1.3] prose-headings:mt-[1.8em] prose-headings:mb-[0.6em]',
        'prose-h1:text-[1.375em] prose-h2:text-[1.25em] prose-h3:text-[1.1875em] prose-h4:text-[1em] prose-h4:font-semibold',
        '[&_[data-label]]:mt-[1.8em] [&_[data-label]]:mb-[0.6em] [&_[data-label]]:text-[1.1875em] [&_[data-label]]:leading-[1.3] [&_[data-label]]:tracking-[-0.01em] [&_[data-label]]:text-balance [&_[data-label]]:text-(--tw-prose-headings) [&_[data-label]_strong]:font-normal [&_[data-label]+*]:mt-0',
        // A list hangs its markers in a gutter of its own, muted: a hollow
        // ring, or a number of one width; its words, wrapped or not, line
        // up past it.
        'prose-ol:ps-[2.75em] prose-ul:ps-[2.75em] prose-li:ps-0 marker:tabular-nums',
        'prose-ul:list-none [&_ul>li]:relative [&_ul>li]:before:absolute [&_ul>li]:before:start-[-2.25em] [&_ul>li]:before:top-[0.6625em] [&_ul>li]:before:size-[0.375em] [&_ul>li]:before:rounded-full [&_ul>li]:before:border-[1.5px] [&_ul>li]:before:border-(--tw-prose-bullets) [&_ul>li]:before:content-[""] [&_ul>li.task-list-item]:before:content-none',
        'prose-blockquote:my-[1em] prose-blockquote:border-s-2 prose-blockquote:ps-[1em] prose-blockquote:font-normal prose-blockquote:not-italic prose-hr:my-[1.75em]',
        // Code in a line: the mono a step smaller, on a quiet chip, with
        // no backticks drawn around it.
        'prose-code:rounded-[0.3em] prose-code:bg-muted prose-code:px-[0.3em] prose-code:py-[0.1em] prose-code:text-[0.875em] prose-code:font-normal prose-code:before:content-none prose-code:after:content-none',
        // Nothing reaches out past the first or last thing drawn.
        '[&>:first-child]:mt-0 [&>:last-child]:mb-0',
        // Wrapped, a block's first and last margins would reach out of it.
        block &&
          '[&>:first-child>:first-child]:mt-0 [&>:last-child>:last-child]:mb-0',
        className,
      )}
    >
      <LinkClick.Provider value={onLinkClick}>
        {blocks.slice(from).map((text, each) => {
          const drawn = <Block key={from + each} text={text} />;
          return block ? (
            <Fragment key={from + each}>{block(from + each, drawn)}</Fragment>
          ) : (
            drawn
          );
        })}
      </LinkClick.Provider>
    </div>
  );
});

/** One top-level block, parsed and drawn again only as its own text changes. */
const Block = memo(function Block({ text }: { readonly text: string }) {
  return (
    <ReactMarkdown remarkPlugins={remarkPlugins} components={components}>
      {text}
    </ReactMarkdown>
  );
});

/*
 * Code: inline, a chip in the line; a block, fenced or indented, with a
 * language or without, a quiet filled box, flush with the text's edge,
 * its words inset inside it; a long line scrolls sideways inside the box. A block's text always ends in a newline;
 * inline code never holds one, so that is what tells them apart, since
 * the `pre` around a block is dropped. A block has a way to copy it at its
 * top right, outside what scrolls, so it stays put as a long line moves.
 */
function MarkdownCode({ className, children }: ComponentProps<'code'>) {
  const text = String(children);
  const language = /language-(\w+)/.exec(className ?? '')?.[1];
  if (language === undefined && !text.includes('\n')) {
    return <code className={className}>{children}</code>;
  }
  const content = text.replace(/\n$/, '');
  return (
    <div className="group/code not-prose relative my-[1.25em]">
      <SourceViewer
        filePath={`snippet.${language ?? 'txt'}`}
        content={content}
        autoHeight
        showHeader={false}
        showLineNumbers={false}
        className={cn(
          'overflow-x-auto rounded-lg border border-border/70 bg-muted/40 [&_.source-viewer]:bg-transparent',
          scrollbarStyles,
        )}
      />
      <CopyCode text={content} />
    </div>
  );
}

/**
 * Copies a block, and says how that went for a moment. Shown on pointing at
 * the block, or focus; always on a touch screen, where a finger reaches past
 * its small square.
 */
function CopyCode({ text }: { readonly text: string }) {
  const [told, setTold] = useState<'copied' | 'refused' | null>(null);
  useEffect(() => {
    if (told === null) return;
    const timer = setTimeout(() => setTold(null), 1500);
    return () => clearTimeout(timer);
  }, [told]);
  const label = told === 'refused' ? "Couldn't copy" : 'Copy the code';
  return (
    <button
      type="button"
      aria-label={told === 'copied' ? 'Copied' : label}
      title={label}
      onClick={() => {
        void (navigator.clipboard?.writeText(text) ?? Promise.reject()).then(
          () => setTold('copied'),
          () => setTold('refused'),
        );
      }}
      className={cn(
        'focus-ring absolute top-1 right-1 grid size-7 place-items-center rounded-md bg-muted text-muted-foreground transition-[color,opacity] duration-150 hover:text-foreground motion-reduce:transition-none pointer-coarse:after:absolute pointer-coarse:after:-inset-2 [&_svg]:size-3.5',
        told === null
          ? 'opacity-0 group-hover/code:opacity-100 group-focus-within/code:opacity-100 [@media(hover:none)]:opacity-100'
          : 'opacity-100',
      )}
    >
      {told === 'copied' && <CheckIcon aria-hidden />}
      {told === 'refused' && <XIcon aria-hidden />}
      {told === null && <CopyIcon aria-hidden />}
    </button>
  );
}
