import { makeSandbox } from '@kestack/connect/plugin/sandbox/react';
import { BoardApi } from '../plugin.ts';

export const { SandboxRoot, useSandbox, useLive } = makeSandbox(BoardApi);
