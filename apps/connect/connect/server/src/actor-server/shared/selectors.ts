import type { CheckedAbout } from '@kestack/connect-contracts/compatibility';
import type { InstanceOf } from '@kestack/kabuki/types';
import type { StatusSaid } from '../../services/cloud/contract/index.ts';
import type { Pace, ServerShape } from '../shape.ts';

const OPENING = 'It is opening its way to the internet';

type Server = Pick<InstanceOf<typeof ServerShape>, 'model' | 'state'>;

export const metParts = ({
  cloud,
  launcher,
}: Pick<Server['model'], 'cloud' | 'launcher'>) =>
  [cloud, launcher].filter((part): part is CheckedAbout => part !== null);

export const statusReport = ({ state }: Server): StatusSaid => {
  switch (state._tag) {
    case 'Online':
      return { _tag: 'Online', address: state.address };
    case 'Outdated':
    case 'Stopping':
      return { _tag: 'Offline', why: state.why };
    case 'Starting':
    case 'Connecting':
      return 'why' in state && state.why !== null
        ? { _tag: 'Offline', why: state.why }
        : { _tag: 'Offline', why: OPENING, isStarting: true };
  }
};

export const statusSaid = (server: Server) =>
  JSON.stringify(statusReport(server));

export const checkInWait = (server: Server) => {
  const { checkIn, told } = server.model;
  const news = server.state._tag !== 'Stopping' && told !== statusSaid(server);
  return news && checkIn.tries === 0 ? 0 : checkIn.after;
};

export const isCheckingIn = ({ checkIn }: Pick<Server['model'], 'checkIn'>) =>
  checkIn.after === 0;

export const waitAfter = ({ again, longest }: Pace, tries: number) =>
  tries === 0 ? 0 : Math.min(again * 2 ** (tries - 1), longest);
