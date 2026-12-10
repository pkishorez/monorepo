/*
 * Every mark in ke stack: one picture on a 20 × 20 grid, drawn in
 * `currentColor`, so the tile around it decides its colour. The rules
 * every mark keeps are in the README: lines 1.4 wide with round ends,
 * bars 2.4 tall with 0.6 corners, and only three shades, full, 0.7 and
 * 0.45, given as opacity.
 */

const line =
  'stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" fill="none"';
const solid = 'fill="currentColor"';

/** The letters "ke" in Nunito Black, as one outline, so no font is loaded to show them. */
const KE =
  'M5.36 14.15Q4.88 14.15 4.62 13.89Q4.36 13.63 4.36 13.14V7.06Q4.36 6.57 4.62 6.31Q4.88 6.05 5.36 6.05Q5.84 6.05 6.1 6.31Q6.36 6.57 6.36 7.06V10.75H6.38L7.75 9.1Q8.03 8.76 8.27 8.6Q8.51 8.43 8.93 8.43Q9.34 8.43 9.56 8.64Q9.79 8.84 9.8 9.15Q9.81 9.45 9.55 9.75L8.08 11.5V10.8L9.73 12.89Q9.98 13.2 9.93 13.49Q9.89 13.79 9.65 13.97Q9.41 14.15 9.03 14.15Q8.58 14.15 8.32 13.99Q8.05 13.83 7.78 13.48L6.38 11.75H6.36V13.14Q6.36 14.15 5.36 14.15ZM13.58 14.18Q12.58 14.18 11.84 13.82Q11.11 13.47 10.72 12.82Q10.33 12.17 10.33 11.29Q10.33 10.44 10.7 9.79Q11.07 9.15 11.73 8.78Q12.39 8.41 13.23 8.41Q13.84 8.41 14.35 8.61Q14.85 8.81 15.21 9.19Q15.56 9.56 15.75 10.09Q15.94 10.61 15.94 11.27Q15.94 11.49 15.81 11.6Q15.69 11.7 15.42 11.7H11.99V10.76H14.48L14.3 10.9Q14.3 10.49 14.19 10.23Q14.07 9.97 13.85 9.84Q13.64 9.71 13.32 9.71Q12.97 9.71 12.71 9.87Q12.46 10.03 12.32 10.34Q12.19 10.66 12.19 11.13V11.22Q12.19 12.02 12.54 12.36Q12.9 12.7 13.64 12.7Q13.88 12.7 14.2 12.65Q14.53 12.59 14.82 12.47Q15.11 12.36 15.32 12.43Q15.54 12.5 15.65 12.67Q15.77 12.85 15.78 13.07Q15.79 13.29 15.68 13.5Q15.56 13.7 15.3 13.82Q14.92 14 14.48 14.09Q14.04 14.18 13.58 14.18Z';

export const MARKS = {
  stack: {
    name: 'ke stack',
    picture: 'the letters',
    body: `<path ${solid} d="${KE}"/>`,
  },
  kabuki: {
    name: 'kabuki',
    picture: 'a tree of Actors',
    body: `<path d="M10 6.5v3M10 9.5 6 13M10 9.5l4 3.5" ${line}/><circle cx="10" cy="5.5" r="2" ${solid}/><circle cx="5.5" cy="14" r="1.8" ${solid}/><circle cx="14.5" cy="14" r="1.8" ${solid}/>`,
  },
  dune: {
    name: 'dune',
    picture: 'a sun over a dune',
    body: `<circle cx="12.5" cy="7" r="2.2" ${solid}/><path d="M3.5 14.5c3-3.6 6-4.6 9-2.4 1.6 1.2 2.8 1.3 4 .6" ${line}/>`,
  },
  'use-gesture': {
    name: 'use-gesture',
    picture: 'a touch, rippling',
    body: `<circle cx="10" cy="10" r="2" ${solid}/><circle cx="10" cy="10" r="4.6" ${line} opacity=".7"/><circle cx="10" cy="10" r="7" ${line} opacity=".45"/>`,
  },
  'use-keys': {
    name: 'use-keys',
    picture: 'a key cap',
    body: `<rect x="4.5" y="4.5" width="11" height="11" rx="2.4" ${line}/><rect x="7.3" y="11" width="5.4" height="1.6" rx=".6" ${solid}/>`,
  },
  'use-effect-ts': {
    name: 'use-effect-ts',
    picture: 'a hook',
    body: `<path d="M12.5 4.5v6.5a3.6 3.6 0 0 1-7.2 0v-1" ${line}/><circle cx="12.5" cy="4.6" r="1.4" ${solid}/>`,
  },
  'web-platform': {
    name: 'web-platform',
    picture: 'three layers, the foundation solid',
    body: `<rect x="4.5" y="13" width="11" height="2.4" rx=".6" ${solid}/><rect x="5.5" y="9" width="9" height="2.4" rx=".6" ${solid} opacity=".7"/><rect x="6.5" y="5" width="7" height="2.4" rx=".6" ${solid} opacity=".45"/>`,
  },
  'cli-platform': {
    name: 'cli-platform',
    picture: 'a prompt',
    body: `<path d="M4.8 6.5 8.6 10l-3.8 3.5" ${line}/><rect x="10" y="12.4" width="5.4" height="2.2" rx=".6" ${solid}/>`,
  },
  'std-toolkit': {
    name: 'std-toolkit',
    picture: 'a table, its key column solid',
    body: [5, 9, 13]
      .map(
        (y) =>
          `<rect x="4.5" y="${y}" width="3" height="2.4" rx=".6" ${solid}/><rect x="9" y="${y}" width="6.5" height="2.4" rx=".6" ${solid} opacity=".45"/>`,
      )
      .join(''),
  },
  'rpc-toolkit': {
    name: 'rpc-toolkit',
    picture: 'a call and its answer',
    body: `<path d="M4.5 7.5h10M12 5l2.5 2.5L12 10" ${line}/><path d="M15.5 12.5h-10M8 10l-2.5 2.5L8 15" ${line} opacity=".7"/>`,
  },
  'auth-toolkit': {
    name: 'auth-toolkit',
    picture: 'a lock',
    body: `<path d="M7.3 9V7.2a2.7 2.7 0 0 1 5.4 0V9" ${line}/><rect x="5" y="9" width="10" height="7" rx="1.4" ${solid}/>`,
  },
  'ai-toolkit': {
    name: 'ai-toolkit',
    picture: "an agent's loop",
    body: `<path d="M14.6 7.4A5.4 5.4 0 1 0 15.4 11" ${line}/><path d="M15.6 4.4v3.4h-3.4" ${line}/><circle cx="10" cy="10" r="1.7" ${solid}/>`,
  },
  slides: {
    name: 'ke slides',
    picture: 'a deck',
    body: `<rect x="7.5" y="4.5" width="9" height="5.4" rx=".8" ${solid} opacity=".45"/><rect x="5.5" y="7.3" width="9" height="5.4" rx=".8" ${solid} opacity=".7"/><rect x="3.5" y="10.1" width="9" height="5.4" rx=".8" ${solid}/>`,
  },
  connect: {
    name: 'ke connect',
    picture: 'two ends joined',
    body: `<circle cx="5" cy="10" r="2.5" ${solid}/><circle cx="15" cy="10" r="2.5" ${solid}/><rect x="7" y="9.25" width="6" height="1.5" ${solid}/>`,
  },
  devtools: {
    name: 'ke devtools',
    picture: 'code brackets',
    body: `<path d="M7 6 3.8 10 7 14M13 6l3.2 4L13 14" ${line}/><path d="M11 5.2 9 14.8" ${line} opacity=".7"/>`,
  },
  hybrid: {
    name: 'ke hybrid',
    picture: 'one app, two screens',
    body: `<rect x="3.5" y="5" width="9" height="7" rx="1" ${line}/><rect x="11.5" y="8" width="5" height="8" rx="1.2" ${solid}/>`,
  },
} as const satisfies Record<
  string,
  { readonly name: string; readonly picture: string; readonly body: string }
>;

export type MarkId = keyof typeof MARKS;

export const MARK_IDS = Object.keys(MARKS) as ReadonlyArray<MarkId>;
