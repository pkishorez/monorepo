import type { InstanceOf } from '@kestack/kabuki/types';

import { foldersHolding } from '../../../logic/shared/index.js';
import type { PackageShape } from './shared/index.js';

export const treeInput = ({
  state,
}: InstanceOf<typeof PackageShape, 'Contents'>) => ({
  open: [
    ...new Set([
      ...foldersHolding(state.contents.path, state.contents.areas),
      ...state.contents.areas.filter((area) => area !== state.contents.path),
    ]),
  ],
});

export const treeProps = ({
  model,
  props,
  state,
}: InstanceOf<typeof PackageShape, 'Contents'>) => ({
  base: state.contents.path,
  name: model.name,
  files: state.contents.files,
  packages: [],
  links: state.contents.imports,
  dev: [],
  broken:
    state.contents.check._tag === 'Checked'
      ? state.contents.check.violations.map(
          ({ from, to, line, column, message }) => ({
            from,
            ...(to === undefined ? {} : { to }),
            line,
            column,
            message,
          }),
        )
      : [],
  warned:
    state.contents.check._tag === 'Checked'
      ? state.contents.check.warnings
      : [],
  excepted:
    state.contents.check._tag === 'Checked'
      ? state.contents.check.excepted.map(
          ({ from, to, line, column, by, message }) => ({
            from,
            to,
            line,
            column,
            by,
            message,
          }),
        )
      : [],
  doors:
    state.contents.check._tag === 'Checked' ? state.contents.check.doors : [],
  areas: state.contents.areas,
  changes: props.changes,
  unchanged: props.unchanged,
  ignored: props.ignored,
  shown: props.shown,
  outside: props.outside,
  leavable: props.leavable,
});
