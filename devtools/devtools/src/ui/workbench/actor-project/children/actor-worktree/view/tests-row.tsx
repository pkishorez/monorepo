import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { cn } from '@kestack/web-platform/ui/foundations';
import { routes } from '../../../../../routes.js';
import { testsIn, testsSummary, testsUnreadable } from '../shared/index.js';
import type { WorktreeShape } from '../shape.js';
import { Row, ROW_LINK, ROW_TEXT, RowText } from './shared/index.js';

export function TestsRow({
  isShown,
  ...self
}: ViewPropsOf<typeof WorktreeShape> & { readonly isShown: boolean }) {
  const tests = testsIn(self);
  const isUnreadable = testsUnreadable(self) !== null;
  if (tests.length === 0 && !isUnreadable) return null;
  const { project, worktree } = self.props;
  const { tone, text } = isUnreadable
    ? { tone: 'failed' as const, text: 'Couldn’t read them' }
    : testsSummary(tests);
  return (
    <section aria-label="Tests" className="-me-2">
      <Row
        isShown={isShown}
        text={
          <Router.Link
            to={routes.Workbench.Worktree.Tests({ project, worktree })}
            aria-current={isShown ? 'page' : undefined}
            aria-label={`Open the tests, ${text}`}
            className={cn(ROW_TEXT, ROW_LINK)}
          >
            <RowText tone={tone} title="Tests" caption={text} />
          </Router.Link>
        }
        action={null}
      />
    </section>
  );
}
