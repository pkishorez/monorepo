// `deck`: the agents' command for Decks. Run it as ./deck in the Decks folder, or
// `pnpm deck` in apps/slides. See `deck help`.
import { isAbsolute, resolve } from 'node:path';
import { decksDir, listDecks } from '../../desktop/main/deck-server/folders.ts';
import { buildDeck, deckIds, devDecks, newDeck } from './index.ts';

const HELP = `deck — make Decks for the Slides app

  deck new "<title>"        copy the starter into a new Deck folder
  deck dev [<id>]           hot-reloading preview in a browser, http://127.0.0.1:4711/deck/<id>/
  deck build <id>... | --all  write <id>/dist, the finished Deck the app plays
  deck list                 every Deck, and whether its build is current

  --root <folder>           the Decks folder (default: the one the app uses)
`;

const args = process.argv.slice(2);
const flag = (name: string) => {
  const at = args.indexOf(name);
  if (at === -1) return undefined;
  const [, value] = args.splice(at, 2);
  return value;
};
const rootArg = flag('--root');
const root =
  rootArg === undefined
    ? decksDir()
    : isAbsolute(rootArg)
      ? rootArg
      : resolve(rootArg);
const all = args.includes('--all');
const [command, ...rest] = args.filter((arg) => arg !== '--all');

const fail = (message: string): never => {
  console.error(`deck: ${message}`);
  process.exit(1);
};

try {
  switch (command) {
    case 'new': {
      const name = rest.join(' ').trim();
      if (name === '') fail('give the Deck a title: deck new "My talk"');
      const id = newDeck(root, name);
      console.log(`deck: made ${id}/. Write it, then run: deck build ${id}`);
      break;
    }
    case 'dev': {
      const { origin } = await devDecks(root);
      const ids = rest.length > 0 ? rest : deckIds(root);
      console.log('deck: previewing (Ctrl-C to stop)');
      for (const id of ids) console.log(`  ${origin}/deck/${id}/`);
      console.log('  add ?slide=3&step=1 to open a place; arrows step');
      break;
    }
    case 'build': {
      const ids = all ? deckIds(root) : rest;
      if (ids.length === 0) fail('name a Deck, or pass --all');
      for (const id of ids) {
        const started = Date.now();
        const out = await buildDeck(root, id);
        console.log(`deck: built ${id} → ${out} (${Date.now() - started} ms)`);
      }
      break;
    }
    case 'list': {
      for (const deck of listDecks(root)) {
        const state =
          deck.builtAt === null
            ? 'not built'
            : deck.builtAt < deck.changedAt
              ? 'changed since its build'
              : 'built';
        console.log(`${deck.id.padEnd(28)} ${state}`);
      }
      break;
    }
    case undefined:
    case 'help':
    case '--help':
      console.log(HELP);
      break;
    default:
      fail(`no command ${command}\n\n${HELP}`);
  }
} catch (error) {
  fail(error instanceof Error ? error.message : String(error));
}
