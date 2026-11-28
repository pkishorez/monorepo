import { spawn, type ChildProcess } from 'node:child_process';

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

const start = (label: string, filter: string, script: string) => {
  const child = spawn('pnpm', ['--filter', filter, script], {
    stdio: 'inherit',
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
start('Connect Cloud', '@kestack/connect-cloud', 'dev:real');

while (!(await answers(cloud))) {
  if (running.some((child) => child.exitCode !== null)) process.exit(1);
  await new Promise((resolve) => setTimeout(resolve, 1000));
}

console.log(
  `connect dev:real: Connect Cloud answers at ${cloud}; starting ke-connect`,
);
start('ke-connect', '@kestack/connect', 'dev:real');
