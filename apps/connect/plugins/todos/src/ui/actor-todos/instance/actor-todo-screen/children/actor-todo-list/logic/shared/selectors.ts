import type { InstanceOf } from '@kestack/kabuki/types';
import { resolveAsset } from '@kestack/connect/plugin/ui';
import type { TodoListShape } from './shape.ts';

type Data = InstanceOf<typeof TodoListShape>;

export const todosOf = ({ data }: Data) => {
  const result = data.todos.value;
  return result._tag === 'Pending' ? [] : (result.value ?? []);
};

export const isPending = ({ data }: Data) =>
  data.todos.value._tag === 'Pending';

export const leftOf = (data: Data) =>
  todosOf(data).filter((todo) => !todo.done).length;

export const countOf = (data: Data) => todosOf(data).length;

export const checkedAtOf = ({ data }: Data) => {
  const result = data.todos.value;
  return result._tag === 'Success' ? (result.at ?? null) : null;
};

export const failureOf = ({ data }: Data) => {
  const result = data.todos.value;
  return result._tag === 'Failure' ? result.error.message : null;
};

const VIDEO = /\.(mp4|webm|mov|m4v|ogv)$/i;

const IMAGE = /\.(png|jpe?g|gif|webp|avif|svg)$/i;

export const assetsShownOf = ({ model, props }: Data) =>
  model.assets.flatMap((ref) => {
    const url = resolveAsset(props.origins, ref);
    if (url === null) return [];
    const name = decodeURIComponent(ref.slice(ref.lastIndexOf('/') + 1));
    const kind = VIDEO.test(ref) ? 'video' : IMAGE.test(ref) ? 'image' : 'file';
    return [{ ref, url, name, kind } as const];
  });

export const todoOf = (data: Data, id: string) => {
  const found = todosOf(data).find((todo) => todo.id === id);
  return found === undefined
    ? null
    : {
        id: found.id,
        title: found.title,
        done: found.done,
        createdAt: found.createdAt,
      };
};
