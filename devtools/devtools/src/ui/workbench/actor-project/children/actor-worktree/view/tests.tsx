import { PlayIcon, SquareIcon } from 'lucide-react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Router } from '@kestack/kabuki/react/routing';
import { cn } from '@kestack/web-platform/ui/foundations';
import { routes } from '../../../../../routes.js';
import {
  isLive,
  placeIn,
  playSpan,
  testGroups,
  testsSummary,
} from '../shared/index.js';
import type { Test } from '../shared/index.js';
import type { WorktreeShape } from '../shape.js';
import {
  IconAction,
  PlayTime,
  Row,
  ROW_LINK,
  ROW_TEXT,
  RowText,
} from './shared/index.js';

type Self = ViewPropsOf<typeof WorktreeShape>;

function PlayOrStop({
  tests,
  label,
  groups,
  send,
}: Pick<Self, 'send'> & {
  readonly tests: ReadonlyArray<Test>;
  readonly label: string;
  readonly groups: ReadonlyArray<string>;
}) {
  return tests.some(isLive) ? (
    <IconAction
      label="Stop the tests"
      Icon={SquareIcon}
      onPress={() => send({ _tag: 'TestsStopped' })}
    />
  ) : (
    <IconAction
      label={label}
      Icon={PlayIcon}
      onPress={() => send({ _tag: 'TestsPlayed', groups })}
    />
  );
}

export function Tests({
  shownGroup,
  ...self
}: Self & { readonly shownGroup: string | null }) {
  const { props, send } = self;
  const { project, worktree } = props;
  const groups = testGroups(self, placeIn(self));
  if (groups.length === 0) return null;
  const all = groups.flatMap(({ tests }) => tests);
  const withTests = groups.filter(({ tests }) => tests.length > 0);
  const hasTotal = withTests.length > 1;
  return (
    <section aria-label="Tests">
      <div className="-me-2 flex min-h-row items-center gap-1 pe-1 text-caption text-muted-foreground">
        <h2 className="font-medium">Tests</h2>
        {hasTotal && (
          <>
            <p className="min-w-0 flex-1 truncate ps-2 tabular-nums">
              {testsSummary(all).text}
            </p>
            <PlayTime span={playSpan(all)} />
            <PlayOrStop
              tests={all}
              label="Play all tests"
              groups={withTests.map(({ name }) => name)}
              send={send}
            />
          </>
        )}
      </div>
      <ul className="-mx-2">
        {groups.map(({ name, tests, onFakes }) => {
          const { tone, text } = testsSummary(tests);
          const isShown = shownGroup === name;
          const said = [
            tests.length === 0 ? null : text,
            onFakes === 0 ? null : `${onFakes} on fakes`,
          ]
            .filter((part) => part !== null)
            .join(' · ');
          return (
            <li key={name}>
              <Row
                isShown={isShown}
                text={
                  <Router.Link
                    to={routes.Workbench.Worktree.Tests({
                      project,
                      worktree,
                      group: name,
                    })}
                    aria-current={isShown ? 'page' : undefined}
                    aria-label={`Open the tests of ${name}, ${said}`}
                    className={cn(ROW_TEXT, ROW_LINK)}
                  >
                    <RowText tone={tone} title={name} note={said} />
                  </Router.Link>
                }
                end={<PlayTime span={playSpan(tests)} />}
                action={
                  tests.length > 0 &&
                  (hasTotal && tests.some(isLive) ? (
                    <span aria-hidden className="size-8" />
                  ) : (
                    <PlayOrStop
                      tests={tests}
                      label={`Play the tests of ${name}`}
                      groups={[name]}
                      send={send}
                    />
                  ))
                }
              />
            </li>
          );
        })}
      </ul>
    </section>
  );
}
