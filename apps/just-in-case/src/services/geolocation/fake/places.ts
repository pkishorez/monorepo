export interface Point {
  readonly lat: number;
  readonly lng: number;
}

const KNOWN: Record<string, Point> = {
  'kings cross': { lat: 51.5308, lng: -0.1238 },
  camden: { lat: 51.539, lng: -0.1426 },
  shoreditch: { lat: 51.5265, lng: -0.0795 },
  greenwich: { lat: 51.4826, lng: -0.0077 },
  brixton: { lat: 51.4613, lng: -0.1156 },
  'notting hill': { lat: 51.5094, lng: -0.1964 },
  'hampstead heath': { lat: 51.5608, lng: -0.1631 },
  london: { lat: 51.5074, lng: -0.1278 },
  paris: { lat: 48.8566, lng: 2.3522 },
  lisbon: { lat: 38.7223, lng: -9.1393 },
  berlin: { lat: 52.52, lng: 13.405 },
  'new york': { lat: 40.7128, lng: -74.006 },
  tokyo: { lat: 35.6762, lng: 139.6503 },
  sydney: { lat: -33.8688, lng: 151.2093 },
};

export const PLACES = Object.keys(KNOWN);

const keyOf = (text: string) =>
  text.trim().toLowerCase().replace(/[’']/g, '').replace(/\s+/g, ' ');

const COORDINATES = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/;

export const pointOf = (place: string): Point | null => {
  const known = KNOWN[keyOf(place)];
  if (known !== undefined) return known;
  const [, lat, lng] = COORDINATES.exec(place.trim()) ?? [];
  if (lat === undefined || lng === undefined) return null;
  const point = { lat: Number(lat), lng: Number(lng) };
  return Math.abs(point.lat) <= 90 && Math.abs(point.lng) <= 180 ? point : null;
};

export const unknownPlace = (place: string) =>
  `“${place}” is no place this world knows: give lat,lng, or one of ${PLACES.join(', ')}.`;
