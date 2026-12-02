import type { InstanceOf } from '@kestack/kabuki/types';
import type { SandboxState } from '@kestack/connect/plugin/custom';
import { findComputer, reachable } from '../../../../logic/shared/index.ts';
import type { SandboxShape } from './shape.ts';

type Data = InstanceOf<typeof SandboxShape>;

export const computerOf = ({ data, model }: Data) =>
  findComputer(data.saved.value, model.computer);

export const targetOf = (data: Data) => {
  const computer = computerOf(data);
  return computer === null ||
    computer.url === null ||
    !reachable(data.data.saved.value, computer)
    ? null
    : { id: computer.id, url: computer.url, key: computer.key };
};

const keyOfTarget = (target: NonNullable<ReturnType<typeof targetOf>>) =>
  `${target.url} ${target.key}`;

export const listKey = (data: Data) => {
  const target = targetOf(data);
  return target === null ? [] : [keyOfTarget(target)];
};

export const pageKey = (data: Data) => {
  const target = targetOf(data);
  const custom = data.model.custom;
  return target === null || custom === null || custom.status?._tag !== 'Ready'
    ? []
    : [
        `${keyOfTarget(target)} ${custom.hash} ${custom.page} ${data.model.reads}`,
      ];
};

export const serveKey = (data: Data) => {
  const target = targetOf(data);
  const { custom, page } = data.model;
  return target === null || custom === null || page === null
    ? []
    : [`${keyOfTarget(target)} ${custom.hash} ${page.token}`];
};

export const noteKeys = ({ model }: Data) => model.notes.map(({ id }) => id);

export const stateOf = (data: Data): SandboxState => ({
  path: data.props.at.startsWith('/') ? data.props.at : '/',
  theme: data.model.theme,
  palette: data.model.palette,
  title: data.model.custom?.title ?? '',
  computer: {
    id: data.model.computer,
    name: computerOf(data)?.name ?? '',
  },
});

export const sameState = (a: SandboxState, b: SandboxState) =>
  a.path === b.path &&
  a.theme === b.theme &&
  a.palette === b.palette &&
  a.title === b.title &&
  a.computer.id === b.computer.id &&
  a.computer.name === b.computer.name;

export type Screen =
  | { readonly _tag: 'Away'; readonly computer: string }
  | { readonly _tag: 'Missing' }
  | { readonly _tag: 'Starting'; readonly line: string | null }
  | { readonly _tag: 'Failed'; readonly why: string }
  | { readonly _tag: 'Loading' }
  | {
      readonly _tag: 'Shown';
      readonly token: string;
      readonly document: string;
    };

export const screenOf = (data: Data): Screen => {
  const { model } = data;
  const computer = computerOf(data);
  if (targetOf(data) === null)
    return { _tag: 'Away', computer: computer?.name ?? 'This Computer' };
  if (model.failed !== null) return { _tag: 'Failed', why: model.failed };
  if (!model.listed) return { _tag: 'Loading' };
  if (model.custom === null) return { _tag: 'Missing' };
  const status = model.custom.status;
  if (status?._tag === 'Failed') return { _tag: 'Failed', why: status.why };
  if (status?._tag !== 'Ready')
    return {
      _tag: 'Starting',
      line: status?._tag === 'Starting' ? status.line : null,
    };
  return model.page === null
    ? { _tag: 'Loading' }
    : {
        _tag: 'Shown',
        token: model.page.token,
        document: model.page.document,
      };
};

export const titleOf = ({ model }: Data) =>
  model.custom?.title ?? model.plugin.replace(/^custom-/, '');

export const computerNameOf = (data: Data) => computerOf(data)?.name ?? null;
