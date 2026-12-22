import type { InstanceOf } from '@kestack/kabuki/types';
import { inputOf, sentenceOf } from '../../../../../shared/index.ts';
import type { InstanceShape, Offer, Part, Running } from '../shape.ts';

type Data = InstanceOf<typeof InstanceShape>;

const NO_PARAMS = '{}';

const instanceLooked = ({ model, props }: Data) =>
  model.looked?.address === props.address ? model.looked : null;

const isEmpty = (value: unknown) =>
  value === undefined ||
  value === null ||
  (typeof value === 'object' && Object.keys(value).length === 0);

export const instanceHeading = (data: Data) => {
  const looked = instanceLooked(data);
  const fallback = data.props.address.split('/').at(-1) ?? data.props.address;
  if (looked === null)
    return { name: fallback, key: null, state: null, description: null };
  return {
    name: looked.actor,
    key:
      looked.key === undefined || looked.key === NO_PARAMS ? null : looked.key,
    state: looked.states.length > 1 ? sentenceOf(looked.state) : null,
    description: looked.description ?? null,
  };
};

const stateFields = (data: unknown) => {
  if (data === null || typeof data !== 'object' || Array.isArray(data))
    return data;
  return Object.fromEntries(
    Object.entries(data).filter(([name]) => name !== '_tag'),
  );
};

export const instanceParts = (data: Data): ReadonlyArray<Part> | null => {
  const looked = instanceLooked(data);
  if (looked === null) return null;
  const state = stateFields(looked.data);
  return [
    ...(isEmpty(state) ? [] : [{ title: 'State', value: state }]),
    { title: 'Model', value: looked.model },
    ...(isEmpty(looked.props) ? [] : [{ title: 'Props', value: looked.props }]),
  ];
};

export const runningWorkers = (data: Data): ReadonlyArray<Running> | null => {
  const looked = instanceLooked(data);
  if (looked === null) return null;
  return looked.workers.flatMap(({ name, key, live }) =>
    live === undefined || live.status === 'finished'
      ? []
      : [
          {
            id: `${name}:${key ?? ''}`,
            name,
            key: key === undefined || key === '' ? null : key,
            status: live.status,
            failure: live.failure ?? null,
          },
        ],
  );
};

const notNowReason = (
  states: ReadonlyArray<string> | undefined,
  now: string | undefined,
) =>
  states === undefined ||
  states.length === 0 ||
  (now !== undefined && states.includes(now))
    ? 'Does nothing now'
    : `Only while ${states.map(sentenceOf).join(' or ')}`;

export const instanceActions = (data: Data): ReadonlyArray<Offer> | null => {
  const { model, props } = data;
  if (model.actions?.address !== props.address) return null;
  const now = instanceLooked(data)?.state;
  return model.actions.list.map(
    ({ tag, title, description, payload, can, states }) => ({
      id: tag,
      label: title ?? sentenceOf(tag),
      description,
      input: inputOf(payload),
      can,
      why: can ? null : notNowReason(states, now),
    }),
  );
};
