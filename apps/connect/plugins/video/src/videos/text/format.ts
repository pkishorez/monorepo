const two = (n: number) => String(n).padStart(2, '0');

const parts = (seconds: number) => {
  const whole = Math.max(0, Math.round(seconds));
  return {
    hours: Math.floor(whole / 3600),
    minutes: Math.floor((whole % 3600) / 60),
    seconds: whole % 60,
  };
};

export const stamp = (time: number): string => {
  const { hours, minutes, seconds } = parts(time);
  return `${two(hours)}:${two(minutes)}:${two(seconds)}`;
};

export const clock = (time: number): string => {
  const { hours, minutes, seconds } = parts(time);
  return `${hours}:${two(minutes)}:${two(seconds)}`;
};

export const length = (time: number): string => {
  const { hours, minutes, seconds } = parts(time);
  return hours > 0
    ? `${hours}:${two(minutes)}:${two(seconds)}`
    : `${minutes}:${two(seconds)}`;
};

export const took = (time: number): string => {
  const { hours, minutes, seconds } = parts(time);
  if (hours > 0) return `${hours}h ${two(minutes)}m`;
  if (minutes > 0) return `${minutes}m ${two(seconds)}s`;
  return `${seconds}s`;
};

export const count = (n: number): string => n.toLocaleString('en-US');

export const size = (bytes: number): string =>
  bytes >= 1e9
    ? `${(bytes / 1e9).toFixed(1)} GB`
    : `${Math.max(1, Math.round(bytes / 1e6))} MB`;

export const shorten = (text: string, most = 100): string => {
  if (text.length <= most) return text;
  const cut = text.slice(0, most);
  const space = cut.lastIndexOf(' ');
  return `${(space > most / 2 ? cut.slice(0, space) : cut).trimEnd()}…`;
};
