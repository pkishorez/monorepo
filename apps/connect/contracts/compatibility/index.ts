import { Schema } from 'effect';
import { About } from '../about/index.ts';
import { VERSION as FOR_APP_SERVER } from '../src/connect-server/for-app-server/index.ts';
import { VERSION as FOR_APP_UI } from '../src/connect-ui/for-app-ui/index.ts';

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

export const PROVIDED_TO_APPS: Versions = {
  'connect-server/for-app-server': FOR_APP_SERVER,
  'connect-ui/for-app-ui': FOR_APP_UI,
};

export const checkNeeds = (
  needs: Versions,
  provides: Versions,
): ReadonlyArray<CheckedNeed> =>
  Object.entries(needs).map(([contract, builtWith]) => {
    const provider = Object.hasOwn(provides, contract)
      ? (provides[contract] ?? null)
      : null;
    return {
      contract,
      builtWith,
      provider,
      compatibility:
        provider === null
          ? 'provider-too-old'
          : checkCompatibility({ builtWith, provider }),
    };
  });

export const needsMessage = (
  caller: string,
  provider: string,
  { contract, builtWith, provider: answers, compatibility }: CheckedNeed,
): string => {
  const answered =
    answers === null
      ? `${provider} does not answer it`
      : `${provider} answers ${contract} ${answers}`;
  if (compatibility === 'compatible')
    return `${caller} is compatible with ${provider}'s ${contract} ${answers}`;
  return compatibility === 'caller-too-old'
    ? `${caller} must be updated: it was built with ${contract} ${builtWith}, and ${answered}`
    : `${provider} must be updated: ${caller} needs ${contract} ${builtWith}, and ${answered}`;
};

export interface Versions {
  readonly [contract: string]: string;
}

export interface CheckedNeed {
  readonly contract: string;
  readonly builtWith: string;
  readonly provider: string | null;
  readonly compatibility: Compatibility;
}

export type Compatibility = typeof Compatibility.Type;
export type CheckedAbout = typeof CheckedAbout.Type;
