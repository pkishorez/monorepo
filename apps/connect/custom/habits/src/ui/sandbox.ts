import { makeSandbox } from '@kestack/connect/plugin/sandbox/react';
import { HabitsApi } from '../plugin.ts';

export const { SandboxRoot, useSandbox, useLive } = makeSandbox(HabitsApi);
