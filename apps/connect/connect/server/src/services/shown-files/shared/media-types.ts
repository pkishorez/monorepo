const OTHER = 'application/octet-stream';

const TEXT = 'text/plain';

const SHOWN = new Map(
  Object.entries({
    png: 'image/png',
    jpg: 'image/jpeg',
    jpeg: 'image/jpeg',
    gif: 'image/gif',
    webp: 'image/webp',
    avif: 'image/avif',
    heic: 'image/heic',
    bmp: 'image/bmp',
    ico: 'image/x-icon',
    mp4: 'video/mp4',
    m4v: 'video/mp4',
    mov: 'video/quicktime',
    webm: 'video/webm',
    mp3: 'audio/mpeg',
    m4a: 'audio/mp4',
    aac: 'audio/aac',
    wav: 'audio/wav',
    ogg: 'audio/ogg',
    flac: 'audio/flac',
    pdf: 'application/pdf',
  }),
);

const DOWNLOADED = new Map(
  Object.entries({
    html: 'text/html',
    htm: 'text/html',
    svg: 'image/svg+xml',
    xml: 'application/xml',
    zip: 'application/zip',
  }),
);

const AS_TEXT = new Set(
  'txt md csv tsv log json jsonl yaml yml toml ini conf sh zsh py rb go rs c h cpp java kt swift js mjs cjs jsx ts tsx css scss sql diff patch srt vtt'.split(
    ' ',
  ),
);

const ALL_SHOWN = new Set([...SHOWN.values(), TEXT]);

export const isShownInline = (mediaType: string) => ALL_SHOWN.has(mediaType);

export const mediaTypeFor = (name: string, said?: string) => {
  const ending = /\.([^.]+)$/.exec(name)?.[1]?.toLowerCase() ?? '';
  const known = AS_TEXT.has(ending)
    ? TEXT
    : (SHOWN.get(ending) ?? DOWNLOADED.get(ending));
  if (known !== undefined) return known;
  return said !== undefined && isShownInline(said) ? said : OTHER;
};
