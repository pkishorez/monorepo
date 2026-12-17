/* @jsxImportSource preact */
import { createContext, createElement } from 'preact';
import { useContext } from 'preact/hooks';
import { headTagsOf, scriptTagsOf } from '../../../shared/start/app/index.ts';
import type {
  DocumentTag,
  PageDrawing,
} from '../../../shared/start/app/index.ts';
import type { DocumentProps } from './app.tsx';

export const StartContext = createContext<PageDrawing | null>(null);

const useDrawing = (part: string): PageDrawing => {
  const drawing = useContext(StartContext);
  if (!drawing)
    throw new Error(
      `[@kestack/kabuki/start] ${part} is drawn only inside the Document Start draws`,
    );
  return drawing;
};

const Tags = ({ tags }: { readonly tags: ReadonlyArray<DocumentTag> }) =>
  tags.map(({ tag, attributes, text }) =>
    tag === 'script' && text !== undefined ? (
      <script {...attributes} dangerouslySetInnerHTML={{ __html: text }} />
    ) : (
      createElement(tag as string, attributes, text)
    ),
  );

/**
 * The charset, the viewport, the page's title and Metadata tags, its styles,
 * and the chunks its entry and its lazy Views import, in the order the browser
 * wants them.
 *
 * The tags carry `data-kabuki`: the Router writes them again after each move.
 */
export function Head({
  viewport,
}: {
  /** The viewport tag's content, as an app that draws under the notch wants it. */
  readonly viewport?: string;
}) {
  return <Tags tags={headTagsOf(useDrawing('<Start.Head />'), viewport)} />;
}

/** On a static page, the path and Static Data it was drawn with; then the entry script, which carries on from them. */
export function Scripts() {
  return <Tags tags={scriptTagsOf(useDrawing('<Start.Scripts />'))} />;
}

/** The plainest Document: Start's parts in an English page. */
export function Document({ children }: DocumentProps) {
  return (
    <html lang="en">
      <head>
        <Head />
      </head>
      <body>
        {children}
        <Scripts />
      </body>
    </html>
  );
}
