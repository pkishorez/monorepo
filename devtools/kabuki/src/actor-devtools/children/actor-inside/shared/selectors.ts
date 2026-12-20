import type { InstanceOf } from '@kestack/kabuki/types';
import type { Branch } from '../../../../services/kabuki-session/contract/index.ts';
import { inputOf, sentenceOf } from '../../../shared/index.ts';
import type { Entry, Offer, InsideShape } from '../shape.ts';

type Data = InstanceOf<typeof InsideShape>;

const LONG = 3;

const NO_PARAMS = '{}';

const keyOf = ({ key }: Branch) =>
  key === undefined || key === NO_PARAMS ? null : key;

export const placeOf = (
  root: Branch | null,
  address: string | null,
): Branch | undefined => {
  if (root === null || address === null) return undefined;
  if (root.address === address) return root;
  for (const child of root.children) {
    const found = placeOf(child, address);
    if (found) return found;
  }
  return undefined;
};

export const markedOf = ({ model }: Data) => {
  const marked = placeOf(model.root, model.marked);
  return marked === undefined
    ? null
    : `${marked.actor}${marked.states > 1 ? ` · ${sentenceOf(marked.state)}` : ''}`;
};

const toneOf = ({ busy, failure }: Branch): Entry['tone'] =>
  failure === undefined ? (busy ? 'busy' : null) : 'failed';

const noteOf = (branch: Branch) =>
  branch.failure !== undefined
    ? 'Failed'
    : branch.states > 1
      ? sentenceOf(branch.state)
      : branch.busy
        ? 'Working'
        : '';

const canUnder = ({ children }: Branch): number =>
  children.reduce((sum, child) => sum + child.actions.can + canUnder(child), 0);

export const headingOf = ({ model }: Data) => {
  const branch = placeOf(model.root, model.at);
  if (branch === undefined) return null;
  const key = keyOf(branch);
  return {
    name: key === null ? branch.actor : `${branch.actor} ${key}`,
    note: noteOf(branch),
    tone: toneOf(branch),
    under: canUnder(branch),
  };
};

interface Group {
  readonly slot: string;
  readonly members: ReadonlyArray<Branch>;
}

const groupsOf = (children: ReadonlyArray<Branch>): ReadonlyArray<Group> => {
  const groups = new Map<string, Array<Branch>>();
  for (const child of children) {
    const slot = child.slot ?? child.address;
    groups.set(slot, [...(groups.get(slot) ?? []), child]);
  }
  return [...groups].map(([slot, members]) => ({ slot, members }));
};

export const rowsOf = ({ model }: Data): ReadonlyArray<Entry> => {
  const turned = new Set(model.turned);
  const rows: Array<Entry> = [];

  const under = (
    branch: Branch,
    guides: ReadonlyArray<boolean>,
  ): ReadonlyArray<(last: boolean) => void> =>
    groupsOf(branch.children).flatMap(({ slot, members }) => {
      if (members.length <= LONG)
        return members.map(
          (member) => (last: boolean) => add(member, guides, last),
        );
      const id = `${branch.address}#${slot}`;
      return [
        (last: boolean) => {
          const open = turned.has(id);
          rows.push({
            id,
            address: null,
            name: sentenceOf(slot),
            detail: null,
            guides,
            last,
            open,
            note: `${members.length}`,
            tone: null,
            drawn: false,
            marked: false,
            actions: null,
          });
          if (open)
            members.forEach((member, at) =>
              add(member, [...guides, !last], at === members.length - 1),
            );
        },
      ];
    });

  const add = (
    branch: Branch,
    guides: ReadonlyArray<boolean> | null,
    last: boolean,
  ) => {
    const open = !turned.has(branch.address);
    rows.push({
      id: branch.address,
      address: branch.address,
      name: branch.actor,
      detail: keyOf(branch),
      guides,
      last,
      open: branch.children.length > 0 ? open : null,
      note: noteOf(branch),
      tone: toneOf(branch),
      drawn: branch.drawn,
      marked: branch.address === model.marked,
      actions: branch.actions.all === 0 ? null : branch.actions,
    });
    if (!open) return;
    const below = under(branch, guides === null ? [] : [...guides, !last]);
    below.forEach((draw, at) => draw(at === below.length - 1));
  };

  if (model.root !== null) add(model.root, null, true);
  return rows;
};

const whyOf = (
  states: ReadonlyArray<string> | undefined,
  now: string | undefined,
) =>
  states === undefined ||
  states.length === 0 ||
  (now !== undefined && states.includes(now))
    ? 'Does nothing now'
    : `Only while ${states.map(sentenceOf).join(' or ')}`;

export const actionsOf = ({ model }: Data): ReadonlyArray<Offer> | null => {
  const now = placeOf(model.root, model.at)?.state;
  return (
    model.actions?.map(({ tag, title, description, payload, can, states }) => ({
      id: tag,
      label: title ?? sentenceOf(tag),
      description,
      input: inputOf(payload),
      can,
      why: can ? null : whyOf(states, now),
    })) ?? null
  );
};

export const insideHeard = ({ model }: Data): boolean => model.root !== null;
