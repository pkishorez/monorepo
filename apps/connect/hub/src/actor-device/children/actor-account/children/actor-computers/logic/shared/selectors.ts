import type { StatusTone } from '@kestack/connect-plugin-contract/shared';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  attemptOf,
  type Change,
  type Computer,
  type ComputerPlugin,
  failureOf,
  pendingOf,
  type Plugin,
  shownOf,
  titleOf,
  type Write,
} from '../../../../logic/shared/index.ts';
import type { ComputersShape, Release } from './shape.ts';

interface Held {
  readonly data?:
    | {
        readonly releases?: { readonly value: ReadonlyArray<Release> | null };
      }
    | undefined;
}

type Self = Pick<InstanceOf<typeof ComputersShape>, 'model' | 'props'> & Held;

type State = InstanceOf<typeof ComputersShape>['state'];

export interface Failed {
  readonly id: string;
  readonly change: Change;
  readonly attempt: string;
  readonly reason: string;
}

export interface AppRow {
  readonly plugin: string;
  readonly title: string;
  readonly tone: StatusTone;
  readonly stale: boolean;
  readonly line: string;
  readonly why: string | null;
  readonly running: boolean;
  readonly busy: boolean;
  readonly removing: boolean;
  readonly update: string | null;
  readonly failure: Failed | null;
}

export interface AddRow {
  readonly plugin: string;
  readonly title: string;
  readonly about: string;
  readonly adding: boolean;
  readonly failure: Failed | null;
}

export interface UpdateRow {
  readonly required: boolean;
  readonly line: string;
  readonly updating: boolean;
}

export interface ComputerRow {
  readonly id: string;
  readonly name: string;
  readonly reported: string;
  readonly kind: string | null;
  readonly online: boolean;
  readonly lastSeen: number;
  readonly outdated: boolean;
  readonly update: UpdateRow | null;
  readonly usable: boolean;
  readonly tone: StatusTone;
  readonly removing: boolean;
  readonly renaming: boolean;
  readonly failure: Failed | null;
  readonly apps: ReadonlyArray<AppRow>;
}

export interface Section {
  readonly computer: ComputerRow;
  readonly addable: boolean;
}

export interface Need {
  readonly tone: StatusTone;
  readonly line: string;
  readonly act:
    | { readonly _tag: 'Update' }
    | { readonly _tag: 'OpenComputer' }
    | { readonly _tag: 'OpenApp'; readonly plugin: string };
}

type Screen =
  | { readonly _tag: 'None' }
  | { readonly _tag: 'All'; readonly sections: ReadonlyArray<Section> }
  | ({ readonly _tag: 'One' } & Section);

const KIND = { mac: 'Mac', linux: 'Linux', windows: 'Windows' } as const;

const failedOf = (write: Write | null): Failed | null =>
  write === null || write.failed === null
    ? null
    : {
        id: write.id,
        change: write.change,
        attempt:
          write.change._tag === 'TurnOff'
            ? 'Couldn’t remove it.'
            : attemptOf(write.change),
        reason: write.failed,
      };

const PENDING_LINE: Partial<Record<Change['_tag'], string>> = {
  Stop: 'Stopping…',
  Start: 'Starting…',
  Reload: 'Reloading…',
  TurnOff: 'Removing…',
};

interface Line {
  readonly tone: StatusTone;
  readonly stale: boolean;
  readonly line: string;
}

const lineOf = (
  computer: Computer,
  plugin: ComputerPlugin,
  pending: Change | null,
): Line => {
  const changing = pending === null ? undefined : PENDING_LINE[pending._tag];
  if (changing !== undefined)
    return { tone: 'busy', stale: false, line: changing };
  if (!computer.online && plugin.running && plugin.status === null)
    return {
      tone: 'idle',
      stale: false,
      line: 'Starts when this Computer is back',
    };
  if (!computer.online || !plugin.running)
    return shownOf(plugin, computer.online);
  if (plugin.status?._tag === 'Preparing')
    return { tone: 'busy', stale: false, line: 'Downloading…' };
  return shownOf(plugin, true);
};

const factsOf = (line: string, plugin: ComputerPlugin, listed?: Plugin) =>
  [
    line,
    ...(plugin.runner === 'docker' ? ['Docker'] : []),
    ...(listed?.kind === 'local' ? ['Local'] : []),
  ].join(' · ');

const appRowsOf = (
  computer: Computer,
  { model, props }: Self,
): ReadonlyArray<AppRow> =>
  computer.plugins
    .filter(({ on }) => on)
    .map((plugin) => {
      const id = `${computer.id}/${plugin.plugin}`;
      const pending = pendingOf(model.writes, id);
      const listed = props.plugins.find(({ name }) => name === plugin.plugin);
      const shown = shownOf(plugin, computer.online);
      const { tone, stale, line } = lineOf(computer, plugin, pending);
      const failure = failureOf(model.writes, id);
      return {
        plugin: plugin.plugin,
        title: titleOf(props.computers, plugin.plugin),
        tone,
        stale,
        line: factsOf(line, plugin, listed),
        why: pending === null || pending._tag === 'Reload' ? shown.why : null,
        running:
          pending?._tag === 'Start'
            ? true
            : pending?._tag === 'Stop'
              ? false
              : plugin.running,
        busy: pending !== null,
        removing: pending?._tag === 'TurnOff',
        update: plugin.update,
        failure: failure?.change._tag === 'Install' ? null : failedOf(failure),
      };
    });

const listOf = (names: ReadonlyArray<string>) =>
  names.length < 2
    ? names.join('')
    : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`;

const behindLine = (
  computers: ReadonlyArray<Computer>,
  { behind }: Computer,
): string | null => {
  if (behind === undefined) return null;
  const titled = (names: ReadonlyArray<string>) =>
    names.map((name) => titleOf(computers, name));
  if (behind.required)
    return 'Cloud changed how it talks to Connect, so this Computer’s apps wait for it to update.';
  if (behind.requiredPlugins.length > 0)
    return `${listOf(titled(behind.requiredPlugins))} wait${behind.requiredPlugins.length === 1 ? 's' : ''} for an update to work again.`;
  const parts = [
    ...(behind.cli === null ? [] : [`Connect ${behind.cli}`]),
    ...titled(behind.plugins),
  ];
  return parts.length === 0 ? null : `${listOf(parts)} ready to switch to.`;
};

const updateOf = (
  computers: ReadonlyArray<Computer>,
  computer: Computer,
  writes: ReadonlyArray<Write>,
): UpdateRow | null => {
  const line = behindLine(computers, computer);
  const updating = pendingOf(writes, `${computer.id}#update`) !== null;
  if (line === null && !updating) return null;
  const required =
    computer.behind?.required === true ||
    (computer.behind?.requiredPlugins.length ?? 0) > 0;
  return {
    required,
    line: updating
      ? 'Updating…'
      : computer.online
        ? (line ?? '')
        : 'It updates once this Computer is back online.',
    updating,
  };
};

export const computerRowsOf = (self: Self): ReadonlyArray<ComputerRow> =>
  self.props.computers.map((computer) => {
    const { writes } = self.model;
    const rename = pendingOf(writes, `${computer.id}#rename`);
    const removing = pendingOf(writes, `${computer.id}#remove`) !== null;
    return {
      id: computer.id,
      name:
        rename?._tag === 'Rename'
          ? (rename.displayName ?? computer.reported)
          : computer.name,
      reported: computer.reported,
      kind: computer.kind === null ? null : KIND[computer.kind],
      online: computer.online,
      lastSeen: computer.lastSeen,
      outdated: computer.outdated,
      update: updateOf(self.props.computers, computer, writes),
      usable:
        computer.online &&
        !computer.outdated &&
        computer.behind?.required !== true,
      tone: removing
        ? 'busy'
        : computer.outdated || computer.behind?.required === true
          ? 'failed'
          : computer.online
            ? 'ready'
            : 'idle',
      removing,
      renaming: rename !== null,
      failure: failedOf(
        failureOf(writes, `${computer.id}#rename`) ??
          failureOf(writes, `${computer.id}#remove`) ??
          failureOf(writes, `${computer.id}#update`),
      ),
      apps: appRowsOf(computer, self),
    };
  });

export const addRowsOf = (
  { model, props, data }: Self,
  computer: string,
): ReadonlyArray<AddRow> | null => {
  const releases = data?.releases?.value ?? null;
  const found = props.computers.find(({ id }) => id === computer);
  if (releases === null || found === undefined) return null;
  return releases
    .filter(
      ({ name }) =>
        !found.plugins.some((plugin) => plugin.plugin === name && plugin.on),
    )
    .map(({ name, title, about }) => {
      const id = `${computer}/${name}`;
      const failure = failureOf(model.writes, id);
      return {
        plugin: name,
        title,
        about,
        adding: pendingOf(model.writes, id)?._tag === 'Install',
        failure: failure?.change._tag === 'Install' ? failedOf(failure) : null,
      };
    });
};

export const summaryOf = (
  computers: ReadonlyArray<ComputerRow>,
): string | null =>
  computers.length < 2
    ? null
    : `${computers.filter(({ online }) => online).length} of ${computers.length} online`;

export const pickedOf = (self: Self): ComputerRow | null => {
  const computers = computerRowsOf(self);
  const [only] = computers;
  return computers.length === 1 && only !== undefined
    ? only
    : (computers.find(({ id }) => id === self.model.picked) ?? null);
};

export const screenOf = (self: Self): Screen => {
  const sectionOf = (computer: ComputerRow): Section => ({
    computer,
    addable: (addRowsOf(self, computer.id)?.length ?? 0) > 0,
  });
  const picked = pickedOf(self);
  if (picked !== null) return { _tag: 'One', ...sectionOf(picked) };
  const computers = computerRowsOf(self);
  return computers.length === 0
    ? { _tag: 'None' }
    : {
        _tag: 'All',
        sections: computers.map(sectionOf),
      };
};

const ASKS_FIRST: ReadonlyArray<(app: AppRow) => string | null> = [
  ({ title, failure }) =>
    failure === null ? null : `${title}: ${failure.attempt}`,
  ({ title, why }) => (why === null ? null : `${title} isn’t working`),
];

const appNeedOf = (
  { apps }: ComputerRow,
  tone: StatusTone,
  says: (app: AppRow) => string | null,
): Need | null => {
  for (const app of apps) {
    const line = says(app);
    if (line !== null)
      return { tone, line, act: { _tag: 'OpenApp', plugin: app.plugin } };
  }
  return null;
};

export const needOf = (computer: ComputerRow): Need | null => {
  const { outdated, update, online } = computer;
  if (outdated)
    return {
      tone: 'failed',
      line: 'Its Connect is too old to use',
      act: { _tag: 'OpenComputer' },
    };
  if (update?.required === true)
    return {
      tone: 'failed',
      line: 'Its apps wait for an update',
      act: { _tag: 'Update' },
    };
  for (const says of ASKS_FIRST) {
    const need = appNeedOf(computer, 'failed', says);
    if (need !== null) return need;
  }
  if (update !== null && (online || update.updating))
    return {
      tone: update.updating ? 'busy' : 'idle',
      line: 'An update is ready',
      act: { _tag: 'Update' },
    };
  return appNeedOf(computer, 'idle', ({ title, update: held }) =>
    held === null ? null : `${title} has an update on hold`,
  );
};

export interface Opened {
  readonly computer: ComputerRow;
  readonly app: AppRow;
}

export const openedOf = (self: Self): Opened | null => {
  const { opened } = self.model;
  if (opened === null) return null;
  const computer = computerRowsOf(self).find(
    ({ id }) => id === opened.computer,
  );
  const app = computer?.apps.find(({ plugin }) => plugin === opened.plugin);
  return computer === undefined || app === undefined ? null : { computer, app };
};

export interface Asking {
  readonly title: string;
  readonly permissions: Release['permissions'];
}

export interface Adding {
  readonly computer: ComputerRow;
  readonly rows: ReadonlyArray<AddRow>;
  readonly asking: Asking | null;
}

export const addingOf = (self: Self): Adding | null => {
  const { adding, asking } = self.model;
  const id = asking?.computer ?? adding;
  const computer = computerRowsOf(self).find((each) => each.id === id);
  if (computer === undefined) return null;
  const release = self.data?.releases?.value?.find(
    ({ name }) => name === asking?.plugin,
  );
  return {
    computer,
    rows: addRowsOf(self, computer.id) ?? [],
    asking:
      release === undefined
        ? null
        : { title: release.title, permissions: release.permissions },
  };
};

export const refreshOf = (state: State) => ({
  busy: state._tag === 'Refreshing',
  failed: state._tag === 'Settled' && state.missed !== null,
});
