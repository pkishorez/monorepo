import { spawn, spawnSync, type ChildProcess } from 'node:child_process';

const AUTH = 'https://auth.kishore.computer/api/auth/ok';

const answers = async (url: string) => {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(3000) });
    return response.status < 500;
  } catch {
    return false;
  }
};

const portless = (name: string) =>
  new Promise<string>((resolve, reject) => {
    const get = spawn('portless', ['get', name], {
      stdio: ['ignore', 'pipe', 'inherit'],
    });
    let out = '';
    get.stdout.on('data', (chunk) => (out += chunk));
    get.on('exit', (code) =>
      code === 0
        ? resolve(out.trim())
        : reject(new Error(`portless get ${name} failed`)),
    );
  });

const running: ChildProcess[] = [];

const stopAll = (code: number) => {
  for (const child of running)
    if (child.exitCode === null) child.kill('SIGINT');
  process.exitCode = code;
};

const extra = process.argv[2];
const computer = extra === undefined ? 'dev' : `dev-${extra}`;

const start = (
  label: string,
  filter: string,
  script: string,
  env: NodeJS.ProcessEnv = {},
) => {
  const child = spawn('pnpm', ['--filter', filter, script], {
    stdio: 'inherit',
    env: { ...process.env, ...env },
  });
  child.on('exit', (code) => {
    console.log(`connect dev:real: ${label} stopped`);
    stopAll(code ?? 1);
  });
  running.push(child);
  return child;
};

process.on('SIGINT', () => stopAll(0));
process.on('SIGTERM', () => stopAll(0));

if (!(await answers(AUTH))) {
  console.error(
    `connect dev:real: the local Auth Worker does not answer at ${AUTH}. Start it once with \`pnpm -F auth-worker dev\`, then run this again.`,
  );
  process.exit(1);
}

const cloud = await portless('connect.kishore');
if (await answers(cloud)) {
  console.log(
    `connect dev:real: Connect Cloud already answers at ${cloud}; running only the Computer ${computer} against it`,
  );
} else {
  start('Connect Cloud', '@kestack/connect-cloud', 'dev:real');
  while (!(await answers(cloud))) {
    if (running.some((child) => child.exitCode !== null)) process.exit(1);
    await new Promise((resolve) => setTimeout(resolve, 1000));
  }
  console.log(`connect dev:real: Connect Cloud answers at ${cloud}`);
}

console.log(
  `connect dev:real: building notes, habits and board, and adding them to ${computer}`,
);
const added = spawnSync(
  'node',
  [new URL('./plugin-add.ts', import.meta.url).pathname, 'all', computer],
  { stdio: 'inherit' },
);
if (added.status !== 0)
  console.warn(
    `connect dev:real: could not add the local Plugins to ${computer}; it starts without the ones that failed`,
  );

console.log(
  `connect dev:real: starting the Computer ${computer}; \`pnpm -F connect-dev dev:real <name>\` runs another beside it.`,
);
start('ke-connect', '@kestack/connect', 'dev:real', {
  KE_CONNECT_NAME: computer,
});
