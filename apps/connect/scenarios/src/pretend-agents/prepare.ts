import { chmodSync, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const CLAUDE = fileURLToPath(new URL('./claude.ts', import.meta.url));

const PROFILES = ['.zshrc', '.bash_profile', '.profile'];

const home = join(process.env['KESTACK_HOME'] ?? '', 'pretend-home');
const programs = join(home, 'programs');
const claude = join(programs, 'claude');

if (!existsSync(home)) {
  mkdirSync(join(home, '.claude'), { recursive: true });
  mkdirSync(programs);
  writeFileSync(
    claude,
    `#!/bin/sh\nexec '${process.execPath}' '${CLAUDE}' "$@"\n`,
  );
  chmodSync(claude, 0o755);
  for (const profile of PROFILES)
    writeFileSync(
      join(home, profile),
      `export PATH='${programs}:/usr/bin:/bin'\n`,
    );
}

process.stdout.write(home);
