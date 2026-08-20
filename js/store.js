/**
 * Client-side store for PUBG Scout (no MySQL).
 * - Meta (blacklist / friends / games): localStorage
 * - Evidence blobs (screenshots/video): IndexedDB
 * - Backup: JSON export/import
 */
window.ScoutStore = (() => {
  const META_KEY = "pubg_scout_meta_v1";
  const DB_NAME = "pubg_scout_files_v1";
  const DB_STORE = "files";
  const MAX_FILE_BYTES = 8 * 1024 * 1024; // 8 MB per file (browser quota)

  function uid(prefix = "id") {
    return `${prefix}_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 8)}`;
  }

  function defaultMeta() {
    return {
      version: 1,
      activeGame: "PUBG",
      games: ["PUBG"],
      blacklist: [],
      friends: [],
      updatedAt: Date.now(),
    };
  }

  function loadMeta() {
    try {
      const raw = localStorage.getItem(META_KEY);
      if (!raw) return defaultMeta();
      const data = JSON.parse(raw);
      if (!data || !Array.isArray(data.blacklist)) return defaultMeta();
      if (!data.games?.includes("PUBG")) data.games = ["PUBG", ...(data.games || [])];
      if (!data.activeGame) data.activeGame = "PUBG";
      return data;
    } catch {
      return defaultMeta();
    }
  }

  function saveMeta(meta) {
    meta.updatedAt = Date.now();
    localStorage.setItem(META_KEY, JSON.stringify(meta));
    return meta;
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) {
          db.createObjectStore(DB_STORE, { keyPath: "id" });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function putFiles(entryId, files) {
    if (!files?.length) return [];
    const db = await openDb();
    const saved = [];
    for (const file of files) {
      if (file.size > MAX_FILE_BYTES) {
        throw new Error(`FILE_TOO_BIG:${file.name}`);
      }
      const id = uid("file");
      const buf = await file.arrayBuffer();
      const rec = {
        id,
        entryId,
        name: file.name,
        type: file.type || "application/octet-stream",
        size: file.size,
        kind: file.type.startsWith("video/") ? "video" : file.type.startsWith("audio/") ? "audio" : "image",
        blob: new Blob([buf], { type: file.type || "application/octet-stream" }),
        createdAt: Date.now(),
      };
      await new Promise((resolve, reject) => {
        const tx = db.transaction(DB_STORE, "readwrite");
        tx.objectStore(DB_STORE).put(rec);
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error);
      });
      saved.push({ id, name: rec.name, type: rec.type, size: rec.size, kind: rec.kind });
    }
    db.close();
    return saved;
  }

  async function listFiles(entryId) {
    const db = await openDb();
    const rows = await new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readonly");
      const req = tx.objectStore(DB_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    db.close();
    return rows
      .filter((r) => r.entryId === entryId)
      .map((r) => ({
        id: r.id,
        name: r.name,
        type: r.type,
        size: r.size,
        kind: r.kind,
        url: URL.createObjectURL(r.blob),
      }));
  }

  async function deleteFilesForEntry(entryId) {
    const db = await openDb();
    const rows = await new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readonly");
      const req = tx.objectStore(DB_STORE).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction(DB_STORE, "readwrite");
      const store = tx.objectStore(DB_STORE);
      rows.filter((r) => r.entryId === entryId).forEach((r) => store.delete(r.id));
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
    db.close();
  }

  function exportJson(meta) {
    return JSON.stringify(
      {
        app: "pubg-scout",
        exportedAt: new Date().toISOString(),
        note: "Evidence blobs are NOT included — re-attach photos after import if needed.",
        meta,
      },
      null,
      2
    );
  }

  function importJson(text) {
    const parsed = JSON.parse(text);
    const meta = parsed.meta || parsed;
    if (!Array.isArray(meta.blacklist) || !Array.isArray(meta.friends)) {
      throw new Error("INVALID_BACKUP");
    }
    if (!meta.games) meta.games = ["PUBG"];
    if (!meta.activeGame) meta.activeGame = "PUBG";
    return saveMeta(meta);
  }

  return {
    META_KEY,
    MAX_FILE_BYTES,
    uid,
    loadMeta,
    saveMeta,
    putFiles,
    listFiles,
    deleteFilesForEntry,
    exportJson,
    importJson,
  };
})();
