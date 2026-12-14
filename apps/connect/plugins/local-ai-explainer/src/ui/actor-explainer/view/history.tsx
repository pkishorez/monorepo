import { PageShell, useSaveFile } from '@kestack/connect-plugin/ui';
import { Button } from '@kestack/web-platform/ui/components/button';
import {
  Tabs,
  TabsList,
  TabsTab,
  TabsPanel,
  TabsPanels,
} from '@kestack/web-platform/ui/components/tabs';
import {
  Collapsible,
  CollapsiblePanel,
  CollapsibleTrigger,
} from '@kestack/web-platform/ui/components/collapsible';
import { eventsOf, type Job } from '../logic/shared/index.ts';
import type { Self } from './props.ts';
const unpack = (detail: string): unknown => {
  try {
    return JSON.parse(detail);
  } catch {
    return detail;
  }
};
const readable = (detail: string) => {
  const value = unpack(detail);
  if (!value) return 'Step recorded.';
  if (typeof value === 'string') return value;
  if (Array.isArray(value) && value[0]?.event)
    return value
      .map(({ event }) =>
        event._tag === 'Text'
          ? event.text
          : event._tag === 'Record'
            ? (event.record?.type ?? event.record?.method ?? 'Agent activity')
            : event._tag,
      )
      .join(' ');
  if (Array.isArray(value) && Array.isArray(value[0]))
    return value.map((word) => word[1]).join(' ');
  if (
    typeof value === 'object' &&
    'scenes' in value &&
    Array.isArray(value.scenes)
  )
    return value.scenes.map((s) => s.narration).join('\n\n');
  return JSON.stringify(
    value,
    (key, v) => (key === 'cover' ? undefined : v),
    2,
  );
};
export function History({
  self,
  job,
}: {
  readonly self: Self;
  readonly job: Job;
}) {
  const save = useSaveFile();
  const entries = eventsOf(self, job.id).filter((e) => e.kind !== 'position');
  const raw = () =>
    entries
      .map((e) => JSON.stringify({ ...e, detail: unpack(e.detail) }))
      .join('\n');
  const attempts = [
    ...new Set(entries.filter((e) => e.run !== 'viewer').map((e) => e.run)),
  ];
  const last = entries.findLast((e) => e.kind === 'stage');
  const ready = job.lessons.filter((l) => l.url).length;

  return (
    <PageShell
      inner={{
        title: 'How it was made',
        line: job.topic,
        back: 'Series',
        onBack: () => self.send({ _tag: 'BackPressed' }),
      }}
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
        <p className="text-caption text-muted-foreground">
          {[
            job.agent === 'claude' ? 'Claude Code' : 'Codex',
            job.model || 'its default model',
            job.voice === 'kokoro' ? 'Kokoro voice' : 'Gemini voice',
            attempts.length === 1 ? 'one run' : attempts.length + ' runs',
          ].join(' · ')}
        </p>
        <Button
          variant="quiet"
          size="sm"
          flush="end"
          disabled={!entries.length}
          onClick={() => save({ name: job.id + '.jsonl', data: raw() })}
        >
          Export JSONL
        </Button>
      </div>
      {job.state !== 'ready' && (
        <div className="mb-4 rounded-card bg-muted p-4">
          <p className="font-semibold">
            {job.state === 'failed'
              ? job.progress
              : (last?.title ?? job.progress)}
          </p>
          <ol className="mt-2 grid gap-2 text-caption">
            <li>{job.lessons.length ? '✓' : '•'} Research and storyboard</li>
            {job.lessons.map((l, i) => (
              <li key={i}>
                {l.url ? '✓' : i === ready ? '●' : '○'} {i + 1} · {l.title}
              </li>
            ))}
          </ol>
        </div>
      )}
      <Tabs defaultValue="activity">
        <TabsList>
          <TabsTab value="activity">Activity</TabsTab>
          <TabsTab value="artifacts">Artifacts</TabsTab>
          <TabsTab value="raw">Raw</TabsTab>
        </TabsList>
        <TabsPanels>
          {['activity', 'artifacts', 'raw'].map((tab) => {
            const rows = entries.filter((e) =>
              tab === 'activity'
                ? e.kind === 'stage' ||
                  e.kind === 'feedback' ||
                  e.kind === 'agent'
                : tab === 'raw'
                  ? true
                  : e.kind === 'artifact' || e.kind === 'timing',
            );
            const visible =
              tab === 'activity'
                ? rows.filter(
                    (e, i) =>
                      !e.title.startsWith('Rendering ') ||
                      !rows[i + 1]?.title.startsWith('Rendering '),
                  )
                : rows;
            return (
              <TabsPanel key={tab} value={tab}>
                {!rows.length && (
                  <p className="py-5 text-muted-foreground">
                    No recorded events yet.
                  </p>
                )}
                {visible.toReversed().map((e) => (
                  <Collapsible key={e.id}>
                    <CollapsibleTrigger className="flex min-h-12 w-full items-center gap-3 border-b py-3 text-left">
                      <span className="text-caption text-muted-foreground tabular-nums">
                        {new Date(e.at).toLocaleTimeString()}
                      </span>
                      <span className="flex-1">
                        {attempts.length > 1 && e.run !== 'viewer'
                          ? 'Run ' + (attempts.indexOf(e.run) + 1) + ' · '
                          : ''}
                        {e.lesson >= 0 ? e.lesson + 1 + ' · ' : ''}
                        {e.title}
                      </span>
                    </CollapsibleTrigger>
                    <CollapsiblePanel>
                      <pre className="max-h-80 overflow-auto rounded-card bg-muted p-3 text-caption wrap-anywhere whitespace-pre-wrap">
                        {tab === 'raw'
                          ? JSON.stringify(
                              { ...e, detail: unpack(e.detail) },
                              null,
                              2,
                            )
                          : readable(e.detail)}
                      </pre>
                      {e.detail && (
                        <Button
                          variant="quiet"
                          onClick={() =>
                            save({
                              name: e.id + '.json',
                              data: JSON.stringify(unpack(e.detail), null, 2),
                            })
                          }
                        >
                          Save record
                        </Button>
                      )}
                    </CollapsiblePanel>
                  </Collapsible>
                ))}
              </TabsPanel>
            );
          })}
        </TabsPanels>
      </Tabs>
    </PageShell>
  );
}
