import {
  SESSION_PATH,
  UI_VERSION_HEADER,
} from '@kestack/connect-protocol/forward';

const CACHE = 'connect-plugin-code';

const ENTRY = '/code';

const SCRIPT_SIZE_HEADER = 'x-connect-script-size';

const STORAGE_WITHIN = 3000;

export const CODE_STORE = `const codeOver = (device) => {
  const soon = (work) =>
    Promise.race([
      work.catch(() => null),
      new Promise((resolve) => setTimeout(() => resolve(null), ${STORAGE_WITHIN})),
    ]);
  const read = async () => {
    const held = await (await device.open()).match('${ENTRY}');
    if (!held) return null;
    const whole = await held.blob();
    const size = Number(held.headers.get('${SCRIPT_SIZE_HEADER}'));
    return {
      version: held.headers.get('${UI_VERSION_HEADER}'),
      script: whole.slice(0, size, 'text/javascript'),
      styles: whole.slice(size, whole.size, 'text/css'),
    };
  };
  const write = async ({ version, script, styles }) =>
    (await device.open()).put(
      '${ENTRY}',
      new Response(new Blob([script, styles]), {
        headers: {
          '${UI_VERSION_HEADER}': version,
          '${SCRIPT_SIZE_HEADER}': String(script.size),
        },
      }),
    );
  const file = async (path, type) => {
    const answer = await device.fetch(path, { cache: 'no-store' });
    if (!answer.ok) {
      const said = await answer.json().catch(() => null);
      throw new Error(said?.why ?? path + ' answered ' + answer.status + '.');
    }
    return {
      version: answer.headers.get('${UI_VERSION_HEADER}'),
      blob: new Blob([await answer.arrayBuffer()], { type }),
    };
  };
  const kept = () => soon(read());
  const fetched = async () => {
    const [script, styles] = await Promise.all([
      file('/ui/ui.mjs', 'text/javascript'),
      file('/ui/ui.css', 'text/css'),
    ]);
    if (script.version !== styles.version)
      throw new Error('It was updating. Try again.');
    const code = { version: script.version, script: script.blob, styles: styles.blob };
    if (code.version !== null) await soon(write(code));
    return code;
  };
  return {
    kept,
    fetched,
    of: async (version) => {
      const held = await kept();
      return held?.version === version ? held : fetched();
    },
    any: async () => (await kept()) ?? fetched(),
  };
};`;

export const CODE = `${CODE_STORE}
const code = codeOver({
  open: () => caches.open('${CACHE}'),
  fetch: (path, options) => fetch(path, options),
});
const pluginIn = async ({ script }) =>
  (await import(URL.createObjectURL(script))).default;
const served = async () => {
  const answer = await fetch('${SESSION_PATH}', { cache: 'no-store' });
  if (!answer.ok) return null;
  const { ui } = await answer.json();
  return typeof ui === 'string' ? ui : null;
};`;

export const KEEPER = `const keepWith = async (page) => {
  try {
    const version = await page.served().catch(() => null);
    if (version !== null) await page.code.of(version);
    if ((await page.code.kept()) === null)
      throw new Error(version === null ? 'No Computer that runs it is online.' : 'This device could not keep it.');
    page.tell({ _tag: 'Kept' });
  } catch (error) {
    page.tell({ _tag: 'KeepFailed', why: String(error?.message ?? error) });
  }
};`;
