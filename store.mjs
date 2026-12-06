const KEY = 'serie.training.v1.';

export function uid() { return crypto.randomUUID(); }

export function readLocal(userId = 'device') {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY + userId));
    return { records: saved?.records ?? {}, outbox: saved?.outbox ?? {} };
  } catch {
    return { records: {}, outbox: {} };
  }
}

export function createStore({ userId = 'device', transport, change }) {
  const state = readLocal(userId);
  let stopWatch;
  let closed = false;
  let sending = false;
  let connected = false;
  let lastError = '';
  let storageError = false;

  function persist() {
    try {
      localStorage.setItem(KEY + userId, JSON.stringify(state));
      storageError = false;
    } catch {
      storageError = true;
    }
  }

  function status() {
    if (storageError) return { tone: 'error', label: 'Almacenamiento del teléfono no disponible' };
    if (!transport) return { tone: 'local', label: 'Guardado en el teléfono' };
    if (lastError) return { tone: 'error', label: 'Revisar sincronización' };
    if (!connected || Object.keys(state.outbox).length) return { tone: 'local', label: 'Guardado en el teléfono · pendiente de sincronizar' };
    return { tone: 'ok', label: 'Sincronizado' };
  }

  function watch() {
    stopWatch?.();
    stopWatch = transport.watch((records, fromCache) => {
      if (closed) return;
      const merged = fromCache ? { ...state.records } : {};
      for (const record of records) merged[record.id] = state.outbox[record.id] ?? record;
      Object.assign(merged, state.outbox);
      const before = state.records;
      state.records = merged;
      if (!fromCache) {
        connected = true;
        if (lastError === 'watch') lastError = '';
      }
      persist();
      const changed = Object.keys(before).length !== Object.keys(merged).length
        || Object.values(merged).some(record => before[record.id]?.revision !== record.revision);
      change(changed);
    }, () => {
      if (closed) return;
      lastError = 'watch';
      connected = false;
      change(false);
    });
  }

  async function flush() {
    if (!transport || closed || sending || !navigator.onLine) return;
    const pending = Object.values(state.outbox).slice(0, 100);
    if (!pending.length) return;
    sending = true;
    let success = false;
    try {
      await transport.commit(pending);
      for (const record of pending) {
        if (state.outbox[record.id]?.revision === record.revision) delete state.outbox[record.id];
      }
      if (lastError === 'write') lastError = '';
      success = true;
      persist();
    } catch {
      lastError = 'write';
    } finally {
      sending = false;
      if (!closed) {
        change(false);
        if (success) void flush();
      }
    }
  }

  function retry() {
    if (!transport || closed) return;
    if (lastError === 'watch') watch();
    lastError = '';
    change(false);
    void flush();
  }

  return {
    get records() { return state.records; },
    status,
    start() {
      if (!transport) return;
      watch();
      void flush();
    },
    save(updates) {
      for (const { id, type, data } of updates) {
        const record = { id, type, data, revision: uid(), updatedAt: Date.now() };
        state.records[id] = record;
        if (transport) state.outbox[id] = record;
      }
      persist();
      change(true);
      void flush();
    },
    retry,
    close() {
      closed = true;
      stopWatch?.();
    },
  };
}
