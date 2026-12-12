import type {
  LiveStatusBody,
  LiveStatusEntry,
  LiveStatusIcon,
  LiveStatusInput,
  LiveStatusListItem,
} from '../contract/index.ts';

export const defaultIconFor = (body: LiveStatusBody): LiveStatusIcon => {
  switch (body.kind) {
    case 'progress':
      return 'download';
    case 'timer':
      return 'timer';
    case 'status':
    case 'list':
      return 'activity';
  }
};

export const normalizeEntry = (
  input: LiveStatusInput,
  now = Date.now(),
): LiveStatusEntry => ({
  id: input.id,
  group: input.group ?? null,
  title: input.title,
  subtitle: input.subtitle ?? null,
  icon: input.icon ?? defaultIconFor(input.body),
  state: input.state,
  body: input.body,
  deepLink: input.deepLink ?? null,
  updatedAt: now,
});

export const formatBytes = (bytes: number): string => {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  if (bytes < 1024 * 1024 * 1024)
    return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  return `${(bytes / 1024 / 1024 / 1024).toFixed(2)} GB`;
};

export const progressRatio = (
  current: number,
  total: number | null,
): number | null =>
  total === null || total <= 0
    ? null
    : Math.max(0, Math.min(1, current / total));

export const formatBodySummary = (entry: LiveStatusEntry): string => {
  if (entry.state === 'done') return entry.subtitle ?? 'Done';
  if (entry.state === 'failed') return entry.subtitle ?? 'Failed';
  switch (entry.body.kind) {
    case 'progress': {
      const ratio = progressRatio(entry.body.current, entry.body.total);
      if (entry.body.unit === 'bytes') {
        const cur = formatBytes(entry.body.current);
        return entry.body.total !== null
          ? `${cur} / ${formatBytes(entry.body.total)}`
          : cur;
      }
      if (entry.body.unit === 'items') {
        return entry.body.total !== null
          ? `${entry.body.current} / ${entry.body.total}`
          : `${entry.body.current}`;
      }
      return ratio !== null ? `${Math.round(ratio * 100)}%` : 'Working…';
    }
    case 'status':
      return entry.body.badge;
    case 'timer': {
      const seconds = Math.max(
        0,
        Math.round(
          (entry.body.mode === 'countdown'
            ? entry.body.at - Date.now()
            : Date.now() - entry.body.at) / 1000,
        ),
      );
      const mins = Math.floor(seconds / 60);
      const secs = String(seconds % 60).padStart(2, '0');
      return `${mins}:${secs}`;
    }
    case 'list':
      return `${entry.body.items.length} active`;
  }
};

export const foldGroups = (
  entries: ReadonlyArray<LiveStatusEntry>,
): ReadonlyArray<LiveStatusEntry> => {
  const byGroup = new Map<string, LiveStatusEntry[]>();
  const standalone: LiveStatusEntry[] = [];

  for (const entry of entries) {
    if (entry.group === null) {
      standalone.push(entry);
    } else {
      const bucket = byGroup.get(entry.group);
      if (bucket === undefined) byGroup.set(entry.group, [entry]);
      else bucket.push(entry);
    }
  }

  const folded: LiveStatusEntry[] = [...standalone];

  for (const [group, members] of byGroup) {
    if (members.length === 1) {
      folded.push(members[0]!);
      continue;
    }
    const items: LiveStatusListItem[] = members.slice(0, 4).map((each) => ({
      id: each.id,
      label: each.title,
      detail: formatBodySummary(each),
      progress:
        each.body.kind === 'progress'
          ? progressRatio(each.body.current, each.body.total)
          : null,
    }));
    const activeCount = members.filter(
      (each) => each.state === 'active' || each.state === 'paused',
    ).length;
    const allFailed = members.every((each) => each.state === 'failed');
    const allDone = members.every((each) => each.state === 'done');
    const state =
      activeCount > 0
        ? 'active'
        : allFailed
          ? 'failed'
          : allDone
            ? 'done'
            : 'active';
    const latest = Math.max(...members.map((each) => each.updatedAt));
    const title =
      group.charAt(0).toUpperCase() + group.slice(1) + ` (${members.length})`;

    folded.push({
      id: `group:${group}`,
      group,
      title,
      subtitle: `${activeCount > 0 ? `${activeCount} in progress` : `${members.length} items`}`,
      icon: members[0]?.icon ?? 'activity',
      state,
      body: { kind: 'list', items },
      deepLink: members[0]?.deepLink ?? null,
      updatedAt: latest,
    });
  }

  return folded.sort((a, b) => b.updatedAt - a.updatedAt);
};
