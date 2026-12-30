interface Reset {
  readonly cache: string;
  readonly key: string;
  readonly number: number;
}

const PATIENCE = 5_000;

const STUCK =
  'The old data on this device could not be cleared. Close this page and open it again.';

export const startAfresh = async (
  { cache, key, number }: Reset,
  patience: number,
  stuck: string,
): Promise<void> => {
  const databases = async () => {
    const all = await indexedDB.databases();
    await Promise.all(
      all.map(
        ({ name }) =>
          new Promise<void>((done) => {
            const asked = indexedDB.deleteDatabase(name ?? '');
            asked.onsuccess = () => done();
            asked.onerror = () => done();
          }),
      ),
    );
  };
  const files = async () => {
    const folder = await navigator.storage.getDirectory();
    const names: Array<string> = [];
    for await (const name of folder.keys()) names.push(name);
    await Promise.all(
      names.map((name) => folder.removeEntry(name, { recursive: true })),
    );
  };
  const settings = async () => {
    localStorage.clear();
    sessionStorage.clear();
  };
  const savedVersions = async () => {
    const names = await caches.keys();
    await Promise.all(names.map((name) => caches.delete(name)));
  };
  const workers = async () => {
    const all = await navigator.serviceWorker.getRegistrations();
    await Promise.all(all.map((one) => one.unregister()));
  };
  const attempted = (clear: () => Promise<void>) =>
    Promise.race([
      clear().catch(() => undefined),
      new Promise<void>((done) => setTimeout(done, patience)),
    ]);

  await navigator.locks
    .request(cache, async () => {
      const kept = await caches.match(key, { cacheName: cache });
      if (kept !== undefined && Number(await kept.text()) >= number) return;
      await Promise.all(
        [databases, files, settings, savedVersions, workers].map(attempted),
      );
      const numbers = await caches.open(cache);
      await numbers.put(key, new Response(String(number)));
    })
    .then(
      () => location.reload(),
      () => {
        document.body.textContent = stuck;
      },
    );
};

export const resetPage = (reset: Reset): string => `<!doctype html>
<html lang="en">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="dark light">
<title>Starting afresh</title>
<body>
<script>(${startAfresh.toString()})(${JSON.stringify(reset)}, ${PATIENCE}, ${JSON.stringify(STUCK)})</script>
</body>
</html>
`;
