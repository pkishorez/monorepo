const EXACT = /^[a-z][a-z0-9+.-]*:\/\/[^/*?#\s]+\/?$/i;
const PATTERN =
  /^(https?):\/\/\*\.((?:[a-z0-9-]+\.)+[a-z0-9-]+)(?::(\d+))?\/?$/i;

type Matches = (origin: string) => boolean;

const exactly = (website: string): Matches => {
  const web = /^https?:/i.test(website);
  const listed = web ? new URL(website).origin : website.replace(/\/$/, '');
  return (origin) => origin === listed;
};

const under = (protocol: string, domain: string, port = ''): Matches => {
  const suffix = `.${domain.toLowerCase()}`;
  return (origin) => {
    if (!URL.canParse(origin)) return false;
    const url = new URL(origin);
    return (
      url.protocol === `${protocol.toLowerCase()}:` &&
      url.port === port &&
      url.hostname.endsWith(suffix)
    );
  };
};

const matcher = (website: string): Matches => {
  const pattern = PATTERN.exec(website);
  if (pattern !== null) return under(pattern[1]!, pattern[2]!, pattern[3]);
  if (EXACT.test(website)) return exactly(website);
  throw new Error(
    `Guard: "${website}" is not a website. Write its origin, such as https://app.example.com, or https://*.example.com for every site under it.`,
  );
};

export const websiteList = (
  websites: ReadonlyArray<string> | 'none',
): Matches => {
  if (websites === 'none') return () => false;
  const listed = websites.map(matcher);
  return (origin) => listed.some((matches) => matches(origin));
};
