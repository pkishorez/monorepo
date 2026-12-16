import { useState } from 'react';
import { EllipsisIcon, PlayIcon, RotateCwIcon } from 'lucide-react';
import { Link, PageShell } from '@kestack/connect-plugin/ui';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@kestack/web-platform/ui/components/collapsible';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
} from '@kestack/web-platform/ui/components/drawer';
import {
  Menu,
  MenuContent,
  MenuItem,
  MenuTrigger,
} from '@kestack/web-platform/ui/components/menu';
import {
  available,
  captionOf,
  keptOf,
  nextOf,
  resume,
  watchingOf,
  type Job,
} from '../logic/shared/index.ts';
import { Lessons } from './lessons.tsx';
import type { Self } from './props.ts';

function Main({ self, job }: { readonly self: Self; readonly job: Job }) {
  const offline = !self.props.computer.reachable;
  if (job.state === 'failed')
    return (
      <Button
        disabled={offline}
        onClick={() => self.send({ _tag: 'Retried', id: job.id })}
      >
        <RotateCwIcon aria-hidden />
        Try again
      </Button>
    );
  const next = nextOf(self, job);
  const url = job.lessons[next]?.url;
  if (!url || !available(self, url)) return null;
  return (
    <Button
      onClick={() =>
        self.send({ _tag: 'LessonOpened', id: job.id, lesson: next })
      }
    >
      <PlayIcon aria-hidden />
      {resume(self, job, next)}
    </Button>
  );
}

function Line({ self, job }: { readonly self: Self; readonly job: Job }) {
  const { props, model } = self;
  const kept = keptOf(self, job, null);
  const line = model.problem
    ? model.problem
    : job.state === 'failed'
      ? job.progress
      : job.state === 'working'
        ? job.progress
        : !props.computer.reachable
          ? 'Only lessons on this device play while ' +
            props.computer.name +
            ' is offline.'
          : (kept.line ?? model.notice);
  if (!line) return null;
  const alert = !!model.problem || job.state === 'failed' || kept.failed;
  return (
    <p
      role={alert ? 'alert' : 'status'}
      className={
        alert
          ? 'text-body wrap-anywhere text-destructive'
          : 'text-body text-muted-foreground'
      }
    >
      {line}
    </p>
  );
}

export function Series({
  self,
  job,
}: {
  readonly self: Self;
  readonly job: Job;
}) {
  const { send, props } = self;
  const [removing, setRemoving] = useState(false);
  const kept = keptOf(self, job, null);
  const watching = watchingOf(self);
  const playing = watching?.job.id === job.id ? watching.index : null;
  return (
    <PageShell
      inner={{
        title: job.topic,
        line: captionOf(self, job),
        back: 'AI Explainer',
        onBack: () => send({ _tag: 'BackPressed' }),
      }}
      end={
        <Menu>
          <MenuTrigger
            render={<Button variant="ghost" size="icon" aria-label="More" />}
          >
            <EllipsisIcon aria-hidden />
          </MenuTrigger>
          <MenuContent align="end">
            {kept.files.length > 0 &&
              (kept.all ? (
                <MenuItem onClick={() => setRemoving(true)}>
                  Remove from this device
                </MenuItem>
              ) : (
                <MenuItem
                  disabled={kept.busy || !props.computer.reachable}
                  onClick={() =>
                    send({
                      _tag: 'KeepRequested',
                      files: kept.files,
                      remove: false,
                    })
                  }
                >
                  Keep on this device
                </MenuItem>
              ))}
            <MenuItem onClick={() => send({ _tag: 'HistoryOpened' })}>
              How it was made
            </MenuItem>
          </MenuContent>
        </Menu>
      }
      dock={<Main self={self} job={job} />}
    >
      <div className="flex flex-col gap-6">
        <Line self={self} job={job} />
        {job.state === 'working' && props.computer.reachable && (
          <p className="text-caption text-muted-foreground">
            {job.lessons.length
              ? 'Each lesson can be played as soon as it is made. '
              : 'The script is the longest step, often about 10 minutes. The lessons show here once it is written. '}
            You can leave; {props.computer.name} keeps going.
          </p>
        )}
        {job.lessons.length > 0 && (
          <Lessons self={self} job={job} playing={playing} />
        )}
        {job.sources.length > 0 && (
          <Collapsible>
            <CollapsibleTrigger>
              {job.sources.length === 1
                ? 'One source'
                : job.sources.length + ' sources'}
            </CollapsibleTrigger>
            <CollapsiblePanel>
              {job.sources.map((url) => (
                <Link
                  key={url}
                  className="block min-h-11 py-3 text-caption wrap-anywhere underline"
                  href={url}
                >
                  {url}
                </Link>
              ))}
            </CollapsiblePanel>
          </Collapsible>
        )}
      </div>
      <Drawer open={removing} onOpenChange={setRemoving}>
        <DrawerContent>
          <DrawerTitle>Remove this series from this device?</DrawerTitle>
          <DrawerDescription>
            Its lessons will need {props.computer.name} to play again. What you
            watched stays.
          </DrawerDescription>
          <DrawerActions>
            <DrawerClose render={<Button variant="secondary" />}>
              Cancel
            </DrawerClose>
            <Button
              variant="destructive"
              onClick={() => {
                setRemoving(false);
                send({
                  _tag: 'KeepRequested',
                  files: kept.files,
                  remove: true,
                });
              }}
            >
              Remove
            </Button>
          </DrawerActions>
        </DrawerContent>
      </Drawer>
    </PageShell>
  );
}
