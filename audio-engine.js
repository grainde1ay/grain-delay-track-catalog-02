// audio-engine.js — Real Audio Playback, Waveform, Filename Metadata & Safe Button Binding
(() => {
  const audioInput = document.getElementById("audioFileInput") || document.querySelector('input[type="file"][accept*="audio"]');
  const audioButtonText = document.getElementById("audioButtonText");
  const visualStatus = document.getElementById("visualAudioStatus");
  const canvas = document.getElementById("visualMemoryWaveform");
  const ctx = canvas?.getContext("2d");

  const playBtn = document.getElementById("transportPlayButton") || document.querySelector('[aria-label="Play"], [aria-label="Pause"]');
  const miniPlayBtn = document.getElementById("miniPlayButton");
  const playerModeBadge = document.getElementById("playerModeBadge");

  const metricLength = document.getElementById("metricLength");
  const elapsedTime = document.getElementById("elapsedTime");
  const totalTime = document.getElementById("totalTime");
  const waveEnd = document.getElementById("waveEnd");
  const miniTime = document.getElementById("miniTime");
  const waveProgress = document.getElementById("waveProgress");
  const wavePlayhead = document.getElementById("wavePlayhead");
  const miniProgress = document.getElementById("miniProgress");
  const waveformWrap = document.getElementById("waveformWrap");
  const waveformMode = document.getElementById("waveformMode");

  const playerTrackNum = document.getElementById("playerTrackNumber");
  const playerTrackName = document.getElementById("playerTrackName");
  const playerArtist = document.getElementById("playerArtist");
  const miniTrackName = document.getElementById("miniTrackName");
  const miniArtist = document.getElementById("miniArtist");
  const memoryIdentity = document.getElementById("memoryIdentity");

  // Visible DOM <audio> element (hidden visually, inspectable in DevTools)
  let audio = document.getElementById("grainDelayAudioEl");
  if (!audio) {
    audio = document.createElement("audio");
    audio.id = "grainDelayAudioEl";
    audio.preload = "metadata";
    audio.hidden = true;
    document.body.appendChild(audio);
  }

  let audioCtx = null;
  let objectUrl = null;
  let peaks = [];
  let rafId = null;
  let currentFile = null;

  function normalizeStem(filename = "") {
    return filename
      .replace(/\.[^.]+$/, "")
      .replace(/[_]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLowerCase();
  }

  function parseArtistTitle(filename = "") {
    const base = filename.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").trim();
    const parts = base.split(/\s+-\s+/);
    if (parts.length >= 2) {
      return {
        artist: parts[0].trim(),
        title: parts.slice(1).join(" - ").trim(),
        stem: normalizeStem(filename),
      };
    }
    return {
      artist: "LOCAL FILE",
      title: base || "UNTITLED",
      stem: normalizeStem(filename),
    };
  }

  function formatTime(sec) {
    if (!Number.isFinite(sec) || sec < 0) return "--:--";
    const m = Math.floor(sec / 60);
    const s = Math.floor(sec % 60);
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }

  function setPlayStateUI(isPlaying) {
    const icon = isPlaying ? "⏸" : "▶";
    const label = isPlaying ? "Pause" : "Play";
    [playBtn, miniPlayBtn].forEach((btn) => {
      if (!btn) return;
      btn.textContent = icon;
      btn.setAttribute("aria-label", label);
    });
  }

  function drawWaveform(progress = 0) {
    if (!ctx || !canvas) return;
    const { width, height } = canvas;
    ctx.clearRect(0, 0, width, height);

    ctx.fillStyle = "rgba(255, 130, 60, 0.14)";
    ctx.fillRect(0, Math.floor(height / 2), width, 1);

    if (!peaks.length) return;

    const barCount = peaks.length;
    const barWidth = width / barCount;
    const mid = height / 2;

    for (let i = 0; i < barCount; i++) {
      const ratio = i / barCount;
      const amp = Math.max(2, peaks[i] * (mid - 4));
      ctx.fillStyle = ratio <= progress ? "#ff7a33" : "rgba(255, 145, 77, 0.35)";
      ctx.fillRect(i * barWidth, mid - amp, Math.max(1, barWidth - 1), amp * 2);
    }

    const x = Math.min(width - 2, Math.max(0, progress * width));
    ctx.fillStyle = "#fff2d6";
    ctx.fillRect(x, 0, 2, height);
  }

  function syncProgress() {
    if (!audio.duration || !Number.isFinite(audio.duration)) return;
    const ratio = audio.currentTime / audio.duration;
    const pct = `${(ratio * 100).toFixed(2)}%`;

    if (elapsedTime) elapsedTime.textContent = formatTime(audio.currentTime);
    if (miniTime) miniTime.textContent = formatTime(audio.currentTime);
    if (waveProgress) waveProgress.style.width = pct;
    if (wavePlayhead) wavePlayhead.style.left = pct;
    if (miniProgress) miniProgress.style.width = pct;
    if (waveformWrap) waveformWrap.setAttribute("aria-valuenow", String(Math.round(ratio * 100)));

    drawWaveform(ratio);

    if (!audio.paused) {
      rafId = requestAnimationFrame(syncProgress);
    }
  }

  async function computePeaks(file) {
    if (!audioCtx) {
      audioCtx = new (window.AudioContext || window.webkitAudioContext)();
    }
    const arrayBuffer = await file.arrayBuffer();
    const audioBuffer = await audioCtx.decodeAudioData(arrayBuffer);

    const ch0 = audioBuffer.getChannelData(0);
    const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : ch0;
    const samples = 256;
    const blockSize = Math.max(1, Math.floor(ch0.length / samples));
    const out = new Array(samples).fill(0);

    for (let i = 0; i < samples; i++) {
      let max = 0;
      const start = i * blockSize;
      const end = Math.min(ch0.length, start + blockSize);
      for (let j = start; j < end; j += 16) {
        const val = (Math.abs(ch0[j] || 0) + Math.abs(ch1[j] || 0)) * 0.5;
        if (val > max) max = val;
      }
      out[i] = max;
    }

    const peakMax = Math.max(...out, 0.01);
    return out.map((v) => v / peakMax);
  }

  function applyFilenameIdentity(file, options = {}) {
    const parsed = parseArtistTitle(file.name);
    if (playerTrackName) playerTrackName.textContent = parsed.title;
    if (playerArtist) playerArtist.textContent = parsed.artist;
    if (miniTrackName) miniTrackName.textContent = parsed.title;
    if (miniArtist) miniArtist.textContent = parsed.artist;
    if (memoryIdentity) memoryIdentity.textContent = `${parsed.artist} — ${parsed.title}`;
    if (playerTrackNum && !options.preserveTrackNumber) {
      playerTrackNum.textContent = `STEM · ${parsed.stem.slice(0, 14).toUpperCase()}`;
    }
    window.dispatchEvent(
      new CustomEvent("graindelay:trackloaded", { detail: { file, parsed } })
    );
  }

  async function loadFile(file, options = {}) {
    if (!file) return;
    currentFile = file;

    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = URL.createObjectURL(file);
    audio.src = objectUrl;
    audio.load();
    peaks = [];
    drawWaveform(0);

    applyFilenameIdentity(file, options);

    if (visualStatus) visualStatus.textContent = `ANALYZING: ${file.name}`;
    if (audioButtonText) audioButtonText.textContent = "CHANGE AUDIO";
    if (playerModeBadge) playerModeBadge.textContent = "TRIAGE AUDIO";
    if (waveformMode) waveformMode.textContent = "· LOCAL FILE";

    audio.onloadedmetadata = () => {
      const len = formatTime(audio.duration);
      if (metricLength) metricLength.textContent = len;
      if (totalTime) totalTime.textContent = len;
      if (waveEnd) waveEnd.textContent = len;
      syncProgress();
    };

    try {
      peaks = await computePeaks(file);
      drawWaveform(0);
      if (visualStatus) visualStatus.textContent = `LOADED: ${file.name}`;
      canvas?.setAttribute("aria-label", `Waveform for ${file.name}`);
    } catch {
      if (visualStatus) {
        visualStatus.textContent = `PLAYBACK READY (Waveform decode skipped: ${file.name})`;
      }
    }
  }

  function handleFileSelect(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    e.stopImmediatePropagation();
    loadFile(file);
  }

  function togglePlay() {
    if (!audio.src) return;
    if (audio.paused) {
      audio.play().catch((err) => console.error("Playback failed:", err));
    } else {
      audio.pause();
    }
  }

  function seekFromClick(e, el) {
    if (!audio.duration || !el) return;
    const rect = el.getBoundingClientRect();
    const ratio = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    audio.currentTime = ratio * audio.duration;
    syncProgress();
  }

  audioInput?.addEventListener("change", handleFileSelect, true);

  [playBtn, miniPlayBtn].forEach((btn) => {
    btn?.addEventListener(
      "click",
      (e) => {
        if (!audio.src) return;
        e.stopImmediatePropagation();
        togglePlay();
      },
      true
    );
  });

  canvas?.addEventListener("click", (e) => seekFromClick(e, canvas));
  waveformWrap?.addEventListener("click", (e) => seekFromClick(e, waveformWrap));

  audio.addEventListener("play", () => {
    setPlayStateUI(true);
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(syncProgress);
  });

  audio.addEventListener("pause", () => {
    setPlayStateUI(false);
    cancelAnimationFrame(rafId);
  });

  audio.addEventListener("ended", () => {
    setPlayStateUI(false);
    syncProgress();
  });

  document.addEventListener("keydown", (e) => {
    const tag = document.activeElement?.tagName;
    if (["INPUT", "TEXTAREA", "SELECT"].includes(tag)) return;

    if (e.code === "Space" && audio.src) {
      e.preventDefault();
      togglePlay();
    } else if (e.code === "ArrowLeft" && audio.duration) {
      e.preventDefault();
      audio.currentTime = Math.max(0, audio.currentTime - 5);
      syncProgress();
    } else if (e.code === "ArrowRight" && audio.duration) {
      e.preventDefault();
      audio.currentTime = Math.min(audio.duration, audio.currentTime + 5);
      syncProgress();
    }
  });

  window.GrainDelayAudio = {
    loadFile,
    normalizeStem,
    parseArtistTitle,
    getCurrentFile: () => currentFile,
    getCurrentTime: () => (audio.src ? audio.currentTime : null),
    getDuration: () => (audio.duration && Number.isFinite(audio.duration) ? audio.duration : 0),
    seekTo: (sec) => {
      if (!audio.duration || !Number.isFinite(sec)) return false;
      audio.currentTime = Math.min(audio.duration, Math.max(0, sec));
      syncProgress();
      return true;
    },
    isPlaying: () => !audio.paused && Boolean(audio.src),
  };
})();
