import type { ReactNode } from 'react';
import type { ViewPropsOf } from '@kestack/kabuki/react/types';

import { answerOf } from '../../../../replica/index.js';
import {
  branchOf,
  comparedOf,
  findingsIn,
  graphOf,
  sideOf,
  type ProjectShape,
} from '../logic/shared/index.js';
import { BranchPicker } from './branches.js';
import { Explore } from './explore/explore.js';
import { useWide } from '../../../view/shared/index.js';
import { Problems } from './over/problems.js';
import { Sides } from './sides.js';
import { TreePage } from './tree/tree-page.js';

export function Body(
  self: ViewPropsOf<typeof ProjectShape> & {
    readonly file: ReactNode;
    readonly shots: ReactNode;
  },
) {
  const { root, model, props, data, send, file, shots } = self;
  const wide = useWide();
  const branches = answerOf(data.branches).value;
  const compared = comparedOf(self).value;
  const graph = model.over === 'Problems' ? graphOf(self) : null;
  const pick = (of: 'branch' | 'base' | null) =>
    send({ _tag: 'PickingChosen', of });
  return (
    <div {...root} className="h-full min-h-0">
      <Sides
        side={sideOf(self)}
        tree={<TreePage self={self} />}
        contents={
          shots ??
          file ?? (
            <Explore
              self={self}
              onBack={
                wide ? null : () => send({ _tag: 'SideChosen', side: 'tree' })
              }
            />
          )
        }
        onSide={(side) => send({ _tag: 'SideChosen', side })}
        onRowSwiped={(path) => send({ _tag: 'Selected', path })}
      />
      {graph === null ? null : (
        <Problems
          {...findingsIn(graph, '')}
          onPick={(path) => send({ _tag: 'Picked', path })}
          onClose={() => send({ _tag: 'OverChosen', over: null })}
        />
      )}
      {model.picking === null || branches === null ? null : (
        <BranchPicker
          picking={model.picking}
          branches={branches}
          branch={branchOf(self)}
          base={props.base ?? compared?.base ?? null}
          blocked={compared?.blocked ?? null}
          onOf={pick}
          onSearch={(query) => send({ _tag: 'BranchSearched', query })}
          onBranch={(branch) => send({ _tag: 'BranchChosen', branch })}
          onBase={(base) => send({ _tag: 'BaseChosen', base })}
          onClose={() => pick(null)}
        />
      )}
    </div>
  );
}
