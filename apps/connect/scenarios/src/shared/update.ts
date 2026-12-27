import type { Run } from '@kestack/workbench/scenario';

const APP = 'apps/connect/apps/todos/src';
const COMPUTERS =
  'apps/connect/connect/ui/src/actor-connect-ui/children/actor-tabs/children/actor-computers';

export const NEW_TODO_TITLE = 'Write one more todo';

export const NEW_CONNECT_LINE = 'Connect one more Computer';

export const publishNewTodos = async (run: Run) => {
  await run.edit(
    `${APP}/ui/actor-todos/view/add-dialog.tsx`,
    '<DialogTitle>Add a todo',
    `<DialogTitle>${NEW_TODO_TITLE}`,
  );
  await run.edit(
    `${APP}/server/rpc/todos/real/index.ts`,
    '${error._tag}: ',
    '${error._tag} - ',
  );
  await run.start('connect/cloud-server');
};

export const publishNewConnect = async (run: Run) => {
  await run.edit(
    `${COMPUTERS}/view/connect-computer.tsx`,
    '<PlusIcon aria-hidden />\n        Connect another Computer',
    `<PlusIcon aria-hidden />\n        ${NEW_CONNECT_LINE}`,
  );
  await run.edit(
    'apps/connect/connect/server/src/actor-server/effects.ts',
    'This computer was stopped',
    'This Computer was stopped',
  );
  await run.start('connect/cloud-server');
};
