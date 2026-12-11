import { Schema } from 'effect';
import type { PlaceSchema } from '../../../routing/index.ts';

type Kept = Pick<PlaceSchema, 'name' | 'params' | 'keys'>;

export const segmentsOf = (
  place: Kept,
  params: Readonly<Record<string, unknown>>,
): ReadonlyArray<string> => {
  const written = Schema.encodeUnknownSync(place.params)(params) as Readonly<
    Record<string, unknown>
  >;
  return place.keys.map((key) => String(written[key]));
};

export const dataPath = (
  place: Kept,
  params: Readonly<Record<string, unknown>>,
) =>
  `/${place.name}${segmentsOf(place, params)
    .map((segment) => `/${encodeURIComponent(segment)}`)
    .join('')}.json`;

const segmentOf = (segment: string, of: string) => {
  if (
    segment === '' ||
    segment === '.' ||
    segment === '..' ||
    /[/\\\0]/.test(segment)
  )
    throw new Error(
      `[@kestack/kabuki/start] ${of} cannot be written as a file: ${JSON.stringify(segment)} is no file's name`,
    );
  return segment;
};

export const dataFile = (
  place: Kept,
  params: Readonly<Record<string, unknown>>,
) =>
  `${[
    place.name,
    ...segmentsOf(place, params).map((segment) =>
      segmentOf(segment, `${place.name} at ${JSON.stringify(params)}`),
    ),
  ].join('/')}.json`;

export const pageFile = (path: string) => {
  const segments = path
    .split('?')[0]!
    .split('/')
    .filter(Boolean)
    .map((segment) => segmentOf(decodeURIComponent(segment), path));
  return segments.length === 0 ? 'index.html' : `${segments.join('/')}.html`;
};
