import { useEffect, useRef } from 'react';
import {
  AttributionControl,
  LngLatBounds,
  Map as MapLibre,
  Marker,
  NavigationControl,
  setWorkerUrl,
} from 'maplibre-gl';
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?url';
import 'maplibre-gl/dist/maplibre-gl.css';
import type { Located } from '../logic/shared/index.ts';

setWorkerUrl(workerUrl);

const STYLE = {
  light: 'https://tiles.openfreemap.org/styles/positron',
  dark: 'https://tiles.openfreemap.org/styles/dark',
} as const;

const WORLD = { center: [10, 30] as [number, number], zoom: 1.4 };

const CLOSE_ZOOM = 14;

const SHEET_SHARE = 0.42;

const SIDE_BY_SIDE = 672;

const PERSON_CLASS =
  'grid size-10 cursor-pointer touch-manipulation place-items-center rounded-full border-2 border-background bg-muted text-[0.8125rem] leading-none font-medium text-foreground shadow-[0_1px_2px_oklch(0_0_0/0.16),0_6px_16px_-4px_oklch(0_0_0/0.24)] outline-none transition-[scale,background-color,color] duration-200 ease-out select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring data-chosen:scale-115 data-chosen:bg-foreground data-chosen:text-background';

const ME_CLASS =
  'relative grid size-10 cursor-pointer touch-manipulation place-items-center rounded-full outline-none select-none before:absolute before:inset-0 before:rounded-full before:bg-here/15 before:transition-[scale] before:duration-200 before:ease-out after:size-4 after:rounded-full after:border-[3px] after:border-background after:bg-here after:shadow-[0_1px_3px_oklch(0_0_0/0.3)] focus-visible:outline-2 focus-visible:outline-ring data-chosen:before:scale-125';

interface Pin {
  readonly marker: Marker;
  readonly button: HTMLButtonElement;
}

const hasSheet = (box: HTMLElement) =>
  (box.closest('[data-place="page"]') ?? box).getBoundingClientRect().width <
  SIDE_BY_SIDE;

const paddingOf = (box: HTMLElement) => {
  const { height } = box.getBoundingClientRect();
  const sheet = hasSheet(box);
  return {
    top: 56,
    left: 48,
    right: 48,
    bottom: sheet ? Math.round(height * SHEET_SHARE) + 32 : 48,
  };
};

const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

const pinOf = (
  person: Located,
  map: MapLibre,
  onChoose: (from: string) => void,
): Pin => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = person.me ? ME_CLASS : PERSON_CLASS;
  button.textContent = person.me ? '' : person.initials;
  button.setAttribute('aria-label', person.me ? 'You' : person.name);
  button.addEventListener('click', (event) => {
    event.stopPropagation();
    onChoose(person.from);
  });
  const marker = new Marker({ element: button, anchor: 'center' })
    .setLngLat([person.spot.lng, person.spot.lat])
    .addTo(map);
  return { marker, button };
};

export default function MapCanvas({
  located,
  selected,
  flights,
  dark,
  onChoose,
}: {
  readonly located: ReadonlyArray<Located>;
  readonly selected: string | null;
  readonly flights: number;
  readonly dark: boolean;
  readonly onChoose: (from: string) => void;
}) {
  const box = useRef<HTMLDivElement>(null);
  const map = useRef<MapLibre | null>(null);
  const pins = useRef(new globalThis.Map<string, Pin>());
  const fitted = useRef('');
  const moved = useRef(false);
  const framed = useRef<LngLatBounds | null>(null);
  const choose = useRef(onChoose);
  choose.current = onChoose;
  const initialDark = useRef(dark);

  useEffect(() => {
    const element = box.current;
    if (element === null) return;
    const made = new MapLibre({
      container: element,
      style: initialDark.current ? STYLE.dark : STYLE.light,
      ...WORLD,
      attributionControl: false,
      dragRotate: false,
      pitchWithRotate: false,
      touchPitch: false,
    });
    made.touchZoomRotate.disableRotation();
    made.addControl(
      new AttributionControl({ compact: true }),
      hasSheet(element) ? 'top-right' : 'bottom-right',
    );
    made.once('load', () => {
      if (hasSheet(element))
        element
          .querySelector('.maplibregl-compact-show')
          ?.classList.remove('maplibregl-compact-show');
    });
    made.on('movestart', (event) => {
      if (event.originalEvent !== undefined) moved.current = true;
    });
    made.on('resize', () => {
      const bounds = framed.current;
      if (bounds !== null && !moved.current)
        made.fitBounds(bounds, {
          padding: paddingOf(element),
          maxZoom: CLOSE_ZOOM - 1,
          animate: false,
        });
    });
    if (matchMedia('(pointer: fine)').matches)
      made.addControl(
        new NavigationControl({ showCompass: false }),
        'top-right',
      );
    map.current = made;
    const placed = pins.current;
    return () => {
      placed.clear();
      made.remove();
      map.current = null;
      fitted.current = '';
      moved.current = false;
    };
  }, []);

  useEffect(() => {
    const made = map.current;
    if (made === null || initialDark.current === dark) return;
    initialDark.current = dark;
    made.setStyle(dark ? STYLE.dark : STYLE.light);
  }, [dark]);

  useEffect(() => {
    const made = map.current;
    const element = box.current;
    if (made === null || element === null) return;
    const placed = pins.current;
    const shown = new Set(located.map(({ from }) => from));
    for (const [from, pin] of placed)
      if (!shown.has(from)) {
        pin.marker.remove();
        placed.delete(from);
      }
    for (const person of located) {
      const pin = placed.get(person.from);
      if (pin === undefined)
        placed.set(
          person.from,
          pinOf(person, made, (from) => choose.current(from)),
        );
      else pin.marker.setLngLat([person.spot.lng, person.spot.lat]);
    }
    const everyone = located
      .map(({ from }) => from)
      .sort()
      .join();
    if (moved.current || located.length === 0 || everyone === fitted.current)
      return;
    const first = fitted.current === '';
    fitted.current = everyone;
    const bounds = new LngLatBounds();
    for (const { spot } of located) bounds.extend([spot.lng, spot.lat]);
    framed.current = bounds;
    made.fitBounds(bounds, {
      padding: paddingOf(element),
      maxZoom: CLOSE_ZOOM - 1,
      animate: !first && !still(),
      duration: 600,
    });
  }, [located]);

  useEffect(() => {
    for (const [from, { button }] of pins.current)
      button.toggleAttribute('data-chosen', from === selected);
  }, [selected, located]);

  useEffect(() => {
    const made = map.current;
    const element = box.current;
    const person = located.find(({ from }) => from === selected);
    if (made === null || element === null || person === undefined) return;
    moved.current = true;
    const camera = {
      center: [person.spot.lng, person.spot.lat] as [number, number],
      zoom: Math.max(made.getZoom(), CLOSE_ZOOM),
      padding: paddingOf(element),
    };
    if (still()) made.jumpTo(camera);
    else made.flyTo({ ...camera, duration: 900, essential: false });
  }, [flights]);

  return (
    <div className="absolute inset-0">
      <div ref={box} className="size-full" />
    </div>
  );
}
