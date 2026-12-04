const SOURCE = '@kestack/source';

export const source = {
  resolve: {
    conditions: [SOURCE, 'module', 'browser', 'development|production'],
  },
  ssr: {
    resolve: {
      conditions: [SOURCE, 'node', 'development|production'],
    },
  },
};
