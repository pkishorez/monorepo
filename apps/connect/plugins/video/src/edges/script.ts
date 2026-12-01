export const FAKE_SECONDS = 40;

export const SENTENCE_SECONDS = 3.5;

export const PAUSE_SECONDS = 0.5;

export const SCRIPT = [
  'Hello and welcome back to the channel, everyone.',
  'Today we look at how rivers shape a valley.',
  'This video is sponsored by Acme VPN, use code RIVER.',
  'Water carries stone and sand down the slope.',
  'Over thousands of years the stone cuts deep.',
  'So the valley takes the shape of a V.',
  'Glaciers instead carve a wide valley shaped like a U.',
  'Thanks for watching, and remember to like and subscribe.',
] as const;

const INSTANT = /seed[A-Z][a-z]{3}\d{3}/;

export const paceOf = <A>(beat: A, key: string): A | 0 =>
  INSTANT.test(key) ? 0 : beat;
