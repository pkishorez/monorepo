const encoder = new TextEncoder();

const sizeOf = (value: unknown): number => {
  if (value === null || value === undefined) return 0;
  if (typeof value === 'string') return encoder.encode(value).byteLength;
  if (typeof value === 'number' || typeof value === 'bigint') return 8;
  if (typeof value === 'boolean') return 4;
  if (typeof Blob !== 'undefined' && value instanceof Blob) return value.size;
  if (value instanceof ArrayBuffer) return value.byteLength;
  if (ArrayBuffer.isView(value)) return value.byteLength;
  if (Array.isArray(value))
    return value.reduce<number>((sum, each) => sum + sizeOf(each), 0);
  if (typeof value === 'object')
    return Object.entries(value).reduce(
      (sum, [key, each]) => sum + sizeOf(key) + sizeOf(each),
      0,
    );
  return 0;
};

export const bytesOf = (factory: IDBFactory, name: string) =>
  new Promise<number>((resolve) => {
    const request = factory.open(name);
    request.onupgradeneeded = () => request.transaction?.abort();
    request.onerror = () => resolve(0);
    request.onblocked = () => resolve(0);
    request.onsuccess = () => {
      const database = request.result;
      const stores = Array.from(database.objectStoreNames);
      if (stores.length === 0) {
        database.close();
        resolve(0);
        return;
      }
      let bytes = 0;
      const transaction = database.transaction(stores, 'readonly');
      for (const store of stores) {
        const cursor = transaction.objectStore(store).openCursor();
        cursor.onsuccess = () => {
          const at = cursor.result;
          if (at === null) return;
          bytes += sizeOf(at.key) + sizeOf(at.value);
          at.continue();
        };
      }
      const done = () => {
        database.close();
        resolve(bytes);
      };
      transaction.oncomplete = done;
      transaction.onerror = done;
      transaction.onabort = done;
    };
  });
