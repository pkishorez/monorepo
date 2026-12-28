import type { InstanceOf } from '@kestack/kabuki/types';
import type { Branch } from '../../../../../../services/kabuki-session/contract/index.ts';
import { sentenceOf } from '../../../shared/index.ts';
import type { ActorsShape, Entry } from '../shape.ts';

type Data = InstanceOf<typeof ActorsShape>;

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

export const openedName = ({ model }: Data) => {
  const opened = placeOf(model.root, model.at);
  if (opened === undefined) return '';
  const key = keyOf(opened);
  return key === null ? opened.actor : `${opened.actor} ${key}`;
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

const treeDepth = (guides: ReadonlyArray<boolean> | null) =>
  guides === null ? 0 : guides.length + 1;

const actionCount = ({ actions }: Branch) =>
  actions.all === 0 ? null : `${actions.can}/${actions.all}`;

const actionsSentence = ({ actions }: Branch) =>
  actions.all === 0
    ? null
    : `${actions.can} of ${actions.all} actions can be sent now`;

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
            detail: `×${members.length}`,
            guides,
            depth: treeDepth(guides),
            last,
            open,
            note: '',
            tone: null,
            actions: null,
            actionsSaid: null,
            drawn: false,
            marked: false,
            chosen: false,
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
      depth: treeDepth(guides),
      last,
      open: branch.children.length > 0 ? open : null,
      note: noteOf(branch),
      tone: toneOf(branch),
      actions: actionCount(branch),
      actionsSaid: actionsSentence(branch),
      drawn: branch.drawn,
      marked: branch.address === model.marked,
      chosen: branch.address === model.at,
    });
    if (!open) return;
    const below = under(branch, guides === null ? [] : [...guides, !last]);
    below.forEach((draw, at) => draw(at === below.length - 1));
  };

  if (model.root !== null) add(model.root, null, true);
  return rows;
};

export const actorsHeard = ({ model }: Data): boolean => model.root !== null;

const isAnyDrawn = ({ drawn, children }: Branch): boolean =>
  drawn || children.some(isAnyDrawn);

export const isPicking = ({ state }: Data): boolean => state._tag === 'Picking';

export const canPick = (self: Data): boolean =>
  isPicking(self) || self.model.root === null || isAnyDrawn(self.model.root);
