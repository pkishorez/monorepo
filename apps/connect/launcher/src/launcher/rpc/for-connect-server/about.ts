import manifest from '../../../../package.json' with { type: 'json' };

export const about = {
  name: 'Launcher',
  description: manifest.description,
};
