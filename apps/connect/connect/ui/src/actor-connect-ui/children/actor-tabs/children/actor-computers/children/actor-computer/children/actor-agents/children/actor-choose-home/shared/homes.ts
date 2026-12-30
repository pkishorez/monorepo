import type { InstanceOf } from '@kestack/kabuki/types';
import type { AgentSeen } from '../../../../../../../../../../../../replica/index.ts';
import { foldersRead } from '../../../../../../../shared/index.ts';
import type { ChooseHomeShape } from '../shape.ts';

type Instance = Pick<InstanceOf<typeof ChooseHomeShape>, 'data' | 'props'>;

interface Home {
  readonly name: string;
  readonly path: string;
  readonly kind: AgentSeen['kind'];
  readonly whyNot: string | null;
}

export const homesFound = (self: Instance): ReadonlyArray<Home> =>
  (foldersRead(self).list?.folders ?? []).flatMap(({ name, path, kind }) => {
    if (kind._tag !== 'Agent') return [];
    const { agent } = kind;
    const { taken, kind: wanted } = self.props;
    const whyNot =
      wanted !== null && wanted !== agent
        ? `This is ${agent}, not ${wanted}`
        : taken.includes(path)
          ? 'Already added'
          : null;
    return [{ name, path, kind: agent, whyNot }];
  });
