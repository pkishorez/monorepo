import { type RefObject, useEffect, useMemo, useRef, useState } from 'react';
import { ChevronRightIcon, EllipsisIcon } from 'lucide-react';
import { useSaveFile, Watch } from '@kestack/connect-plugin/ui';
import { ListSection } from '@kestack/web-platform/ui/blocks/list';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Dialog,
  DialogBar,
  DialogClose,
  DialogContent,
  DialogTitle,
} from '@kestack/web-platform/ui/components/dialog';
import { Field, FieldLabel } from '@kestack/web-platform/ui/components/field';
import { Textarea } from '@kestack/web-platform/ui/components/input';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import {
  available,
  cardOf,
  cuesOf,
  keptOf,
  positionOf,
  stamps,
  time,
  timingOf,
  watchingOf,
  type Word,
} from '../logic/shared/index.ts';
import { Lessons } from './lessons.tsx';
import type { Self } from './props.ts';
import { Transcript } from './transcript.tsx';

type Current = NonNullable<ReturnType<typeof watchingOf>>;

const useCaptions = (
  video: RefObject<HTMLVideoElement | null>,
  track: RefObject<HTMLTrackElement | null>,
  words: readonly Word[],
  duration: number,
) => {
  const lines = useMemo(() => cuesOf(words, 7), [words]);
  useEffect(() => {
    const v = video.current,
      text = track.current?.track;
    if (!v || !text || !duration || typeof VTTCue === 'undefined') return;
    text.mode = 'hidden';
    const cues = lines.flatMap((line, i) => {
      const end = lines[i + 1]?.start ?? duration;
      if (end <= line.start) return [];
      const cue = new VTTCue(
        line.start,
        end,
        line.words.map((w) => w[1]).join(' '),
      );
      text.addCue(cue);
      return [cue];
    });
    return () => {
      for (const cue of cues) if (cue.track === text) text.removeCue(cue);
    };
  }, [video, track, lines, duration]);
};

function Feedback({
  self,
  current,
  at,
  open,
  onOpenChange,
}: {
  readonly self: Self;
  readonly current: Current;
  readonly at: number;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}) {
  return (
    <Dialog phone="top" open={open} onOpenChange={onOpenChange}>
      <DialogContent initialFocus="textarea">
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            const text = String(
              new FormData(e.currentTarget).get('text') ?? '',
            ).trim();
            if (!text) return;
            self.send({
              _tag: 'FeedbackSent',
              id: current.job.id,
              lesson: current.index,
              text: time(at) + ' · ' + text,
            });
            onOpenChange(false);
          }}
        >
          <DialogBar>
            <DialogClose
              render={<Button type="button" variant="quiet" flush="start" />}
            >
              Cancel
            </DialogClose>
            <DialogTitle>Note for the agent</DialogTitle>
            <Button type="submit">Save</Button>
          </DialogBar>
          <Field>
            <FieldLabel>What should change at {time(at)}?</FieldLabel>
            <Textarea name="text" required maxLength={1900} rows={4} />
          </Field>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function Player({
  self,
  current,
}: {
  readonly self: Self;
  readonly current: Current;
}) {
  const { send, props } = self;
  const { job, lesson, index, watching } = current;
  const save = useSaveFile();
  const video = useRef<HTMLVideoElement>(null);
  const track = useRef<HTMLTrackElement>(null);
  const raw = timingOf(self, job, index);
  const words = useMemo(() => stamps(raw), [raw]);
  const [duration, setDuration] = useState(0);
  const [noting, setNoting] = useState<number | null>(null);
  useCaptions(video, track, words, duration);
  const done = job.watched.includes(index);
  const saved = positionOf(self, job.id, index);
  const last = useRef(-1);
  const persist = (seconds: number) => {
    if (Number.isFinite(seconds) && seconds !== last.current) {
      last.current = seconds;
      send({ _tag: 'Position', id: job.id, lesson: index, seconds });
    }
  };
  const leave = () => {
    const v = video.current;
    if (v && !v.ended && v.currentTime > 0) persist(Math.floor(v.currentTime));
  };
  const mark = (value: boolean) =>
    send({ _tag: 'Watched', id: job.id, lesson: index, done: value });
  const seek = (seconds: number) => {
    if (video.current) video.current.currentTime = Math.max(0, seconds);
  };
  const { src, url } = watching;
  useEffect(
    () => () => {
      if (src.startsWith('blob:') && src !== url) URL.revokeObjectURL(src);
    },
    [src, url],
  );
  const following = job.lessons.findIndex(
    (l, i) => i > index && !!l.url && available(self, l.url),
  );

  const kept = keptOf(self, job, index);
  return (
    <Watch
      video={
        <video
          ref={video}
          poster={cardOf(self, job, index)?.image ?? undefined}
          autoPlay
          playsInline
          controls={!watching.minimized}
          preload="metadata"
          src={watching.src || undefined}
          aria-label={lesson.title}
          onLoadedMetadata={(e) => {
            const v = e.currentTarget;
            setDuration(v.duration);
            if (!done && saved > 0 && saved < v.duration - 1)
              v.currentTime = saved;
          }}
          onTimeUpdate={(e) => {
            const t = e.currentTarget.currentTime;
            if (Math.abs(t - last.current) >= 5) persist(Math.floor(t));
          }}
          onPause={(e) => {
            if (!e.currentTarget.ended)
              persist(Math.floor(e.currentTarget.currentTime));
          }}
          onEnded={() => {
            persist(0);
            if (!done) mark(true);
          }}
          onError={() => {
            if (watching.src) send({ _tag: 'LinkFailed', url: watching.url });
          }}
        >
          {words.length > 0 && (
            <track ref={track} kind="captions" label="English" srcLang="en" />
          )}
        </video>
      }
      title={lesson.title}
      line={
        job.topic + ' · Lesson ' + (index + 1) + ' of ' + job.lessons.length
      }
      minimized={watching.minimized}
      onMinimizedChange={(minimized) =>
        send({ _tag: 'WatchMinimized', minimized })
      }
      onClose={() => {
        leave();
        send({ _tag: 'WatchClosed' });
      }}
    >
      <div className="flex flex-col gap-6">
        {watching.problem && (
          <div role="alert" className="flex items-center gap-3">
            <p className="flex-1 text-body text-destructive">
              {watching.problem}
            </p>
            <Button
              variant="secondary"
              size="sm"
              onClick={() =>
                watching.retry !== null
                  ? mark(watching.retry)
                  : send({
                      _tag: 'LessonOpened',
                      id: job.id,
                      lesson: index,
                    })
              }
            >
              Try again
            </Button>
          </div>
        )}
        <div className="flex items-center gap-2">
          <Button variant="secondary" onClick={() => mark(!done)}>
            {done ? 'Mark unwatched' : 'Mark watched'}
          </Button>
          <Menu>
            <MenuTrigger
              render={<Button variant="ghost" size="icon" aria-label="More" />}
            >
              <EllipsisIcon aria-hidden />
            </MenuTrigger>
            <MenuContent align="start">
              {kept.files.length > 0 && (
                <MenuItem
                  disabled={
                    kept.busy || (!kept.all && !props.computer.reachable)
                  }
                  onClick={() =>
                    send({
                      _tag: 'KeepRequested',
                      files: kept.files,
                      remove: kept.all,
                    })
                  }
                >
                  {kept.all ? 'Remove from this device' : 'Keep on this device'}
                </MenuItem>
              )}
              <MenuItem
                onClick={() =>
                  save({ name: lesson.title + '.txt', data: lesson.transcript })
                }
              >
                Save transcript
              </MenuItem>
              <MenuItem
                disabled={!props.computer.reachable}
                onClick={() => {
                  video.current?.pause();
                  setNoting(video.current?.currentTime ?? 0);
                }}
              >
                Leave a note for the agent
              </MenuItem>
            </MenuContent>
          </Menu>
          {following > 0 && (
            <Button
              className="ml-auto"
              onClick={() => {
                leave();
                send({ _tag: 'LessonOpened', id: job.id, lesson: following });
              }}
            >
              Next lesson
              <ChevronRightIcon aria-hidden />
            </Button>
          )}
        </div>
        <ListSection title="Lessons">
          <Lessons self={self} job={job} playing={index} />
        </ListSection>
        {words.length > 0 ? (
          <ListSection title="Transcript">
            <Transcript
              words={words}
              video={video}
              src={watching.src}
              seek={seek}
            />
          </ListSection>
        ) : (
          lesson.transcript && (
            <ListSection title="Transcript">
              <p className="max-w-[65ch] text-body text-pretty whitespace-pre-line">
                {lesson.transcript}
              </p>
            </ListSection>
          )
        )}
      </div>
      <Feedback
        self={self}
        current={current}
        at={noting ?? 0}
        open={noting !== null}
        onOpenChange={(open) => {
          if (!open) setNoting(null);
        }}
      />
    </Watch>
  );
}

export function Watching({ self }: { readonly self: Self }) {
  const current = watchingOf(self);
  return current ? (
    <Player key={current.watching.url} self={self} current={current} />
  ) : null;
}
