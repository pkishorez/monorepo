import manifest from '../package.json' with { type: 'json' };

export const about = {
  name: 'Todos UI',
  description: manifest.description,
};
