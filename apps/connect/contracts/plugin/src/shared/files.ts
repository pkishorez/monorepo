import { Schema } from 'effect';
import { checkAnnotation } from '@kestack/std-toolkit/eschema';

const segmentOk = (segment: string) =>
  segment !== '' && segment !== '.' && segment !== '..';

export const isFilePath = (path: string) =>
  path.length > 0 &&
  path.length <= 1024 &&
  ![...path].some((char) => char < ' ' || '?#\\'.includes(char)) &&
  path.split('/').every(segmentOk);

export const encodedPath = (path: string) =>
  path.split('/').map(encodeURIComponent).join('/');

export const FilePath = Schema.String.check(
  Schema.makeFilter((path: string) => isFilePath(path), {
    expected: 'a path under files/, with no empty, . or .. part',
    ...checkAnnotation({ name: 'filePath' }),
  }),
);

export const LinkAsked = Schema.Struct({
  computer: Schema.NonEmptyString.check(Schema.isMaxLength(128)),
  path: FilePath,
});
export type LinkAsked = typeof LinkAsked.Type;

export const LinkGiven = Schema.Struct({
  url: Schema.String,
  until: Schema.Finite,
});
export type LinkGiven = typeof LinkGiven.Type;
