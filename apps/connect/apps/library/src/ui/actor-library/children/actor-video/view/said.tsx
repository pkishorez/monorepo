import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import {
  List,
  ListCaption,
  ListChevron,
  ListItem,
  ListSection,
  ListText,
  ListTitle,
  ROW_DATA,
  rowClass,
} from '@kestack/web-platform/ui/blocks/list';
import { Skeleton } from '@kestack/web-platform/ui/components/skeleton';
import { spell } from '../../../shared/index.ts';
import { chapterNow, cutsTold, videoNotes } from '../shared/index.ts';
import type { VideoShape } from '../shape.ts';
import { Moment } from './moment.tsx';

export function Said(self: ViewPropsOf<typeof VideoShape>) {
  const {
    props: { computer, video },
    model: { page, isPageOpen },
    send,
  } = self;
  const notes = videoNotes(self);
  if (notes === null) {
    if (video.notes === 0) return null;
    return computer.reachable ? (
      <div className="flex flex-col gap-3" aria-label="Loading">
        <Skeleton className="h-4 w-full" />
        <Skeleton className="h-4 w-11/12" />
        <Skeleton className="h-4 w-3/5" />
      </div>
    ) : (
      <p className="text-label font-normal text-pretty text-muted-foreground">
        Its summary and transcript were never opened on this device.
      </p>
    );
  }
  const { transcript, cuts, summary } = notes;
  const pick = (time: number) => send({ _tag: 'MomentPicked', time });
  const chapter = chapterNow(self);
  const pages = [
    ...(transcript.length > 0
      ? [{ page: 'Transcript' as const, title: 'Transcript', caption: null }]
      : []),
    ...(cuts.length > 0 && video.short !== null
      ? [
          {
            page: 'Cuts' as const,
            title: 'What was cut',
            caption: `${spell(cutsTold(self).total)} shorter`,
          },
        ]
      : []),
  ];
  return (
    <div className="flex flex-col">
      {pages.length > 0 && (
        <List card navigable aria-label="More about this video">
          {pages.map((one) => (
            <ListItem key={one.page} divider="text">
              <button
                {...ROW_DATA}
                type="button"
                className={rowClass({ lines: 1 })}
                aria-current={
                  isPageOpen && page === one.page ? 'page' : undefined
                }
                onClick={() => send({ _tag: 'PageOpened', page: one.page })}
              >
                <ListText>
                  <ListTitle>{one.title}</ListTitle>
                </ListText>
                {one.caption !== null && (
                  <ListCaption>{one.caption}</ListCaption>
                )}
                <ListChevron />
              </button>
            </ListItem>
          ))}
        </List>
      )}
      {summary !== null && video.settings.summary && (
        <>
          <ListSection title="Summary">
            <p className="text-body text-pretty">{summary.overview}</p>
          </ListSection>
          {summary.points.length > 0 && (
            <ListSection title="Main points">
              <div className="-mx-2 flex flex-col">
                {summary.points.map(({ text, at }) => (
                  <Moment key={`${at}/${text}`} at={at} onPick={pick}>
                    {text}
                  </Moment>
                ))}
              </div>
            </ListSection>
          )}
          {summary.chapters.length > 0 && (
            <ListSection title="Chapters">
              <div className="-mx-2 flex flex-col">
                {summary.chapters.map(({ text, at }, index) => (
                  <Moment
                    key={`${at}/${text}`}
                    at={at}
                    isNow={index === chapter}
                    onPick={pick}
                  >
                    {text}
                  </Moment>
                ))}
              </div>
            </ListSection>
          )}
        </>
      )}
    </div>
  );
}
