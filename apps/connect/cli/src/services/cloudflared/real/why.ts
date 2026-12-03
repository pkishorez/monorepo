const KEPT = 30;

const STAMP = /^\S+Z\s+(?:INF|WRN|ERR|DBG)\s+/;

const FAILING = /\bERR\b|fail|error|refused|denied|status \d{3}/i;

const RATE_LIMITED = /status 429|too many requests/i;

export const keepLines = (kept: Array<string>, output: string) => {
  for (const line of output.split('\n')) {
    const trimmed = line.trim();
    if (trimmed !== '') kept.push(trimmed);
  }
  kept.splice(0, Math.max(0, kept.length - KEPT));
};

const lastFailing = (lines: ReadonlyArray<string>) =>
  [...lines].reverse().find((line) => FAILING.test(line)) ?? lines.at(-1);

const LIMITED = 'Cloudflare is rate-limiting quick tunnels';

export const isRateLimited = (message: string) => message.includes(LIMITED);

export const whyExited = (
  code: number | null,
  lines: ReadonlyArray<string>,
) => {
  const exited = `cloudflared exited with ${code ?? 'a signal'}`;
  const line = lastFailing(lines)?.replace(STAMP, '');
  if (line === undefined) return exited;
  if (RATE_LIMITED.test(line))
    return `${exited}: ${LIMITED} from this machine (429), so ke-connect waits longer before each try until it lets one through. Its words: ${line}`;
  return `${exited}: ${line}`;
};
