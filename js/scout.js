(() => {
  const META_KEY = "pubg_scout_meta_v1";
  const WEBHOOK_URL_KEY = "pubg_scout_discord_webhook";
  const WEBHOOK_ON_KEY = "pubg_scout_discord_on";
  const AUTO_DL_ON_KEY = "pubg_scout_auto_dl_on";
  const AUTO_DL_AT_KEY = "pubg_scout_auto_dl_at";
  const AUTO_DL_HASH_KEY = "pubg_scout_auto_dl_hash";
  const AUTO_FOLDER_ON_KEY = "pubg_scout_auto_folder_on";
  const AUTO_BACKUP_AT_KEY = "pubg_scout_auto_backup_at";
  const DB_NAME = "pubg_scout_files_v1";
  const DB_STORE = "files";
  const SNAP_STORE = "snapshots";
  const HANDLE_STORE = "handles";
  const DIR_HANDLE_ID = "auto_backup_dir";
  const MAX_FILE_BYTES = 8 * 1024 * 1024;
  const AUTO_DL_MS = 24 * 60 * 60 * 1000;
  const SNAP_HISTORY = 5;
  const DEFAULT_TAGS = ["Hileci", "Makro'cu Piç Herif", "Toxic", "Genel", "Orospu Evladı"];
  const TAG_ICONS = {};
  const TAG_SHORT = {
    "Orospu Evladı": "Orrrr Evladı olsun",
    "Makro'cu Piç Herif": "Makro",
  };

  /** Serbest yazım → resmi etiket */
  const TAG_ALIASES = {
    hile: "Hileci",
    hileci: "Hileci",
    hilecı: "Hileci",
    cheat: "Hileci",
    cheater: "Hileci",
    makro: "Makro'cu Piç Herif",
    makrocu: "Makro'cu Piç Herif",
    "makro'cu": "Makro'cu Piç Herif",
    macro: "Makro'cu Piç Herif",
    toxic: "Toxic",
    toksik: "Toxic",
    genel: "Genel",
    oe: "Orospu Evladı",
    orrrr: "Orospu Evladı",
    oç: "Orospu Evladı",
    oc: "Orospu Evladı",
    pezevek: "Orospu Evladı",
    pezeveng: "Orospu Evladı",
    pezevenk: "Orospu Evladı",
  };

  /** priority: yüksek sayı = üstte / daha kritik */
  const TAG_META = {
    Hileci: { cls: "tag-hileci", priority: 100, color: 0xed4245 },
    "Makro'cu Piç Herif": { cls: "tag-makro", priority: 95, color: 0xfbbf24 },
    "Orospu Evladı": { cls: "tag-oe", priority: 80, color: 0x8e44ad },
    Toxic: { cls: "tag-toxic", priority: 60, color: 0xe67e22 },
    Genel: { cls: "tag-genel", priority: 10, color: 0x4b5563 },
  };

  function nickKey(nick) {
    return String(nick || "")
      .trim()
      .toLowerCase();
  }

  /** Eski sürümlerde gömülü gelen demo kayıtlarını kaldır — liste kullanıcıya ait kalır. */
  function stripEmbeddedBlacklist(meta) {
    meta = normalizeMeta(meta);
    const before = meta.blacklist.length;
    meta.blacklist = meta.blacklist.filter(function (r) {
      if (r.seeded) return false;
      if (r.id && String(r.id).indexOf("seed") === 0) return false;
      return true;
    });
    return { meta: meta, removed: before - meta.blacklist.length };
  }

  function tagMeta(name) {
    return TAG_META[name] || { cls: "tag-custom", priority: 20, color: 0x1f6b4a };
  }

  function tagClass(name) {
    return tagMeta(name).cls;
  }

  function rowPriority(row) {
    const tags = String(row.etiket || "")
      .split(",")
      .map(function (t) {
        return t.trim();
      })
      .filter(Boolean);
    if (!tags.length) return 0;
    let max = 0;
    tags.forEach(function (t) {
      const p = tagMeta(t).priority;
      if (p > max) max = p;
    });
    return max;
  }

  function getWebhookUrl() {
    return (localStorage.getItem(WEBHOOK_URL_KEY) || "").trim();
  }

  function setWebhookUrl(url) {
    url = String(url || "").trim();
    if (url) localStorage.setItem(WEBHOOK_URL_KEY, url);
    else localStorage.removeItem(WEBHOOK_URL_KEY);
  }

  function isWebhookOn() {
    return localStorage.getItem(WEBHOOK_ON_KEY) === "1";
  }

  function setWebhookOn(on) {
    localStorage.setItem(WEBHOOK_ON_KEY, on ? "1" : "0");
  }

  function isValidWebhook(url) {
    return /^https:\/\/(discord\.com|discordapp\.com)\/api\/webhooks\/\d+\/.+/i.test(url);
  }

  async function postDiscordWebhook(payload) {
    const url = getWebhookUrl();
    if (!url) throw new Error("NO_WEBHOOK");
    if (!isValidWebhook(url)) throw new Error("BAD_WEBHOOK");
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    if (!res.ok && res.status !== 204) {
      throw new Error("HTTP_" + res.status);
    }
  }

  function blacklistDiscordPayload(row, game) {
    const tags = String(row.etiket || "")
      .split(",")
      .map(function (t) {
        return t.trim();
      })
      .filter(Boolean);
    const top = tags[0] || "Genel";
    const color = tagMeta(top).color;
    const links = (row.links || [])
      .map(function (l) {
        return l.url || l;
      })
      .filter(Boolean);
    const fields = [
      { name: "Nick", value: "`" + (row.nick || "?") + "`", inline: true },
      { name: "Klan", value: row.klan || "—", inline: true },
      { name: "Oyun", value: game || "PUBG", inline: true },
      { name: "Etiketler", value: tags.length ? tags.join(", ") : "—", inline: false },
    ];
    if (row.hareket) fields.push({ name: "Olay", value: String(row.hareket).slice(0, 900), inline: false });
    if (links.length) fields.push({ name: "Kanıt linkleri", value: links.slice(0, 5).join("\n").slice(0, 900), inline: false });
    return {
      username: "PUBG Scout",
      embeds: [
        {
          title: "Kara liste — yeni kayıt",
          color: color,
          fields: fields,
          timestamp: new Date().toISOString(),
          footer: { text: "Scout · öncelik " + rowPriority(row) },
        },
      ],
    };
  }

  function uid(prefix) {
    return (prefix || "id") + "_" + Date.now().toString(36) + "_" + Math.random().toString(36).slice(2, 8);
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

  function normalizeMeta(data) {
    const meta = data && typeof data === "object" ? data : defaultMeta();
    if (!Array.isArray(meta.blacklist)) meta.blacklist = [];
    if (!Array.isArray(meta.friends)) meta.friends = [];
    if (!Array.isArray(meta.games) || !meta.games.length) meta.games = ["PUBG"];
    if (meta.games.indexOf("PUBG") === -1) meta.games.unshift("PUBG");
    if (!meta.activeGame) meta.activeGame = "PUBG";
    return meta;
  }

  function loadMeta() {
    try {
      const raw = localStorage.getItem(META_KEY);
      if (!raw) return defaultMeta();
      return normalizeMeta(JSON.parse(raw));
    } catch (e) {
      return defaultMeta();
    }
  }

  function saveMeta(meta) {
    meta = normalizeMeta(meta);
    meta.updatedAt = Date.now();
    localStorage.setItem(META_KEY, JSON.stringify(meta));
    return meta;
  }

  function openDb() {
    return new Promise(function (resolve, reject) {
      if (!window.indexedDB) {
        reject(new Error("NO_IDB"));
        return;
      }
      const req = indexedDB.open(DB_NAME, 2);
      req.onupgradeneeded = function () {
        const db = req.result;
        if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE, { keyPath: "id" });
        if (!db.objectStoreNames.contains(SNAP_STORE)) db.createObjectStore(SNAP_STORE, { keyPath: "id" });
        if (!db.objectStoreNames.contains(HANDLE_STORE)) db.createObjectStore(HANDLE_STORE, { keyPath: "id" });
      };
      req.onsuccess = function () {
        resolve(req.result);
      };
      req.onerror = function () {
        reject(req.error);
      };
    });
  }

  function idbPut(store, value) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        const tx = db.transaction(store, "readwrite");
        tx.objectStore(store).put(value);
        tx.oncomplete = function () {
          db.close();
          resolve();
        };
        tx.onerror = function () {
          db.close();
          reject(tx.error);
        };
      });
    });
  }

  function idbGet(store, id) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        const tx = db.transaction(store, "readonly");
        const req = tx.objectStore(store).get(id);
        req.onsuccess = function () {
          resolve(req.result || null);
        };
        req.onerror = function () {
          reject(req.error);
        };
        tx.oncomplete = function () {
          db.close();
        };
      });
    });
  }

  function idbGetAll(store) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        const tx = db.transaction(store, "readonly");
        const req = tx.objectStore(store).getAll();
        req.onsuccess = function () {
          resolve(req.result || []);
        };
        req.onerror = function () {
          reject(req.error);
        };
        tx.oncomplete = function () {
          db.close();
        };
      });
    });
  }

  function idbDelete(store, id) {
    return openDb().then(function (db) {
      return new Promise(function (resolve, reject) {
        const tx = db.transaction(store, "readwrite");
        tx.objectStore(store).delete(id);
        tx.oncomplete = function () {
          db.close();
          resolve();
        };
        tx.onerror = function () {
          db.close();
          reject(tx.error);
        };
      });
    });
  }

  function simpleHash(str) {
    let h = 0;
    for (let i = 0; i < str.length; i++) h = ((h << 5) - h + str.charCodeAt(i)) | 0;
    return String(h);
  }

  function isAutoDlOn() {
    const v = localStorage.getItem(AUTO_DL_ON_KEY);
    return v === null || v === "1";
  }

  function setAutoDlOn(on) {
    localStorage.setItem(AUTO_DL_ON_KEY, on ? "1" : "0");
  }

  function isAutoFolderOn() {
    return localStorage.getItem(AUTO_FOLDER_ON_KEY) === "1";
  }

  function setAutoFolderOn(on) {
    localStorage.setItem(AUTO_FOLDER_ON_KEY, on ? "1" : "0");
  }

  function supportsDirPicker() {
    return typeof window.showDirectoryPicker === "function";
  }

  async function saveIdbSnapshot(meta) {
    const json = exportJson(meta);
    const at = Date.now();
    await idbPut(SNAP_STORE, {
      id: "latest",
      at: at,
      json: json,
      bl: meta.blacklist.length,
      fr: meta.friends.length,
    });
    const histId = "h_" + at;
    await idbPut(SNAP_STORE, {
      id: histId,
      at: at,
      json: json,
      bl: meta.blacklist.length,
      fr: meta.friends.length,
    });
    const all = await idbGetAll(SNAP_STORE);
    const hist = all
      .filter(function (r) {
        return r.id !== "latest";
      })
      .sort(function (a, b) {
        return (b.at || 0) - (a.at || 0);
      });
    for (let i = SNAP_HISTORY; i < hist.length; i++) {
      await idbDelete(SNAP_STORE, hist[i].id);
    }
    localStorage.setItem(AUTO_BACKUP_AT_KEY, String(at));
    return at;
  }

  async function getDirHandle() {
    try {
      const row = await idbGet(HANDLE_STORE, DIR_HANDLE_ID);
      return row && row.handle ? row.handle : null;
    } catch (e) {
      return null;
    }
  }

  async function setDirHandle(handle) {
    if (!handle) {
      await idbDelete(HANDLE_STORE, DIR_HANDLE_ID);
      return;
    }
    await idbPut(HANDLE_STORE, { id: DIR_HANDLE_ID, handle: handle });
  }

  async function ensureDirPermission(handle) {
    if (!handle) return false;
    let perm = "prompt";
    try {
      if (handle.queryPermission) perm = await handle.queryPermission({ mode: "readwrite" });
    } catch (e) {}
    if (perm === "granted") return true;
    try {
      if (handle.requestPermission) {
        perm = await handle.requestPermission({ mode: "readwrite" });
        return perm === "granted";
      }
    } catch (e) {}
    return false;
  }

  async function writeFolderBackup(meta) {
    if (!isAutoFolderOn() || !supportsDirPicker()) return false;
    const handle = await getDirHandle();
    if (!handle) return false;
    const ok = await ensureDirPermission(handle);
    if (!ok) return false;
    const jsonName = "pubg_scout_auto.json";
    const sqlName = "pubg_scout_auto.sql";
    const jsonFh = await handle.getFileHandle(jsonName, { create: true });
    const jsonW = await jsonFh.createWritable();
    await jsonW.write(exportJson(meta));
    await jsonW.close();
    const sqlFh = await handle.getFileHandle(sqlName, { create: true });
    const sqlW = await sqlFh.createWritable();
    await sqlW.write(buildMysqlSql(meta));
    await sqlW.close();
    localStorage.setItem(AUTO_BACKUP_AT_KEY, String(Date.now()));
    return true;
  }

  function maybeAutoDownload(meta, force) {
    if (!isAutoDlOn() && !force) return false;
    const json = exportJson(meta);
    const hash = simpleHash(json);
    const lastAt = parseInt(localStorage.getItem(AUTO_DL_AT_KEY) || "0", 10);
    const lastHash = localStorage.getItem(AUTO_DL_HASH_KEY) || "";
    const due = force || Date.now() - lastAt >= AUTO_DL_MS;
    if (!due || hash === lastHash) return false;
    const stamp = new Date().toISOString().slice(0, 10);
    downloadText("pubg_scout_auto_" + stamp + ".json", json, "application/json");
    localStorage.setItem(AUTO_DL_AT_KEY, String(Date.now()));
    localStorage.setItem(AUTO_DL_HASH_KEY, hash);
    localStorage.setItem(AUTO_BACKUP_AT_KEY, String(Date.now()));
    return true;
  }

  async function runAutoBackup(meta, opts) {
    opts = opts || {};
    meta = normalizeMeta(meta);
    try {
      await saveIdbSnapshot(meta);
    } catch (e) {}
    try {
      await writeFolderBackup(meta);
    } catch (e) {}
    if (opts.download !== false) {
      try {
        maybeAutoDownload(meta, !!opts.forceDownload);
      } catch (e) {}
    }
  }

  async function loadLatestSnapshot() {
    try {
      return await idbGet(SNAP_STORE, "latest");
    } catch (e) {
      return null;
    }
  }

  function formatBackupAt(ts) {
    if (!ts) return "henüz yok";
    try {
      return new Date(ts).toLocaleString("tr-TR");
    } catch (e) {
      return String(ts);
    }
  }

  async function putFiles(entryId, files) {
    if (!files || !files.length) return [];
    const db = await openDb();
    const saved = [];
    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (file.size > MAX_FILE_BYTES) throw new Error("FILE_TOO_BIG:" + file.name);
      const id = uid("file");
      const buf = await file.arrayBuffer();
      const kind = file.type.indexOf("video/") === 0 ? "video" : file.type.indexOf("audio/") === 0 ? "audio" : "image";
      const rec = {
        id: id,
        entryId: entryId,
        name: file.name,
        type: file.type || "application/octet-stream",
        size: file.size,
        kind: kind,
        blob: new Blob([buf], { type: file.type || "application/octet-stream" }),
        createdAt: Date.now(),
      };
      await new Promise(function (resolve, reject) {
        const tx = db.transaction(DB_STORE, "readwrite");
        tx.objectStore(DB_STORE).put(rec);
        tx.oncomplete = function () {
          resolve();
        };
        tx.onerror = function () {
          reject(tx.error);
        };
      });
      saved.push({ id: id, name: rec.name, type: rec.type, size: rec.size, kind: rec.kind });
    }
    db.close();
    return saved;
  }

  async function listFiles(entryId) {
    const db = await openDb();
    const rows = await new Promise(function (resolve, reject) {
      const tx = db.transaction(DB_STORE, "readonly");
      const req = tx.objectStore(DB_STORE).getAll();
      req.onsuccess = function () {
        resolve(req.result || []);
      };
      req.onerror = function () {
        reject(req.error);
      };
    });
    db.close();
    return rows
      .filter(function (r) {
        return r.entryId === entryId;
      })
      .map(function (r) {
        return {
          id: r.id,
          name: r.name,
          type: r.type,
          size: r.size,
          kind: r.kind,
          url: URL.createObjectURL(r.blob),
        };
      });
  }

  async function deleteFilesForEntry(entryId) {
    const db = await openDb();
    const rows = await new Promise(function (resolve, reject) {
      const tx = db.transaction(DB_STORE, "readonly");
      const req = tx.objectStore(DB_STORE).getAll();
      req.onsuccess = function () {
        resolve(req.result || []);
      };
      req.onerror = function () {
        reject(req.error);
      };
    });
    await new Promise(function (resolve, reject) {
      const tx = db.transaction(DB_STORE, "readwrite");
      const store = tx.objectStore(DB_STORE);
      rows.forEach(function (r) {
        if (r.entryId === entryId) store.delete(r.id);
      });
      tx.oncomplete = function () {
        resolve();
      };
      tx.onerror = function () {
        reject(tx.error);
      };
    });
    db.close();
  }

  function sqlEscape(v) {
    if (v == null) return "NULL";
    return "'" + String(v).replace(/\\/g, "\\\\").replace(/'/g, "''").replace(/\r/g, "\\r").replace(/\n/g, "\\n") + "'";
  }

  function sqlInt(v) {
    const n = parseInt(v, 10);
    return Number.isFinite(n) ? String(n) : "NULL";
  }

  /** Legacy şemaya uyumlu MySQL dump (phpMyAdmin / mysql CLI) */
  function buildMysqlSql(meta) {
    meta = normalizeMeta(meta);
    const lines = [];
    lines.push("-- PUBG Scout → MySQL aktarım");
    lines.push("-- Oluşturma: " + new Date().toISOString());
    lines.push("-- Kullanım: phpMyAdmin → SQL sekmesi → yapıştır → Git");
    lines.push("-- veya: mysql -u USER -p DB_ADI < bu_dosya.sql");
    lines.push("SET NAMES utf8mb4;");
    lines.push("SET FOREIGN_KEY_CHECKS=0;");
    lines.push("");
    lines.push("CREATE TABLE IF NOT EXISTS `blacklist` (");
    lines.push("  `id` INT AUTO_INCREMENT PRIMARY KEY,");
    lines.push("  `oyun` VARCHAR(100) NOT NULL,");
    lines.push("  `nick` VARCHAR(255) NOT NULL,");
    lines.push("  `klan` VARCHAR(255) DEFAULT NULL,");
    lines.push("  `hareket` TEXT,");
    lines.push("  `etiket` VARCHAR(255) DEFAULT NULL,");
    lines.push("  `folder` TEXT,");
    lines.push("  `created_at` BIGINT DEFAULT NULL");
    lines.push(") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");
    lines.push("");
    lines.push("CREATE TABLE IF NOT EXISTS `friends` (");
    lines.push("  `id` INT AUTO_INCREMENT PRIMARY KEY,");
    lines.push("  `oyun` VARCHAR(100) NOT NULL,");
    lines.push("  `nick` VARCHAR(255) NOT NULL,");
    lines.push("  `durum` VARCHAR(100) DEFAULT NULL,");
    lines.push("  `isim` VARCHAR(255) DEFAULT NULL,");
    lines.push("  `meslek` VARCHAR(255) DEFAULT NULL,");
    lines.push("  `yas` INT DEFAULT NULL,");
    lines.push("  `konum` VARCHAR(255) DEFAULT NULL,");
    lines.push("  `puan` INT DEFAULT 0,");
    lines.push("  `created_at` BIGINT DEFAULT NULL");
    lines.push(") ENGINE=InnoDB DEFAULT CHARSET=utf8mb4;");
    lines.push("");
    lines.push("-- İsteğe bağlı: mevcut veriyi silip yeniden yükle");
    lines.push("-- TRUNCATE TABLE `blacklist`;");
    lines.push("-- TRUNCATE TABLE `friends`;");
    lines.push("");

    meta.blacklist.forEach(function (row) {
      const links = (row.links || [])
        .map(function (l) {
          return typeof l === "string" ? l : l.url || "";
        })
        .filter(Boolean)
        .join("\n");
      lines.push(
        "INSERT INTO `blacklist` (`oyun`,`nick`,`klan`,`hareket`,`etiket`,`folder`,`created_at`) VALUES (" +
          [
            sqlEscape(row.oyun || "PUBG"),
            sqlEscape(row.nick || ""),
            sqlEscape(row.klan || null),
            sqlEscape(row.hareket || null),
            sqlEscape(row.etiket || null),
            sqlEscape(links || null),
            sqlInt(row.createdAt || null),
          ].join(",") +
          ");"
      );
    });

    if (meta.blacklist.length) lines.push("");

    meta.friends.forEach(function (row) {
      lines.push(
        "INSERT INTO `friends` (`oyun`,`nick`,`durum`,`isim`,`meslek`,`yas`,`konum`,`puan`,`created_at`) VALUES (" +
          [
            sqlEscape(row.oyun || "PUBG"),
            sqlEscape(row.nick || ""),
            sqlEscape(row.durum || null),
            sqlEscape(row.isim || null),
            sqlEscape(row.meslek || null),
            sqlInt(row.yas),
            sqlEscape(row.konum || null),
            sqlInt(row.puan != null ? row.puan : 0),
            sqlInt(row.createdAt || null),
          ].join(",") +
          ");"
      );
    });

    lines.push("");
    lines.push("SET FOREIGN_KEY_CHECKS=1;");
    lines.push(
      "-- Özet: blacklist=" +
        meta.blacklist.length +
        ", friends=" +
        meta.friends.length
    );
    return lines.join("\n");
  }

  function exportJson(meta) {
    meta = normalizeMeta(meta);
    return JSON.stringify(
      {
        app: "pubg-scout",
        exportedAt: new Date().toISOString(),
        note: "Evidence blobs are NOT included. mysqlSql → phpMyAdmin SQL sekmesine yapıştır.",
        meta: meta,
        mysqlSql: buildMysqlSql(meta),
      },
      null,
      2
    );
  }

  function downloadText(filename, text, mime) {
    const blob = new Blob([text], { type: mime || "text/plain;charset=utf-8" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    URL.revokeObjectURL(a.href);
  }

  function importJson(text) {
    const parsed = JSON.parse(text);
    return saveMeta(normalizeMeta(parsed.meta || parsed));
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function boot() {
    let meta = loadMeta();
    let tab = "bl";
    let search = "";
    let clanFilter = "";
    let enabledTags = {};
    DEFAULT_TAGS.forEach(function (t) {
      enabledTags[t] = true;
    });
    let toastTimer = null;

    const $ = function (id) {
      return document.getElementById(id);
    };

    let autoBackupTimer = null;

    function toast(msg) {
      const el = $("toast");
      if (!el) return;
      el.textContent = msg;
      el.classList.add("show");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(function () {
        el.classList.remove("show");
      }, 2400);
    }

    function scheduleAutoBackup(opts) {
      clearTimeout(autoBackupTimer);
      autoBackupTimer = setTimeout(function () {
        runAutoBackup(meta, opts || { download: true }).then(function () {
          renderAutoBackupUi();
        });
      }, 600);
    }

    function persist() {
      meta = saveMeta(meta);
      scheduleAutoBackup();
    }

    function allTags() {
      const set = {};
      DEFAULT_TAGS.forEach(function (t) {
        set[t] = true;
      });
      meta.blacklist.forEach(function (row) {
        String(row.etiket || "")
          .split(",")
          .forEach(function (t) {
            t = t.trim();
            if (t) set[t] = true;
          });
      });
      return Object.keys(set);
    }

    function activeBlacklist() {
      return meta.blacklist.filter(function (r) {
        return r.oyun === meta.activeGame;
      });
    }

    function activeFriends() {
      return meta.friends.filter(function (r) {
        return r.oyun === meta.activeGame;
      });
    }

    function setTab(next) {
      tab = next || "bl";
      document.querySelectorAll("[data-tab]").forEach(function (btn) {
        btn.classList.toggle("active", btn.getAttribute("data-tab") === tab);
      });
      document.querySelectorAll(".panel").forEach(function (panel) {
        const on = panel.id === "panel-" + tab;
        panel.classList.toggle("active", on);
        panel.hidden = !on;
      });
    }

    function renderGames() {
      const box = $("gameList");
      if (!box) return;
      const map = {};
      ["PUBG"].concat(meta.games || []).forEach(function (g) {
        if (g) map[g] = true;
      });
      meta.games = Object.keys(map);
      box.innerHTML = meta.games
        .map(function (g) {
          const active = g === meta.activeGame ? " active" : "";
          return (
            '<button type="button" class="game-link' +
            active +
            '" data-game="' +
            escapeHtml(g) +
            '">' +
            escapeHtml(g) +
            "</button>"
          );
        })
        .join("");
    }

    function renderTagFilters() {
      const box = $("tagFilterList");
      if (!box) return;
      const tags = allTags();
      tags.forEach(function (t) {
        if (enabledTags[t] == null) enabledTags[t] = true;
      });
      box.innerHTML = tags
        .map(function (t) {
          return (
            '<label class="tag-filter-item ' +
            tagClass(t) +
            '"><input type="checkbox" class="tag-check" value="' +
            escapeHtml(t) +
            '"' +
            (enabledTags[t] ? " checked" : "") +
            " /><span>" +
            escapeHtml(TAG_SHORT[t] || t) +
            "</span></label>"
          );
        })
        .join("");
    }

    function renderBlTagBox() {
      const box = $("blTagBox");
      if (!box) return;
      box.innerHTML = allTags()
        .map(function (t) {
          return (
            '<label class="tag-option ' +
            tagClass(t) +
            '"><input type="checkbox" name="etiketler" value="' +
            escapeHtml(t) +
            '" /><span>' +
            escapeHtml(t) +
            "</span></label>"
          );
        })
        .join("");
    }

    function renderClanFilter() {
      const sel = $("clanFilter");
      if (!sel) return;
      const set = {};
      let none = 0;
      activeBlacklist().forEach(function (r) {
        const c = String(r.klan || "").trim();
        if (!c) none++;
        else set[c] = true;
      });
      const clans = Object.keys(set).sort(function (a, b) {
        return a.localeCompare(b, "tr");
      });
      const prev = clanFilter;
      let html = '<option value="">Tüm klanlar</option>';
      if (none) html += '<option value="__none__">Klansız (' + none + ")</option>";
      clans.forEach(function (c) {
        const count = activeBlacklist().filter(function (r) {
          return String(r.klan || "").trim() === c;
        }).length;
        html +=
          '<option value="' +
          escapeHtml(c) +
          '">' +
          escapeHtml(c) +
          " (" +
          count +
          ")</option>";
      });
      sel.innerHTML = html;
      if (prev === "__none__" || set[prev] || prev === "") sel.value = prev;
      else {
        clanFilter = "";
        sel.value = "";
      }
    }

    function matchesFilters(row) {
      const q = (search || "").trim().toLowerCase();
      if (q) {
        if (tab === "fr") {
          const hay = ((row.nick || "") + " " + (row.isim || "") + " " + (row.meslek || "") + " " + (row.konum || "")).toLowerCase();
          if (hay.indexOf(q) === -1) return false;
        } else {
          if (String(row.nick || "").toLowerCase().indexOf(q) === -1) return false;
        }
      }
      if (tab === "bl" && clanFilter) {
        const c = String(row.klan || "").trim();
        if (clanFilter === "__none__") {
          if (c) return false;
        } else if (c.toLowerCase() !== clanFilter.toLowerCase()) {
          return false;
        }
      }
      if (tab !== "bl") return true;
      const tags = String(row.etiket || "")
        .split(",")
        .map(function (t) {
          return t.trim();
        })
        .filter(Boolean);
      if (!tags.length) return !!enabledTags.Genel;
      return tags.some(function (t) {
        return !!enabledTags[t];
      });
    }

    function renderBlacklist() {
      const body = $("blTableBody");
      if (!body) return;
      const rows = activeBlacklist()
        .filter(matchesFilters)
        .sort(function (a, b) {
          const pd = rowPriority(b) - rowPriority(a);
          if (pd) return pd;
          return (b.createdAt || 0) - (a.createdAt || 0);
        });
      if ($("blCountHint")) $("blCountHint").textContent = String(rows.length);
      body.innerHTML = rows.length
        ? rows
            .map(function (row) {
              const tags = String(row.etiket || "")
                .split(",")
                .map(function (t) {
                  return t.trim();
                })
                .filter(Boolean)
                .map(function (t) {
                  const short = TAG_SHORT[t] || t;
                  return '<span class="badge ' + tagClass(t) + '">' + escapeHtml(short) + "</span>";
                })
                .join("");
              const linkN = Array.isArray(row.links) ? row.links.length : 0;
              const linkBadge = linkN
                ? '<span class="badge muted">' + linkN + " link</span>"
                : "";
              const prio = rowPriority(row);
              const rowCls = prio >= 100 ? "scout-row-prio-high" : prio >= 60 ? "scout-row-prio-mid" : "";
              return (
                '<tr class="' +
                rowCls +
                '"><td><div class="cell-nick"><button type="button" class="nick-bl" data-view="' +
                escapeHtml(row.id) +
                '">' +
                escapeHtml(row.nick) +
                "</button></div></td><td class=\"cell-klan\">" +
                (row.klan
                  ? '<button type="button" class="clan-chip" data-clan-filter="' +
                    escapeHtml(row.klan) +
                    '" title="Bu klana filtrele">' +
                    escapeHtml(row.klan) +
                    "</button>"
                  : "—") +
                '</td><td><div class="cell-tags">' +
                (tags || '<span class="badge muted">—</span>') +
                linkBadge +
                '</div></td><td class="col-actions"><button type="button" class="icon-btn" data-del-bl="' +
                escapeHtml(row.id) +
                '" title="Sil" aria-label="Sil"><i class="fa-solid fa-trash"></i></button></td></tr>'
              );
            })
            .join("")
        : '<tr><td colspan="4" class="empty-cell">Kayıt yok</td></tr>';
    }

    function renderFriends() {
      const body = $("frTableBody");
      if (!body) return;
      const rows = activeFriends()
        .filter(matchesFilters)
        .sort(function (a, b) {
          return (b.puan || 0) - (a.puan || 0);
        });
      body.innerHTML = rows.length
        ? rows
            .map(function (row) {
              const isim =
                row.isim && row.isim !== "Belirtilmedi" ? escapeHtml(row.isim) : '<span class="muted-dash">—</span>';
              const meslek = row.meslek ? escapeHtml(row.meslek) : '<span class="muted-dash">—</span>';
              const yas = row.yas != null && row.yas !== "" ? escapeHtml(String(row.yas)) : '<span class="muted-dash">—</span>';
              const il = row.konum ? escapeHtml(row.konum) : '<span class="muted-dash">—</span>';
              return (
                '<tr><td><div class="cell-nick"><div class="nick-fr">' +
                escapeHtml(row.nick) +
                '</div><span class="cell-sub">' +
                escapeHtml(row.durum || "Normal") +
                '</span></div></td><td class="cell-meta">' +
                isim +
                '</td><td class="cell-meta">' +
                meslek +
                '</td><td class="cell-meta">' +
                yas +
                '</td><td class="cell-meta">' +
                il +
                '</td><td><div class="trust-wrap"><div class="trust-bar"><span style="width:' +
                (row.puan || 0) * 10 +
                '%"></span></div><span class="trust-num">' +
                (row.puan || 0) +
                '/10</span></div></td><td class="col-actions"><button type="button" class="icon-btn" data-del-fr="' +
                escapeHtml(row.id) +
                '" title="Sil" aria-label="Sil"><i class="fa-solid fa-trash"></i></button></td></tr>'
              );
            })
            .join("")
        : '<tr><td colspan="7" class="empty-cell">Dost yok</td></tr>';
    }

    function renderStats() {
      if ($("statBl")) $("statBl").textContent = String(activeBlacklist().length);
      if ($("statFr"))
        $("statFr").textContent = String(
          activeFriends().filter(function (f) {
            return f.durum === "Has Adamım";
          }).length
        );
    }

    function renderWebhookUi() {
      const input = $("discordWebhook");
      const on = $("discordWebhookOn");
      const status = $("discordWebhookStatus");
      if (input && document.activeElement !== input) input.value = getWebhookUrl();
      if (on) on.checked = isWebhookOn();
      if (status) {
        const ready = isWebhookOn() && getWebhookUrl();
        status.textContent = ready
          ? "Webhook açık — yeni kara liste Discord’a gider"
          : getWebhookUrl()
            ? "URL kayıtlı, gönderim kapalı"
            : "Webhook kapalı";
        status.className = "webhook-status " + (ready ? "on" : "off");
      }
    }

    function renderAutoBackupUi() {
      const dl = $("autoDlOn");
      const folderOn = $("autoFolderOn");
      const status = $("autoBackupStatus");
      const folderBtn = $("autoFolderPick");
      const folderClear = $("autoFolderClear");
      if (dl) dl.checked = isAutoDlOn();
      if (folderOn) folderOn.checked = isAutoFolderOn();
      if (folderBtn) folderBtn.style.display = supportsDirPicker() ? "" : "none";
      if (folderClear) folderClear.style.display = supportsDirPicker() ? "" : "";
      if (folderOn && folderOn.parentElement) {
        folderOn.parentElement.style.display = supportsDirPicker() ? "" : "none";
      }
      if (!status) return;
      const at = parseInt(localStorage.getItem(AUTO_BACKUP_AT_KEY) || "0", 10);
      const parts = [];
      parts.push("Son otomatik yedek: " + formatBackupAt(at || null));
      parts.push("IndexedDB anlık görüntü: açık");
      if (isAutoDlOn()) parts.push("Günlük indirme: açık");
      if (isAutoFolderOn() && supportsDirPicker()) parts.push("Klasör yazımı: açık");
      status.textContent = parts.join(" · ");
      status.className = "webhook-status " + (at ? "on" : "off");
    }

    function render() {
      if ($("scoutTitle")) $("scoutTitle").textContent = meta.activeGame || "Scout";
      renderGames();
      renderTagFilters();
      renderClanFilter();
      renderBlTagBox();
      renderBlacklist();
      renderFriends();
      renderStats();
      renderWebhookUi();
      renderAutoBackupUi();
      setTab(tab);
      if ($("clanFilter")) $("clanFilter").value = clanFilter;
      if ($("globalSearch") && document.activeElement !== $("globalSearch")) {
        $("globalSearch").value = search;
      }
    }

    function parseEvidenceUrls(text) {
      return String(text || "")
        .split(/[\n,]+/)
        .map(function (s) {
          return s.trim();
        })
        .filter(function (u) {
          return /^https?:\/\//i.test(u);
        })
        .map(function (url) {
          const lower = url.toLowerCase();
          let kind = "link";
          if (/\.(png|jpe?g|gif|webp|bmp)(\?|#|$)/i.test(lower) || /discordapp\.com\/attachments/i.test(lower)) {
            kind = "image";
          }
          if (/\.(mp4|webm|mov|mkv)(\?|#|$)/i.test(lower)) kind = "video";
          if (/drive\.google\.com|docs\.google\.com|dropbox\.com|mega\.nz|youtube\.com|youtu\.be|streamable\.com/i.test(lower)) {
            kind = "link";
          }
          return { url: url, kind: kind };
        });
    }

    function updateFileCounts() {
      const f = ($("fotoInput") && $("fotoInput").files && $("fotoInput").files.length) || 0;
      const v = ($("videoInput") && $("videoInput").files && $("videoInput").files.length) || 0;
      if ($("fotoCount")) $("fotoCount").textContent = f ? "(" + f + ")" : "";
      if ($("videoCount")) $("videoCount").textContent = v ? "(" + v + ")" : "";
    }

    async function addBlacklist(form) {
      const fd = new FormData(form);
      const nick = String(fd.get("nick") || "").trim();
      if (!nick) return toast("Nick gerekli");
      const tags = [];
      form.querySelectorAll('input[name="etiketler"]:checked').forEach(function (i) {
        tags.push(i.value);
      });
      const extra = String(fd.get("new_etiket") || "").trim();
      if (extra) tags.push(extra);
      const links = parseEvidenceUrls(fd.get("kanit_urls"));
      const id = uid("bl");
      const screenshots = $("fotoInput") ? Array.prototype.slice.call($("fotoInput").files || []) : [];
      const video = $("videoInput") ? Array.prototype.slice.call($("videoInput").files || []) : [];
      let filesMeta = [];
      try {
        if (screenshots.length || video.length) filesMeta = await putFiles(id, screenshots.concat(video));
      } catch (e) {
        if (String(e.message || "").indexOf("FILE_TOO_BIG") === 0) return toast("Dosya 8 MB üstü — URL kullan");
        if (String(e.message || "") === "NO_IDB") {
          if (!links.length) return toast("IndexedDB yok — kanıt için URL yapıştır");
        } else if (screenshots.length || video.length) {
          return toast("Dosya kaydı başarısız — URL ile dene");
        }
      }
      if (!links.length && !filesMeta.length) {
        // allowed: text-only report
      }
      meta.blacklist.unshift({
        id: id,
        oyun: meta.activeGame,
        nick: nick,
        klan: String(fd.get("klan") || "").trim(),
        hareket: String(fd.get("hareket") || "").trim(),
        etiket: tags.join(","),
        links: links,
        files: filesMeta,
        createdAt: Date.now(),
      });
      persist();
      const saved = meta.blacklist[0];
      form.reset();
      updateFileCounts();
      toast(links.length ? "Kayıt + " + links.length + " link eklendi" : "Kara listeye eklendi");
      render();
      if (isWebhookOn() && getWebhookUrl()) {
        postDiscordWebhook(blacklistDiscordPayload(saved, meta.activeGame))
          .then(function () {
            toast("Discord’a gönderildi");
          })
          .catch(function (err) {
            const code = err && err.message ? err.message : "";
            if (code === "BAD_WEBHOOK") toast("Discord URL geçersiz");
            else if (code.indexOf("HTTP_") === 0) toast("Discord hata: " + code);
            else toast("Discord gönderilemedi (CORS/ağ)");
          });
      }
    }

    function collectCheckedTags(form) {
      const tags = [];
      form.querySelectorAll('input[name="etiketler"]:checked').forEach(function (i) {
        tags.push(i.value);
      });
      return tags;
    }

    function blNickExists(nick) {
      const k = nickKey(nick);
      return activeBlacklist().some(function (r) {
        return nickKey(r.nick) === k;
      });
    }

    function frNickExists(nick) {
      const k = nickKey(nick);
      return activeFriends().some(function (r) {
        return nickKey(r.nick) === k;
      });
    }

    /** Normalize tag token aliases; merge "o ç" / "o c" */
    function resolveTagTokens(tokens) {
      const merged = [];
      for (let i = 0; i < tokens.length; i++) {
        const a = String(tokens[i] || "").trim();
        if (!a) continue;
        const b = String(tokens[i + 1] || "").trim().toLowerCase();
        const al = a.toLowerCase();
        if ((al === "o" || al === "ö") && (b === "ç" || b === "c")) {
          merged.push("oç");
          i++;
          continue;
        }
        merged.push(a);
      }
      const tags = [];
      const seen = {};
      merged.forEach(function (tok) {
        const key = tok.toLowerCase().replace(/['']/g, "'");
        let tag = TAG_ALIASES[key];
        if (!tag) {
          const hit = DEFAULT_TAGS.filter(function (t) {
            return t.toLowerCase() === key;
          })[0];
          tag = hit || tok;
        }
        if (!tag || seen[tag]) return;
        seen[tag] = true;
        tags.push(tag);
      });
      return tags;
    }

    function isTagOnlyLine(tokens) {
      if (!tokens.length) return false;
      return tokens.every(function (tok, i, arr) {
        const t = String(tok || "").trim().toLowerCase();
        if (!t) return true;
        if (TAG_ALIASES[t] || DEFAULT_TAGS.some(function (d) {
          return d.toLowerCase() === t;
        }))
          return true;
        const n = String(arr[i + 1] || "").trim().toLowerCase();
        if ((t === "o" || t === "ö") && (n === "ç" || n === "c")) return true;
        if ((t === "ç" || t === "c") && i > 0) {
          const p = String(arr[i - 1] || "").trim().toLowerCase();
          if (p === "o" || p === "ö") return true;
        }
        return false;
      });
    }

    function tokenizeLine(line) {
      return String(line || "")
        .trim()
        .split(/\s+/)
        .filter(Boolean);
    }

    function parseInlineBlLine(line) {
      const tokens = tokenizeLine(line);
      const klanIdx = tokens.findIndex(function (t) {
        return t.toLowerCase() === "klan";
      });
      if (klanIdx <= 0) return null;
      const nick = tokens.slice(0, klanIdx).join(" ").replace(/^[@#]+/, "").trim();
      if (!nick) return null;
      const after = tokens.slice(klanIdx + 1);
      const klan = after[0] || "";
      const tags = resolveTagTokens(after.slice(1));
      return {
        nick: nick,
        klan: klan,
        etiket: tags.join(","),
        hareket: "",
        isim: "",
        puan: null,
      };
    }

    function parsePipeBlLine(line) {
      const parts = line.split("|").map(function (p) {
        return p.trim();
      });
      const nick = (parts[0] || "").replace(/^[@#]+/, "").trim();
      if (!nick) return null;
      return {
        nick: nick,
        klan: parts[1] || "",
        etiket: parts[2] || "",
        hareket: parts[3] || "",
        isim: "",
        puan: null,
      };
    }

    /** Akıllı toplu parse — alt alta serbest yazım */
    function parseSmartBlacklist(text) {
      const raw = String(text || "");
      if (!raw.trim()) return [];
      const lines = raw.split(/\r?\n/);
      const out = [];
      let pending = [];

      function flushPending() {
        pending.forEach(function (p) {
          out.push({
            nick: p.nick,
            klan: p.klan || "",
            etiket: (p.tags || []).join(","),
            hareket: "",
            isim: "",
            puan: null,
          });
        });
        pending = [];
      }

      function applyKlan(name) {
        pending.forEach(function (p) {
          if (!p.klan) p.klan = name;
        });
      }

      function applyTags(tags) {
        pending.forEach(function (p) {
          const set = {};
          (p.tags || []).forEach(function (t) {
            set[t] = true;
          });
          tags.forEach(function (t) {
            set[t] = true;
          });
          p.tags = Object.keys(set);
        });
      }

      function addNick(nick) {
        nick = String(nick || "").replace(/^[@#]+/, "").trim();
        if (!nick) return;
        const k = nickKey(nick);
        if (pending.some(function (p) {
          return nickKey(p.nick) === k;
        }))
          return;
        if (out.some(function (p) {
          return nickKey(p.nick) === k;
        }))
          return;
        pending.push({ nick: nick, klan: "", tags: [] });
      }

      lines.forEach(function (rawLine) {
        const line = String(rawLine || "").trim();
        if (!line) {
          flushPending();
          return;
        }

        // nick | klan | etiket
        if (line.indexOf("|") !== -1) {
          flushPending();
          const row = parsePipeBlLine(line);
          if (row) out.push(row);
          return;
        }

        const tokens = tokenizeLine(line);
        const first = (tokens[0] || "").toLowerCase();

        // klan XYZ
        if (first === "klan" && tokens.length >= 2) {
          applyKlan(tokens.slice(1).join(" "));
          return;
        }

        // hepsi hile / hepsi hileci oç
        if (first === "hepsi" && tokens.length >= 2) {
          applyTags(resolveTagTokens(tokens.slice(1)));
          return;
        }

        // asd klan aa hileci oç
        if (tokens.some(function (t, i) {
          return i > 0 && t.toLowerCase() === "klan";
        })) {
          flushPending();
          const row = parseInlineBlLine(line);
          if (row) out.push(row);
          return;
        }

        // hileci pezevek / toxic oç
        if (isTagOnlyLine(tokens)) {
          applyTags(resolveTagTokens(tokens));
          return;
        }

        // virgüllü nickler
        if (/[,;]/.test(line)) {
          line.split(/[,;]+/).forEach(function (part) {
            addNick(part);
          });
          return;
        }

        addNick(line);
      });

      flushPending();

      const seen = {};
      return out.filter(function (p) {
        const k = nickKey(p.nick);
        if (!k || seen[k]) return false;
        seen[k] = true;
        return true;
      });
    }

    /** Parse bulk text → [{ nick, klan, etiket, hareket, isim, puan, yas, konum }] */
    function parseBulkPeople(text, kind) {
      if (kind === "bl") return parseSmartBlacklist(text);
      return parseSmartFriends(text);
    }

    const FR_META_KEYS = {
      isim: "isim",
      ad: "isim",
      adi: "isim",
      adı: "isim",
      name: "isim",
      meslek: "meslek",
      job: "meslek",
      occupation: "meslek",
      yas: "yas",
      yaş: "yas",
      age: "yas",
      il: "konum",
      bolge: "konum",
      bölge: "konum",
      sehir: "konum",
      şehir: "konum",
      konum: "konum",
      city: "konum",
      puan: "puan",
      guven: "puan",
      güven: "puan",
    };

    function parsePipeFriendLine(line) {
      const parts = line.split("|").map(function (p) {
        return p.trim();
      });
      const nick = (parts[0] || "").replace(/^[@#]+/, "").trim();
      if (!nick) return null;
      let isim = parts[1] || "";
      let yas = null;
      let konum = "";
      let meslek = "";
      let puan = null;
      // nick | isim | yas | il | meslek [| puan]
      if (parts[2] && /^\d{1,3}$/.test(parts[2])) yas = Number(parts[2]);
      else if (parts[2]) {
        if (!isim) isim = parts[2];
        else konum = parts[2];
      }
      if (parts[3]) {
        if (/^\d{1,3}$/.test(parts[3]) && yas == null) yas = Number(parts[3]);
        else konum = parts[3];
      }
      if (parts[4]) {
        if (/^\d{1,2}$/.test(parts[4]) && parts[4].length <= 2) puan = Number(parts[4]);
        else meslek = parts[4];
      }
      if (parts[5] && /^\d{1,2}$/.test(parts[5])) puan = Number(parts[5]);
      return {
        nick: nick,
        klan: "",
        etiket: "",
        hareket: "",
        isim: isim,
        meslek: meslek,
        puan: puan,
        yas: yas,
        konum: konum,
      };
    }

    function consumeFrMeta(tokens, startIdx) {
      const data = { isim: "", meslek: "", yas: null, konum: "", puan: null };
      let i = startIdx;
      while (i < tokens.length) {
        const key = FR_META_KEYS[tokens[i].toLowerCase()];
        if (!key || i + 1 >= tokens.length) break;
        const val = tokens[i + 1];
        if (key === "yas" || key === "puan") {
          const n = Number(val);
          if (!isNaN(n)) data[key] = n;
        } else {
          const bits = [val];
          let j = i + 2;
          while (j < tokens.length && !FR_META_KEYS[tokens[j].toLowerCase()]) {
            bits.push(tokens[j]);
            j++;
          }
          data[key] = bits.join(" ");
          i = j;
          continue;
        }
        i += 2;
      }
      return { data: data, next: i };
    }

    function parseInlineFriendLine(line) {
      const tokens = tokenizeLine(line);
      if (tokens.length < 3) return null;
      const hasMeta = tokens.some(function (t, i) {
        return i > 0 && FR_META_KEYS[t.toLowerCase()];
      });
      if (!hasMeta) return null;
      let nickParts = [];
      let i = 0;
      while (i < tokens.length && !FR_META_KEYS[tokens[i].toLowerCase()]) {
        nickParts.push(tokens[i]);
        i++;
      }
      const nick = nickParts.join(" ").replace(/^[@#]+/, "").trim();
      if (!nick || i >= tokens.length) return null;
      const got = consumeFrMeta(tokens, i);
      return {
        nick: nick,
        klan: "",
        etiket: "",
        hareket: "",
        isim: got.data.isim,
        meslek: got.data.meslek,
        puan: got.data.puan,
        yas: got.data.yas,
        konum: got.data.konum,
      };
    }

    function parseSmartFriends(text) {
      const raw = String(text || "");
      if (!raw.trim()) return [];
      const lines = raw.split(/\r?\n/);
      const out = [];
      let pending = [];

      function flushPending() {
        pending.forEach(function (p) {
          out.push({
            nick: p.nick,
            klan: "",
            etiket: "",
            hareket: "",
            isim: p.isim || "",
            meslek: p.meslek || "",
            puan: p.puan,
            yas: p.yas,
            konum: p.konum || "",
          });
        });
        pending = [];
      }

      function applyMeta(key, value) {
        pending.forEach(function (p) {
          if (key === "isim" && !p.isim) p.isim = value;
          else if (key === "meslek" && !p.meslek) p.meslek = value;
          else if (key === "konum" && !p.konum) p.konum = value;
          else if (key === "yas" && (p.yas == null || p.yas === "")) p.yas = value;
          else if (key === "puan" && p.puan == null) p.puan = value;
          else if (key === "isim") p.isim = value;
          else if (key === "meslek") p.meslek = value;
          else if (key === "konum") p.konum = value;
          else if (key === "yas") p.yas = value;
          else if (key === "puan") p.puan = value;
        });
      }

      function addNick(nick) {
        nick = String(nick || "").replace(/^[@#]+/, "").trim();
        if (!nick) return;
        const k = nickKey(nick);
        if (
          pending.some(function (p) {
            return nickKey(p.nick) === k;
          }) ||
          out.some(function (p) {
            return nickKey(p.nick) === k;
          })
        )
          return;
        pending.push({ nick: nick, isim: "", meslek: "", yas: null, konum: "", puan: null });
      }

      lines.forEach(function (rawLine) {
        const line = String(rawLine || "").trim();
        if (!line) {
          flushPending();
          return;
        }

        if (line.indexOf("|") !== -1) {
          flushPending();
          const row = parsePipeFriendLine(line);
          if (row) out.push(row);
          return;
        }

        const tokens = tokenizeLine(line);
        const first = (tokens[0] || "").toLowerCase();
        const firstKey = FR_META_KEYS[first];

        // isim Mehmet / yas 22 / il Ankara / hepsi il Ankara
        if (first === "hepsi" && tokens.length >= 3) {
          const got = consumeFrMeta(tokens, 1);
          Object.keys(got.data).forEach(function (k) {
            if (got.data[k] != null && got.data[k] !== "") applyMeta(k, got.data[k]);
          });
          return;
        }

        if (firstKey && tokens.length >= 2) {
          const got = consumeFrMeta(tokens, 0);
          Object.keys(got.data).forEach(function (k) {
            if (got.data[k] != null && got.data[k] !== "") applyMeta(k, got.data[k]);
          });
          return;
        }

        // asd isim Mehmet yas 22 il Ankara
        if (
          tokens.some(function (t, i) {
            return i > 0 && FR_META_KEYS[t.toLowerCase()];
          })
        ) {
          flushPending();
          const row = parseInlineFriendLine(line);
          if (row) out.push(row);
          return;
        }

        if (/[,;]/.test(line)) {
          line.split(/[,;]+/).forEach(function (part) {
            addNick(part);
          });
          return;
        }

        addNick(line);
      });

      flushPending();

      const seen = {};
      return out.filter(function (p) {
        const k = nickKey(p.nick);
        if (!k || seen[k]) return false;
        seen[k] = true;
        return true;
      });
    }

    function renderBulkPreview(people) {
      const box = $("blBulkPreview");
      if (!box) return;
      if (!people.length) {
        box.innerHTML = '<p class="bulk-preview-empty">Alt alta yaz → burada nick · klan · etiket görünür</p>';
        return;
      }
      box.innerHTML = people
        .map(function (p) {
          const tags = String(p.etiket || "")
            .split(",")
            .map(function (t) {
              return t.trim();
            })
            .filter(Boolean);
          const tagHtml = tags.length
            ? tags
                .map(function (t) {
                  return (
                    '<span class="badge ' +
                    tagClass(t) +
                    '">' +
                    escapeHtml(TAG_SHORT[t] || t) +
                    "</span>"
                  );
                })
                .join("")
            : '<span class="badge muted">etiket yok</span>';
          return (
            '<div class="bulk-preview-row">' +
            '<span class="bulk-prev-nick">' +
            escapeHtml(p.nick) +
            "</span>" +
            '<span class="bulk-prev-klan">' +
            escapeHtml(p.klan || "—") +
            "</span>" +
            '<span class="bulk-prev-tags">' +
            tagHtml +
            "</span></div>"
          );
        })
        .join("");
    }

    function renderFriendBulkPreview(people) {
      const box = $("frBulkPreview");
      if (!box) return;
      if (!people.length) {
        box.innerHTML = '<p class="bulk-preview-empty">Alt alta yaz → nick · isim · meslek · yaş · il</p>';
        return;
      }
      box.innerHTML = people
        .map(function (p) {
          return (
            '<div class="bulk-preview-row fr-prev">' +
            '<span class="bulk-prev-nick">' +
            escapeHtml(p.nick) +
            "</span>" +
            '<span class="bulk-prev-klan">' +
            escapeHtml(p.isim || "—") +
            "</span>" +
            '<span class="bulk-prev-meta">' +
            escapeHtml(p.meslek || "—") +
            "</span>" +
            '<span class="bulk-prev-meta">' +
            escapeHtml(p.yas != null ? String(p.yas) : "—") +
            "</span>" +
            '<span class="bulk-prev-meta">' +
            escapeHtml(p.konum || "—") +
            "</span></div>"
          );
        })
        .join("");
    }

    function updateBulkHints() {
      const blPeople = parseBulkPeople(($("blBulkText") && $("blBulkText").value) || "", "bl");
      const frPeople = parseBulkPeople(($("frBulkText") && $("frBulkText").value) || "", "fr");
      if ($("blBulkHint")) $("blBulkHint").textContent = blPeople.length + " kişi";
      if ($("frBulkHint")) $("frBulkHint").textContent = frPeople.length + " kişi";
      renderBulkPreview(blPeople);
      renderFriendBulkPreview(frPeople);
    }

    function setEntryMode(target, mode) {
      const labels = { quick: "Hızlı", bulk: "Toplu", detail: "Detay" };
      document.querySelectorAll('.entry-mode[data-target="' + target + '"]').forEach(function (btn) {
        btn.classList.toggle("active", btn.getAttribute("data-entry") === mode);
      });
      ["quick", "bulk", "detail"].forEach(function (m) {
        const pane = document.querySelector('[data-pane="' + target + "-" + m + '"]');
        if (!pane) return;
        const on = m === mode;
        pane.classList.toggle("active", on);
        pane.hidden = !on;
      });
      const hint = $(target + "ModeHint");
      if (hint) hint.textContent = labels[mode] || mode;
      if (mode === "quick") {
        const focusId = target === "bl" ? "blQuickNick" : "frQuickNick";
        setTimeout(function () {
          $(focusId) && $(focusId).focus();
        }, 0);
      }
    }

    function addBlacklistQuick(form) {
      const fd = new FormData(form);
      const nick = String(fd.get("nick") || "").trim();
      if (!nick) return toast("Nick gerekli");
      if (blNickExists(nick)) return toast("Zaten listede: " + nick);
      const tags = collectCheckedTags(form);
      meta.blacklist.unshift({
        id: uid("bl"),
        oyun: meta.activeGame,
        nick: nick,
        klan: String(fd.get("klan") || "").trim(),
        hareket: "",
        etiket: tags.join(","),
        links: [],
        files: [],
        createdAt: Date.now(),
      });
      persist();
      const nickInput = form.querySelector('[name="nick"]');
      if (nickInput) nickInput.value = "";
      toast("Eklendi: " + nick);
      render();
      if (nickInput) nickInput.focus();
      if (isWebhookOn() && getWebhookUrl()) {
        postDiscordWebhook(blacklistDiscordPayload(meta.blacklist[0], meta.activeGame)).catch(function () {});
      }
    }

    function addBlacklistBulk(form) {
      const fd = new FormData(form);
      const people = parseBulkPeople(fd.get("bulk"), "bl");
      if (!people.length) return toast("Liste boş");
      const skipDup = !!form.querySelector('[name="skip_dup"]:checked');
      const defKlan = String(fd.get("klan") || "").trim();
      const defHareket = String(fd.get("hareket") || "").trim();
      const defTags = collectCheckedTags(form);
      let added = 0;
      let skipped = 0;
      const now = Date.now();
      // reverse so unshift order matches list order
      for (let i = people.length - 1; i >= 0; i--) {
        const p = people[i];
        if (skipDup && blNickExists(p.nick)) {
          skipped++;
          continue;
        }
        const tags = p.etiket
          ? p.etiket
              .split(",")
              .map(function (t) {
                return t.trim();
              })
              .filter(Boolean)
          : defTags.slice();
        meta.blacklist.unshift({
          id: uid("bl"),
          oyun: meta.activeGame,
          nick: p.nick,
          klan: p.klan || defKlan,
          hareket: p.hareket || defHareket,
          etiket: tags.join(","),
          links: [],
          files: [],
          createdAt: now - (people.length - i),
        });
        added++;
      }
      if (!added) return toast(skipped ? "Hepsi zaten vardı (" + skipped + ")" : "Eklenen yok");
      persist();
      form.querySelector('[name="bulk"]').value = "";
      updateBulkHints();
      toast(added + " eklendi" + (skipped ? " · " + skipped + " atlandı" : ""));
      render();
    }

    function addFriendQuick(form) {
      const fd = new FormData(form);
      const nick = String(fd.get("nick") || "").trim();
      if (!nick) return toast("Nick gerekli");
      if (frNickExists(nick)) return toast("Zaten dostlarda: " + nick);
      let puan = Number(fd.get("puan") || 5);
      if (puan < 1) puan = 1;
      if (puan > 10) puan = 10;
      const isim = String(fd.get("isim") || "").trim() || "Belirtilmedi";
      const meslek = String(fd.get("meslek") || "").trim();
      const yasRaw = String(fd.get("yas") || "").trim();
      const yas = yasRaw ? Number(yasRaw) || null : null;
      meta.friends.unshift({
        id: uid("fr"),
        oyun: meta.activeGame,
        nick: nick,
        isim: isim,
        meslek: meslek,
        durum: String(fd.get("durum") || "Normal"),
        yas: yas,
        konum: String(fd.get("konum") || "").trim(),
        puan: puan,
        createdAt: Date.now(),
      });
      persist();
      const nickInput = form.querySelector('[name="nick"]');
      if (nickInput) nickInput.value = "";
      const isimInput = form.querySelector('[name="isim"]');
      if (isimInput) isimInput.value = "";
      const meslekInput = form.querySelector('[name="meslek"]');
      if (meslekInput) meslekInput.value = "";
      const yasInput = form.querySelector('[name="yas"]');
      if (yasInput) yasInput.value = "";
      toast("Dost eklendi: " + nick);
      render();
      if (nickInput) nickInput.focus();
    }

    function addFriendBulk(form) {
      const fd = new FormData(form);
      const people = parseBulkPeople(fd.get("bulk"), "fr");
      if (!people.length) return toast("Liste boş");
      const skipDup = !!form.querySelector('[name="skip_dup"]:checked');
      const defDurum = String(fd.get("durum") || "Normal");
      let defPuan = Number(fd.get("puan") || 5);
      if (defPuan < 1) defPuan = 1;
      if (defPuan > 10) defPuan = 10;
      let added = 0;
      let skipped = 0;
      const now = Date.now();
      for (let i = people.length - 1; i >= 0; i--) {
        const p = people[i];
        if (skipDup && frNickExists(p.nick)) {
          skipped++;
          continue;
        }
        let puan = p.puan != null ? p.puan : defPuan;
        if (puan < 1) puan = 1;
        if (puan > 10) puan = 10;
        meta.friends.unshift({
          id: uid("fr"),
          oyun: meta.activeGame,
          nick: p.nick,
          isim: p.isim || "Belirtilmedi",
          meslek: p.meslek || "",
          durum: defDurum,
          yas: p.yas != null ? p.yas : null,
          konum: p.konum || "",
          puan: puan,
          createdAt: now - (people.length - i),
        });
        added++;
      }
      if (!added) return toast(skipped ? "Hepsi zaten vardı (" + skipped + ")" : "Eklenen yok");
      persist();
      form.querySelector('[name="bulk"]').value = "";
      updateBulkHints();
      toast(added + " dost eklendi" + (skipped ? " · " + skipped + " atlandı" : ""));
      render();
    }

    function addFriend(form) {
      const fd = new FormData(form);
      const nick = String(fd.get("nick") || "").trim();
      if (!nick) return toast("Nick gerekli");
      meta.friends.unshift({
        id: uid("fr"),
        oyun: meta.activeGame,
        nick: nick,
        isim: String(fd.get("isim") || "Belirtilmedi").trim() || "Belirtilmedi",
        meslek: String(fd.get("meslek") || "").trim(),
        durum: String(fd.get("durum") || "Normal"),
        yas: Number(fd.get("yas") || 0) || null,
        konum: String(fd.get("konum") || "").trim(),
        puan: Number(fd.get("puan") || 5),
        createdAt: Date.now(),
      });
      persist();
      form.reset();
      if ($("pVal")) $("pVal").textContent = "5";
      toast("Dost eklendi");
      render();
    }

    async function openMedia(id) {
      const row = meta.blacklist.filter(function (r) {
        return r.id === id;
      })[0];
      if (!row) return;
      $("mNick").textContent = row.nick;
      $("mDesc").textContent = row.hareket || "Açıklama yok.";
      $("mRes").innerHTML = '<p style="color:var(--text-secondary)">Yükleniyor…</p>';
      $("mediaModal").classList.add("open");

      const links = Array.isArray(row.links) ? row.links : [];
      let localHtml = "";
      try {
        const files = await listFiles(id);
        localHtml = files
          .map(function (f) {
            if (f.kind === "video") return '<video controls src="' + f.url + '"></video>';
            if (f.kind === "audio") return '<audio controls src="' + f.url + '"></audio>';
            return '<img src="' + f.url + '" alt="' + escapeHtml(f.name) + '" />';
          })
          .join("");
      } catch (e) {
        localHtml = "";
      }

      const linkHtml = links
        .map(function (l) {
          const url = l.url || l;
          const kind = l.kind || "link";
          let embed = "";
          if (kind === "image") {
            embed =
              '<a class="evidence-link" href="' +
              escapeHtml(url) +
              '" target="_blank" rel="noopener"><img class="ext-embed" src="' +
              escapeHtml(url) +
              '" alt="kanıt" /><span class="kind">img</span></a>';
          } else if (kind === "video") {
            embed =
              '<div><video class="ext-embed" controls src="' +
              escapeHtml(url) +
              '"></video><a class="evidence-link" href="' +
              escapeHtml(url) +
              '" target="_blank" rel="noopener"><span>Videoyu aç</span><span class="kind">video</span></a></div>';
          } else {
            embed =
              '<a class="evidence-link" href="' +
              escapeHtml(url) +
              '" target="_blank" rel="noopener"><span>' +
              escapeHtml(url) +
              '</span><span class="kind">link</span></a>';
          }
          return embed;
        })
        .join("");

      if (!localHtml && !linkHtml) {
        $("mRes").innerHTML = '<p style="color:var(--text-secondary)">Kanıt yok. Kayıt ederken URL veya dosya ekle.</p>';
        return;
      }
      $("mRes").innerHTML =
        (linkHtml ? '<div class="evidence-links">' + linkHtml + "</div>" : "") +
        (localHtml ? '<div class="media-grid" style="margin-top:.75rem">' + localHtml + "</div>" : "");
    }

    // events — delegation so tabs always work
    document.addEventListener("click", function (e) {
      const tabBtn = e.target.closest("[data-tab]");
      if (tabBtn) {
        e.preventDefault();
        setTab(tabBtn.getAttribute("data-tab"));
        return;
      }
      const gameBtn = e.target.closest("[data-game]");
      if (gameBtn) {
        meta.activeGame = gameBtn.getAttribute("data-game");
        persist();
        render();
        return;
      }
      const view = e.target.closest("[data-view]");
      if (view) {
        openMedia(view.getAttribute("data-view"));
        return;
      }
      const delBl = e.target.closest("[data-del-bl]");
      if (delBl && confirm("Kayıt silinsin mi?")) {
        const id = delBl.getAttribute("data-del-bl");
        meta.blacklist = meta.blacklist.filter(function (r) {
          return r.id !== id;
        });
        persist();
        deleteFilesForEntry(id).catch(function () {});
        toast("Silindi");
        render();
        return;
      }
      const delFr = e.target.closest("[data-del-fr]");
      if (delFr && confirm("Dost silinsin mi?")) {
        meta.friends = meta.friends.filter(function (r) {
          return r.id !== delFr.getAttribute("data-del-fr");
        });
        persist();
        toast("Silindi");
        render();
        return;
      }
      const clanBtn = e.target.closest("[data-clan-filter]");
      if (clanBtn) {
        clanFilter = clanBtn.getAttribute("data-clan-filter") || "";
        if ($("clanFilter")) $("clanFilter").value = clanFilter;
        toast("Klan filtresi: " + clanFilter);
        renderBlacklist();
        return;
      }
    });

    document.addEventListener("change", function (e) {
      if (e.target.classList.contains("tag-check")) {
        enabledTags = {};
        document.querySelectorAll(".tag-check").forEach(function (c) {
          enabledTags[c.value] = !!c.checked;
        });
        renderBlacklist();
      }
      if (e.target.id === "fotoInput" || e.target.id === "videoInput") updateFileCounts();
      if (e.target.id === "importInput" && e.target.files && e.target.files[0]) {
        const reader = new FileReader();
        reader.onload = function () {
          try {
            meta = importJson(String(reader.result || ""));
            enabledTags = {};
            allTags().forEach(function (t) {
              enabledTags[t] = true;
            });
            toast("Yedek yüklendi");
            render();
          } catch (err) {
            toast("Geçersiz yedek");
          }
        };
        reader.readAsText(e.target.files[0]);
        e.target.value = "";
      }
    });

    $("blForm") &&
      $("blForm").addEventListener("submit", function (e) {
        e.preventDefault();
        addBlacklist($("blForm"));
      });
    $("blQuickForm") &&
      $("blQuickForm").addEventListener("submit", function (e) {
        e.preventDefault();
        addBlacklistQuick($("blQuickForm"));
      });
    $("blBulkForm") &&
      $("blBulkForm").addEventListener("submit", function (e) {
        e.preventDefault();
        addBlacklistBulk($("blBulkForm"));
      });
    $("frForm") &&
      $("frForm").addEventListener("submit", function (e) {
        e.preventDefault();
        addFriend($("frForm"));
      });
    $("frQuickForm") &&
      $("frQuickForm").addEventListener("submit", function (e) {
        e.preventDefault();
        addFriendQuick($("frQuickForm"));
      });
    $("frBulkForm") &&
      $("frBulkForm").addEventListener("submit", function (e) {
        e.preventDefault();
        addFriendBulk($("frBulkForm"));
      });
    document.querySelectorAll(".entry-mode").forEach(function (btn) {
      btn.addEventListener("click", function () {
        setEntryMode(btn.getAttribute("data-target"), btn.getAttribute("data-entry"));
      });
    });
    $("blBulkText") && $("blBulkText").addEventListener("input", updateBulkHints);
    $("frBulkText") && $("frBulkText").addEventListener("input", updateBulkHints);
    setEntryMode("bl", "quick");
    setEntryMode("fr", "quick");
    updateBulkHints();
    $("addGameBtn") &&
      $("addGameBtn").addEventListener("click", function () {
        const name = prompt("Yeni oyun adı:");
        if (!name || !name.trim()) return;
        const g = name.trim();
        if (meta.games.indexOf(g) === -1) meta.games.push(g);
        meta.activeGame = g;
        persist();
        render();
      });
    $("backupBtn") &&
      $("backupBtn").addEventListener("click", function () {
        downloadText(meta.activeGame + "_scout_yedek.json", exportJson(meta), "application/json");
        toast("JSON yedek indirildi (içinde mysqlSql var)");
      });
    $("mysqlBtn") &&
      $("mysqlBtn").addEventListener("click", function () {
        downloadText(meta.activeGame + "_scout_mysql.sql", buildMysqlSql(meta), "application/sql");
        toast("MySQL .sql indirildi");
      });
    $("resetBtn") &&
      $("resetBtn").addEventListener("click", function () {
        if (!confirm(meta.activeGame + " oyununa ait TÜM veriler silinecek!")) return;
        const blIds = activeBlacklist().map(function (r) {
          return r.id;
        });
        meta.blacklist = meta.blacklist.filter(function (r) {
          return r.oyun !== meta.activeGame;
        });
        meta.friends = meta.friends.filter(function (r) {
          return r.oyun !== meta.activeGame;
        });
        persist();
        blIds.forEach(function (id) {
          deleteFilesForEntry(id).catch(function () {});
        });
        toast("Sıfırlandı");
        render();
      });

    $("discordWebhookSave") &&
      $("discordWebhookSave").addEventListener("click", function () {
        const url = ($("discordWebhook") && $("discordWebhook").value) || "";
        if (url && !isValidWebhook(url.trim())) {
          toast("Geçerli Discord webhook URL gir");
          return;
        }
        setWebhookUrl(url);
        setWebhookOn(!!($("discordWebhookOn") && $("discordWebhookOn").checked));
        toast("Discord ayarı kaydedildi");
        renderWebhookUi();
      });

    $("discordWebhookOn") &&
      $("discordWebhookOn").addEventListener("change", function (e) {
        setWebhookOn(!!e.target.checked);
        renderWebhookUi();
      });

    $("discordWebhookClear") &&
      $("discordWebhookClear").addEventListener("click", function () {
        setWebhookUrl("");
        setWebhookOn(false);
        if ($("discordWebhook")) $("discordWebhook").value = "";
        toast("Webhook silindi");
        renderWebhookUi();
      });

    $("discordWebhookTest") &&
      $("discordWebhookTest").addEventListener("click", function () {
        const url = (($("discordWebhook") && $("discordWebhook").value) || getWebhookUrl()).trim();
        if (url) setWebhookUrl(url);
        if (!getWebhookUrl()) return toast("Önce webhook URL kaydet");
        postDiscordWebhook({
          username: "PUBG Scout",
          embeds: [
            {
              title: "Test — Scout webhook çalışıyor",
              description: "Kara liste bildirimleri bu kanala düşecek.",
              color: 0x5865f2,
              timestamp: new Date().toISOString(),
            },
          ],
        })
          .then(function () {
            toast("Test gönderildi");
          })
          .catch(function (err) {
            toast("Test başarısız: " + ((err && err.message) || "ağ"));
          });
      });

    $("autoDlOn") &&
      $("autoDlOn").addEventListener("change", function (e) {
        setAutoDlOn(!!e.target.checked);
        renderAutoBackupUi();
        toast(e.target.checked ? "Günlük otomatik indirme açık" : "Günlük indirme kapalı");
      });

    $("autoFolderOn") &&
      $("autoFolderOn").addEventListener("change", function (e) {
        setAutoFolderOn(!!e.target.checked);
        if (e.target.checked && supportsDirPicker()) {
          getDirHandle().then(function (h) {
            if (!h) toast("Önce yedek klasörü seç");
            else scheduleAutoBackup({ download: false });
          });
        }
        renderAutoBackupUi();
      });

    $("autoFolderPick") &&
      $("autoFolderPick").addEventListener("click", async function () {
        if (!supportsDirPicker()) {
          toast("Bu tarayıcı klasör yazımını desteklemiyor (Chrome/Edge kullan)");
          return;
        }
        try {
          const handle = await window.showDirectoryPicker({ mode: "readwrite" });
          await setDirHandle(handle);
          setAutoFolderOn(true);
          if ($("autoFolderOn")) $("autoFolderOn").checked = true;
          await writeFolderBackup(meta);
          await saveIdbSnapshot(meta);
          toast("Klasör bağlandı — sessizce yedeklenecek");
          renderAutoBackupUi();
        } catch (e) {
          if (e && e.name !== "AbortError") toast("Klasör seçilemedi");
        }
      });

    $("autoFolderClear") &&
      $("autoFolderClear").addEventListener("click", async function () {
        await setDirHandle(null);
        setAutoFolderOn(false);
        if ($("autoFolderOn")) $("autoFolderOn").checked = false;
        toast("Klasör bağlantısı kaldırıldı");
        renderAutoBackupUi();
      });

    $("autoBackupNow") &&
      $("autoBackupNow").addEventListener("click", function () {
        runAutoBackup(meta, { forceDownload: true, download: true }).then(function () {
          toast("Otomatik yedek alındı");
          renderAutoBackupUi();
        });
      });

    $("autoRestoreBtn") &&
      $("autoRestoreBtn").addEventListener("click", async function () {
        const snap = await loadLatestSnapshot();
        if (!snap || !snap.json) {
          toast("IndexedDB’de yedek yok");
          return;
        }
        if (!confirm("Son otomatik yedekten geri yüklensin mi? Mevcut veri üzerine yazılır.")) return;
        try {
          meta = importJson(snap.json);
          toast("Otomatik yedekten geri yüklendi");
          render();
        } catch (e) {
          toast("Geri yükleme başarısız");
        }
      });

    document.addEventListener("visibilitychange", function () {
      if (document.visibilityState === "hidden") {
        clearTimeout(autoBackupTimer);
        runAutoBackup(meta, { download: false }).catch(function () {});
      }
    });
    window.addEventListener("beforeunload", function () {
      try {
        saveMeta(meta);
      } catch (e) {}
    });

    $("closeModal") &&
      $("closeModal").addEventListener("click", function () {
        $("mediaModal").classList.remove("open");
      });
    $("mediaModal") &&
      $("mediaModal").addEventListener("click", function (e) {
        if (e.target.id === "mediaModal") $("mediaModal").classList.remove("open");
      });
    $("mobileToggle") &&
      $("mobileToggle").addEventListener("click", function () {
        document.querySelector(".sidebar").classList.toggle("open");
      });
    $("puanRange") &&
      $("puanRange").addEventListener("input", function (e) {
        if ($("pVal")) $("pVal").textContent = e.target.value;
      });
    $("globalSearch") &&
      $("globalSearch").addEventListener("input", function (e) {
        search = e.target.value || "";
        renderBlacklist();
        renderFriends();
      });

    $("clanFilter") &&
      $("clanFilter").addEventListener("change", function (e) {
        clanFilter = e.target.value || "";
        renderBlacklist();
      });

    $("clearFiltersBtn") &&
      $("clearFiltersBtn").addEventListener("click", function () {
        search = "";
        clanFilter = "";
        allTags().forEach(function (t) {
          enabledTags[t] = true;
        });
        if ($("globalSearch")) $("globalSearch").value = "";
        if ($("clanFilter")) $("clanFilter").value = "";
        renderTagFilters();
        renderBlacklist();
        renderFriends();
        toast("Filtreler temizlendi");
      });

    allTags().forEach(function (t) {
      enabledTags[t] = true;
    });

    // Boş localStorage + IndexedDB snapshot → sessiz geri yükle
    (async function bootRecover() {
      const empty = !meta.blacklist.length && !meta.friends.length;
      if (empty) {
        const snap = await loadLatestSnapshot();
        if (snap && snap.json) {
          try {
            const parsed = JSON.parse(snap.json);
            const m = normalizeMeta(parsed.meta || parsed);
            if (m.blacklist.length || m.friends.length) {
              meta = saveMeta(m);
              toast("Önceki otomatik yedekten kurtarıldı");
            }
          } catch (e) {}
        }
      }
      const cleaned = stripEmbeddedBlacklist(meta);
      meta = cleaned.meta;
      if (cleaned.removed > 0) {
        meta = saveMeta(meta);
        scheduleAutoBackup({ download: false });
      }
      render();
      scheduleAutoBackup({ download: true });
    })();

    const banner = $("jsError");
    if (banner) banner.hidden = true;
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", function () {
      try {
        boot();
      } catch (e) {
        console.error(e);
        const banner = document.getElementById("jsError");
        if (banner) {
          banner.hidden = false;
          banner.textContent = "JS hata: " + (e && e.message ? e.message : e);
        }
      }
    });
  } else {
    try {
      boot();
    } catch (e) {
      console.error(e);
      const banner = document.getElementById("jsError");
      if (banner) {
        banner.hidden = false;
        banner.textContent = "JS hata: " + (e && e.message ? e.message : e);
      }
    }
  }
})();
