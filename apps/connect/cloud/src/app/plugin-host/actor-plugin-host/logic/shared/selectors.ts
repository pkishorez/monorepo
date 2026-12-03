import type { InstanceOf } from '@kestack/kabuki/types';
import type { SandboxState } from '@kestack/connect-plugin/sandbox-api';
import {
  findComputer,
  localTitle,
  pluginTitle,
  reachable,
} from '../../../../logic/shared/index.ts';
import type {
  Mode,
  Mounted,
  PluginHostShape,
  Release,
  Screen,
} from './shape.ts';

type Data = InstanceOf<typeof PluginHostShape>;

const mounts = new Map<string, Mounted>();

let made = 0;

export const keepMounted = (mounted: Mounted) => {
  made += 1;
  const key = `mount-${made}`;
  mounts.set(key, mounted);
  return key;
};

export const forgetMounted = (key: string) => {
  mounts.delete(key);
};

export const mountedAt = (key: string | null) =>
  key === null ? null : (mounts.get(key) ?? null);

const computerOf = ({ data, model }: Data) =>
  model.computer === null
    ? null
    : findComputer(data.saved.value, model.computer);

export const isLocal = ({ model }: Data) => model.computer !== null;

export const computerNameOf = (data: Data) => computerOf(data)?.name ?? null;

export const titleOf = (data: Data) =>
  isLocal(data)
    ? localTitle(data.model.plugin)
    : pluginTitle(data.model.plugin);

export const trustedOf = (data: Data) =>
  computerOf(data)?.trusted.includes(data.model.plugin) ?? false;

export const targetOf = (data: Data) => {
  const computer = computerOf(data);
  return computer === null ||
    computer.url === null ||
    !reachable(data.data.saved.value, computer)
    ? null
    : { id: computer.id, url: computer.url, key: computer.key };
};

export const localOf = (data: Data) => {
  const { model } = data;
  if (model.computer === null) return null;
  return (
    (data.data.saved.value.locals[model.computer] ?? []).find(
      ({ name }) => name === model.plugin,
    ) ?? null
  );
};

type Place =
  | { readonly _tag: 'Release'; readonly release: Release }
  | { readonly _tag: 'Screen'; readonly screen: Screen };

const shown = (screen: Screen): Place => ({ _tag: 'Screen', screen });

const officialPlace = (data: Data): Place => {
  const { model } = data;
  const saved = data.data.saved.value;
  const offered = saved.plugins.find(({ name }) => name === model.plugin);
  if (offered === undefined)
    return shown({ _tag: saved.plugins.length === 0 ? 'Loading' : 'Missing' });
  return {
    _tag: 'Release',
    release: {
      mode: 'component',
      from: { _tag: 'Cloud' },
      hash: offered.hash,
      key: `component ${offered.hash} ${model.reads}`,
    },
  };
};

const modeOf = (
  trusted: boolean,
  ui: { readonly component: boolean; readonly html: boolean },
): Mode | 'Untrusted' | 'NoPage' => {
  if (trusted && ui.component) return 'component';
  if (ui.html) return 'iframe';
  return ui.component ? 'Untrusted' : 'NoPage';
};

const localPlace = (data: Data, computer: string): Place => {
  const target = targetOf(data);
  if (target === null)
    return shown({
      _tag: 'Away',
      computer: computerNameOf(data) ?? 'This Computer',
    });
  if (!Object.hasOwn(data.data.saved.value.locals, computer))
    return shown({ _tag: 'Loading' });
  const local = localOf(data);
  if (local === null) return shown({ _tag: 'Missing' });
  const { status } = local;
  if (status?._tag === 'Failed')
    return shown({ _tag: 'Failed', why: status.why });
  if (status?._tag !== 'Ready')
    return shown({
      _tag: 'Starting',
      line: status?._tag === 'Starting' ? status.line : null,
    });
  const mode = modeOf(trustedOf(data), local.ui);
  if (mode === 'Untrusted' || mode === 'NoPage') return shown({ _tag: mode });
  return {
    _tag: 'Release',
    release: {
      mode,
      from: { _tag: 'Computer', computer: target },
      hash: local.hash,
      key: `${mode} ${local.hash} ${target.url} ${target.key} ${data.model.reads}`,
    },
  };
};

const placeOf = (data: Data): Place =>
  data.model.computer === null
    ? officialPlace(data)
    : localPlace(data, data.model.computer);

export const releaseOf = (data: Data) => {
  const place = placeOf(data);
  return place._tag === 'Release' ? place.release : null;
};

export const loadKeys = (data: Data) => {
  const release = releaseOf(data);
  return release === null ? [] : [release.key];
};

const loadedFor = (data: Data, release: Release) =>
  data.model.loaded === release.key ? data.model : null;

export const pageOf = (data: Data) => {
  const release = releaseOf(data);
  return release?.mode === 'iframe'
    ? (loadedFor(data, release)?.page ?? null)
    : null;
};

export const serveKeys = (data: Data) => {
  const release = releaseOf(data);
  const page = pageOf(data);
  return release !== null && page !== null
    ? [`${release.key} ${page.token}`]
    : [];
};

export const noteKeys = ({ model }: Data) => model.notes.map(({ id }) => id);

export const screenOf = (data: Data): Screen => {
  const place = placeOf(data);
  if (place._tag === 'Screen') return place.screen;
  const model = loadedFor(data, place.release);
  if (model === null) return { _tag: 'Loading' };
  if (model.failed !== null) return { _tag: 'Failed', why: model.failed };
  if (place.release.mode === 'iframe')
    return model.page === null
      ? { _tag: 'Loading' }
      : {
          _tag: 'Sandboxed',
          token: model.page.token,
          document: model.page.document,
        };
  const mounted = mountedAt(model.mounted);
  return mounted === null ? { _tag: 'Loading' } : { _tag: 'Drawn', mounted };
};

export const stateOf = (data: Data): SandboxState => ({
  path: data.props.at.startsWith('/') ? data.props.at : '/',
  theme: data.model.theme,
  palette: data.model.palette,
  title: titleOf(data),
  computer: {
    id: data.model.computer ?? '',
    name: computerNameOf(data) ?? '',
  },
});

export const sameState = (a: SandboxState, b: SandboxState) =>
  a.path === b.path &&
  a.theme === b.theme &&
  a.palette === b.palette &&
  a.title === b.title &&
  a.computer.id === b.computer.id &&
  a.computer.name === b.computer.name;
