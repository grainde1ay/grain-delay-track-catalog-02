// hot-cues.js — CDJ/XDJ Hot Cue LEDs, Clean Pad Labels, Waveform Markers & Persistence
(() => {
  const STORAGE_KEY = "grain_delay_hot_cues_v1";
  const PAD_LETTERS = ["A", "B", "C", "D", "E", "F", "G", "H"];

  const COLOR_MAP = {
    red:     { label: "RED",     hex: "#ff3b30" },
    orange:  { label: "ORANGE",  hex: "#ff8c1a" },
    ember:   { label: "EMBER",   hex: "#ff5a1f" },
    gold:    { label: "GOLD",    hex: "#ffd400" },
    green:   { label: "GREEN",   hex: "#2fd66d" },
    aqua:    { label: "AQUA",    hex: "#18d2e8" },
    blue:    { label: "BLUE",    hex: "#3b82f6" },
    pink:    { label: "PINK",    hex: "#e84393" },
    hotspot: { label: "HOTSPOT", hex: "#fff2d6" },
  };

  const DEFAULT_PAD_COLORS = [
    "red", "orange", "ember", "gold", "green", "aqua", "blue", "pink",
  ];

  const gridEl = document.getElementById("hotCueGrid");
  const markersEl = document.getElementById("cueMarkers");
  const editorEl = document.getElementById("cueEditor");
  const headingEl = document.getElementById("cueEditorHeading");
  const timeReadoutEl = document.getElementById("cueEditorTime");
  const formEl = document.getElementById("cueNoteForm");
  const timeInputEl = document.getElementById("cueTimestampInput");
  const noteInputEl = document.getElementById("cueNoteInput");
  const colorSelectEl = document.getElementById("cueColorInput");
  const clearBtn = document.getElementById("clearCueButton");
  const cueBtn = document.getElementById("cueButton");

  if (!gridEl) return;

  let activeTrackId = "track-01";
  let selectedPadIndex = 0;
  let state = loadState();

  function loadState() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
    } catch {
      return {};
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {}
  }

  function getTrackCues(trackId) {
    if (!state[trackId]) {
      state[trackId] = PAD_LETTERS.map((letter, i) => ({
        pad: letter,
        timeSec: null,
        note: "",
        color: DEFAULT_PAD_COLORS[i] || "ember",
      }));
    }
    return state[trackId];
  }

  function formatMmSs(sec) {
    if (typeof sec !== "number" || !Number.isFinite(sec) || sec < 0) return "--:--";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function parseMmSs(str) {
    const clean = (str || "").trim();
    const match = /^(\d{1,3}):([0-5]\d)$/.exec(clean);
    if (!match) return null;
    return Number(match[1]) * 60 + Number(match[2]);
  }

  function ensureColorOptions() {
    if (!colorSelectEl) return;
    const current = colorSelectEl.value;
    const existing = new Set([...colorSelectEl.options].map((o) => o.value));
    Object.entries(COLOR_MAP).forEach(([key, cfg]) => {
      if (!existing.has(key)) {
        const opt = document.createElement("option");
        opt.value = key;
        opt.textContent = cfg.label;
        colorSelectEl.appendChild(opt);
      }
    });
    if (current && COLOR_MAP[current]) colorSelectEl.value = current;
  }

  function injectPadStyles() {
    if (document.getElementById("cdjHotCueStyles")) return;
    const style = document.createElement("style");
    style.id = "cdjHotCueStyles";
    style.textContent = `
      .hot-cue-grid {
        display: grid;
        grid-template-columns: repeat(4, minmax(0, 1fr));
        gap: 8px;
      }
      .cdj-cue-pad {
        position: relative;
        display: flex;
        flex-direction: column;
        align-items: flex-start;
        gap: 3px;
        padding: 9px 10px;
        border-radius: 6px;
        border: 1px solid rgba(255, 160, 100, 0.22);
        background: rgba(18, 12, 10, 0.85);
        color: #f6e7d8;
        cursor: pointer;
        text-align: left;
        min-height: 58px;
        transition: transform 0.08s ease, border-color 0.12s ease, box-shadow 0.12s ease;
      }
      .cdj-cue-pad.is-set {
        border-color: var(--cue-color, #ff5a1f);
        background: color-mix(in srgb, var(--cue-color, #ff5a1f) 18%, #140c09);
        box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--cue-color, #ff5a1f) 45%, transparent);
      }
      .cdj-cue-pad.is-selected {
        outline: 2px solid #fff2d6;
        outline-offset: 1px;
      }
      .cdj-cue-top {
        display: flex;
        align-items: center;
        justify-content: space-between;
        width: 100%;
        font-size: 12px;
        font-weight: 700;
        letter-spacing: 0.06em;
      }
      .cdj-cue-dot {
        width: 8px;
        height: 8px;
        border-radius: 999px;
        background: var(--cue-color, #ff5a1f);
        opacity: 0.45;
      }
      .cdj-cue-pad.is-set .cdj-cue-dot {
        opacity: 1;
        box-shadow: 0 0 8px var(--cue-color, #ff5a1f);
      }
      .cdj-cue-time {
        font-size: 11px;
        font-variant-numeric: tabular-nums;
        opacity: 0.85;
      }
      .cdj-cue-note {
        font-size: 10px;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
        max-width: 100%;
        opacity: 0.72;
      }
      .cue-markers {
        position: relative;
        width: 100%;
        height: 100%;
        pointer-events: none;
      }
      .cdj-wave-cue {
        position: absolute;
        top: 0;
        bottom: 0;
        width: 2px;
        background: var(--cue-color, #ff5a1f);
        transform: translateX(-1px);
      }
      .cdj-wave-cue::after {
        content: attr(data-pad);
        position: absolute;
        top: 2px;
        left: 3px;
        font-size: 9px;
        font-weight: 700;
        color: var(--cue-color, #ff5a1f);
        line-height: 1;
      }
    `;
    document.head.appendChild(style);
  }

  function syncEditor() {
    const cues = getTrackCues(activeTrackId);
    const cue = cues[selectedPadIndex];
    if (!cue || !editorEl) return;

    editorEl.hidden = false;
    if (headingEl) headingEl.textContent = `HOT CUE ${cue.pad}`;
    if (timeReadoutEl) timeReadoutEl.textContent = formatMmSs(cue.timeSec);
    if (timeInputEl) timeInputEl.value = cue.timeSec != null ? formatMmSs(cue.timeSec) : "";
    if (noteInputEl) noteInputEl.value = cue.note || "";
    if (colorSelectEl) colorSelectEl.value = COLOR_MAP[cue.color] ? cue.color : "ember";
  }

  function renderMarkers(cues, duration) {
    if (!markersEl) return;
    markersEl.innerHTML = "";
    if (!duration || !Number.isFinite(duration)) return;

    cues.forEach((cue) => {
      if (cue.timeSec == null) return;
      const pct = Math.min(100, Math.max(0, (cue.timeSec / duration) * 100));
      const marker = document.createElement("span");
      marker.className = "cdj-wave-cue";
      marker.dataset.pad = cue.pad;
      marker.style.left = `${pct}%`;
      marker.style.setProperty("--cue-color", (COLOR_MAP[cue.color] || COLOR_MAP.ember).hex);
      markersEl.appendChild(marker);
    });
  }

  function renderGrid() {
    const cues = getTrackCues(activeTrackId);
    gridEl.innerHTML = "";

    cues.forEach((cue, idx) => {
      const btn = document.createElement("button");
      btn.type = "button";
      const cfg = COLOR_MAP[cue.color] || COLOR_MAP.ember;
      const isSet = cue.timeSec != null;

      btn.className = [
        "cdj-cue-pad",
        isSet ? "is-set" : "",
        idx === selectedPadIndex ? "is-selected" : "",
      ]
        .filter(Boolean)
        .join(" ");

      btn.style.setProperty("--cue-color", cfg.hex);
      const noteHtml = cue.note ? `<span class="cdj-cue-note">${cue.note}</span>` : "";

      btn.innerHTML = `
        <span class="cdj-cue-top"><span>${cue.pad}</span><span class="cdj-cue-dot"></span></span>
        <span class="cdj-cue-time">${isSet ? formatMmSs(cue.timeSec) : "EMPTY"}</span>
        ${noteHtml}
      `;

      btn.addEventListener("click", () => handlePadClick(idx));
      gridEl.appendChild(btn);
    });

    const audioEl = document.querySelector("audio");
    renderMarkers(cues, audioEl?.duration || 0);
    syncEditor();
  }

  function handlePadClick(index) {
    const cues = getTrackCues(activeTrackId);
    const cue = cues[index];
    const audioApi = window.GrainDelayAudio;
    const nowSec = audioApi?.getCurrentTime?.();

    const wasSelected = selectedPadIndex === index;
    selectedPadIndex = index;

    if (cue.timeSec == null) {
      cue.timeSec = typeof nowSec === "number" ? Number(nowSec.toFixed(2)) : 0;
      saveState();
    } else if (wasSelected && audioApi?.seekTo) {
      audioApi.seekTo(cue.timeSec);
    }

    renderGrid();
  }

  formEl?.addEventListener("submit", (e) => {
    e.preventDefault();
    const cues = getTrackCues(activeTrackId);
    const cue = cues[selectedPadIndex];
    if (!cue) return;

    const parsed = parseMmSs(timeInputEl?.value || "");
    if (parsed !== null) cue.timeSec = parsed;
    cue.note = (noteInputEl?.value || "").trim();
    if (colorSelectEl && COLOR_MAP[colorSelectEl.value]) {
      cue.color = colorSelectEl.value;
    }

    saveState();
    renderGrid();
  });

  clearBtn?.addEventListener("click", () => {
    const cues = getTrackCues(activeTrackId);
    const cue = cues[selectedPadIndex];
    if (!cue) return;

    cue.timeSec = null;
    cue.note = "";
    saveState();
    renderGrid();
  });

  cueBtn?.addEventListener("click", () => {
    const cues = getTrackCues(activeTrackId);
    const cue = cues.find((c) => c.timeSec != null);
    if (cue && window.GrainDelayAudio?.seekTo) {
      window.GrainDelayAudio.seekTo(cue.timeSec);
    }
  });

  const trackNumEl = document.getElementById("playerTrackNumber");
  if (trackNumEl) {
    const observer = new MutationObserver(() => {
      const slug = (trackNumEl.textContent || "track-01").toLowerCase().replace(/\s+/g, "-");
      if (slug !== activeTrackId) {
        activeTrackId = slug;
        selectedPadIndex = 0;
        renderGrid();
      }
    });
    observer.observe(trackNumEl, { childList: true, characterData: true, subtree: true });
  }

  ensureColorOptions();
  injectPadStyles();
  renderGrid();
})();
