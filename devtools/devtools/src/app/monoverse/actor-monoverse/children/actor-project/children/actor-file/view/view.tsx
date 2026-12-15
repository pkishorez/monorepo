import { useLayoutEffect, useRef, type ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  SegmentedControl,
  SegmentedControlItem,
} from '@kestack/web-platform/ui/components/segmented-control';
import { HeaderTitle } from '@kestack/web-platform/ui/blocks/header';
import { Dock, Page } from '@kestack/web-platform/ui/blocks/page';
import { DiffViewer } from '@kestack/devtools-kabuki/viewers/diff-viewer';
import { SourceViewer } from '@kestack/devtools-kabuki/viewers/source-viewer';

import { answerOf, type FileRead } from '../../../../../../replica/index.js';
import { parentOf } from '../../../../../../server/rpc/contract/index.js';
import type { FileDiff } from '../../../../../../server/rpc/git/contract/index.js';
import {
  Bar,
  Late,
  Problem,
  ReadingLines,
  useWide,
} from '../../../../../view/shared/index.js';
import { nameOf } from '../../../logic/shared/index.js';
import type { FileShape } from '../logic/shared/index.js';
import { setDiffOptions, useDiffOptions } from './diff-options.js';

const countsOf = (diff: FileDiff) => {
  const lines = diff.hunks.flatMap((hunk) => hunk.lines);
  return {
    added: lines.filter(({ kind }) => kind === 'added').length,
    removed: lines.filter(({ kind }) => kind === 'removed').length,
  };
};

type BodyProps = ViewPropsOf<typeof FileShape>;

export function Body(self: BodyProps) {
  const { root, data, model, props, send } = self;
  const { path, position } = props;
  const { value, waiting } = answerOf(data.file);
  const wide = useWide();
  const scroller = useRef<HTMLDivElement>(null);
  const name = nameOf(path);
  const current = value?.path === path ? value : null;
  const diff = props.changes ? (current?.diff ?? null) : null;
  const counts = diff === null ? null : countsOf(diff);
  const shown = value?.path;
  useLayoutEffect(() => {
    scroller.current?.scrollTo({ top: 0 });
  }, [shown]);
  return (
    <section {...root} aria-label={name} className="h-full min-h-0">
      <Page
        scrollRef={scroller}
        header={
          <Bar
            back={
              wide
                ? null
                : {
                    label: 'Back to the tree',
                    go: () => send({ _tag: 'Left' }),
                  }
            }
          >
            <HeaderTitle
              subtitle={
                <>
                  {counts === null ? null : (
                    <span className="tabular-nums">
                      <span className="text-added">+{counts.added}</span>{' '}
                      <span className="text-removed">
                        −{counts.removed}
                      </span>{' '}
                    </span>
                  )}
                  {parentOf(path) || '/'}
                </>
              }
            >
              {name}
            </HeaderTitle>
            {diff !== null && current?.content != null ? (
              <SegmentedControl
                size="sm"
                aria-label="What to see of the file"
                className="mr-2 shrink-0"
                value={model.whole ? 'file' : 'diff'}
                onValueChange={(next) =>
                  next === null ||
                  send({ _tag: 'WholeChosen', whole: next === 'file' })
                }
              >
                <SegmentedControlItem value="diff">Diff</SegmentedControlItem>
                <SegmentedControlItem value="file">File</SegmentedControlItem>
              </SegmentedControl>
            ) : null}
          </Bar>
        }
        dock={
          position === null ? null : (
            <Dock>
              <div className="flex items-center gap-2">
                <Button
                  variant="secondary"
                  className="flex-1"
                  disabled={position.at === 1}
                  onClick={() => send({ _tag: 'Stepped', by: -1 })}
                >
                  Previous
                </Button>
                <span className="min-w-16 text-center text-caption text-muted-foreground tabular-nums">
                  {position.at} of {position.of}
                </span>
                <Button
                  className="flex-1"
                  disabled={position.at === position.of}
                  onClick={() => send({ _tag: 'Stepped', by: 1 })}
                >
                  Next change
                </Button>
              </div>
            </Dock>
          )
        }
        contentClassName="max-w-none px-0 pr-0 pl-0 @3xl/page:px-0"
      >
        {props.problems.length === 0 ? null : (
          <ul className="flex flex-col gap-1 px-4 pt-1 pb-3">
            {props.problems.map((problem, index) => (
              <li key={index} className="text-caption text-destructive">
                {problem}
              </li>
            ))}
          </ul>
        )}
        <div className="relative min-h-[50dvh]">
          <Contents self={self} value={value} />
          {waiting ? (
            <Late key={path}>
              <ReadingLines what={`Reading ${name}`} />
            </Late>
          ) : null}
        </div>
      </Page>
    </section>
  );
}

function Contents({
  self: { data, model, props, send },
  value,
}: {
  readonly self: BodyProps;
  readonly value: FileRead | null;
}): ReactNode {
  const options = useDiffOptions();
  const wide = useWide();
  const { problem } = answerOf(data.file);
  if (problem !== null && value?.path !== props.path)
    return (
      <Problem title="The file could not be read" problem={problem.message}>
        <Button onClick={() => send({ _tag: 'Retried' })}>Try again</Button>
      </Problem>
    );
  if (value === null) return null;
  const { content } = value;
  const diff = props.changes ? value.diff : null;
  if (content === null && diff === null)
    return (
      <p className="px-6 py-16 text-center text-body text-muted-foreground">
        This file is not text, so there is nothing to read here.
      </p>
    );
  if (diff !== null && (!model.whole || content === null))
    return (
      <DiffViewer
        autoHeight
        showToolbar={wide}
        diff={diff}
        options={wide ? options : { ...options, layout: 'unified', wrap: true }}
        onOptionsChange={setDiffOptions}
        {...(content === null ? {} : { fallbackContent: content })}
      />
    );
  return (
    <SourceViewer
      autoHeight
      wrap={!wide}
      filePath={value.path}
      content={content ?? ''}
      showHeader={false}
    />
  );
}
