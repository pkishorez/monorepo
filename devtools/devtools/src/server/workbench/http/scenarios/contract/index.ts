export const SCENARIOS_PATH = '/scenarios';

export const stepPicturePath = (run: string, file: string, startedAt: number) =>
  `${SCENARIOS_PATH}/${encodeURIComponent(run)}/${file}?at=${startedAt}`;
