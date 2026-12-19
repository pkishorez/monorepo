import { compatibilityMessage } from '@kestack/connect-contracts/compatibility';
import type { CheckedAbout } from '@kestack/connect-contracts/compatibility';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { StatusSaid } from '../../../services/cloud/contract/index.ts';
import type { ServerShape } from './shape.ts';

type Server = Pick<InstanceOf<typeof ServerShape>, 'model' | 'state'>;

export const metOf = ({
  cloud,
  launcher,
}: Pick<Server['model'], 'cloud' | 'launcher'>) =>
  [cloud, launcher].filter((part): part is CheckedAbout => part !== null);

export const outdatedWhy = (model: Server['model']) => {
  const tooOld = metOf(model).find(
    ({ compatibility }) => compatibility !== 'compatible',
  );
  return tooOld === undefined
    ? null
    : compatibilityMessage(`Connect ${model.version}`, tooOld);
};

export const reportOf = ({ state }: Server): StatusSaid | null => {
  switch (state._tag) {
    case 'Online':
      return { _tag: 'Online', address: state.address };
    case 'Outdated':
      return { _tag: 'Offline', why: state.why };
    case 'Connecting':
      return state.why === null ? null : { _tag: 'Offline', why: state.why };
    default:
      return null;
  }
};
