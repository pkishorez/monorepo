// What the page knows of the shell around it. The shells themselves are
// described in the app's `shell.config.ts`, with `defineShell` from
// `./shell/config`, which is plain data for Node and Electron too.
export { installedBuild, shellBehind } from './installed.ts';
export { ShellUpdate } from './shell-update.tsx';

export type { ShellConfig } from './config.ts';
