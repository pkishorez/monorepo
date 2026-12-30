import { scenario } from '@kestack/workbench/scenario';
import {
  addWithPartner,
  addressOf,
  button,
  connectPartner,
  partOf,
  removeOnHomePage,
  see,
  newPerson,
  signIn,
} from './shared/index.ts';

export default scenario(
  {
    name: 'Connect an MCP client',
    about:
      'It gets only what you allow: reading alone at first, then writing too.',
  },
  async (run) => {
    const ada = newPerson('ada');
    const [auth, , , partner] = await run.start(
      'samples/auth',
      'samples/todos',
      'samples/notes',
      'samples-partner',
    );
    const page = await run.browser(partner);
    const notes = partOf(page, 'Notes');

    await run.step(
      'Allow reading only, and no writing tool is there',
      async () => {
        await signIn(page, auth, { as: ada.as, to: auth });
        await page.goto(addressOf(partner));
        await connectPartner(page, 'Notes', ['Write new notes']);
        await see(notes.getByText('Tools: read_notes', { exact: true }));
        await addWithPartner(page, 'Notes', 'Not allowed');
        await see(notes.getByRole('alert').getByText('write_note'));
      },
    );
    await run.step('Remove it, and allow writing too', async () => {
      await removeOnHomePage(page, auth, 'Partner', 'Remove Partner');
      await button(page, 'Renew access to Notes').click();
      await see(notes.getByText('Access was removed'));
      await connectPartner(page, 'Notes');
      await see(notes.getByText('Tools: read_notes, write_note'));
      await addWithPartner(page, 'Notes', 'Written by the partner');
      await see(
        notes.getByRole('listitem').getByText('Written by the partner'),
      );
    });
  },
);
