export const BROWSERS_PATH = '/browsers';

const under = (id: string, what: string) =>
  `${BROWSERS_PATH}/${encodeURIComponent(id)}/${what}`;

export const picturePath = (id: string) => under(id, 'picture');

export const inspectorPath = (id: string) => under(id, 'inspector');
