import type { ChangeMade } from '../../../../replica/index.ts';
import { computersSeen, reachOf } from '../../../shared/index.ts';
import type { Connections, Known } from '../../../shared/index.ts';
import { allApps } from './known.ts';

interface Seen {
  readonly data: Known['data'] & {
    readonly changes: { readonly value: ReadonlyArray<ChangeMade> };
  };
  readonly props: {
    readonly account: { readonly id: string };
    readonly connections: Connections;
  };
}

interface Self extends Seen {
  readonly model: {
    readonly whyOpen: {
      readonly changeId: string;
      readonly name: string;
    } | null;
  };
}

type Change = Exclude<ChangeMade, { readonly status: 'unreadable' }>;

interface Which {
  readonly computerId: string;
  readonly agentId: string;
  readonly model: string;
}

export const about = {
  computer: (computer: string) => `computer/${computer}`,
  app: (computer: string, app: string) => `app/${computer}/${app}`,
  folder: (computer: string, folder: string) => `folder/${computer}/${folder}`,
  data: (computer: string, app: string) => `data/${computer}/${app}`,
  account: (computer: string, agent: string) => `account/${computer}/${agent}`,
  favourite: ({ computerId, agentId, model }: Which) =>
    `favourite/${computerId}/${agentId}/${model}`,
  chat: (computer: string, chat: string) => `chat/${computer}/${chat}`,
  schedule: (computer: string, schedule: string) =>
    `schedule/${computer}/${schedule}`,
  memory: (computer: string, memory: string) => `memory/${computer}/${memory}`,
};

const POWER = { Running: 'Start it', Stopped: 'Stop it', Removed: 'Remove it' };

const describe = (change: Change) => {
  switch (change._tag) {
    case 'StartChat':
    case 'SendToChat':
    case 'RemoveUpload':
      return null;
    case 'SaveFavourite':
      return {
        about: about.favourite(change.args.favourite),
        on: change.args.favourite.computerId,
        tried: 'Keep it as a Favourite',
      };
    case 'MoveFavourite':
      return {
        about: about.favourite(change.args),
        on: change.args.computerId,
        tried: 'Start new chats with it',
      };
    case 'RemoveFavourite':
      return {
        about: about.favourite(change.args),
        on: change.args.computerId,
        tried: 'Remove it from Favourites',
      };
    case 'AddApp':
    case 'RemoveApp':
      return {
        about: about.app(change.args.computerId, change.args.app),
        on: change.args.computerId,
        tried: change._tag === 'AddApp' ? 'Add it' : 'Remove it',
      };
    case 'AddLocalApp':
      return {
        about: about.folder(change.args.computerId, change.args.folder),
        on: change.args.computerId,
        tried: 'Add it',
      };
    case 'ChangeComputer':
      return {
        about: about.computer(change.args.computerId),
        on: change.args.computerId,
        tried: POWER[change.args.to],
      };
    case 'MakePrimary':
      return {
        about: about.computer(change.args.computerId),
        on: change.args.computerId,
        tried: 'Always open the Assistant on it',
      };
    case 'DeleteData':
      return {
        about: about.data(change.args.computer, change.args.app),
        on: change.args.computer,
        tried: 'Delete its data',
      };
    case 'RenameAgent':
    case 'RemoveAgent':
      return {
        about: about.account(change.args.computer, change.args.agentId),
        on: change.args.computer,
        tried:
          change._tag === 'RenameAgent'
            ? `Call it “${change.args.name}”`
            : 'Sign out of it',
      };
    case 'ChangeChat':
    case 'UseApps':
    case 'DecideAsk':
    case 'RenameChat':
    case 'RemoveChat':
      return {
        about: about.chat(change.args.computer, change.args.chatId),
        on: change.args.computer,
        tried: triedInChat(change),
      };
    case 'RestoreChat':
      return {
        about: about.chat(change.args.computer, change.args.chat.chatId),
        on: change.args.computer,
        tried: 'Bring it back',
      };
    case 'ChangeSchedule':
    case 'RemoveSchedule':
      return {
        about: about.schedule(change.args.computer, change.args.scheduleId),
        on: change.args.computer,
        tried: change._tag === 'ChangeSchedule' ? 'Change it' : 'Remove it',
      };
    case 'RestoreSchedule':
      return {
        about: about.schedule(
          change.args.computer,
          change.args.schedule.scheduleId,
        ),
        on: change.args.computer,
        tried: 'Bring it back',
      };
    case 'ForgetMemory':
      return {
        about: about.memory(change.args.computer, change.args.memoryId),
        on: change.args.computer,
        tried: 'Forget it',
      };
    case 'RestoreMemory':
      return {
        about: about.memory(change.args.computer, change.args.memory.memoryId),
        on: change.args.computer,
        tried: 'Bring it back',
      };
  }
};

const triedInChat = (
  change: Extract<
    Change,
    {
      _tag:
        | 'ChangeChat'
        | 'UseApps'
        | 'DecideAsk'
        | 'RenameChat'
        | 'RemoveChat';
    }
  >,
) => {
  switch (change._tag) {
    case 'ChangeChat':
      return 'Change its model';
    case 'UseApps':
      return 'Change its Apps';
    case 'DecideAsk':
      return change.args.isYes ? 'Say yes to it' : 'Say no to it';
    case 'RenameChat':
      return `Call it “${change.args.title}”`;
    case 'RemoveChat':
      return 'Remove it';
  }
};

const isReadable = (change: ChangeMade): change is Change =>
  change.status !== 'unreadable';

const changesHere = ({ data, props: { account } }: Seen) =>
  data.changes.value
    .filter(isReadable)
    .filter(({ args }) => args.account === account.id);

const CLOUD = 'cloud';

const sentTo = ({ args }: Change) =>
  'computer' in args ? args.computer : CLOUD;

const wasTried = ({ status, attempts }: Change) =>
  (status === 'queued' && attempts > 0) ||
  (status === 'pending' && attempts > 1);

const reached = (seen: Seen) => {
  const stuck = new Set(changesHere(seen).filter(wasTried).map(sentTo));
  const { connections } = seen.props;
  return [
    CLOUD,
    ...computersSeen(seen).flatMap((computer) =>
      reachOf({ connections, computer }) === null ? [] : [computer.computerId],
    ),
  ].filter((to) => !stuck.has(to));
};

export interface SavingSeen {
  readonly saving: 'sending' | 'queued' | 'failed';
  readonly changeId: string;
}

export const savingsSeen = (seen: Seen): ReadonlyMap<string, SavingSeen> => {
  const now = reached(seen);
  const savings = new Map<string, SavingSeen>();
  for (const change of changesHere(seen)) {
    const said = describe(change);
    if (said === null) continue;
    const before = savings.get(said.about);
    if (change.status === 'failed') {
      if (before === undefined || before.saving === 'failed')
        savings.set(said.about, { saving: 'failed', changeId: change.id });
    } else if (before?.saving !== 'queued')
      savings.set(said.about, {
        saving: now.includes(sentTo(change)) ? 'sending' : 'queued',
        changeId: change.id,
      });
  }
  return savings;
};

export interface AddSeen {
  readonly about: string;
  readonly computerId: string;
  readonly folder: string | null;
  readonly name: string;
  readonly icon: string;
}

export const addsSeen = (seen: Seen): ReadonlyArray<AddSeen> => {
  const adds = new Map<string, AddSeen>();
  const computers = computersSeen(seen);
  const isThere = (computerId: string, app: string) =>
    computers.some(
      (one) =>
        one.computerId === computerId && one.apps.some(({ id }) => id === app),
    );
  for (const change of changesHere(seen)) {
    if (change._tag === 'AddApp') {
      const { computerId, app } = change.args;
      const known = allApps(seen).find(({ id }) => id === app);
      if (change.status !== 'failed' || isThere(computerId, app)) continue;
      const key = about.app(computerId, app);
      adds.set(key, {
        about: key,
        computerId,
        folder: null,
        name: known?.name ?? app,
        icon: known?.icon ?? '',
      });
    }
    if (change._tag === 'AddLocalApp') {
      const { computerId, folder, app } = change.args;
      const key = about.folder(computerId, folder);
      adds.set(key, {
        about: key,
        computerId,
        folder,
        name: app.name,
        icon: app.icon,
      });
    }
  }
  return [...adds.values()];
};

const restoredName = (change: Change) => {
  switch (change._tag) {
    case 'RestoreChat':
      return change.args.chat.title;
    case 'RestoreSchedule':
      return change.args.schedule.what;
    case 'RestoreMemory':
      return change.args.memory.text;
    default:
      return null;
  }
};

export const notRestored = (self: Self) => {
  if (self.model.whyOpen !== null) return null;
  for (const change of changesHere(self)) {
    const name = restoredName(change);
    if (change.status === 'failed' && name !== null)
      return { changeId: change.id, name };
  }
  return null;
};

export const openNotSaved = (self: Self) => {
  const { whyOpen } = self.model;
  const change = changesHere(self).find(({ id }) => id === whyOpen?.changeId);
  const said = change === undefined ? null : describe(change);
  if (whyOpen === null || change?.status !== 'failed' || said === null)
    return null;
  const computer = computersSeen(self).find(
    ({ computerId }) => computerId === said.on,
  );
  return {
    title: `“${whyOpen.name}” is not saved`,
    why: change.error?.message ?? '',
    tried: said.tried,
    on: computer?.name ?? 'A Computer that is gone',
    at: change.createdAt,
  };
};
