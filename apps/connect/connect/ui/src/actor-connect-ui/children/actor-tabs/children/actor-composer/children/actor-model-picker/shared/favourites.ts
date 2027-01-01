import { Option, Schema } from 'effect';
import { firstSettings } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { InstanceOf } from '@kestack/kabuki/types';
import { isSameSetup } from '@kestack/connect-contracts/cloud-server/for-connect-ui';
import { ChatSettings } from '../../../../../../../../replica/index.ts';
import type {
  AgentSeen,
  Favourite,
} from '../../../../../../../../replica/index.ts';
import { awayLine } from '../../../../../../../shared/index.ts';
import { AUTOMATIC, howLine, modelName } from '../../../../../shared/index.ts';
import type { ModelPickerShape } from '../shape.ts';

type Self = InstanceOf<typeof ModelPickerShape>;

type Props = Self['props'];

export const favouriteNow = ({
  computer: { computerId },
  agent,
  settings,
}: Pick<Props, 'computer' | 'agent' | 'settings'>): Favourite | null =>
  agent === null || settings === null
    ? null
    : {
        computerId,
        agentId: agent.agentId,
        kind: agent.kind,
        model: settings.model,
        effort: settings.effort,
        speed: 'speed' in settings ? settings.speed : null,
        webSearch: 'webSearch' in settings ? settings.webSearch : null,
        seenAs: {
          agent: agent.name,
          model: modelName(agent, settings.model),
        },
      };

const kept = ({ data }: Pick<Self, 'data'>) => {
  const read = data.favourites.value;
  return read._tag === 'Pending' ? [] : (read.value?.favourites ?? []);
};

export const isFavourite = (self: Pick<Self, 'data' | 'props'>) => {
  const now = favouriteNow(self.props);
  return now !== null && kept(self).some((one) => isSameSetup(one, now));
};

export const settingsFor = (
  { agent, settings }: Pick<Props, 'agent' | 'settings'>,
  one: AgentSeen,
): ChatSettings =>
  agent?.agentId === one.agentId && settings !== null
    ? settings
    : firstSettings(one);

const readSettings = Schema.decodeUnknownOption(ChatSettings);

const settingsIn = ({ kind, ...settings }: Favourite) =>
  Option.getOrNull(readSettings({ _tag: kind, ...settings }));

export const setupKey = (one: Omit<Favourite, 'seenAs' | 'kind'>) =>
  JSON.stringify([
    one.computerId,
    one.agentId,
    one.model,
    one.effort,
    one.speed,
    one.webSearch,
  ]);

export const favouritesShown = (self: Pick<Self, 'data' | 'props'>) => {
  const { isNew, agent, agents, computer, computers, connections } = self.props;
  const now = favouriteNow(self.props);
  return kept(self).flatMap((favourite) => {
    const { computerId, agentId, seenAs } = favourite;
    const settings = settingsIn(favourite);
    const on = computers.find((one) => one.computerId === computerId);
    const isHere = computerId === computer.computerId;
    if (settings === null || on === undefined) return [];
    if (!isNew && !(isHere && agentId === agent?.agentId)) return [];
    const known = isHere
      ? agents.find((one) => one.agentId === agentId)
      : undefined;
    if (isHere && agents.length > 0 && known === undefined) return [];
    return [
      {
        key: setupKey(favourite),
        setup: { computerId, agentId, settings },
        kind: settings._tag,
        agent: known?.name ?? seenAs.agent,
        model:
          known === undefined
            ? settings.model === null
              ? AUTOMATIC
              : seenAs.model
            : modelName(known, settings.model),
        how: howLine(known ?? null, settings),
        computer: isNew && computers.length > 1 ? on.name : null,
        isAway: !isHere && awayLine(connections, on) !== null,
        isChosen: now !== null && isSameSetup(favourite, now),
      },
    ];
  });
};

export type FavouriteShown = ReturnType<typeof favouritesShown>[number];
