import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { Button } from '@kestack/web-platform/ui/components/button';
import { cn } from '@kestack/web-platform/ui/foundations';
import { routes } from '../../../../../routes.js';
import { isLive, testsIn, testsSummary } from '../shared/index.js';
import type { WorktreeShape } from '../shape.js';
import { Row, ROW_LINK, ROW_TEXT, RowText } from './shared/index.js';

export function TestsRow({
  group,
  isShown,
  ...self
}: ViewPropsOf<typeof WorktreeShape> & {
  readonly group: string | null;
  readonly isShown: boolean;
}) {
  const tests = testsIn(self, group);
  if (group === null || tests.length === 0) return null;
  const { props, send } = self;
  const { project, worktree } = props;
  const { tone, text } = testsSummary(tests);
  const isPlaying = tests.some(isLive);
  return (
    <div className="-me-2">
      <hr className="my-1 ms-7 me-3 border-border/60" />
      <Row
        isShown={isShown}
        text={
          <Router.Link
            to={routes.Workbench.Worktree.Tests({ project, worktree, group })}
            aria-current={isShown ? 'page' : undefined}
            aria-label={`Open the tests of ${group}, ${text}`}
            className={cn(ROW_TEXT, ROW_LINK)}
          >
            <RowText tone={tone} title="Tests" caption={text} />
          </Router.Link>
        }
        action={
          <Button
            variant="ghost"
            size="sm"
            aria-label={
              isPlaying ? 'Stop the tests' : `Play the tests of ${group}`
            }
            className="text-muted-foreground"
            onClick={() =>
              send(
                isPlaying
                  ? { _tag: 'TestsStopped' }
                  : { _tag: 'TestsPlayed', group },
              )
            }
          >
            {isPlaying ? 'Stop' : 'Play'}
          </Button>
        }
      />
    </div>
  );
}
