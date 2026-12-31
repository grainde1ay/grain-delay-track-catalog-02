// folder-scanner.js — Step 4: Recursive Local Folder Scanner & Deck Auto-Load
(() => {
  const AUDIO_EXTS = new Set([".aiff", ".aif", ".wav", ".flac", ".mp3", ".m4a", ".ogg"]);

  const scanBtn = document.getElementById("scanFolderButton");
  const fallbackInput = document.getElementById("folderFallbackInput");
  const trackListEl = document.getElementById("trackList");
  const emptyStateEl = document.getElementById("emptyState");
  const resultCountEl = document.getElementById("resultCount");
  const collectionStatusEl = document.getElementById("collectionStatus");
  const searchInput = document.getElementById("searchInput");
  const toastEl = document.getElementById("toast");

  const playerTrackNum = document.getElementById("playerTrackNumber");
  const playerTrackName = document.getElementById("playerTrackName");
  const playerArtist = document.getElementById("playerArtist");
  const miniTrackName = document.getElementById("miniTrackName");
  const miniArtist = document.getElementById("miniArtist");
  const memoryIdentity = document.getElementById("memoryIdentity");
  const memoryFolderPaths = document.getElementById("memoryFolderPaths");
  const audioInput = document.getElementById("audioFileInput");

  let scannedTracks = [];
  let activeFolderName = "";

  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.classList.add("is-visible");
    clearTimeout(showToast._t);
    showToast._t = setTimeout(() => toastEl.classList.remove("is-visible"), 2600);
  }

  function hasAudioExt(name) {
    const dot = name.lastIndexOf(".");
    if (dot === -1) return false;
    return AUDIO_EXTS.has(name.slice(dot).toLowerCase());
  }

  function parseArtistTitle(filename) {
    const base = filename.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim();
    const parts = base.split(/\s+-\s+/);
    if (parts.length >= 2) {
      return { artist: parts[0].trim(), title: parts.slice(1).join(" - ").trim() };
    }
    return { artist: "LOCAL FILE", title: base || filename };
  }

  async function walkDirectoryHandle(dirHandle, prefix, out) {
    for await (const [name, handle] of dirHandle.entries()) {
      if (name.startsWith(".")) continue;
      const relPath = prefix ? `${prefix}/${name}` : name;
      if (handle.kind === "directory") {
        await walkDirectoryHandle(handle, relPath, out);
      } else if (handle.kind === "file" && hasAudioExt(name)) {
        out.push({ name, relPath, handle, file: null });
      }
    }
  }

  function fromFileList(fileList) {
    const out = [];
    for (const file of fileList) {
      if (!hasAudioExt(file.name)) continue;
      const relPath = file.webkitRelativePath || file.name;
      out.push({ name: file.name, relPath, handle: null, file });
    }
    return out;
  }

  async function resolveFile(entry) {
    if (entry.file) return entry.file;
    if (entry.handle) {
      entry.file = await entry.handle.getFile();
      return entry.file;
    }
    return null;
  }

  function switchToPlayerView() {
    const playerNav = document.querySelector('.nav-button[data-view="player"]');
    playerNav?.click();
  }

  async function loadTrackIntoDeck(track) {
    const file = await resolveFile(track);
    if (!file) {
      showToast("Could not read local audio file");
      return;
    }

    const numLabel = `TRACK ${String(track.index).padStart(2, "0")}`;
    if (playerTrackNum) playerTrackNum.textContent = numLabel;
    if (playerTrackName) playerTrackName.textContent = track.title;
    if (playerArtist) playerArtist.textContent = track.artist;
    if (miniTrackName) miniTrackName.textContent = track.title;
    if (miniArtist) miniArtist.textContent = track.artist;
    if (memoryIdentity) memoryIdentity.textContent = `${track.artist} — ${track.title}`;
    if (memoryFolderPaths) memoryFolderPaths.textContent = track.relPath;

    if (window.GrainDelayAudio?.loadFile) {
      await window.GrainDelayAudio.loadFile(file);
    } else if (audioInput) {
      const dt = new DataTransfer();
      dt.items.add(file);
      audioInput.files = dt.files;
      audioInput.dispatchEvent(new Event("change", { bubbles: true }));
    }

    switchToPlayerView();
    showToast(`Loaded ${track.title}`);
  }

  function renderScannedList() {
    if (!trackListEl) return;
    const q = (searchInput?.value || "").trim().toLowerCase();
    const filtered = q
      ? scannedTracks.filter(
          (t) =>
            t.title.toLowerCase().includes(q) ||
            t.artist.toLowerCase().includes(q) ||
            t.relPath.toLowerCase().includes(q)
        )
      : scannedTracks;

    trackListEl.innerHTML = "";
    if (!filtered.length) {
      if (emptyStateEl) emptyStateEl.hidden = false;
      if (resultCountEl) resultCountEl.textContent = "0 TRACKS";
      return;
    }

    if (emptyStateEl) emptyStateEl.hidden = true;
    if (resultCountEl) {
      resultCountEl.textContent = `${filtered.length} TRACK${filtered.length === 1 ? "" : "S"} · ${activeFolderName || "LOCAL"}`;
    }

    filtered.forEach((track) => {
      const row = document.createElement("button");
      row.type = "button";
      row.className = "track-row scanned-track-row";
      row.style.cssText =
        "display:grid;grid-template-columns:44px 1fr 70px 60px 80px;gap:8px;width:100%;text-align:left;padding:10px;border:1px solid rgba(255,145,77,0.2);background:rgba(16,11,9,0.85);color:#f6e7d8;cursor:pointer;margin-bottom:6px;border-radius:4px;";
      row.innerHTML = `
        <span>${String(track.index).padStart(2, "0")}</span>
        <span><strong>${track.title}</strong><br><small style="opacity:.7">${track.artist} · ${track.relPath}</small></span>
        <span>${track.ext}</span>
        <span>${track.sizeMb} MB</span>
        <span>LOAD ▶</span>
      `;
      row.addEventListener("click", () => loadTrackIntoDeck(track));
      trackListEl.appendChild(row);
    });
  }

  function finalizeScan(rawEntries, folderName, elapsedMs) {
    rawEntries.sort((a, b) => a.relPath.localeCompare(b.relPath));
    activeFolderName = folderName || "LOCAL FOLDER";
    scannedTracks = rawEntries.map((item, idx) => {
      const parsed = parseArtistTitle(item.name);
      const ext = item.name.slice(item.name.lastIndexOf(".") + 1).toUpperCase();
      const sizeBytes = item.file ? item.file.size : 0;
      return {
        id: `local-${idx + 1}`,
        index: idx + 1,
        name: item.name,
        relPath: item.relPath,
        ext,
        sizeMb: sizeBytes ? (sizeBytes / (1024 * 1024)).toFixed(1) : "—",
        artist: parsed.artist,
        title: parsed.title,
        handle: item.handle,
        file: item.file,
      };
    });

    if (collectionStatusEl) {
      collectionStatusEl.textContent = `${activeFolderName.toUpperCase()} · ${scannedTracks.length} TRACKS (${elapsedMs}ms)`;
    }

    renderScannedList();
    showToast(`Scanned ${scannedTracks.length} tracks in ${elapsedMs}ms`);
  }

  scanBtn?.addEventListener("click", async () => {
    const start = performance.now();
    if (typeof window.showDirectoryPicker === "function") {
      try {
        const dirHandle = await window.showDirectoryPicker({ mode: "read" });
        const entries = [];
        await walkDirectoryHandle(dirHandle, "", entries);
        const elapsedMs = Math.round(performance.now() - start);
        finalizeScan(entries, dirHandle.name, elapsedMs);
        return;
      } catch (err) {
        if (err?.name === "AbortError") return;
      }
    }
    fallbackInput?.click();
  });

  fallbackInput?.addEventListener("change", (e) => {
    const files = e.target.files;
    if (!files || !files.length) return;
    const start = performance.now();
    const firstRel = files[0].webkitRelativePath || "";
    const folderName = firstRel.includes("/") ? firstRel.split("/")[0] : "LOCAL FOLDER";
    const entries = fromFileList(files);
    const elapsedMs = Math.round(performance.now() - start);
    finalizeScan(entries, folderName, elapsedMs);
    e.target.value = "";
  });

  searchInput?.addEventListener("input", () => {
    if (scannedTracks.length) renderScannedList();
  });

  const prevBtn = document.getElementById("previousButton");
  const nextBtn = document.getElementById("nextButton");

  function getCurrentScannedIndex() {
    const currentNum = Number((playerTrackNum?.textContent || "").replace(/\D+/g, ""));
    return scannedTracks.findIndex((t) => t.index === currentNum);
  }

  prevBtn?.addEventListener(
    "click",
    (e) => {
      if (!scannedTracks.length) return;
      const idx = getCurrentScannedIndex();
      if (idx === -1) return;
      e.stopImmediatePropagation();
      const target = scannedTracks[(idx - 1 + scannedTracks.length) % scannedTracks.length];
      loadTrackIntoDeck(target);
    },
    true
  );

  nextBtn?.addEventListener(
    "click",
    (e) => {
      if (!scannedTracks.length) return;
      const idx = getCurrentScannedIndex();
      if (idx === -1) return;
      e.stopImmediatePropagation();
      const target = scannedTracks[(idx + 1) % scannedTracks.length];
      loadTrackIntoDeck(target);
    },
    true
  );
})();
