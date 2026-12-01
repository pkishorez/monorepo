import type { InstanceOf } from '@kestack/kabuki/types';
import { videoIdOf } from '@kestack/connect-plugin-video/api';
import { prefsOf } from '../../../../../../logic/shared/index.ts';
import type { NewVideoShape } from './shape.ts';

type Data = InstanceOf<typeof NewVideoShape>;

export const NOT_YOUTUBE = 'That isn’t a YouTube link.';

export const STRENGTHS = [
  { strength: 'light', title: 'Light', about: 'Silences, fillers and ads.' },
  {
    strength: 'normal',
    title: 'Normal',
    about: 'Also greetings, small talk and repeats.',
  },
  {
    strength: 'heavy',
    title: 'Heavy',
    about: 'Also anecdotes and background.',
  },
] as const;

const prefs = ({ data }: Pick<Data, 'data'>) => prefsOf(data.prefs.value);

export const strengthOf = (data: Pick<Data, 'data' | 'model'>) =>
  data.model.strength ?? prefs(data).strength;

export const openChoicesOf = ({ props }: Pick<Data, 'props'>) =>
  props.choices.filter(({ reason }) => reason === null);

export const chosenOf = (data: Pick<Data, 'data' | 'model' | 'props'>) => {
  const open = openChoicesOf(data);
  const find = (key: string | null) =>
    key === null ? undefined : open.find((each) => each.key === key);
  return (
    find(data.model.chosen) ??
    find(data.props.pick) ??
    find(prefs(data).instance) ??
    open[0] ??
    null
  );
};

export const isPickingOf = (data: Pick<Data, 'props'>) =>
  openChoicesOf(data).length > 1;

export const linkProblemOf = (link: string) =>
  videoIdOf(link) === null ? NOT_YOUTUBE : null;

export const refusalOf = (data: Pick<Data, 'data' | 'model' | 'props'>) => {
  if (!data.props.online)
    return 'You’re offline. You can add videos once you’re back.';
  if (chosenOf(data) !== null) return null;
  return (
    data.props.choices.find(({ reason }) => reason !== null)?.reason ??
    'No Computer can take a video right now.'
  );
};

export const computerNameOf = (data: Pick<Data, 'props'>, key: string) =>
  data.props.choices.find((each) => each.key === key)?.computerName ??
  'its Computer';
