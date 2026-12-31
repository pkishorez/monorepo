import type { Box } from '../../../../shared/story/index.ts';

const BOLD = 720;

type Put = Partial<Omit<Box, 'id' | 'x' | 'y' | 'width' | 'height'>>;

export const shape = (
  id: string,
  [x, y]: readonly [x: number, y: number],
  [width, height]: readonly [width: number, height: number],
  put: Put = {},
): Box => ({
  id,
  x: x - width / 2,
  y: y - height / 2,
  width,
  height,
  radius: 18,
  layer: 2,
  ...put,
});

export const label = (
  id: string,
  text: string,
  at: readonly [x: number, y: number],
  put: Put = {},
): Box =>
  shape(id, at, [text.length * 9 + 20, 24], {
    text,
    size: 14,
    weight: 620,
    align: 'center',
    ink: 'quiet',
    radius: 0,
    layer: 4,
    ...put,
  });

export const pill = (
  id: string,
  text: string,
  at: readonly [x: number, y: number],
  width: number,
  put: Put = {},
): Box =>
  shape(id, at, [width, 44], {
    radius: 22,
    text,
    size: 18,
    weight: 680,
    align: 'center',
    shadow: 1,
    layer: 7,
    ...put,
  });

export const agent = (at: readonly [x: number, y: number], put: Put = {}) =>
  pill('agent', 'Agent', at, 108, { fill: 'strong', ink: 'onStrong', ...put });

export const table = (
  at: readonly [x: number, y: number],
  size: readonly [width: number, height: number],
  put: Put = {},
) =>
  shape('table', at, size, {
    radius: 26,
    fill: 'inner',
    line: 'grey',
    thick: 3,
    ...put,
  });

export const row = (
  id: string,
  text: string,
  at: readonly [x: number, y: number],
  size: readonly [width: number, height: number],
  put: Put = {},
) =>
  shape(id, at, size, {
    radius: 14,
    fill: 'card',
    line: 'hair',
    text,
    size: 17,
    weight: 640,
    inset: 16,
    layer: 3,
    ...put,
  });

const HEAD = 52;
const FIELD = 38;

export const cardHeight = (fields: number) => HEAD + fields * FIELD + 6;

interface Card {
  readonly id: string;
  readonly name: string;
  readonly at: readonly [x: number, top: number];
  readonly width: number;
  readonly fields: readonly string[];
  readonly room?: number;
  readonly version?: string;
  readonly isNew?: boolean;
  readonly appear?: Readonly<Record<string, string>>;
  readonly put?: Put;
}

export const card = ({
  id,
  name,
  at: [x, top],
  width,
  fields,
  room = fields.length,
  version,
  isNew = false,
  appear = {},
  put = {},
}: Card): Box[] => {
  const height = cardHeight(room);
  const left = x - width / 2;
  const layer = put.layer ?? 3;
  const colour = isNew ? 'order' : 'user';
  return [
    shape(id, [x, top + height / 2], [width, height], {
      fill: 'card',
      line: colour,
      thick: 3,
      shadow: 1,
      layer,
      ...put,
    }),
    {
      id: `${id}.name`,
      x: left + 16,
      y: top + 11,
      width: width - 32,
      height: 32,
      text: name,
      size: 21,
      weight: BOLD,
      layer: layer + 1,
    },
    ...(version
      ? [
          shape(`${id}.version`, [x + width / 2 - 32, top + 27], [38, 26], {
            radius: 13,
            text: version,
            size: 14,
            weight: 680,
            align: 'center',
            fill: isNew ? 'order' : 'inner',
            ink: isNew ? 'dark' : 'quiet',
            layer: layer + 1,
          }),
        ]
      : []),
    ...fields.map((field, i): Box => ({
      id: `${id}.${field}`,
      x: left + 12,
      y: top + HEAD + i * FIELD,
      width: width - 24,
      height: 32,
      radius: 10,
      fill: 'inner',
      text: field,
      size: 15,
      weight: 600,
      inset: 13,
      layer: layer + 1,
      ...(appear[field] && { on: appear[field] }),
      ...(isNew &&
        i === fields.length - 1 && {
          fill: 'orderSoft',
          line: 'order',
          thick: 2,
        }),
    })),
  ];
};

export const heading = (
  id: string,
  text: string,
  at: readonly [x: number, y: number],
  put: Put = {},
) => label(id, text, at, { size: 20, weight: 700, ink: 'ink', ...put });

const TASKS = [
  { id: 'milk', text: 'Buy milk', project: 'Home' },
  { id: 'ada', text: 'Call Ada', project: 'Work' },
  { id: 'tap', text: 'Fix tap', project: 'Home' },
] as const;

interface Task {
  readonly text: string;
  readonly project?: string;
}

export const TODO: readonly (Task & { readonly id: string })[] = TASKS;

export const taskRow = (
  id: string,
  { text, project }: Task,
  [x, y]: readonly [x: number, y: number],
  width: number,
  put: Put = {},
): Box[] => {
  const layer = put.layer ?? 3;
  const size = width > 200 ? 17 : 15;
  const badge = (project?.length ?? 0) * size * 0.56 + 22;
  return [
    row(id, text, [x, y], [width, 48], { size, inset: 14, ...put, layer }),
    ...(project
      ? [
          shape(
            `${id}.project`,
            [x + width / 2 - badge / 2 - 9, y],
            [badge, 30],
            {
              radius: 15,
              fill: 'address',
              ink: 'dark',
              text: project,
              size: size * 0.88,
              weight: 680,
              align: 'center',
              layer: layer + 1,
            },
          ),
        ]
      : []),
  ];
};

export const todoList = (withProjects: boolean, put: Put = {}) => [
  shape('app', [0, 0], [310, 268], {
    radius: 32,
    fill: 'card',
    line: 'hair',
    shadow: 1,
    ...put,
  }),
  heading('app.name', 'To-do list', [0, -98], { size: 22 }),
  ...TODO.flatMap(({ id, text, project }, i) =>
    taskRow(
      id,
      { text, ...(withProjects && { project }) },
      [0, -40 + i * 62],
      262,
      { layer: 5 },
    ),
  ),
];
