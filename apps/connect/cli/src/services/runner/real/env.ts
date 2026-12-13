const PASSED = new Set([
  'PATH',
  'PATHEXT',
  'HOME',
  'USER',
  'LOGNAME',
  'SHELL',
  'TMPDIR',
  'TMP',
  'TEMP',
  'LANG',
  'LANGUAGE',
  'TZ',
  'TERM',
  'NODE_OPTIONS',
  'TSX_TSCONFIG_PATH',
  'NODE_EXTRA_CA_CERTS',
  'SSL_CERT_FILE',
  'SSL_CERT_DIR',
  'HTTP_PROXY',
  'HTTPS_PROXY',
  'NO_PROXY',
  'ALL_PROXY',
  'USERPROFILE',
  'APPDATA',
  'LOCALAPPDATA',
  'PROGRAMDATA',
  'PROGRAMFILES',
  'SYSTEMROOT',
  'SYSTEMDRIVE',
  'WINDIR',
  'COMSPEC',
  'HOMEDRIVE',
  'HOMEPATH',
  'CODEX_HOME',
  'CLAUDE_CONFIG_DIR',
]);

const PREFIXES = ['LC_', 'XDG_'];

const isPassed = (name: string) => {
  const upper = name.toUpperCase();
  return (
    PASSED.has(upper) || PREFIXES.some((prefix) => upper.startsWith(prefix))
  );
};

export const passedEnv = (env: NodeJS.ProcessEnv): Record<string, string> =>
  Object.fromEntries(
    Object.entries(env).filter(
      (entry): entry is [string, string] =>
        entry[1] !== undefined && isPassed(entry[0]),
    ),
  );
