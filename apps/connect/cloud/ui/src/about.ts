import manifest from '../package.json' with { type: 'json' };

export const about = {
  name: 'Cloud UI',
  description: manifest.description,
};
