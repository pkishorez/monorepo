import { makeSandbox } from '@kestack/connect/plugin/sandbox/react';
import { NotesApi } from '../plugin.ts';

export const { SandboxRoot, useSandbox, useLive } = makeSandbox(NotesApi);
