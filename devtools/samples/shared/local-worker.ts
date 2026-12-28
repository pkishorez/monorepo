export const localWorker = {
  dev: { port: Number(process.env['PORT']) },
  workersDev: false,
  compatibility: { date: '2025-07-04', flags: ['nodejs_compat'] },
};
