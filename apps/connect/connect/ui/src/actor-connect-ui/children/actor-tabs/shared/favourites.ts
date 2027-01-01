import { Option, Schema } from 'effect';
import type { ReplicaResult } from '@kestack/replica-toolkit';
import { ChatSettings } from '../../../../replica/index.ts';
import type { AgentSeen, Favourite } from '../../../../replica/index.ts';
import { howLine, isModelGone, modelName, models } from './models.ts';

interface Seen {
  readonly data: {
    readonly favourites: {
      readonly value: ReplicaResult<
        { readonly favourites: ReadonlyArray<Favourite> },
        { readonly message: string }
      >;
    };
  };
}

const AS_IT_COMES: ChatSettings = { model: null, effort: null, speed: null };

const readEffort = Schema.decodeUnknownOption(ChatSettings.fields.effort);

const settingsIn = ({ model, effort, speed }: Favourite): ChatSettings => ({
  model,
  effort: Option.getOrElse(readEffort(effort), () => null),
  speed,
});

export const favouritesSeen = ({
  data,
}: Seen): ReadonlyArray<Favourite> | null => {
  const read = data.favourites.value;
  return read._tag === 'Pending' ? null : (read.value?.favourites ?? []);
};

export const favouritesOn = (
  seen: Seen,
  computerId: string,
  agents: ReadonlyArray<AgentSeen>,
) =>
  (favouritesSeen(seen) ?? []).flatMap((favourite) => {
    const agent = agents.find(({ agentId }) => agentId === favourite.agentId);
    if (favourite.computerId !== computerId || agent === undefined) return [];
    const { agentId, model, seenAs } = favourite;
    const settings = settingsIn(favourite);
    return [
      {
        key: JSON.stringify([agentId, model]),
        agent,
        model,
        name:
          models(agent).length === 0 ? seenAs.model : modelName(agent, model),
        settings,
        how: howLine(agent, settings),
        isGone: isModelGone(agent, model),
      },
    ];
  });

export type FavouriteShown = ReturnType<typeof favouritesOn>[number];

export const isFavourite = (
  favourites: ReadonlyArray<FavouriteShown>,
  { agentId }: Pick<AgentSeen, 'agentId'>,
  model: string,
) =>
  favourites.some(
    (one) => one.agent.agentId === agentId && one.model === model,
  );

export const FAVOURITES = 'favourites';

export const favouriteFor = (
  computerId: string,
  agent: AgentSeen,
  model: string,
  { effort, speed }: Pick<ChatSettings, 'effort' | 'speed'> = AS_IT_COMES,
): Favourite => ({
  computerId,
  agentId: agent.agentId,
  model,
  effort,
  speed,
  seenAs: { agent: agent.name, model: modelName(agent, model) },
});

export const firstSetup = (
  favourites: ReadonlyArray<FavouriteShown>,
  agents: ReadonlyArray<AgentSeen>,
): { readonly agent: AgentSeen; readonly settings: ChatSettings } | null => {
  const [first] = favourites;
  if (first !== undefined) return first;
  const agent =
    agents.find(({ status }) => status?._tag === 'Ready') ?? agents[0];
  return agent === undefined ? null : { agent, settings: AS_IT_COMES };
};
