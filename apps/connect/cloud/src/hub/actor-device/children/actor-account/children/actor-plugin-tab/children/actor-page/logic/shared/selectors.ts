import type { InstalledPage } from '@kestack/connect-protocol/frame';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { PageShape } from './shape.ts';

type Page = Pick<InstanceOf<typeof PageShape>, 'state'>;

export const installedOf = ({ state }: Page): InstalledPage | null => {
  switch (state._tag) {
    case 'Recovering':
    case 'Installing':
    case 'Missing':
      return null;
    default: {
      const { version, installedAt } = state.kept;
      return {
        version,
        installedAt,
        newer: state._tag === 'Newer' ? state.newer : null,
        busy:
          state._tag === 'Checking'
            ? 'checking'
            : state._tag === 'Updating'
              ? 'updating'
              : null,
        failed: state._tag === 'Failed' ? state.why : null,
      };
    }
  }
};

export const versionsKeyOf = (versions: ReadonlyArray<string>) =>
  versions.toSorted().join('\n');

export const movedFrom = (
  kept: string,
  versions: ReadonlyArray<string>,
  acted: string | null,
) =>
  versions.length > 0 &&
  !versions.includes(kept) &&
  versionsKeyOf(versions) !== acted;
