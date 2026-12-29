import { scenario } from '@kestack/workbench/scenario';
import {
  approve,
  button,
  newPerson,
  see,
  seeTab,
  signIn,
} from '../shared/index.ts';

export default scenario('First time', async (run) => {
  const [auth, , cloudUi] = await run.start(
    'auth',
    'connect/cloud-server',
    'connect/cloud-ui',
  );
  const page = await run.browser(cloudUi);

  await run.step('Open Connect, signed out', () =>
    see(button(page, 'Continue with Google')),
  );
  await run.step('Sign in, and be asked for a first Computer', async () => {
    await signIn(page, newPerson(), { auth, cloudUi });
    await see(page.getByText('Your first Computer goes here'));
  });
  const computer = await run.start('connect/launcher');
  await run.step('Connect a Computer, and Connect opens', async () => {
    await approve(page, computer);
    await seeTab(page, 'Assistant');
  });
});
