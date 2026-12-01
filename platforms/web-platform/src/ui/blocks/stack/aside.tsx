import type { ReactNode } from 'react';
import { PlaceContext } from './frame.ts';
import { useColumnOnScreen } from './stack.tsx';
import {
  ASIDE_CLASS,
  ASIDE_END_CLASS,
  ASIDE_HEADER_CLASS,
  ASIDE_SCROLL_CLASS,
  ASIDE_TITLE_CLASS,
} from './styles.ts';

/*
 * A column of a screen's own, beside it from WIDE: the lists of Todos
 * beside the to-dos of one. Its screen draws it only from WIDE, through
 * `aside`; below WIDE the same list lives where the app puts it, such as
 * a sheet. While it stands, the Shell around draws its rail.
 */

export type StackAsideProps = {
  /** The column header's title. */
  readonly title: ReactNode;
  /** The column header's buttons. */
  readonly end?: ReactNode;
  /** What a screen reader calls it: "Lists". */
  readonly 'aria-label': string;
  /** What it lists; it scrolls, and is marked `data-sidebar-scroll` so a current row scrolls into view. */
  readonly children: ReactNode;
};

/** A screen's own column, its `aside`: a header and a list that scrolls. */
export function StackAside({
  title,
  end,
  children,
  ...props
}: StackAsideProps) {
  useColumnOnScreen(true);
  return (
    <PlaceContext value="column">
      <aside
        aria-label={props['aria-label']}
        data-place="column"
        className={ASIDE_CLASS}
      >
        <header className={ASIDE_HEADER_CLASS}>
          <h2 className={ASIDE_TITLE_CLASS}>{title}</h2>
          {end !== undefined && <div className={ASIDE_END_CLASS}>{end}</div>}
        </header>
        <div data-sidebar-scroll className={ASIDE_SCROLL_CLASS}>
          {children}
        </div>
      </aside>
    </PlaceContext>
  );
}
