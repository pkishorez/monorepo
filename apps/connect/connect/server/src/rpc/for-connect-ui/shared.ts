import { Refused } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { LiveInstance } from '@kestack/kabuki/types';
import type { Server } from '../../actor-server/index.ts';

export const notReady = () => new Refused({ why: 'Connect is stopping' });

export type RunningServer = LiveInstance<typeof Server>;
