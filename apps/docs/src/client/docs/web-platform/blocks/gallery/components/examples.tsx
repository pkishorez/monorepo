import { Gallery, GalleryItem } from '@kestack/web-platform/ui/blocks/gallery';
import { Button } from '@kestack/web-platform/ui/components/button';
import { useState } from 'react';
import { Panel } from '../../../shared/panel/index.ts';

/*
 * The gallery in four places: photos cropped to squares, cards that are
 * a whole layout each, a list that scrolls inside itself, and a strip
 * that a button opens. Each is a scenario to try closing from: an item
 * in view, an item scrolled out of its list, an item scrolled sideways
 * out of its strip.
 */

type Photo = {
  readonly id: number;
  readonly w: number;
  readonly h: number;
  readonly caption: string;
};

/** A photo at its own shape, `scale` times its full size. */
const photo = ({ id, w, h }: Photo, scale = 1) =>
  `https://picsum.photos/id/${id}/${Math.round(w * scale)}/${Math.round(h * scale)}`;

const PHOTOS: ReadonlyArray<Photo> = [
  { id: 1015, w: 1500, h: 1000, caption: 'The river through the valley' },
  { id: 1025, w: 1000, h: 1500, caption: 'A pug, wrapped up for winter' },
  { id: 1018, w: 1600, h: 900, caption: 'The range at dusk' },
  { id: 1035, w: 1200, h: 1200, caption: 'Falls after the rain' },
  { id: 1043, w: 1000, h: 1400, caption: 'The path into the forest' },
  { id: 1036, w: 2000, h: 1000, caption: 'Snow over the ridge' },
];

/** Squares on the page, each opening its photo whole. */
export function Photos() {
  return (
    <Panel>
      <Gallery>
        <div className="grid grid-cols-3 gap-2">
          {PHOTOS.map((each) => (
            <GalleryItem
              key={each.id}
              aria-label={each.caption}
              caption={each.caption}
              view={<img src={photo(each)} alt={each.caption} />}
            >
              <img
                src={photo(each, 0.25)}
                alt=""
                className="aspect-square w-full rounded-xl object-cover"
              />
            </GalleryItem>
          ))}
        </div>
      </Gallery>
    </Panel>
  );
}

const WEEK = [
  { day: 'Mon', hours: 6.5 },
  { day: 'Tue', hours: 8 },
  { day: 'Wed', hours: 4 },
  { day: 'Thu', hours: 7.5 },
  { day: 'Fri', hours: 5 },
  { day: 'Sat', hours: 1.5 },
  { day: 'Sun', hours: 0 },
];

/** A whole layout: a header, figures, a chart and a list. */
function Report() {
  const most = Math.max(...WEEK.map((each) => each.hours));
  return (
    <div className="flex flex-col gap-4 rounded-2xl border border-border bg-card p-4 text-card-foreground">
      <div className="flex items-baseline justify-between gap-2">
        <h4 className="text-label">Focus this week</h4>
        <span className="text-caption text-muted-foreground">Nov 23 – 29</span>
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[
          ['32.5h', 'Focused'],
          ['14', 'Sessions'],
          ['+12%', 'On last week'],
        ].map(([figure, label]) => (
          <div key={label} className="rounded-lg bg-muted p-2">
            <p className="text-lede tabular-nums">{figure}</p>
            <p className="text-caption text-muted-foreground">{label}</p>
          </div>
        ))}
      </div>
      <div className="flex h-24 items-end gap-2">
        {WEEK.map((each) => (
          <div
            key={each.day}
            className="flex flex-1 flex-col items-center gap-1"
          >
            <div
              className="w-full rounded-sm bg-primary"
              style={{ height: `${(each.hours / most) * 72 + 2}px` }}
            />
            <span className="text-caption text-muted-foreground">
              {each.day}
            </span>
          </div>
        ))}
      </div>
      <ul className="flex flex-col gap-1 text-body">
        <li className="flex justify-between">
          <span>Writing the gallery</span>
          <span className="text-muted-foreground tabular-nums">11h</span>
        </li>
        <li className="flex justify-between">
          <span>Review</span>
          <span className="text-muted-foreground tabular-nums">6.5h</span>
        </li>
        <li className="flex justify-between">
          <span>Reading</span>
          <span className="text-muted-foreground tabular-nums">4h</span>
        </li>
      </ul>
    </div>
  );
}

/** A boarding pass: small print worth zooming into. */
function Pass() {
  return (
    <div className="flex flex-col gap-3 rounded-2xl border border-border bg-card p-4 text-card-foreground">
      <div className="flex items-center justify-between">
        <span className="text-label">Boarding pass</span>
        <span className="rounded-full bg-primary px-2 py-0.5 text-caption text-primary-foreground">
          Gate B12
        </span>
      </div>
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-title">BER</p>
          <p className="text-caption text-muted-foreground">Berlin</p>
        </div>
        <svg viewBox="0 0 80 20" className="h-5 flex-1 text-muted-foreground">
          <line
            x1="0"
            y1="10"
            x2="72"
            y2="10"
            stroke="currentColor"
            strokeDasharray="3 3"
          />
          <path d="M72 4 L80 10 L72 16 Z" fill="currentColor" />
        </svg>
        <div className="text-right">
          <p className="text-title">LIS</p>
          <p className="text-caption text-muted-foreground">Lisbon</p>
        </div>
      </div>
      <dl className="grid grid-cols-4 gap-2 border-t border-dashed border-border pt-3">
        {[
          ['Flight', 'TP 537'],
          ['Seat', '14A'],
          ['Boards', '09:40'],
          ['Group', '2'],
        ].map(([term, value]) => (
          <div key={term}>
            <dt className="text-caption text-muted-foreground">{term}</dt>
            <dd className="text-label tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>
      <div className="flex h-10 items-stretch gap-px" aria-hidden="true">
        {Array.from({ length: 48 }, (_, n) => (
          <span
            key={n}
            className="bg-foreground"
            style={{ width: (n * 7) % 3 === 0 ? 3 : 1 }}
          />
        ))}
      </div>
      <p className="text-caption text-muted-foreground">
        Gate closes 20 minutes before departure. Liquids over 100 ml go in the
        hold.
      </p>
    </div>
  );
}

/** Two cards, each a whole layout, opened as they are drawn. */
export function Cards() {
  return (
    <Panel>
      <Gallery>
        <div className="grid gap-3 sm:grid-cols-2">
          <GalleryItem aria-label="Focus this week" caption="Focus this week">
            <Report />
          </GalleryItem>
          <GalleryItem aria-label="Boarding pass" caption="Boarding pass">
            <Pass />
          </GalleryItem>
        </div>
      </Gallery>
    </Panel>
  );
}

const LIST: ReadonlyArray<Photo> = [
  1039, 1040, 1041, 1044, 1047, 1050, 1053, 1056, 1057, 1059, 1060, 1061,
].map((id, n) => ({
  id,
  w: n % 3 === 1 ? 1000 : 1500,
  h: n % 3 === 1 ? 1400 : 1000,
  caption: `Photo ${n + 1} of the trip`,
}));

/** A list that scrolls inside itself: moved to a photo out of its view, closing scrolls the list to it. */
export function ScrolledList() {
  return (
    <Panel>
      <Gallery>
        <ul className="flex h-72 flex-col gap-2 overflow-y-auto rounded-xl border border-border p-2">
          {LIST.map((each, n) => (
            <li key={each.id} className="flex items-center gap-3">
              <GalleryItem
                aria-label={each.caption}
                caption={each.caption}
                view={<img src={photo(each)} alt={each.caption} />}
                className="shrink-0"
              >
                <img
                  src={photo(each, 0.1)}
                  alt=""
                  className="size-16 rounded-lg object-cover"
                />
              </GalleryItem>
              <div className="min-w-0">
                <p className="text-label">{each.caption}</p>
                <p className="text-caption text-muted-foreground">
                  Day {Math.floor(n / 3) + 1}
                </p>
              </div>
            </li>
          ))}
        </ul>
      </Gallery>
    </Panel>
  );
}

/** A note among the photos: anything can be an item. */
function Note() {
  return (
    <div className="flex size-full flex-col justify-between rounded-xl bg-primary p-3 text-primary-foreground">
      <p className="text-label">Packing list</p>
      <p className="text-caption">
        Charger, passport, the good socks, sunscreen.
      </p>
    </div>
  );
}

const STRIP = PHOTOS.concat(LIST.slice(0, 4));

/** A strip that scrolls sideways, opened on its first item by a button. */
export function FromAButton() {
  const [index, setIndex] = useState<number | null>(null);
  return (
    <Panel>
      <Gallery index={index} onIndexChange={setIndex}>
        <div className="flex flex-col gap-3">
          <div className="flex gap-2 overflow-x-auto pb-1">
            <GalleryItem
              aria-label="Packing list"
              caption="Packing list"
              className="size-28 shrink-0"
            >
              <Note />
            </GalleryItem>
            {STRIP.map((each) => (
              <GalleryItem
                key={each.id}
                aria-label={each.caption}
                caption={each.caption}
                view={<img src={photo(each)} alt={each.caption} />}
                className="shrink-0"
              >
                <img
                  src={photo(each, 0.15)}
                  alt=""
                  className="h-28 w-auto rounded-xl"
                />
              </GalleryItem>
            ))}
          </div>
          <div>
            <Button variant="secondary" onClick={() => setIndex(0)}>
              View all {STRIP.length + 1}
            </Button>
          </div>
        </div>
      </Gallery>
    </Panel>
  );
}
