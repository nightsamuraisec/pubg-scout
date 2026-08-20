(() => {
  const store = window.ScoutStore;
  const DEFAULT_TAGS = ["Hileci", "Toxic", "Genel", "Orospu Evladı"];
  const TAG_ICONS = {
    Hileci: "🚫",
    Toxic: "☣️",
    "Orospu Evladı": "🖕",
    Genel: "📦",
  };

  let meta = store.loadMeta();
  let tab = "bl";
  let search = "";
  let enabledTags = new Set(DEFAULT_TAGS);
  let toastTimer = null;

  const els = {
    games: document.getElementById("gamesList"),
    title: document.getElementById("scoutTitle"),
    search: document.getElementById("globalSearch"),
    tagFilters: document.getElementById("tagFilterList"),
    blForm: document.getElementById("blForm"),
    frForm: document.getElementById("frForm"),
    blTags: document.getElementById("blTagBox"),
    blTable: document.getElementById("blTableBody"),
    frTable: document.getElementById("frTableBody"),
    statBl: document.getElementById("statBl"),
    statFr: document.getElementById("statFr"),
    toast: document.getElementById("toast"),
    modal: document.getElementById("mediaModal"),
    modalNick: document.getElementById("mNick"),
    modalDesc: document.getElementById("mDesc"),
    modalRes: document.getElementById("mRes"),
    sidebar: document.querySelector(".sidebar"),
    pVal: document.getElementById("pVal"),
    fotoCount: document.getElementById("fotoCount"),
    videoCount: document.getElementById("videoCount"),
  };

  function toast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove("show"), 2400);
  }

  function persist() {
    meta = store.saveMeta(meta);
  }

  function allTags() {
    const set = new Set(DEFAULT_TAGS);
    meta.blacklist.forEach((row) => {
      String(row.etiket || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean)
        .forEach((t) => set.add(t));
    });
    return [...set];
  }

  function activeBlacklist() {
    return meta.blacklist.filter((r) => r.oyun === meta.activeGame);
  }

  function activeFriends() {
    return meta.friends.filter((r) => r.oyun === meta.activeGame);
  }

  function renderGames() {
    const games = [...new Set(["PUBG", ...(meta.games || [])])];
    meta.games = games;
    els.games.innerHTML = games
      .map(
        (g) => `
      <button type="button" class="game-link ${g === meta.activeGame ? "active" : ""}" data-game="${escapeHtml(g)}">
        <span>${g === "PUBG" ? "★" : "◇"}</span> ${escapeHtml(g)}
      </button>`
      )
      .join("");
  }

  function renderTagFilters() {
    const tags = allTags();
    tags.forEach((t) => {
      if (![...enabledTags].length) enabledTags.add(t);
      if (!enabledTags.has(t) && DEFAULT_TAGS.includes(t)) enabledTags.add(t);
    });
    // keep unknown tags checked by default once
    tags.forEach((t) => {
      if (![...document.querySelectorAll(".tag-check")].some((c) => c.value === t)) {
        enabledTags.add(t);
      }
    });
    els.tagFilters.innerHTML = tags
      .map(
        (t) => `
      <label class="tag-filter-item">
        <input type="checkbox" class="tag-check" value="${escapeHtml(t)}" ${enabledTags.has(t) ? "checked" : ""} />
        <span>${escapeHtml(t)}</span>
      </label>`
      )
      .join("");
  }

  function renderBlTagBox() {
    const tags = allTags();
    els.blTags.innerHTML = tags
      .map(
        (t) => `
      <label class="tag-option">
        <input type="checkbox" name="etiketler" value="${escapeHtml(t)}" />
        <span>${TAG_ICONS[t] || "🏷️"} ${escapeHtml(t)}</span>
      </label>`
      )
      .join("");
  }

  function matchesFilters(row) {
    const q = search.trim().toLowerCase();
    if (q) {
      const hay = `${row.nick || ""} ${row.klan || ""} ${row.isim || ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    if (tab === "bl") {
      const tags = String(row.etiket || "")
        .split(",")
        .map((t) => t.trim())
        .filter(Boolean);
      if (!tags.length) return enabledTags.has("Genel") || [...enabledTags].length === allTags().length;
      return tags.some((t) => enabledTags.has(t));
    }
    return true;
  }

  function renderBlacklist() {
    const rows = activeBlacklist().filter(matchesFilters);
    els.blTable.innerHTML =
      rows
        .map((row) => {
          const tags = String(row.etiket || "")
            .split(",")
            .map((t) => t.trim())
            .filter(Boolean)
            .map((t) => `<span class="badge">${escapeHtml(t)}</span>`)
            .join("");
          return `
          <tr>
            <td>
              <button type="button" class="nick-bl" data-view="${escapeHtml(row.id)}">${escapeHtml(row.nick)}</button>
            </td>
            <td style="color:var(--text-secondary)">${escapeHtml(row.klan || "—")}</td>
            <td>${tags || "—"}</td>
            <td style="text-align:right">
              <button type="button" class="icon-btn" data-del-bl="${escapeHtml(row.id)}" title="Sil">🗑</button>
            </td>
          </tr>`;
        })
        .join("") || `<tr><td colspan="4" style="color:var(--text-secondary)">Kayıt yok.</td></tr>`;
  }

  function renderFriends() {
    const rows = activeFriends()
      .filter(matchesFilters)
      .sort((a, b) => (b.puan || 0) - (a.puan || 0));
    els.frTable.innerHTML =
      rows
        .map(
          (row) => `
        <tr>
          <td>
            <div class="nick-fr">${escapeHtml(row.nick)}</div>
            <small style="color:var(--text-secondary)">${escapeHtml(row.isim || "")}</small>
          </td>
          <td>
            <div style="display:flex;align-items:center;gap:.5rem">
              <div class="trust-bar"><span style="width:${(row.puan || 0) * 10}%"></span></div>
              <strong>${row.puan || 0}/10</strong>
            </div>
          </td>
          <td>
            <span class="badge ${row.durum === "Has Adamım" ? "ok" : "muted"}">${escapeHtml(row.durum || "Normal")}</span>
          </td>
          <td style="text-align:right">
            <button type="button" class="icon-btn" data-del-fr="${escapeHtml(row.id)}" title="Sil">🗑</button>
          </td>
        </tr>`
        )
        .join("") || `<tr><td colspan="4" style="color:var(--text-secondary)">Dost yok.</td></tr>`;
  }

  function renderStats() {
    const bl = activeBlacklist().length;
    const fr = activeFriends().filter((f) => f.durum === "Has Adamım").length;
    els.statBl.textContent = String(bl);
    els.statFr.textContent = String(fr);
  }

  function render() {
    els.title.textContent = `${meta.activeGame} SCOUT`;
    renderGames();
    renderTagFilters();
    renderBlTagBox();
    renderBlacklist();
    renderFriends();
    renderStats();
    document.querySelectorAll("[data-tab]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.tab === tab);
    });
    document.querySelectorAll(".panel").forEach((p) => {
      p.classList.toggle("active", p.id === `panel-${tab}`);
    });
  }

  function escapeHtml(s) {
    return String(s ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  async function addBlacklist(form) {
    const fd = new FormData(form);
    const nick = String(fd.get("nick") || "").trim();
    if (!nick) return toast("Nick gerekli");
    const tags = [...form.querySelectorAll('input[name="etiketler"]:checked')].map((i) => i.value);
    const extra = String(fd.get("new_etiket") || "").trim();
    if (extra) tags.push(extra);
    const id = store.uid("bl");
    const screenshots = [...(form.querySelector("#fotoInput")?.files || [])];
    const video = [...(form.querySelector("#videoInput")?.files || [])];
    let filesMeta = [];
    try {
      filesMeta = await store.putFiles(id, [...screenshots, ...video]);
    } catch (e) {
      if (String(e.message || "").startsWith("FILE_TOO_BIG")) {
        toast("Dosya 8 MB üstü — küçült veya link kullan");
        return;
      }
      toast("Dosya kaydı başarısız");
      return;
    }
    meta.blacklist.unshift({
      id,
      oyun: meta.activeGame,
      nick,
      klan: String(fd.get("klan") || "").trim(),
      hareket: String(fd.get("hareket") || "").trim(),
      etiket: tags.join(","),
      files: filesMeta,
      createdAt: Date.now(),
    });
    persist();
    form.reset();
    updateFileCounts();
    if (els.pVal) els.pVal.textContent = "5";
    toast("Kara listeye eklendi");
    render();
  }

  function addFriend(form) {
    const fd = new FormData(form);
    const nick = String(fd.get("nick") || "").trim();
    if (!nick) return toast("Nick gerekli");
    meta.friends.unshift({
      id: store.uid("fr"),
      oyun: meta.activeGame,
      nick,
      isim: String(fd.get("isim") || "Belirtilmedi").trim() || "Belirtilmedi",
      durum: String(fd.get("durum") || "Normal"),
      yas: Number(fd.get("yas") || 0) || null,
      konum: String(fd.get("konum") || "").trim(),
      puan: Number(fd.get("puan") || 5),
      createdAt: Date.now(),
    });
    persist();
    form.reset();
    if (els.pVal) els.pVal.textContent = "5";
    toast("Dost eklendi");
    render();
  }

  async function openMedia(id) {
    const row = meta.blacklist.find((r) => r.id === id);
    if (!row) return;
    els.modalNick.textContent = row.nick;
    els.modalDesc.textContent = row.hareket || "Açıklama yok.";
    els.modalRes.innerHTML = `<p style="color:var(--text-secondary)">Yükleniyor…</p>`;
    els.modal.classList.add("open");
    try {
      const files = await store.listFiles(id);
      if (!files.length) {
        els.modalRes.innerHTML = `<p style="color:var(--text-secondary)">Kanıt dosyası yok (veya yedekten içe aktarımda blob gelmedi).</p>`;
        return;
      }
      els.modalRes.innerHTML = files
        .map((f) => {
          if (f.kind === "video") return `<video controls src="${f.url}"></video>`;
          if (f.kind === "audio") return `<audio controls src="${f.url}"></audio>`;
          return `<img src="${f.url}" alt="${escapeHtml(f.name)}" />`;
        })
        .join("");
    } catch {
      els.modalRes.innerHTML = `<p style="color:var(--text-secondary)">Dosyalar okunamadı.</p>`;
    }
  }

  function updateFileCounts() {
    const f = els.blForm?.querySelector("#fotoInput")?.files?.length || 0;
    const v = els.blForm?.querySelector("#videoInput")?.files?.length || 0;
    if (els.fotoCount) els.fotoCount.textContent = f ? `(${f})` : "";
    if (els.videoCount) els.videoCount.textContent = v ? `(${v})` : "";
  }

  function downloadBackup() {
    const blob = new Blob([store.exportJson(meta)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `${meta.activeGame}_scout_yedek.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    toast("JSON yedek indirildi");
  }

  function importBackup(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        meta = store.importJson(String(reader.result || ""));
        enabledTags = new Set(allTags());
        toast("Yedek yüklendi (kanıt dosyaları hariç)");
        render();
      } catch {
        toast("Geçersiz yedek dosyası");
      }
    };
    reader.readAsText(file);
  }

  // events
  document.getElementById("addGameBtn")?.addEventListener("click", () => {
    const name = prompt("Yeni oyun adı:");
    if (!name?.trim()) return;
    const g = name.trim();
    if (!meta.games.includes(g)) meta.games.push(g);
    meta.activeGame = g;
    persist();
    render();
  });

  els.games?.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-game]");
    if (!btn) return;
    meta.activeGame = btn.dataset.game;
    persist();
    render();
  });

  document.querySelectorAll("[data-tab]").forEach((btn) => {
    btn.addEventListener("click", () => {
      tab = btn.dataset.tab;
      render();
    });
  });

  els.search?.addEventListener("input", () => {
    search = els.search.value || "";
    renderBlacklist();
    renderFriends();
  });

  els.tagFilters?.addEventListener("change", (e) => {
    if (!e.target.classList.contains("tag-check")) return;
    enabledTags = new Set(
      [...document.querySelectorAll(".tag-check:checked")].map((c) => c.value)
    );
    renderBlacklist();
  });

  els.blForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    addBlacklist(els.blForm);
  });

  els.frForm?.addEventListener("submit", (e) => {
    e.preventDefault();
    addFriend(els.frForm);
  });

  els.blForm?.addEventListener("change", (e) => {
    if (e.target.id === "fotoInput" || e.target.id === "videoInput") updateFileCounts();
  });

  document.getElementById("blTable")?.addEventListener("click", async (e) => {
    const view = e.target.closest("[data-view]");
    const del = e.target.closest("[data-del-bl]");
    if (view) openMedia(view.dataset.view);
    if (del && confirm("Kayıt silinsin mi?")) {
      const id = del.dataset.delBl;
      meta.blacklist = meta.blacklist.filter((r) => r.id !== id);
      persist();
      try {
        await store.deleteFilesForEntry(id);
      } catch {}
      toast("Silindi");
      render();
    }
  });

  document.getElementById("frTable")?.addEventListener("click", (e) => {
    const del = e.target.closest("[data-del-fr]");
    if (del && confirm("Dost silinsin mi?")) {
      meta.friends = meta.friends.filter((r) => r.id !== del.dataset.delFr);
      persist();
      toast("Silindi");
      render();
    }
  });

  document.getElementById("backupBtn")?.addEventListener("click", downloadBackup);
  document.getElementById("importInput")?.addEventListener("change", (e) => {
    const file = e.target.files?.[0];
    if (file) importBackup(file);
    e.target.value = "";
  });

  document.getElementById("resetBtn")?.addEventListener("click", async () => {
    if (!confirm(`${meta.activeGame} oyununa ait TÜM veriler silinecek!`)) return;
    const blIds = activeBlacklist().map((r) => r.id);
    meta.blacklist = meta.blacklist.filter((r) => r.oyun !== meta.activeGame);
    meta.friends = meta.friends.filter((r) => r.oyun !== meta.activeGame);
    persist();
    for (const id of blIds) {
      try {
        await store.deleteFilesForEntry(id);
      } catch {}
    }
    toast("Sıfırlandı");
    render();
  });

  document.getElementById("closeModal")?.addEventListener("click", () => els.modal.classList.remove("open"));
  els.modal?.addEventListener("click", (e) => {
    if (e.target === els.modal) els.modal.classList.remove("open");
  });

  document.getElementById("mobileToggle")?.addEventListener("click", () => {
    els.sidebar?.classList.toggle("open");
  });

  document.getElementById("puanRange")?.addEventListener("input", (e) => {
    if (els.pVal) els.pVal.textContent = e.target.value;
  });

  enabledTags = new Set(allTags());
  render();
})();
