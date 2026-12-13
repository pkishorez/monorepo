import type { InstanceOf } from '@kestack/kabuki/types';
import type { Computer } from '../../../../../../logic/shared/index.ts';
import type { ComputerListShape } from './shape.ts';

type Self = Pick<InstanceOf<typeof ComputerListShape>, 'model' | 'props'>;

const sameOrder = (a: ReadonlyArray<string>, b: ReadonlyArray<string>) =>
  a.length === b.length && a.every((id, index) => b[index] === id);

export const idsOf = (computers: ReadonlyArray<Computer>) =>
  computers.map(({ id }) => id);

export const orderedOf = ({ model, props }: Self): ReadonlyArray<Computer> => {
  const { order } = model;
  if (order === null) return props.computers;
  const placeOf = (id: string) => {
    const at = order.indexOf(id);
    return at === -1 ? order.length : at;
  };
  return props.computers
    .map((computer, listed) => ({ computer, listed }))
    .toSorted(
      (a, b) =>
        placeOf(a.computer.id) - placeOf(b.computer.id) || a.listed - b.listed,
    )
    .map(({ computer }) => computer);
};

export const isSameOrder = sameOrder;

export const movedTo = (
  ids: ReadonlyArray<string>,
  id: string,
  to: number,
): ReadonlyArray<string> => {
  const from = ids.indexOf(id);
  if (from === -1) return ids;
  const at = Math.min(Math.max(to, 0), ids.length - 1);
  if (at === from) return ids;
  const rest = ids.filter((each) => each !== id);
  return [...rest.slice(0, at), id, ...rest.slice(at)];
};

export const openedOf = (self: Self): Computer | null =>
  self.props.computers.find(({ id }) => id === self.model.opened) ?? null;

export const openedKeysOf = (self: Self): ReadonlyArray<string> => {
  const opened = openedOf(self);
  return opened === null ? [] : [opened.id];
};

export const computerPropsOf = (self: Self, key: string) => ({
  computer: self.props.computers.find(({ id }) => id === key) ?? null,
  plugins: self.props.plugins,
});

export interface ComputerRowView {
  readonly id: string;
  readonly name: string;
  readonly caption: string;
  readonly online: boolean;
}

const appsCaption = (computer: Computer) => {
  const on = computer.plugins.filter(({ on }) => on).length;
  const apps =
    on === 0 ? 'No apps on' : `${on} ${on === 1 ? 'app' : 'apps'} on`;
  return computer.online ? apps : `Offline · ${apps}`;
};

export const computerRowsOf = (self: Self): ReadonlyArray<ComputerRowView> =>
  orderedOf(self).map((computer) => ({
    id: computer.id,
    name: computer.name,
    caption: appsCaption(computer),
    online: computer.online,
  }));
