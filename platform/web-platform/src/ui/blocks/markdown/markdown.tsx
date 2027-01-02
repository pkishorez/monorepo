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
  defaultUrlTransform,
  type Components,
  type ExtraProps,
} from 'react-markdown';
import remarkGfm from 'remark-gfm';
import { cn } from '../../foundations/index.ts';
import { Code } from '../code/index.ts';
import { InPlaceVideo } from '../../components/shared/index.ts';
import { Gallery, GalleryItem } from '../gallery/index.ts';
import { blocksOf, listsApart } from './blocks.ts';
import {
  CODE_CLASS,
  FILES_CLASS,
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

type OnLinkClick = (href: string) => boolean | void;

const LinkClick = createContext<OnLinkClick | undefined>(undefined);

export type MarkdownFile = {
  /** The path, as the text has it. */
  readonly path: string;
  /** What the text calls it. */
  readonly name: string;
  /** Whether it is in the middle of a sentence, where only a link fits. */
  readonly isInline: boolean;
};

type DrawFile = (file: MarkdownFile) => ReactNode;

const FileDrawing = createContext<DrawFile | undefined>(undefined);

const IsAlone = createContext(false);

const Streaming = createContext(false);

const remarkPlugins = [remarkGfm];

const LEAVES_THE_APP = /^(?:[a-z][a-z\d+.-]*:)?\/\//i;

const IS_ADDRESS = /^(?:(?!file:)[a-z][a-z\d+.-]+:|\/\/|#|$)/i;

const isPath = (address: string) => !IS_ADDRESS.test(address);

const keepsFiles = (address: string) =>
  /^file:/i.test(address) ? address : defaultUrlTransform(address);

const VIDEO_ADDRESS = /\.(mp4|webm|mov|m4v|ogv)(?:[?#].*)?$/i;

type Node = ExtraProps['node'];

const partsOf = (node: Node) =>
  (node?.children ?? []).filter(
    (child) => !(child.type === 'text' && child.value.trim() === ''),
  );

const isSectionLabel = (node: Node) => {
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

const holdsMedia = (node: Node) =>
  partsOf(node).some(
    (part) => part.type === 'element' && part.tagName === 'img',
  );

const isFileLink = (part: ReturnType<typeof partsOf>[number]) =>
  part.type === 'element' &&
  part.tagName === 'a' &&
  isPath(String(part.properties['href'] ?? ''));

const holdsOnlyFiles = (node: Node) => {
  const parts = partsOf(node);
  return parts.length > 0 && parts.every(isFileLink);
};

const textIn = (node: Node): string =>
  (node?.children ?? [])
    .map((child) =>
      child.type === 'text'
        ? child.value
        : child.type === 'element'
          ? textIn(child)
          : '',
    )
    .join('');

const components: Components = {
  a: function MarkdownLink({ href, children, node, ...rest }) {
    const onLinkClick = useContext(LinkClick);
    const drawFile = useContext(FileDrawing);
    const isAlone = useContext(IsAlone);
    if (drawFile !== undefined && href !== undefined && isPath(href))
      return drawFile({ path: href, name: textIn(node), isInline: !isAlone });
    const away = href !== undefined && LEAVES_THE_APP.test(href);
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
  li: function MarkdownItem({ children, node, ...rest }) {
    const drawFile = useContext(FileDrawing);
    return drawFile !== undefined && holdsOnlyFiles(node) ? (
      <li {...rest} data-files="">
        <div className={FILES_CLASS}>
          <IsAlone value>{children}</IsAlone>
        </div>
      </li>
    ) : (
      <li {...rest}>{children}</li>
    );
  },
  p: function MarkdownParagraph({ children, node }) {
    const drawFile = useContext(FileDrawing);
    if (drawFile !== undefined && holdsOnlyFiles(node))
      return (
        <div className={cn(FILES_CLASS, 'my-[1.25em]')}>
          <IsAlone value>{children}</IsAlone>
        </div>
      );
    if (holdsMedia(node)) return <div className={MEDIA_CLASS}>{children}</div>;
    return isSectionLabel(node) ? (
      <p data-label="">{children}</p>
    ) : (
      <p>{children}</p>
    );
  },
  img: function MarkdownImage({ src, alt }) {
    const drawFile = useContext(FileDrawing);
    if (typeof src !== 'string' || src === '') return null;
    if (drawFile !== undefined && isPath(src))
      return drawFile({ path: src, name: alt ?? '', isInline: false });
    if (VIDEO_ADDRESS.test(src))
      return (
        <InPlaceVideo
          src={src}
          aria-label={alt || undefined}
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
  /** For placing it, and setting how its words break, added last. */
  readonly className?: string;
  /** Return true to take over the navigation for that href. */
  readonly onLinkClick?: OnLinkClick;
  /**
   * Draws a file the text names by its path, as a picture or a link, such as one on a person's computer.
   *
   * Without it a path is an address of the page's own site. Keep it the same function.
   */
  readonly file?: (file: MarkdownFile) => ReactNode;
  /** Wraps each block drawn, by its place among them all. */
  readonly block?: (at: number, drawn: ReactNode) => ReactNode;
  /** The first block drawn; those before it are left out. */
  readonly from?: number;
  /** More is arriving at its end: its last block's code stays plain until it stops. */
  readonly streaming?: boolean;
};

export const Markdown = memo(function Markdown({
  children,
  className,
  onLinkClick,
  file,
  block,
  from = 0,
  streaming = false,
}: MarkdownProps) {
  const blocks = useMemo(() => blocksOf(listsApart(children)), [children]);
  const last = blocks.length - 1;
  return (
    <div className={cn(ROOT_CLASS, block && WRAPPED_CLASS, className)}>
      <LinkClick.Provider value={onLinkClick}>
        <FileDrawing value={file}>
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
        </FileDrawing>
      </LinkClick.Provider>
    </div>
  );
});

const Block = memo(function Block({ text }: { readonly text: string }) {
  const drawFile = useContext(FileDrawing);
  return (
    <ReactMarkdown
      remarkPlugins={remarkPlugins}
      components={components}
      urlTransform={drawFile === undefined ? undefined : keepsFiles}
    >
      {text}
    </ReactMarkdown>
  );
});

function MarkdownCode({ className, children }: ComponentProps<'code'>) {
  const streaming = useContext(Streaming);
  const text = String(children);
  const language = /language-([\w+#.-]+)/.exec(className ?? '')?.[1];
  const inline = language === undefined && !text.includes('\n');
  if (inline) {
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
