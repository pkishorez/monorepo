import { spawn, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { constants, homedir, tmpdir } from 'node:os';
import { join, posix, win32 } from 'node:path';

export const READY = 'ke-connect:ready';

export const RESTART_EXIT = 75;

const SIGNALLED = 128;

const APP = 'connect';
export const LATEST_PATH = '/rpc/cli/latest';
const ASK_FOR = 3000;
const DOWNLOAD_FOR = 5 * 60 * 1000;
const SHA256 = /^[a-f0-9]{64}$/;
const RUNNING = '.running-';
const RESTARTS = 3;
const RESTART_WINDOW = 60 * 1000;

export const basesOf = ({
  env = process.env,
  platform = process.platform,
  home = homedir(),
  tmp = tmpdir(),
  uid = process.getuid?.() ?? 0,
} = {}) => {
  if (platform === 'win32') {
    const local = env['LOCALAPPDATA'] || win32.join(home, 'AppData', 'Local');
    return {
      join: win32.join,
      data: win32.join(local, 'kestack', APP),
      cache: win32.join(local, 'kestack', 'cache', APP),
      runtime: null,
    };
  }
  const base = (variable, fallback) => {
    const value = env[variable];
    return value && posix.isAbsolute(value)
      ? value
      : posix.join(home, fallback);
  };
  const runtime = env['XDG_RUNTIME_DIR'];
  return {
    join: posix.join,
    data: posix.join(base('XDG_DATA_HOME', '.local/share'), 'kestack', APP),
    cache: posix.join(base('XDG_CACHE_HOME', '.cache'), 'kestack', APP),
    runtime:
      runtime && posix.isAbsolute(runtime)
        ? posix.join(runtime, 'kestack')
        : posix.join(tmp, `kestack-${uid}`),
  };
};

const flagOf = (argv, long, short) => {
  for (const [at, arg] of argv.entries()) {
    if (arg.startsWith(`${long}=`)) return arg.slice(long.length + 1);
    if (arg === long || arg === short) return argv[at + 1];
  }
  return undefined;
};

const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

export const isLatest = (answer) =>
  typeof answer?.version === 'string' &&
  typeof answer.url === 'string' &&
  SHA256.test(answer.sha256) &&
  typeof answer.generations === 'object' &&
  answer.generations !== null;

export const brokenContracts = (reported, own) =>
  reported === null
    ? []
    : Object.keys(own).filter(
        (name) => Object.hasOwn(reported, name) && reported[name] !== own[name],
      );

const tarOf = () =>
  process.platform === 'win32'
    ? win32.join(
        process.env['SystemRoot'] || 'C:\\Windows',
        'System32',
        'tar.exe',
      )
    : 'tar';

const alive = (pid) => {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return error.code === 'EPERM';
  }
};

const say = (line) => process.stderr.write(`ke-connect: ${line}\n`);

export const launch = async ({ argv, env = process.env, defaults }) => {
  const name =
    flagOf(argv, '--name', '-n') ?? env['KE_CONNECT_NAME'] ?? defaults.name;
  const cloud =
    flagOf(argv, '--cloud') ?? env['KE_CONNECT_CLOUD'] ?? defaults.cloud;
  const { cache } = basesOf({ env });
  const runtimes = join(cache, 'runtimes');
  const currentFile = join(cache, 'current', `${name}.json`);
  const folderOf = (runtime) => join(runtimes, runtime);
  const binOf = (runtime) =>
    readJson(join(folderOf(runtime), 'package.json'))?.bin?.['ke-connect'];
  const usable = (runtime) =>
    runtime !== undefined &&
    typeof binOf(runtime) === 'string' &&
    existsSync(join(folderOf(runtime), binOf(runtime)));
  const contractsOf = (runtime) =>
    readJson(join(folderOf(runtime), 'package.json'))?.contracts ?? null;

  const ask = async () => {
    try {
      const response = await fetch(new URL(LATEST_PATH, cloud), {
        signal: AbortSignal.timeout(ASK_FOR),
      });
      const answer = response.ok ? await response.json() : null;
      return isLatest(answer) ? answer : null;
    } catch {
      return null;
    }
  };

  const keep = async (latest, runtime) => {
    const response = await fetch(latest.url, {
      signal: AbortSignal.timeout(DOWNLOAD_FOR),
    });
    if (!response.ok)
      throw new Error(`${latest.url} answered ${response.status}`);
    const bytes = Buffer.from(await response.arrayBuffer());
    const sha256 = createHash('sha256').update(bytes).digest('hex');
    if (sha256 !== latest.sha256)
      throw new Error(
        `${latest.url} holds ${sha256}, not the ${latest.sha256} Cloud named; refused`,
      );
    const unpacking = join(runtimes, `.${runtime}-${process.pid}`);
    rmSync(unpacking, { recursive: true, force: true });
    mkdirSync(unpacking, { recursive: true });
    try {
      const archive = join(unpacking, '.archive.tgz');
      writeFileSync(archive, bytes);
      const tar = spawnSync(
        tarOf(),
        ['-xzf', archive, '-C', unpacking, '--strip-components=1'],
        { stdio: 'inherit' },
      );
      if (tar.status !== 0) throw new Error('tar could not unpack it');
      rmSync(archive);
      const dependencies =
        readJson(join(unpacking, 'package.json'))?.dependencies ?? {};
      if (Object.keys(dependencies).length > 0) {
        say(`installing what Connect ${latest.version} needs`);
        const npm = spawnSync(
          process.platform === 'win32' ? 'npm.cmd' : 'npm',
          ['ci', '--omit=dev', '--ignore-scripts', '--no-audit', '--no-fund'],
          {
            cwd: unpacking,
            stdio: 'inherit',
            shell: process.platform === 'win32',
          },
        );
        if (npm.status !== 0)
          throw new Error('npm could not install what it needs');
      }
      if (!existsSync(folderOf(runtime)))
        renameSync(unpacking, folderOf(runtime));
    } finally {
      rmSync(unpacking, { recursive: true, force: true });
    }
  };

  const run = (runtime) =>
    new Promise((resolve) => {
      const folder = folderOf(runtime);
      const child = spawn(
        process.execPath,
        [join(folder, binOf(runtime)), ...argv],
        {
          stdio: ['inherit', 'inherit', 'inherit', 'ipc'],
          env: { ...env, KE_CONNECT_NAME: name, KE_CONNECT_CLOUD: cloud },
        },
      );
      const marker = join(folder, `${RUNNING}${child.pid}`);
      writeFileSync(marker, '');
      let ready = false;
      child.on('message', (message) => {
        if (message === READY) ready = true;
      });
      const signals = ['SIGINT', 'SIGTERM', 'SIGHUP'];
      const forward = (signal) => {
        if (signal !== 'SIGINT' || !process.stdin.isTTY) child.kill(signal);
      };
      for (const signal of signals) process.on(signal, forward);
      child.on('exit', (code, signal) => {
        rmSync(marker, { force: true });
        for (const each of signals) process.off(each, forward);
        resolve({
          code: code ?? 128 + (constants.signals[signal] ?? 0),
          ready,
        });
      });
    });

  const write = (current) => {
    mkdirSync(join(cache, 'current'), { recursive: true });
    writeFileSync(currentFile, `${JSON.stringify(current)}\n`);
    return current;
  };

  const prune = () => {
    const kept = new Set(
      readdirSync(join(cache, 'current')).flatMap((file) => {
        const each = readJson(join(cache, 'current', file));
        return [each?.runtime, each?.previous];
      }),
    );
    const inUse = (runtime) => {
      try {
        return readdirSync(folderOf(runtime)).some(
          (file) =>
            file.startsWith(RUNNING) &&
            alive(Number(file.slice(RUNNING.length))),
        );
      } catch {
        return false;
      }
    };
    for (const runtime of readdirSync(runtimes))
      if (!runtime.startsWith('.') && !kept.has(runtime) && !inUse(runtime))
        rmSync(folderOf(runtime), { recursive: true, force: true });
  };

  let latest = await ask();
  let current = null;
  let restarts = [];
  for (;;) {
    current = readJson(currentFile);
    let runtime =
      latest === null ? current?.runtime : latest.sha256.slice(0, 12);
    if (latest !== null && !existsSync(folderOf(runtime)))
      await keep(latest, runtime).catch((error) => {
        say(`could not get Connect ${latest.version}: ${error.message}`);
        runtime = current?.runtime;
      });
    if (!usable(runtime)) {
      say(
        `no Connect is kept here yet, and none came from ${cloud}. Check you are online and run it again.`,
      );
      return 1;
    }
    const switched = current !== null && current.runtime !== runtime;
    if (current?.runtime !== runtime)
      current = write({ runtime, previous: current?.runtime ?? null });
    const { code, ready } = await run(runtime);
    if (code === RESTART_EXIT) {
      const now = Date.now();
      restarts = [...restarts.filter((at) => now - at < RESTART_WINDOW), now];
      if (restarts.length > RESTARTS) {
        say(`${cloud} has no newer Connect this one can start.`);
        return code;
      }
      latest = await ask();
      if (latest?.sha256.slice(0, 12) === runtime) latest = null;
      continue;
    }
    const stopped = code === 0 || code >= SIGNALLED;
    if (ready || !switched || stopped || current.previous === null) {
      if (ready && switched) prune();
      return code;
    }
    const broken = brokenContracts(
      contractsOf(current.previous),
      latest?.generations ?? {},
    );
    if (broken.length > 0) {
      say(
        `Connect ${runtime} stopped before it was ready, and the one before it, ${current.previous}, no longer works with ${cloud} (${broken.join(', ')} changed). Run ke-connect again once a fix is deployed.`,
      );
      return code;
    }
    if (readJson(currentFile)?.runtime !== runtime) return code;
    say(
      `Connect ${runtime} stopped before it was ready; going back to ${current.previous}.`,
    );
    current = write({ runtime: current.previous, previous: null });
    latest = null;
  }
};
