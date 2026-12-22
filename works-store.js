/**
 * works-store.js — IndexedDB storage for saved creations ("Mes créations")
 * + localStorage auto-persistence for studio settings across reloads.
 */
(() => {
  const DB_NAME = "simon256px_ascii_studio_db";
  const DB_VERSION = 1;
  const STORE_NAME = "works";
  const LS_STATE_KEY = "simon256px_ascii_state_v3";

  let dbPromise = null;

  function openDb() {
    if (dbPromise) return dbPromise;
    dbPromise = new Promise((resolve, reject) => {
      if (typeof indexedDB === "undefined") {
        reject(new Error("IndexedDB indisponible dans ce navigateur"));
        return;
      }
      const req = indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (ev) => {
        const db = ev.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: "id" });
          store.createIndex("updatedAt", "updatedAt", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("Erreur ouverture IndexedDB"));
    });
    return dbPromise;
  }

  async function withStore(mode, fn) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, mode);
      const store = tx.objectStore(STORE_NAME);
      let out;
      try {
        out = fn(store);
      } catch (err) {
        reject(err);
        return;
      }
      tx.oncomplete = () => resolve(out && "result" in out ? out.result : out);
      tx.onerror = () => reject(tx.error || new Error("Erreur transaction IndexedDB"));
    });
  }

  function makeId() {
    return "work_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
  }

  async function listWorks() {
    const all = await withStore("readonly", (store) => store.getAll());
    return (all || []).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
  }

  async function getWork(id) {
    if (!id) return null;
    return withStore("readonly", (store) => store.get(id));
  }

  async function saveWork(work, opts = {}) {
    const now = Date.now();
    const record = {
      id: work.id || makeId(),
      title: (work.title || "Sans titre").trim() || "Sans titre",
      mediaType: work.mediaType || "image",
      mediaName: work.mediaName || "",
      mediaBlob: work.mediaBlob || null,
      mediaSamplePath: work.mediaSamplePath || null,
      thumbnailDataUrl: work.thumbnailDataUrl || "",
      settings: work.settings ? JSON.parse(JSON.stringify(work.settings)) : {},
      origin: work.origin || null,
      createdAt: work.createdAt || now,
      updatedAt: opts.keepTimestamps && work.updatedAt ? work.updatedAt : now,
    };
    await withStore("readwrite", (store) => store.put(record));
    return record;
  }

  async function renameWork(id, newTitle) {
    const existing = await getWork(id);
    if (!existing) return null;
    existing.title = (newTitle || "").trim() || existing.title;
    existing.updatedAt = Date.now();
    await withStore("readwrite", (store) => store.put(existing));
    return existing;
  }

  async function deleteWork(id) {
    await withStore("readwrite", (store) => store.delete(id));
  }

  // ---- LocalStorage persistence for current studio state ----
  function savePersistedSession(payload) {
    try {
      localStorage.setItem(LS_STATE_KEY, JSON.stringify({
        version: 3,
        savedAt: Date.now(),
        state: payload.state,
        activeWorkId: payload.activeWorkId || null,
        activeWorkTitle: payload.activeWorkTitle || null,
        lastSource: payload.lastSource || null,
      }));
    } catch (err) {
      console.warn("Impossible de persister les réglages :", err);
    }
  }

  function loadPersistedSession() {
    try {
      const raw = localStorage.getItem(LS_STATE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== "object" || !parsed.state) return null;
      return parsed;
    } catch (err) {
      return null;
    }
  }

  function clearPersistedSession() {
    try {
      localStorage.removeItem(LS_STATE_KEY);
    } catch (_) {}
  }

  window.WorksStore = {
    listWorks,
    getWork,
    saveWork,
    renameWork,
    deleteWork,
    savePersistedSession,
    loadPersistedSession,
    clearPersistedSession,
  };
})();
