import { Schema } from 'effect';
import { About } from '../about/index.ts';

const Compatibility = Schema.Literals([
  'compatible',
  'caller-too-old',
  'provider-too-old',
]);

export const CheckedAbout = Schema.Struct({
  ...About.fields,
  builtWith: Schema.String,
  compatibility: Compatibility,
});

const numbersOf = (version: string) => {
  const [major, minor] = version.split('.').map(Number);
  return { major: major!, minor: minor! };
};

export const checkCompatibility = (versions: {
  readonly builtWith: string;
  readonly provider: string;
}): Compatibility => {
  const builtWith = numbersOf(versions.builtWith);
  const provider = numbersOf(versions.provider);
  if (provider.major > builtWith.major) return 'caller-too-old';
  return provider.major === builtWith.major && provider.minor >= builtWith.minor
    ? 'compatible'
    : 'provider-too-old';
};

export const checkAbout =
  (builtWith: string) =>
  (about: About): CheckedAbout => ({
    ...about,
    builtWith,
    compatibility: checkCompatibility({ builtWith, provider: about.version }),
  });

export const compatibilityMessage = (
  caller: string,
  { name, version, builtWith, compatibility }: CheckedAbout,
): string =>
  compatibility === 'compatible'
    ? `${caller} is compatible with ${name} ${version}`
    : `${compatibility === 'caller-too-old' ? caller : name} must be updated: ${caller} was built with ${name} ${builtWith}, and ${name} is ${version}`;

export type Compatibility = typeof Compatibility.Type;
export type CheckedAbout = typeof CheckedAbout.Type;
