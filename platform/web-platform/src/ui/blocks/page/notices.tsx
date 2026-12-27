import { Fragment } from 'react';
import type { ReactNode } from 'react';
import { motion, useReducedMotion } from 'motion/react';
import { SPRING } from '../../foundations/index.ts';
import { NOTICE_CLASS } from './styles.ts';

/** One message above a page's content, such as "Update available". */
export type PageNotice = {
  /** Its own on the page: a new one makes room for itself again. */
  readonly id: string;
  readonly content: ReactNode;
};

export function Noticed({
  notices,
  children,
}: {
  readonly notices: ReadonlyArray<PageNotice | null>;
  readonly children: ReactNode;
}) {
  const still = useReducedMotion() === true;
  const shown = notices.filter((notice) => notice !== null);
  return (
    <Fragment>
      {shown.map(({ id, content }) => (
        <div key={id} data-notice={id} className={NOTICE_CLASS}>
          {content}
        </div>
      ))}
      <motion.div
        layout={still ? false : 'position'}
        layoutDependency={shown.map(({ id }) => id).join(' ')}
        transition={SPRING}
      >
        {children}
      </motion.div>
    </Fragment>
  );
}
