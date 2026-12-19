import { execFileSync } from 'node:child_process';
import { expect, it } from 'vitest';
import { unitOf } from '../real/linux.ts';
import { plistOf } from '../real/mac.ts';

const service = {
  label: 'kestack-connect-production',
  command: [
    '/data/my apps/node',
    '/data/a&b/server.js',
    '--say',
    '<$HOME> 100% "ok"',
  ],
  env: { PATH: '/bin:/my "bin"' },
  folder: '/data/my apps',
  log: '/data/my apps/logs/background.log',
};

it('writes a unit systemd reads back as it was given', () => {
  const lines = unitOf(service).split('\n');
  expect(lines).toContain(
    'ExecStart="/data/my apps/node" "/data/a&b/server.js" "--say" "<$$HOME> 100%% \\"ok\\""',
  );
  expect(lines).toContain('Environment="PATH=/bin:/my \\"bin\\""');
  expect(lines).toContain('WorkingDirectory=/data/my apps');
  expect(lines).toContain('Restart=on-failure');
});

it.runIf(process.platform === 'darwin')(
  'writes a plist macOS reads back as it was given',
  () => {
    const read = execFileSync('plutil', ['-convert', 'json', '-o', '-', '-'], {
      input: plistOf(service),
      encoding: 'utf8',
    });
    expect(JSON.parse(read)).toEqual({
      Label: service.label,
      ProgramArguments: service.command,
      EnvironmentVariables: service.env,
      WorkingDirectory: service.folder,
      StandardOutPath: service.log,
      StandardErrorPath: service.log,
      RunAtLoad: true,
      KeepAlive: { SuccessfulExit: false },
    });
  },
);
