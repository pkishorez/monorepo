const TRACKING = /^(utm_[a-z]+|fbclid|gclid|igshid|si|feature|mc_cid|mc_eid)$/i;

export const cleanLink = (given: string): string | null => {
  const text = given.trim();
  const written = /^[a-z][a-z0-9+.-]*:/i.test(text) ? text : `https://${text}`;
  let url: URL;
  try {
    url = new URL(written);
  } catch {
    return null;
  }
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return null;
  if (!url.hostname.includes('.') && url.hostname !== 'localhost') return null;
  url.hash = '';
  url.search = new URLSearchParams(
    [...url.searchParams].filter(([key]) => !TRACKING.test(key)),
  ).toString();
  return url.href;
};

const YOUTUBE_PATH = /^\/(shorts|live|embed)\/([\w-]+)/;

const youtubeId = (url: URL, host: string) => {
  if (host === 'youtu.be') return /^\/([\w-]+)/.exec(url.pathname)?.[1] ?? null;
  if (host !== 'youtube.com' && host !== 'youtube-nocookie.com') return null;
  if (url.pathname === '/watch') return url.searchParams.get('v');
  return YOUTUBE_PATH.exec(url.pathname)?.[2] ?? null;
};

const vimeoId = (url: URL, host: string) => {
  if (host === 'vimeo.com')
    return /^\/(?:.+\/)?(\d+)\/?$/.exec(url.pathname)?.[1] ?? null;
  if (host === 'player.vimeo.com')
    return /^\/video\/(\d+)/.exec(url.pathname)?.[1] ?? null;
  return null;
};

export const sameVideo = (link: string): string => {
  const url = new URL(link);
  const host = url.hostname.replace(/^(www|m|music)\./, '');
  const youtube = youtubeId(url, host);
  if (youtube !== null) return `youtube:${youtube}`;
  const vimeo = vimeoId(url, host);
  if (vimeo !== null) return `vimeo:${vimeo}`;
  const port = url.port === '' ? '' : `:${url.port}`;
  return `${host}${port}${url.pathname.replace(/\/+$/, '')}${url.search}`;
};
