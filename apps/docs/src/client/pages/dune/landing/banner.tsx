import { useState } from 'react';
import { XIcon } from 'lucide-react';
import { useDuneSupport } from '@kestack/dune/react';
import { COLUMN, FOCUS } from './styles.ts';

/*
 * Said at the top while the page is read, in a browser that can't draw
 * HTML into a canvas: that this is dune's fallback, the same page as plain
 * HTML that works all the same, and where to see it lit. It stays pinned
 * under the header until it is closed.
 */

export function Banner() {
  const support = useDuneSupport();
  const [closed, setClosed] = useState(false);
  if (support !== 'plain' || closed) return null;
  return (
    <div
      role="status"
      className="sticky top-14 z-sticky border-b border-(--dn-line) bg-[oklch(0.2_0.03_85/0.92)] backdrop-blur-md"
    >
      <div className={`${COLUMN} flex items-center gap-3 py-2.5`}>
        <span
          aria-hidden
          className="size-2 shrink-0 rounded-full bg-(--dn-warn-text)"
        />
        <p className="min-w-0 flex-1 text-[13px] leading-5 text-pretty text-(--dn-text-2)">
          <span className="font-medium text-(--dn-text)">
            Your browser can’t run dune yet.
          </span>{' '}
          You’re seeing its fallback: the same page as plain HTML, which works
          all the same. Open it in Chrome 157 or later to see it lit.
        </p>
        <button
          type="button"
          aria-label="Close"
          onClick={() => setClosed(true)}
          className={`-mr-2 grid size-9 shrink-0 place-items-center rounded-lg text-(--dn-text-3) transition-colors duration-150 hover:bg-(--dn-raised) hover:text-(--dn-text) pointer-coarse:size-11 ${FOCUS}`}
        >
          <XIcon className="size-4" />
        </button>
      </div>
    </div>
  );
}
