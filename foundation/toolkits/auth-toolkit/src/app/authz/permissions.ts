import {
  isWords,
  LONGEST_PERMISSION,
  LONGEST_WORDS,
  MOST_PERMISSIONS,
} from '../../shared/index.js';
import type { Permission } from '../guard/index.js';

type Words = Readonly<Record<string, Readonly<Record<string, string>>>>;

/** What `Authz.Permissions` gives back: each permission, where it was declared. */
export type PermissionsOf<W extends Words> = {
  readonly [Area in keyof W & string]: {
    readonly [
      Key in keyof W[Area] & string
    ]: Permission<`${Lowercase<Area>}:${Key}`>;
  };
};

const NAME = /^[a-z][a-z0-9_-]*$/i;

const nameOf = (area: string, key: string): string => {
  if (!NAME.test(area) || !NAME.test(key)) {
    throw new Error(
      `Authz.Permissions: "${area}.${key}" may hold only letters, digits, "-" and "_", and starts with a letter.`,
    );
  }
  const name = `${area.toLowerCase()}:${key}`;
  if (name.length > LONGEST_PERMISSION) {
    throw new Error(
      `Authz.Permissions: "${name}" is too long. At most ${LONGEST_PERMISSION} characters fit.`,
    );
  }
  return name;
};

/**
 * Everything someone else's app may ever be allowed on this API, by area, with
 * the words a person reads before they allow it.
 *
 * `Can.Todos.read` is `todos:read` in an Access Token.
 */
export const Permissions = <const W extends Words>(
  areas: W,
): PermissionsOf<W> => {
  const names = new Set<string>();
  const permissions = Object.fromEntries(
    Object.entries(areas).map(([area, words]) => [
      area,
      Object.fromEntries(
        Object.entries(words).map(([key, sentence]) => {
          const name = nameOf(area, key);
          if (names.has(name)) {
            throw new Error(`Authz.Permissions: "${name}" is declared twice.`);
          }
          names.add(name);
          if (!isWords(sentence)) {
            throw new Error(
              `Authz.Permissions: "${name}" needs words a person can read, at most ${LONGEST_WORDS} characters.`,
            );
          }
          return [key, { name, words: sentence }];
        }),
      ),
    ]),
  ) as PermissionsOf<W>;
  if (names.size > MOST_PERMISSIONS) {
    throw new Error(
      `Authz.Permissions: ${names.size} permissions are too many to ask a person about. An API may have ${MOST_PERMISSIONS}.`,
    );
  }
  return permissions;
};
