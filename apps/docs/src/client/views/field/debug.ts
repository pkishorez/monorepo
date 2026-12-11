const asked = (): boolean => {
  try {
    return (
      new URLSearchParams(window.location.search).has('debug') ||
      (window.localStorage.getItem('debug') ?? '').includes('field')
    );
  } catch {
    return false;
  }
};

export function logger() {
  const on = asked();
  const start = performance.now();
  const at = () => `${Math.round(performance.now() - start)}ms`;
  return {
    on,
    debug: (...what: unknown[]) => {
      if (on) console.info(`[field +${at()}]`, ...what);
    },
    warn: (...what: unknown[]) => console.warn(`[field +${at()}]`, ...what),
    error: (...what: unknown[]) => console.error(`[field +${at()}]`, ...what),
  };
}

export type Log = ReturnType<typeof logger>;
