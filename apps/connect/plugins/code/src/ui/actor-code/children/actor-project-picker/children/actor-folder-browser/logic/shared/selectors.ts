import type { InstanceOf } from '@kestack/kabuki/types';
import type { FolderBrowserShape } from './shape.ts';

type Data = InstanceOf<typeof FolderBrowserShape>;

export const listKeyOf = ({ model }: Data) => [
  JSON.stringify([model.path, model.query]),
];

export const childPathOf = (parent: string, name: string) =>
  parent === '/' ? `/${name}` : `${parent}/${name}`;

export const isListing = ({ model }: Data) =>
  model.listing === null && model.unlisted === null;

export const shownPathOf = ({ model }: Data) => model.listing?.path ?? null;

export const canOpen = ({ model, props }: Data) =>
  props.writable && model.listing !== null && model.busy === 'none';
