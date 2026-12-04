import { type Column, COLUMNS } from '@kestack/connect-plugin-board/api';

export const neighbours = (column: Column) => {
  const at = COLUMNS.indexOf(column);
  return {
    previous: COLUMNS[at - 1] ?? null,
    next: COLUMNS[at + 1] ?? null,
  };
};

export const shortened = (title: string, most: number) =>
  title.length <= most ? title : `${title.slice(0, most - 1).trimEnd()}…`;
