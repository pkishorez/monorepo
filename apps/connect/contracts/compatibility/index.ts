import { Schema } from 'effect';
import { About } from '../about/index.ts';

const Compatibility = Schema.Literals(['compatible', 'provider-too-old']);

export const CheckedAbout = Schema.Struct({
  ...About.fields,
  builtWith: Schema.Finite,
  compatibility: Compatibility,
});

export const checkCompatibility = (
  builtWith: number,
  { revision }: { readonly revision: number },
): Compatibility => (builtWith > revision ? 'provider-too-old' : 'compatible');

export const checkAbout =
  (builtWith: number) =>
  (about: About): CheckedAbout => ({
    ...about,
    builtWith,
    compatibility: checkCompatibility(builtWith, about),
  });

export const compatibilityMessage = (
  caller: string,
  { name, revision, builtWith, compatibility }: CheckedAbout,
): string =>
  compatibility === 'compatible'
    ? `${caller} is compatible with ${name}`
    : `${name} must be updated: it is at revision ${revision}, and ${caller} needs ${builtWith}`;

export type Compatibility = typeof Compatibility.Type;
export type CheckedAbout = typeof CheckedAbout.Type;
