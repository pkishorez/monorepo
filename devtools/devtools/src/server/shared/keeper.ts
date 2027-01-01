export const keeperProgram = (graceMillis: number) => `
const GRACE = ${graceMillis};
const { spawn } = require('node:child_process');
const child = spawn('/bin/sh', ['-c', process.argv[1]], {
  detached: true,
  stdio: ['ignore', 'inherit', 'inherit'],
});
const reached = (signal) => {
  try {
    process.kill(-child.pid, signal);
    return true;
  } catch {
    return false;
  }
};
let isEnding = false;
const end = (code) => {
  if (isEnding) return;
  isEnding = true;
  const since = Date.now();
  reached('SIGTERM');
  setInterval(() => {
    if (!reached(Date.now() - since > GRACE ? 'SIGKILL' : 0)) process.exit(code);
  }, 50);
};
child.on('exit', (code) => end(code ?? 1));
process.stdin.on('end', () => end(0)).on('close', () => end(0)).resume();
for (const signal of ['SIGTERM', 'SIGINT', 'SIGHUP']) process.on(signal, () => end(0));
`;
