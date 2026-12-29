"use strict";

const referenceTracks = [
  { id: "morsal-alterations", title: "Alterations", artist: "Morsal", bpm: 130, key: "7A", duration: 395, source: "REFERENCE SET", type: "TRACK" },
  { id: "claudio-ebony-feathers", title: "Ebony Feathers", artist: "Claudio PRC", bpm: 130, key: "—", duration: null, source: "REFERENCE SET", type: "TRACK" },
  { id: "peryl-specular-echoes", title: "Specular Echoes", artist: "Peryl", bpm: 134, key: "11B", duration: null, source: "REFERENCE SET", type: "TRACK" },
  { id: "scenario", title: "Scenario", artist: "Marcel Dettmann & Ben Klock", bpm: 127, key: "9A", duration: null, source: "REFERENCE SET", type: "TRACK" },
  { id: "ultimately-amotik-remix", title: "Ultimately (Amotik Remix)", artist: "Ben Klock & Fadi Mohem feat. Coby Sey", bpm: 136, key: "7A", duration: null, source: "REFERENCE SET", type: "TRACK" },
  { id: "second-mersenne", title: "Second Mersenne", artist: "Will & Ink", bpm: 136, key: "5A", duration: null, source: "REFERENCE SET", type: "TRACK" },
  { id: "mirror-phase", title: "Mirror Phase", artist: "Efdemin", bpm: 133, key: "6B", duration: null, source: "REFERENCE SET", type: "TRACK" },
  { id: "adsath", title: "Adsath", artist: "Amotik", bpm: 141, key: "11B", duration: null, source: "REFERENCE SET", type: "TRACK" },
  { id: "last-transmission", title: "Last Transmission", artist: "Audio Units", bpm: 140, key: "9A", duration: null, source: "REFERENCE SET", type: "TRACK" },
  { id: "half-bearded-man", title: "The Half Bearded Man", artist: "Fergus Sweetland", bpm: 140, key: "9A", duration: null, source: "REFERENCE SET", type: "TRACK" },
  { id: "dawning", title: "Dawning", artist: "Marcel Dettmann & Ben Klock", bpm: 125, key: "11A", duration: null, source: "REFERENCE SET", type: "TRACK" },
  { id: "mekong-delta", title: "Mekong Delta", artist: "Len Faki", bpm: 129, key: "9B", duration: null, source: "REFERENCE SET", type: "TRACK" },
  { id: "wind-whisper", title: "Wind Whisper (Andy Martin Remix)", artist: "Nadia Struiwigh", bpm: 140, key: "11A", duration: null, source: "REFERENCE SET", type: "TRACK" },
  { id: "lipstick-cigarettes", title: "Lipstick and Cigarettes", artist: "Architectural", bpm: null, key: "10A", duration: null, source: "DECK TOOL", type: "TOOL" },
  { id: "zeitgeber-tools", title: "Seventeen Zero Four / Twenty Zero Two", artist: "Zeitgeber (Speedy J & Lucy)", bpm: null, key: "—", duration: null, source: "DECK TOOL", type: "TOOL" }
];

const knownLabels = [
  "DARK", "HYP", "SUSP", "EUPHORIC", "PEAK", "DISCO", "LOOPY",
  "VOCALS", "PSY", "GROOVE", "DRIVING", "STRESS", "BREAK BEAR",
  "GOOFY", "OPENING", "STARTING", "CLOSING", "INSTRUMENTAL"
];
const genreSuggestions = ["Techno", "House", "Breaks", "Disco", "Electro", "Jungle", "Ambient", "Trance"];
const categoryBranches = {
  "EUPHORIC 01": ["ALARM", "BREAKBEATS", "CHEEKY", "DISCO", "EUPHORIC", "GROOVE", "HEAVY", "HYPNOTIC", "JUNGLE", "OPENING", "SUSPENSE", "TECHNO"],
  "DARK 01": ["ALARM", "EUPHORIC", "GROOVE", "HEAVY", "HYPNOTIC", "SUSPENSE"],
  "GROOVE 02": ["ALARM", "CHEAKY", "DISCO", "EUPHORIC", "G", "HEAVY", "HYPNOTIC", "JUNGLE", "PLAY", "SUSPENSE"]
};
const exampleCategoryPaths = Object.entries(categoryBranches).flatMap(([parent, children]) => [
  parent,
  ...children.map((child) => `${parent} / ${child}`)
]);
const quickCategoryPaths = ["EUPHORIC 01", "DARK 01", "GROOVE 02", "EUPHORIC 01 / GROOVE"];
const stages = [
  { id: "OPENING", label: "OPENING" },
  { id: "01", label: "01 BUILD" },
  { id: "02", label: "02 MIDDLE" },
  { id: "03", label: "03 PEAK" },
  { id: "CLOSING", label: "CLOSING" }
];
const filterOptions = [
  { id: "all", label: "ALL TRACKS" },
  { id: "unreviewed", label: "TO REVIEW" },
  { id: "sort", label: "SORT" },
  { id: "tools", label: "DECK TOOLS" },
  ...knownLabels.map((label) => ({ id: `tag:${label}`, label }))
];
const storageKey = "grain-delay-catalog-prototype-v1";

let tracks = referenceTracks.map((track) => ({
  ...track,
  stages: [],
  tags: [],
  energy: null,
  bass: null,
  approved: false,
  dateAdded: "",
  genre: "",
  comments: "",
  location: "",
  cues: {},
  waveformPeaks: null,
  waveformFileName: ""
}));
let rekordboxLibrary = [];
let rekordboxProduct = { Name: "rekordbox", Version: "6.0.0", Company: "AlphaTheta" };
let currentTrackId = tracks[0].id;
let activeFilter = "all";
let activeLayout = "list";
let currentView = "browse";
let isPlaying = false;
let shuffleEnabled = true;
let playheadSeconds = 0;
let tempoPercent = 0;
let keyLockEnabled = false;
let activeCueSlot = null;
let recentTrackIds = [];
let playedInShuffle = new Set();
let toastTimer = null;
let playbackTimer = null;
let audioAnalysisContext = null;
let pendingCueSlot = null;
let streamPositionKnown = false;
let streamPlaybackSeconds = 0;
let activeStreamTrackId = "";
let activeStreamController = null;
let activeSoundCloudWidget = null;
let spotifyApiPromise = null;
let soundCloudApiPromise = null;
let streamMetadataUrl = "";

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => Array.from(document.querySelectorAll(selector));

const trackList = $("#trackList");
const recentTrackList = $("#recentTrackList");
const emptyState = $("#emptyState");
const searchInput = $("#searchInput");
const waveform = $("#waveform");
const wavePlayhead = $("#wavePlayhead");
const waveProgress = $("#waveProgress");
const waveformWrap = $("#waveformWrap");
const cueMarkers = $("#cueMarkers");
const xmlInput = $("#xmlInput");
const recentXmlInput = $("#recentXmlInput");
const audioFileInput = $("#audioFileInput");
const streamUrlInput = $("#streamUrlInput");

function readSavedState() {
  try {
    const raw = localStorage.getItem(storageKey);
    return raw ? JSON.parse(raw) : {};
  } catch (error) {
    console.error("Could not read saved prototype data:", error);
    return {};
  }
}

function saveState() {
  const data = {
    selectedTrackId: currentTrackId,
    catalogTracks: tracks,
    rekordboxLibrary,
    rekordboxProduct,
    recentTrackIds,
    tracks: Object.fromEntries(tracks.map((track) => [track.id, {
      stages: track.stages,
      tags: track.tags,
      categoryPaths: track.categoryPaths || [],
      energy: track.energy,
      bass: track.bass,
      approved: track.approved,
      cues: track.cues,
      waveformPeaks: track.waveformPeaks || null,
      waveformFileName: track.waveformFileName || ""
    }]))
  };
  try {
    localStorage.setItem(storageKey, JSON.stringify(data));
  } catch (error) {
    console.error("Could not save prototype data in this browser:", error);
    showToast("Browser storage is unavailable; changes may not persist.");
  }
}

function applySavedState() {
  const saved = readSavedState();
  if (Array.isArray(saved.catalogTracks) && saved.catalogTracks.length) {
    tracks = saved.catalogTracks
      .filter((track) => track && typeof track.id === "string")
      .map((track) => ({
        ...track,
        stages: Array.isArray(track.stages) ? track.stages : [],
        tags: Array.isArray(track.tags) ? track.tags : [],
        cues: track.cues && typeof track.cues === "object" ? track.cues : {}
      }));
    rekordboxLibrary = Array.isArray(saved.rekordboxLibrary) ? saved.rekordboxLibrary : [];
    rekordboxProduct = saved.rekordboxProduct || rekordboxProduct;
    recentTrackIds = Array.isArray(saved.recentTrackIds) ? saved.recentTrackIds.filter((id) => tracks.some((track) => track.id === id)) : [];
    if (tracks.some((track) => track.id === saved.selectedTrackId)) currentTrackId = saved.selectedTrackId;
    return;
  }
  if (!saved.tracks) return;
  rekordboxLibrary = Array.isArray(saved.rekordboxLibrary) ? saved.rekordboxLibrary : [];
  rekordboxProduct = saved.rekordboxProduct || rekordboxProduct;
  recentTrackIds = Array.isArray(saved.recentTrackIds) ? saved.recentTrackIds : [];
  tracks = tracks.map((track) => {
    const stored = saved.tracks[track.id];
    return stored ? { ...track, ...stored } : track;
  });
  if (tracks.some((track) => track.id === saved.selectedTrackId)) currentTrackId = saved.selectedTrackId;
}

function getCurrentTrack() {
  return tracks.find((track) => track.id === currentTrackId) || tracks[0];
}

function parseStreamTrackUrl(value) {
  let url;
  try {
    url = new URL(String(value || "").trim());
  } catch {
    throw new Error("Paste a valid track URL.");
  }
  if (!["https:", "http:"].includes(url.protocol) || url.username || url.password) {
    throw new Error("Use a public HTTPS share link from a supported music service.");
  }
  url.protocol = "https:";
  const host = url.hostname.toLowerCase();
  const parts = url.pathname.split("/").filter(Boolean);
  let provider;
  let providerTrackId;
  const spotifyTrackIndex = parts.indexOf("track");
  if (host === "open.spotify.com" && spotifyTrackIndex >= 0 && parts[spotifyTrackIndex + 1]) {
    provider = "Spotify";
    providerTrackId = parts[spotifyTrackIndex + 1];
  } else if (["music.apple.com", "geo.music.apple.com", "embed.music.apple.com"].includes(host) && parts.includes("song")) {
    provider = "Apple Music";
    providerTrackId = parts[parts.indexOf("song") + 2] || "";
  } else if (host === "soundcloud.com" && parts.length >= 2 && !["sets", "discover", "you"].includes(parts[0])) {
    provider = "SoundCloud";
    providerTrackId = parts.join("/");
  } else if (host.endsWith(".bandcamp.com") && parts[0] === "track" && parts[1]) {
    provider = "Bandcamp";
    providerTrackId = `${host}/${parts[1]}`;
  } else {
    throw new Error("Use a single Spotify, Apple Music, SoundCloud, or Bandcamp track link.");
  }
  url.search = "";
  url.hash = "";
  url.hostname = host === "embed.music.apple.com" ? "music.apple.com" : host;
  return { provider, providerTrackId, canonicalUrl: url.href.replace(/\/$/, "") };
}

function localMetadataSuggestion(info) {
  const url = new URL(info.canonicalUrl);
  const parts = url.pathname.split("/").filter(Boolean);
  const titleFromSlug = (value) => String(value || "").replace(/[-_]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
  if (info.provider === "SoundCloud" && parts.length >= 2) {
    return { title: titleFromSlug(parts.at(-1)), artist: titleFromSlug(parts[0]) };
  }
  if (info.provider === "Bandcamp" && parts[1]) {
    return { title: titleFromSlug(parts[1]), artist: titleFromSlug(url.hostname.split(".")[0]) };
  }
  if (info.provider === "Apple Music") {
    return { title: titleFromSlug(parts[parts.indexOf("song") + 1]), artist: "" };
  }
  return { title: "", artist: "" };
}

async function lookupStreamMetadata(info) {
  let endpoint;
  if (info.provider === "Spotify" || info.provider === "SoundCloud" || info.provider === "Bandcamp") {
    const base = info.provider === "Spotify"
      ? "https://open.spotify.com/oembed"
      : info.provider === "SoundCloud"
        ? "https://soundcloud.com/oembed?format=json"
        : "https://bandcamp.com/oembed?format=json";
    endpoint = `${base}${base.includes("?") ? "&" : "?"}url=${encodeURIComponent(info.canonicalUrl)}`;
  } else if (info.provider === "Apple Music" && /^\d+$/.test(info.providerTrackId)) {
    endpoint = `https://itunes.apple.com/lookup?id=${encodeURIComponent(info.providerTrackId)}`;
  }
  if (!endpoint) return null;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  let response;
  try {
    response = await fetch(endpoint, { signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
  if (!response.ok) throw new Error(`Provider metadata lookup failed (${response.status}).`);
  const metadata = await response.json();
  if (info.provider === "Apple Music") {
    const result = metadata.results?.[0];
    return result ? { title: result.trackName || "", artist: result.artistName || "" } : null;
  }
  return {
    title: metadata.title || "",
    artist: metadata.author_name && metadata.author_name.toLowerCase() !== info.provider.toLowerCase() ? metadata.author_name : ""
  };
}

async function autofillStreamMetadata() {
  const input = streamUrlInput;
  const rawUrl = input.value.trim();
  if (!rawUrl) return null;
  streamMetadataUrl = rawUrl;
  let info;
  try {
    info = parseStreamTrackUrl(input.value);
  } catch (error) {
    $("#streamLinkStatus").textContent = error.message;
    return null;
  }
  const suggestion = localMetadataSuggestion(info);
  $("#streamTitleInput").value ||= suggestion.title;
  $("#streamArtistInput").value ||= suggestion.artist;
  if ($("#streamTitleInput").value.trim() && $("#streamArtistInput").value.trim()) {
    $("#streamLinkStatus").textContent = `${info.provider} link recognized. Check the title and artist before adding.`;
    return info;
  }
  $("#streamLinkStatus").textContent = `${info.provider} link recognized. Looking for track details...`;
  try {
    const metadata = await lookupStreamMetadata(info);
    if (metadata) {
      $("#streamTitleInput").value ||= metadata.title;
      $("#streamArtistInput").value ||= metadata.artist;
      $("#streamLinkStatus").textContent = `Details found for ${info.provider}. Check the title and artist before adding.`;
    } else {
      $("#streamLinkStatus").textContent = `${info.provider} link recognized. Add or confirm the title and artist.`;
    }
  } catch (error) {
    console.warn("Provider metadata lookup was unavailable:", error);
    $("#streamLinkStatus").textContent = `${info.provider} link recognized; provider details were unavailable. Enter the title and artist manually.`;
  }
  return info;
}

function streamTrackIdFor(info) {
  const identity = `${info.provider}:${info.providerTrackId}:${info.canonicalUrl}`;
  let hash = 2166136261;
  for (const character of identity) hash = Math.imul(hash ^ character.charCodeAt(0), 16777619) >>> 0;
  return `stream-${hash.toString(16)}`;
}

async function addStreamTrack(event) {
  event.preventDefault();
  const info = await autofillStreamMetadata();
  if (!info) return;
  const title = $("#streamTitleInput").value.trim();
  const artist = $("#streamArtistInput").value.trim();
  if (!title || !artist) {
    $("#streamLinkStatus").textContent = "Add both the track title and artist before saving this link.";
    showToast("Enter the track title and artist to add this stream.");
    $("#streamTitleInput").focus();
    return;
  }
  const existing = tracks.find((track) => track.streamProvider === info.provider && track.streamTrackId === info.providerTrackId);
  if (existing) {
    currentTrackId = existing.id;
    saveState();
    renderAll();
    setView("player");
    showToast("That track is already in your catalog.");
    return;
  }
  const track = {
    id: streamTrackIdFor(info),
    title,
    artist,
    bpm: null,
    key: "—",
    duration: null,
    source: info.provider.toUpperCase(),
    type: "STREAM",
    streamProvider: info.provider,
    streamTrackId: info.providerTrackId,
    streamUrl: info.canonicalUrl,
    stages: [],
    tags: [],
    categoryPaths: [],
    energy: null,
    bass: null,
    approved: false,
    dateAdded: new Date().toISOString().slice(0, 10),
    genre: "",
    comments: "",
    playlistLabels: [],
    location: "",
    cues: {},
    waveformPeaks: null,
    waveformFileName: "",
    rekordboxMatchId: ""
  };
  tracks.unshift(track);
  currentTrackId = track.id;
  playheadSeconds = 0;
  streamPlaybackSeconds = 0;
  streamPositionKnown = false;
  activeCueSlot = null;
  isPlaying = false;
  saveState();
  renderAll();
  setView("player");
  $("details.add-stream-track").open = false;
  $("#addStreamTrackForm").reset();
  streamMetadataUrl = "";
  $("#streamLinkStatus").textContent = "Add one track at a time. If service details cannot be read, enter the title and artist.";
  showToast(`${info.provider} track added to your catalog.`);
}

function updateStreamPlayback(trackId, seconds, playing) {
  if (trackId !== currentTrackId || !Number.isFinite(seconds) || seconds < 0) return;
  streamPositionKnown = true;
  streamPlaybackSeconds = seconds;
  playheadSeconds = seconds;
  isPlaying = Boolean(playing);
  $("#streamPlaybackPosition").textContent = formatTime(seconds);
  $("#streamPlaybackStatus").textContent = isPlaying
    ? "LIVE POSITION · TAP A–H TO SAVE A CUE"
    : "PAUSED · TAP A–H TO SAVE THIS POSITION";
  $("#miniLed").classList.toggle("playing", isPlaying);
  renderPlayhead();
}

function stopStreamPlayer() {
  $("#streamPlayerHost").replaceChildren();
  $("#streamPlayerPanel").hidden = true;
  activeStreamTrackId = "";
  activeStreamController = null;
  activeSoundCloudWidget = null;
  streamPositionKnown = false;
  streamPlaybackSeconds = 0;
  isPlaying = false;
  $("#miniLed").classList.remove("playing");
  $("#miniPlayButton").textContent = "▶";
}

function loadSpotifyIframeApi() {
  if (spotifyApiPromise) return spotifyApiPromise;
  spotifyApiPromise = new Promise((resolve, reject) => {
    window.onSpotifyIframeApiReady = (api) => resolve(api);
    const script = document.createElement("script");
    script.src = "https://open.spotify.com/embed/iframe-api/v1";
    script.async = true;
    script.onerror = () => reject(new Error("Spotify player API could not be loaded."));
    document.head.append(script);
  });
  return spotifyApiPromise;
}

function loadSoundCloudWidgetApi() {
  if (window.SC?.Widget) return Promise.resolve(window.SC);
  if (soundCloudApiPromise) return soundCloudApiPromise;
  soundCloudApiPromise = new Promise((resolve, reject) => {
    const script = document.createElement("script");
    script.src = "https://w.soundcloud.com/player/api.js";
    script.async = true;
    script.onload = () => window.SC?.Widget
      ? resolve(window.SC)
      : reject(new Error("SoundCloud player API did not initialize."));
    script.onerror = () => reject(new Error("SoundCloud player API could not be loaded."));
    document.head.append(script);
  });
  return soundCloudApiPromise;
}

async function setupSpotifyPlayer(track, host) {
  try {
    const api = await loadSpotifyIframeApi();
    if (activeStreamTrackId !== track.id) return;
    const target = document.createElement("div");
    target.id = `spotify-embed-${track.id.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
    host.replaceChildren(target);
    api.createController(target, {
      uri: `spotify:track:${track.streamTrackId}`,
      height: 152
    }, (controller) => {
      if (activeStreamTrackId !== track.id) return;
      activeStreamController = controller;
      controller.addListener("playback_update", (event) => {
        const data = event.data || {};
        if (Number.isFinite(data.duration) && data.duration > 0) {
          track.duration = data.duration / 1000;
          $("#metricLength").textContent = formatTime(track.duration);
        }
        updateStreamPlayback(track.id, Number(data.position) / 1000, !data.isPaused);
      });
      $("#streamPlaybackStatus").textContent = "Spotify player ready; sign in to Spotify if prompted.";
    });
  } catch (error) {
    console.error("Spotify playback integration could not start:", error);
    $("#streamPlaybackStatus").textContent = "Spotify playback is unavailable here. Open the track on Spotify or enter cue times manually.";
  }
}

async function setupSoundCloudPlayer(track, iframe) {
  try {
    const soundCloud = await loadSoundCloudWidgetApi();
    if (activeStreamTrackId !== track.id) return;
    const widget = soundCloud.Widget(iframe);
    activeSoundCloudWidget = widget;
    widget.bind(soundCloud.Widget.Events.READY, () => {
      if (activeStreamTrackId !== track.id) return;
      widget.getDuration((duration) => {
        if (duration > 0) {
          track.duration = duration / 1000;
          $("#metricLength").textContent = formatTime(track.duration);
        }
      });
      $("#streamPlaybackStatus").textContent = "SoundCloud player ready; tap A–H during playback to save cues.";
    });
    widget.bind(soundCloud.Widget.Events.PLAY_PROGRESS, (event) => {
      updateStreamPlayback(track.id, event.currentPosition / 1000, true);
    });
    widget.bind(soundCloud.Widget.Events.PLAY, () => {
      updateStreamPlayback(track.id, streamPlaybackSeconds, true);
    });
    widget.bind(soundCloud.Widget.Events.PAUSE, () => {
      updateStreamPlayback(track.id, streamPlaybackSeconds, false);
    });
    widget.bind(soundCloud.Widget.Events.FINISH, () => {
      updateStreamPlayback(track.id, streamPlaybackSeconds, false);
    });
  } catch (error) {
    console.error("SoundCloud playback integration could not start:", error);
    $("#streamPlaybackStatus").textContent = "SoundCloud timing is unavailable here. Use MM:SS to enter cue times manually.";
  }
}

function renderStreamPlayer(track) {
  const panel = $("#streamPlayerPanel");
  const host = $("#streamPlayerHost");
  if (!track.streamUrl) {
    panel.hidden = true;
    if (activeStreamTrackId) stopStreamPlayer();
    return;
  }
  if (currentView !== "player") {
    panel.hidden = true;
    return;
  }
  if (activeStreamTrackId === track.id) {
    panel.hidden = false;
    return;
  }
  stopStreamPlayer();
  activeStreamTrackId = track.id;
  panel.hidden = false;
  $("#streamProviderLabel").textContent = track.streamProvider;
  $("#streamOpenLink").href = track.streamUrl;
  $("#streamPlaybackStatus").textContent = "Use the service player. If live time is unavailable, enter cue timestamps manually.";
  $("#streamPlaybackPosition").textContent = "--:--";

  let info;
  try {
    info = parseStreamTrackUrl(track.streamUrl);
  } catch (error) {
    host.innerHTML = `<p class="stream-player-message">${esc(error.message)}</p>`;
    $("#streamPlaybackStatus").textContent = "This saved link is no longer supported.";
    return;
  }
  if (info.provider === "Spotify") {
    host.innerHTML = "";
    setupSpotifyPlayer(track, host);
  } else if (info.provider === "SoundCloud") {
    const iframe = document.createElement("iframe");
    iframe.id = `soundcloud-embed-${track.id.replace(/[^a-zA-Z0-9_-]/g, "-")}`;
    iframe.title = `SoundCloud player for ${track.title} by ${track.artist}`;
    iframe.height = "166";
    iframe.allow = "autoplay";
    iframe.loading = "lazy";
    iframe.src = `https://w.soundcloud.com/player/?url=${encodeURIComponent(info.canonicalUrl)}&auto_play=false&visual=true`;
    host.replaceChildren(iframe);
    setupSoundCloudPlayer(track, iframe);
  } else if (info.provider === "Apple Music") {
    const embedUrl = new URL(info.canonicalUrl);
    embedUrl.hostname = "embed.music.apple.com";
    const iframe = document.createElement("iframe");
    iframe.title = `Apple Music player for ${track.title} by ${track.artist}`;
    iframe.height = "175";
    iframe.allow = "autoplay *; encrypted-media *; fullscreen *; clipboard-write";
    iframe.loading = "lazy";
    iframe.src = embedUrl.href;
    host.replaceChildren(iframe);
    $("#streamPlaybackStatus").textContent = "Apple Music playback is embedded; use the player time to enter cue timestamps.";
  } else {
    host.innerHTML = `<p class="stream-player-message">Bandcamp links open on Bandcamp. Use that player and enter cue timestamps here when ready.</p>`;
    $("#streamPlaybackStatus").textContent = "Bandcamp does not expose player timing here; use manual timestamps.";
  }
}

function formatTime(seconds) {
  if (!Number.isFinite(seconds) || seconds < 0) return "--:--";
  const value = Math.floor(seconds);
  return `${String(Math.floor(value / 60)).padStart(2, "0")}:${String(value % 60).padStart(2, "0")}`;
}

function formatCueTimestamp(seconds) {
  const milliseconds = Math.round((seconds - Math.floor(seconds)) * 1000);
  if (milliseconds >= 1000) return `${formatTime(seconds + 0.001)}.000`;
  return `${formatTime(seconds)}.${String(milliseconds).padStart(3, "0")}`;
}

function parseCueTimestamp(value) {
  const match = String(value || "").trim().match(/^(\d{1,3}):([0-5]\d)(?:\.(\d{1,3}))?$/);
  if (!match) return null;
  return Number(match[1]) * 60 + Number(match[2]) + (match[3] ? Number(`0.${match[3]}`) : 0);
}

function seekStream(track, seconds) {
  if (track.streamProvider === "Spotify" && activeStreamController?.seek) {
    activeStreamController.seek(seconds * 1000);
    return;
  }
  if (track.streamProvider === "SoundCloud" && activeSoundCloudWidget?.seekTo) {
    activeSoundCloudWidget.seekTo(seconds * 1000);
    return;
  }
  $("#streamPlaybackStatus").textContent = "This player does not expose seek controls; use the provider player to jump to the cue.";
  showToast("Use the service player to jump to this saved cue.");
}

function durationFor(track) {
  return Number.isFinite(track.duration) && track.duration > 0 ? track.duration : 360;
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  })[char]);
}

function showToast(message) {
  const toast = $("#toast");
  toast.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 2300);
}

function formatCount(count) {
  return `${count} TRACK${count === 1 ? "" : "S"}`;
}

function getTrackStageText(track) {
  if (!track.stages || track.stages.length === 0) return "SORT";
  return track.stages.map((stage) => stage === "01" ? "01 BUILD" : stage === "02" ? "02 MID" : stage === "03" ? "03 PEAK" : stage).join(" / ");
}

function getTrackTagsText(track) {
  const labels = [...(track.tags || [])];
  if (track.source && track.source !== "REFERENCE SET" && track.source !== "DECK TOOL") labels.push(track.source);
  return labels;
}

function trackMatchesFilter(track, filterId) {
  if (filterId === "all") return true;
  if (filterId === "unreviewed") return !track.approved;
  if (filterId === "sort") return (track.stages.length === 0 && track.tags.length === 0 && !(track.categoryPaths || []).length && track.type !== "TOOL");
  if (filterId === "tools") return track.type === "TOOL";
  if (filterId.startsWith("path:")) {
    const path = filterId.slice(5);
    return (track.categoryPaths || []).some((categoryPath) => categoryPath === path || categoryPath.startsWith(`${path} /`));
  }
  if (filterId.startsWith("tag:")) {
    const label = filterId.slice(4);
    return (track.tags || []).some((tag) => tag === label || tag.startsWith(`${label} `));
  }
  return true;
}

function getVisibleTracks() {
  const query = searchInput.value.trim().toLocaleLowerCase();
  return tracks.filter((track) => {
    const matchesQuery = !query || [
      track.title, track.artist, track.genre, track.comments, track.source,
      ...(track.tags || []), ...(track.stages || []), ...(track.playlistLabels || []), ...(track.categoryPaths || [])
    ].join(" ").toLocaleLowerCase().includes(query);
    return matchesQuery && trackMatchesFilter(track, activeFilter);
  });
}

function renderFilters() {
  const strip = $("#filterStrip");
  const paths = new Set();
  tracks.forEach((track) => (track.categoryPaths || []).forEach((path) => {
    const segments = path.split(" / ");
    segments.forEach((_, index) => paths.add(segments.slice(0, index + 1).join(" / ")));
  }));
  const options = [
    ...filterOptions,
    ...[...paths].sort().map((path) => ({ id: `path:${path}`, label: path }))
  ];
  if (!options.some((option) => option.id === activeFilter)) activeFilter = "all";
  strip.innerHTML = options.map((option) =>
    `<button class="filter-chip${activeFilter === option.id ? " active" : ""}" type="button" data-filter="${esc(option.id)}">${esc(option.label)}</button>`
  ).join("");
}

function trackRowMarkup(track, index) {
  const stageText = getTrackStageText(track);
  const energyText = track.energy == null ? "—" : track.energy;
  const bassText = track.bass == null ? "—" : track.bass;
  const energyColor = track.energy == null ? "" : `style="color:${scoreColor(track.energy)}"`;
  const bassColor = track.bass == null ? "" : `style="color:${scoreColor(track.bass)}"`;
  const reviewText = track.approved ? "OK" : "REV";
  return `
    <div class="track-row${track.id === currentTrackId ? " selected" : ""}" role="button" tabindex="0" data-track-id="${esc(track.id)}" aria-label="Select ${esc(track.title)} by ${esc(track.artist)}">
      <span class="row-number">${String(index + 1).padStart(2, "0")}</span>
      <span class="row-track"><strong>${esc(track.title)}</strong><small>${esc(track.artist)}${track.streamProvider ? ` <span class="stream-source-tag">· ${esc(track.streamProvider)}</span>` : ""} <span class="review-mark${track.approved ? " approved" : ""}">· ${reviewText}</span></small></span>
      <span class="row-meta">${track.bpm == null ? "—" : Number(track.bpm).toFixed(track.bpm % 1 ? 1 : 0)}</span>
      <span class="row-meta">${esc(track.key || "—")}</span>
      <span class="row-stage">${esc(stageText)}</span>
      <span class="row-score${track.energy == null ? " empty" : ""}" ${energyColor}>${energyText}</span>
      <span class="row-score${track.bass == null ? " empty" : ""}" ${bassColor}>${bassText}</span>
      <span class="row-time">${formatTime(track.duration)}</span>
      <button class="row-play" type="button" data-play-id="${esc(track.id)}" aria-label="Play ${esc(track.title)}">▶</button>
    </div>
  `;
}

function renderTrackList(target = trackList, sourceTracks = getVisibleTracks(), showEmpty = true) {
  const list = sourceTracks;
  target.innerHTML = list.map(trackRowMarkup).join("");
  target.classList.toggle("cards", activeLayout === "cards");
  if (target === trackList) {
    emptyState.hidden = list.length > 0 || !showEmpty;
    $("#resultCount").textContent = formatCount(list.length);
  }
  target.querySelectorAll(".track-row").forEach((row) => {
    row.addEventListener("click", (event) => {
      if (event.target.closest(".row-play")) return;
      selectTrack(row.dataset.trackId);
    });
    row.addEventListener("keydown", (event) => {
      if (event.target !== row || !["Enter", " "].includes(event.key)) return;
      event.preventDefault();
      selectTrack(row.dataset.trackId);
    });
  });
  target.querySelectorAll("[data-play-id]").forEach((button) => {
    button.addEventListener("click", (event) => {
      event.stopPropagation();
      selectTrack(button.dataset.playId);
      setView("player");
      togglePlayback(true);
    });
  });
}

function scoreColor(score) {
  return ({ 1: "#9b3d2d", 2: "#d84c2b", 3: "#f27634", 4: "#ffae57", 5: "#fff0cb" })[score] || "#f27634";
}

function renderCurrentTrack() {
  const track = getCurrentTrack();
  if (!track) return;
  const isStreamTrack = Boolean(track.streamUrl);
  const trackIndex = tracks.findIndex((item) => item.id === track.id);
  $("#playerTrackNumber").textContent = `TRACK ${String(trackIndex + 1).padStart(2, "0")}`;
  $("#playerTrackName").textContent = track.title;
  $("#playerArtist").textContent = track.artist;
  $("#metricBpm").textContent = track.bpm == null ? "—" : getAdjustedBpm(track).toFixed(1);
  $("#metricKey").textContent = track.key || "—";
  $("#metricLength").textContent = formatTime(track.duration);
  $("#totalTime").textContent = formatTime(track.duration);
  $("#waveEnd").textContent = formatTime(track.duration);
  $("#metricStage").textContent = track.stages.length ? track.stages.map((stage) => stage === "OPENING" ? "OP" : stage === "01" ? "01" : stage === "02" ? "02" : stage === "03" ? "03" : "CL").join("/") : "SORT";
  $("#reviewState").textContent = track.approved ? "APPROVED" : "NEEDS REVIEW";
  $("#reviewState").style.color = track.approved ? "var(--mint)" : "var(--amber)";
  $("#memoryIdentity").textContent = `${track.artist} — ${track.title}`;
  $("#memoryGenre").textContent = track.genre || "Not in demo data";
  $("#genreInput").value = track.genre || "";
  $("#genreExamples").innerHTML = [...new Set([
    ...genreSuggestions,
    ...tracks.map((item) => item.genre?.trim()).filter(Boolean)
  ])].map((genre) => `<option value="${esc(genre)}"></option>`).join("");
  $("#memoryComments").textContent = track.comments || "Not imported";
  $("#memoryPlaylists").textContent = (track.playlistLabels || []).join(" / ") || "No playlist labels imported";
  $("#memoryFolderPaths").textContent = (track.categoryPaths || []).join(" · ") || "No catalog paths assigned";
  $("#memoryNote").textContent = Object.values(track.cues || {}).map((cue) => cue.note).filter(Boolean).join(" · ") || "No listening note yet";
  renderStreamPlayer(track);
  $("#playerModeBadge").textContent = isStreamTrack ? "STREAM SOURCE" : "LOCAL / DEMO PLAYER";
  $("#waveSection").hidden = isStreamTrack;
  $("#transportRow").hidden = isStreamTrack;
  $("#streamSourcePanel").hidden = !isStreamTrack;
  if (isStreamTrack) {
    const match = rekordboxLibrary.find((item) => item.id === track.rekordboxMatchId);
    $("#streamSourceLink").href = track.streamUrl;
    $("#streamSourceLink").textContent = `${track.streamProvider} · ${track.title} — ${track.artist}`;
    $("#streamMatchStatus").textContent = match ? `MATCHED · ${match.title}` : "NO LOCAL MATCH";
    $("#matchLocalTrackButton").textContent = match ? "CHANGE REKORDBOX MATCH" : "LINK LOCAL REKORDBOX TRACK";
  }
  renderMemoryArt(track);
  renderAudioMemoryWaveform(track);
  if (activeCueSlot === null) {
    $("#cueEditor").hidden = true;
    $("#cueEditorHeading").textContent = "SELECT A HOT CUE";
    $("#cueEditorTime").textContent = "--:--";
    $("#cueNoteInput").value = "";
    $("#cueTimestampInput").value = "";
  }
  $("#cueTimestampInput").hidden = !isStreamTrack;
  $("#miniTrackName").textContent = track.title;
  $("#miniArtist").textContent = track.artist;
  $("#miniLed").classList.toggle("playing", isPlaying);
  $("#transportPlayButton").textContent = isPlaying ? "Ⅱ" : "▶";
  $("#transportPlayButton").setAttribute("aria-label", isPlaying ? "Pause" : "Play");
  $("#miniPlayButton").textContent = isPlaying ? "Ⅱ" : "▶";
  $("#miniPlayButton").setAttribute("aria-label", isPlaying ? "Pause selected track" : "Play selected track");
  $("#miniPlayButton").disabled = isStreamTrack;
  $("#approveButton").classList.toggle("approved", track.approved);
  $("#approveButton").textContent = track.approved ? "✓ APPROVED" : "✓ APPROVE TRACK";
  $("#footerState").textContent = track.approved ? "CLASSIFICATION: APPROVED" : "CLASSIFICATION: NEEDS REVIEW";
  renderIdentityTags(track);
  renderScoreButtons("energyScores", "energy", track);
  renderScoreButtons("bassScores", "bass", track);
  renderStageButtons(track);
  renderTagButtons(track);
  renderCategoryPaths(track);
  renderCueSlots(track);
  renderCueMarkers(track);
  renderPlayhead();
  renderWaveform(track);
  $("#tempoSlider").value = String(tempoPercent);
  $("#tempoPercent").textContent = `${tempoPercent >= 0 ? "+" : ""}${tempoPercent.toFixed(1)}%`;
  $("#metricTempo").textContent = `${tempoPercent >= 0 ? "+" : ""}${tempoPercent.toFixed(1)}%`;
  $("#keyLockButton").setAttribute("aria-pressed", String(keyLockEnabled));
  $("#keyLockButton").innerHTML = `<span class="key-lock-light"></span> KEY LOCK ${keyLockEnabled ? "ON" : "OFF"}`;
}

function renderMemoryArt(track) {
  const canvas = $("#memoryArt");
  const context = canvas.getContext("2d");
  const seedText = `${track.artist}|${track.title}|${(track.tags || []).join("|")}|${(track.categoryPaths || []).join("|")}`;
  let seed = 2166136261;
  for (const character of seedText) seed = Math.imul(seed ^ character.charCodeAt(0), 16777619) >>> 0;
  const random = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  const palette = ["#26100b", "#7e2417", "#d84325", "#ff713b", "#ffb966", "#fff0cb"];
  const accent = track.energy == null ? "#ff713b" : scoreColor(track.energy);
  context.imageSmoothingEnabled = false;
  context.fillStyle = "#160806";
  context.fillRect(0, 0, 16, 16);
  for (let y = 0; y < 15; y += 1) {
    for (let x = 0; x < 8; x += 1) {
      const threshold = Math.max(0.16, 0.58 - Math.abs(x - 3.5) * 0.07 + (y > 3 && y < 12 ? 0.12 : 0));
      if (random() > threshold) continue;
      const color = random() < 0.14 ? accent : palette[Math.floor(random() * palette.length)];
      context.fillStyle = color;
      context.fillRect(x, y, 1, 1);
      context.fillRect(15 - x, y, 1, 1);
    }
  }
  context.fillStyle = accent;
  context.fillRect(0, 15, 16, 1);
  canvas.setAttribute("aria-label", `Visual memory image for ${track.title} by ${track.artist}`);
  canvas.parentElement.style.setProperty("--memory-glow", accent);
}

function renderAudioMemoryWaveform(track) {
  const canvas = $("#visualMemoryWaveform");
  const context = canvas.getContext("2d");
  const { width, height } = canvas;
  context.clearRect(0, 0, width, height);
  context.fillStyle = "#170906";
  context.fillRect(0, 0, width, height);
  const laneCenters = [height * 0.3, height * 0.7];
  const amplitude = height * 0.23;
  context.strokeStyle = "#64301e";
  context.lineWidth = 1;
  laneCenters.forEach((center) => {
    context.beginPath();
    context.moveTo(0, center);
    context.lineTo(width, center);
    context.stroke();
  });

  const peaks = track.waveformPeaks;
  if (!Array.isArray(peaks) || !peaks.length) {
    canvas.setAttribute("aria-label", `No local audio waveform analyzed for ${track.title} by ${track.artist}`);
    context.fillStyle = "#c18e70";
    context.font = "12px Courier New";
    context.textAlign = "center";
    context.fillText("LOAD TRACK AUDIO TO BUILD ITS WAVEFORM", width / 2, height / 2 + 4);
    $("#visualAudioStatus").textContent = "NO LOCAL AUDIO ANALYZED";
    $("#audioButtonText").textContent = "LOAD AUDIO";
    return;
  }

  context.lineWidth = 2;
  peaks.forEach(([leftMin, leftMax, rightMin, rightMax], index) => {
    const x = (index / peaks.length) * width;
    context.strokeStyle = index % 8 === 0 ? "#ffe1ad" : "#ff713b";
    context.beginPath();
    context.moveTo(x, laneCenters[0] - leftMax * amplitude);
    context.lineTo(x, laneCenters[0] - leftMin * amplitude);
    context.moveTo(x, laneCenters[1] - rightMax * amplitude);
    context.lineTo(x, laneCenters[1] - rightMin * amplitude);
    context.stroke();
  });
  canvas.setAttribute("aria-label", `Stereo visual memory waveform for ${track.title} by ${track.artist}`);
  context.textAlign = "left";
  $("#visualAudioStatus").textContent = track.waveformFileName || "LOCAL AUDIO WAVEFORM READY";
  $("#audioButtonText").textContent = "REPLACE AUDIO";
}

async function analyzeLocalAudio(file) {
  const trackId = getCurrentTrack().id;
  const AudioContextConstructor = window.AudioContext || window.webkitAudioContext;
  if (!AudioContextConstructor) {
    $("#visualAudioStatus").textContent = "AUDIO ANALYSIS IS NOT SUPPORTED IN THIS BROWSER";
    showToast("This browser does not support local audio waveform analysis.");
    return;
  }
  $("#visualAudioStatus").textContent = `ANALYZING ${file.name}`;
  let audioBuffer;
  try {
    audioAnalysisContext ||= new AudioContextConstructor();
    audioBuffer = await audioAnalysisContext.decodeAudioData(await file.arrayBuffer());
  } catch (error) {
    console.error("Could not decode the selected local audio file:", error);
    if (getCurrentTrack().id === trackId) {
      $("#visualAudioStatus").textContent = "COULD NOT DECODE AUDIO · TRY WAV, AIFF, OR MP3";
    }
    showToast("Could not read this audio. Try WAV, AIFF, or MP3.");
    return;
  }

  const leftChannel = audioBuffer.getChannelData(0);
  const rightChannel = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : leftChannel;
  const binCount = Math.min(1024, audioBuffer.length);
  const waveformPeaks = Array.from({ length: binCount }, (_, bin) => {
    const start = Math.floor((bin * audioBuffer.length) / binCount);
    const end = Math.max(start + 1, Math.floor(((bin + 1) * audioBuffer.length) / binCount));
    let leftMin = 0;
    let leftMax = 0;
    let rightMin = 0;
    let rightMax = 0;
    for (let frame = start; frame < end; frame += 1) {
      const left = leftChannel[frame];
      const right = rightChannel[frame];
      leftMin = Math.min(leftMin, left);
      leftMax = Math.max(leftMax, left);
      rightMin = Math.min(rightMin, right);
      rightMax = Math.max(rightMax, right);
    }
    return [leftMin, leftMax, rightMin, rightMax].map((peak) => Math.round(peak * 10000) / 10000);
  });
  const track = tracks.find((item) => item.id === trackId);
  if (!track) {
    showToast("The selected track is no longer in the catalog.");
    return;
  }
  track.waveformPeaks = waveformPeaks;
  track.waveformFileName = file.name;
  saveState();
  if (getCurrentTrack().id === trackId) {
    renderAudioMemoryWaveform(track);
    renderWaveform(track);
  }
  showToast(`Local waveform ready for ${track.title}. Audio stays on this device.`);
}

function renderIdentityTags(track) {
  const labels = [];
  if (track.genre) labels.push(track.genre);
  if (track.stages.length) labels.push(...track.stages.map((stage) => stage === "OPENING" ? "OPENING" : stage === "01" ? "01 BUILD" : stage === "02" ? "02 MIDDLE" : stage === "03" ? "03 PEAK" : "CLOSING"));
  labels.push(...(track.tags || []));
  labels.push(...(track.categoryPaths || []));
  $("#identityTags").innerHTML = labels.length
    ? labels.map((label) => `<span class="identity-tag">${esc(label)}</span>`).join("")
    : `<span class="identity-tag">UNREVIEWED</span>`;
}

function renderScoreButtons(targetId, field, track) {
  const target = document.getElementById(targetId);
  target.innerHTML = [1, 2, 3, 4, 5].map((score) =>
    `<button class="score-button${track[field] === score ? " selected" : ""}" type="button" data-score="${score}" aria-pressed="${track[field] === score}" title="${field === "energy" ? energyHint(score) : bassHint(score)}">${score}</button>`
  ).join("");
  target.querySelectorAll("[data-score]").forEach((button) => {
    button.addEventListener("click", () => {
      track[field] = Number(button.dataset.score);
      track.approved = false;
      saveState();
      renderAll();
      updateEnergyGlow(track);
    });
  });
}

function energyHint(score) {
  return ({ 1: "Gentle", 2: "Low", 3: "Steady", 4: "Intense", 5: "Peak" })[score];
}

function bassHint(score) {
  return ({ 1: "Dull / too little", 2: "Okay but low", 3: "Solid and workable", 4: "Very strong", 5: "Hard and rough" })[score];
}

function renderStageButtons(track) {
  const target = $("#stageButtons");
  target.innerHTML = stages.map((stage) => {
    const active = track.stages.includes(stage.id);
    return `<button class="stage-chip${active ? " selected" : ""}" type="button" data-stage="${stage.id}" aria-pressed="${active}">${stage.label}</button>`;
  }).join("");
  target.querySelectorAll("[data-stage]").forEach((button) => {
    button.addEventListener("click", () => {
      const stage = button.dataset.stage;
      if (track.stages.includes(stage)) track.stages = track.stages.filter((value) => value !== stage);
      else track.stages = [...track.stages, stage];
      track.approved = false;
      saveState();
      renderAll();
    });
  });
}

function renderTagButtons(track) {
  const target = $("#tagButtons");
  const extras = track.tags.filter((tag) => !knownLabels.includes(tag));
  target.innerHTML = [...knownLabels, ...extras].map((tag) => {
    const active = track.tags.includes(tag);
    const proposed = extras.includes(tag);
    return `<button class="tag-chip${active ? " selected" : ""}${proposed ? " proposed" : ""}" type="button" data-tag="${esc(tag)}" aria-pressed="${active}" title="${proposed ? "User-added label" : "Toggle vibe label"}">${esc(tag)}</button>`;
  }).join("");
  target.querySelectorAll("[data-tag]").forEach((button) => {
    button.addEventListener("click", () => {
      const tag = button.dataset.tag;
      track.tags = track.tags.includes(tag) ? track.tags.filter((value) => value !== tag) : [...track.tags, tag];
      track.approved = false;
      saveState();
      renderAll();
    });
  });
}

function normalizeCategoryPath(value) {
  const segments = value.split("/").map((segment) => segment.trim());
  if (!segments.length || segments.some((segment) => !segment)) return "";
  return segments.map((segment) => segment.toUpperCase()).join(" / ");
}

function addCategoryPath(track, path) {
  track.categoryPaths ||= [];
  if (track.categoryPaths.includes(path)) {
    showToast("That vibe path is already on this track.");
    return;
  }
  track.categoryPaths.push(path);
  track.approved = false;
  saveState();
  renderAll();
  showToast(`Vibe path added: ${path}`);
}

function renderCategoryPaths(track) {
  const target = $("#categoryPathList");
  const paths = track.categoryPaths || [];
  target.innerHTML = paths.length
    ? paths.map((path) => `<button class="category-path-chip" type="button" data-category-path="${esc(path)}" title="Remove this folder path">${esc(path)} <span aria-hidden="true">×</span></button>`).join("")
    : `<span class="category-path-empty">NO FOLDER PATHS ASSIGNED</span>`;
  const savedPaths = tracks.flatMap((item) => item.categoryPaths || []);
  const suggestions = [...new Set([...savedPaths, ...exampleCategoryPaths])];
  $("#categoryPathExamples").innerHTML = suggestions
    .map((path) => `<option value="${esc(path)}"></option>`).join("");
  const pathCounts = new Map();
  savedPaths.forEach((path) => pathCounts.set(path, (pathCounts.get(path) || 0) + 1));
  const popularPaths = [...pathCounts.entries()]
    .sort((left, right) => right[1] - left[1] || left[0].localeCompare(right[0]))
    .map(([path]) => path);
  const quickPaths = [...new Set([...popularPaths, ...quickCategoryPaths])]
    .filter((path) => !paths.includes(path))
    .slice(0, 4);
  const quickAdd = $("#categoryPathQuickAdd");
  quickAdd.innerHTML = quickPaths.map((path) =>
    `<button class="quick-path-button" type="button" data-quick-path="${esc(path)}">+ ${esc(path)}</button>`
  ).join("");
  quickAdd.querySelectorAll("[data-quick-path]").forEach((button) => {
    button.addEventListener("click", () => addCategoryPath(track, button.dataset.quickPath));
  });
  target.querySelectorAll("[data-category-path]").forEach((button) => {
    button.addEventListener("click", () => {
      track.categoryPaths = track.categoryPaths.filter((path) => path !== button.dataset.categoryPath);
      track.approved = false;
      saveState();
      renderAll();
    });
  });
}

function renderCueSlots(track) {
  const target = $("#hotCueGrid");
  const slots = "ABCDEFGH".split("");
  target.innerHTML = slots.map((slot) => {
    const cue = track.cues?.[slot];
    const color = cue ? cueColor(cue.color) : "";
    const canSeek = !track.streamUrl || ["Spotify", "SoundCloud"].includes(track.streamProvider);
    const label = cue
      ? activeCueSlot === slot
        ? `Remove hot cue ${slot}`
        : `${canSeek ? "Jump to" : "View"} cue ${slot}, ${formatTime(cue.seconds)}`
      : `Set hot cue ${slot}`;
    return `<button class="hot-cue${cue ? " filled" : ""}${activeCueSlot === slot ? " selected" : ""}" type="button" data-cue-slot="${slot}" style="--cue-color:${color}" aria-label="${label}" aria-pressed="${activeCueSlot === slot}">${slot}${cue ? `<small>${formatTime(cue.seconds)}</small>` : ""}</button>`;
  }).join("");
  target.querySelectorAll("[data-cue-slot]").forEach((button) => {
    button.addEventListener("click", () => activateCue(button.dataset.cueSlot));
  });
}

function cueColor(color) {
  return ({
    ember: "#f13b2c",
    orange: "#ff713b",
    gold: "#ffb966",
    red: "#d72c21",
    hotspot: "#fff0cb",
    mint: "#ff713b",
    cyan: "#ffb966",
    amber: "#ff9b4b",
    violet: "#e95b43"
  })[color] || "#ff713b";
}

function activateCue(slot) {
  const track = getCurrentTrack();
  const isStreamTrack = Boolean(track.streamUrl);
  const cue = track.cues?.[slot];
  if (cue && activeCueSlot === slot) {
    delete track.cues[slot];
    activeCueSlot = null;
    pendingCueSlot = null;
    $("#cueEditor").hidden = true;
    $("#cueEditorHeading").textContent = "SELECT A HOT CUE";
    $("#cueEditorTime").textContent = "--:--";
    $("#cueNoteInput").value = "";
    $("#cueTimestampInput").value = "";
    $("#cueHelp").textContent = "Tap a saved cue again to clear it, or tap an empty cue while playing to set one.";
    $("#memoryNote").textContent = Object.values(track.cues).map((item) => item.note).filter(Boolean).join(" · ") || "No listening note yet";
    renderCueSlots(track);
    renderCueMarkers(track);
    saveState();
    showToast(`Hot cue ${slot} cleared.`);
    return;
  }
  activeCueSlot = slot;
  if (cue) {
    $("#cueEditor").hidden = false;
    if (isStreamTrack) {
      $("#cueTimestampInput").value = formatCueTimestamp(cue.seconds);
      seekStream(track, cue.seconds);
    } else {
      playheadSeconds = cue.seconds;
      isPlaying = true;
      updatePlayback();
    }
    $("#cueEditorHeading").textContent = `CUE ${slot} · ${formatTime(cue.seconds)}`;
    $("#cueEditorTime").textContent = cue.note ? cue.note : "NO NOTE";
    $("#cueNoteInput").value = cue.note || "";
    const legacyColors = { mint: "orange", cyan: "gold", amber: "orange", violet: "ember" };
    $("#cueColorInput").value = legacyColors[cue.color] || cue.color || "ember";
    $("#cueHelp").textContent = isStreamTrack
      ? "Edit the timestamp, note, or color. Playback seek depends on the service."
      : "Tap the cue to jump. Edit the note or color below.";
    pendingCueSlot = null;
  } else if (isStreamTrack) {
    $("#cueEditor").hidden = false;
    const hasLiveTime = streamPositionKnown && activeStreamTrackId === track.id;
    const timestamp = hasLiveTime ? formatCueTimestamp(streamPlaybackSeconds) : "";
    $("#cueTimestampInput").value = timestamp;
    $("#cueEditorHeading").textContent = `CUE ${slot} · ${hasLiveTime ? timestamp : "NEW"}`;
    $("#cueEditorTime").textContent = hasLiveTime ? "LIVE PLAYER TIME" : "ENTER MM:SS";
    $("#cueNoteInput").value = "";
    $("#cueColorInput").value = "ember";
    if (hasLiveTime) {
      track.cues[slot] = { seconds: streamPlaybackSeconds, note: "", color: $("#cueColorInput").value };
      pendingCueSlot = null;
      $("#cueHelp").textContent = "Captured the current stream time. Add a note or change the timestamp.";
      showToast(`Stream cue ${slot} set at ${timestamp}.`);
    } else {
      pendingCueSlot = slot;
      $("#cueHelp").textContent = "Enter MM:SS from the service player, then save the cue and note.";
    }
  } else if (isPlaying) {
    $("#cueEditor").hidden = false;
    track.cues[slot] = { seconds: playheadSeconds, note: "", color: $("#cueColorInput").value || "ember" };
    $("#cueEditorHeading").textContent = `CUE ${slot} · ${formatTime(playheadSeconds)}`;
    $("#cueEditorTime").textContent = "NEW HOT CUE";
    $("#cueNoteInput").value = "";
    $("#cueHelp").textContent = "Add a short memory note, then save it.";
    showToast(`Hot cue ${slot} set at ${formatTime(playheadSeconds)}.`);
    saveState();
  } else {
    showToast("Start playback before setting an empty hot cue.");
    activeCueSlot = null;
    $("#cueEditor").hidden = true;
    return;
  }
  renderCueSlots(track);
  renderCueMarkers(track);
  saveState();
}

function renderCueMarkers(track) {
  const duration = durationFor(track);
  cueMarkers.innerHTML = Object.entries(track.cues || {}).map(([slot, cue]) => {
    const left = Math.max(0, Math.min(100, (cue.seconds / duration) * 100));
    return `<span class="cue-marker" title="Cue ${esc(slot)} · ${formatTime(cue.seconds)}" style="left:${left}%"></span>`;
  }).join("");
}

function renderWaveform(track) {
  const peaks = track.waveformPeaks;
  if (Array.isArray(peaks) && peaks.length) {
    let trackPeak = 0;
    peaks.forEach(([leftMin, leftMax, rightMin, rightMax]) => {
      trackPeak = Math.max(trackPeak, Math.abs(leftMin), Math.abs(leftMax), Math.abs(rightMin), Math.abs(rightMax));
    });
    const barCount = Math.min(peaks.length, Math.max(60, Math.floor((waveform.clientWidth || 660) / 3)));
    const bars = Array.from({ length: barCount }, (_, index) => {
      const start = Math.floor((index * peaks.length) / barCount);
      const end = Math.max(start + 1, Math.floor(((index + 1) * peaks.length) / barCount));
      let binPeak = 0;
      for (let bin = start; bin < end; bin += 1) {
        const [leftMin, leftMax, rightMin, rightMax] = peaks[bin];
        binPeak = Math.max(binPeak, Math.abs(leftMin), Math.abs(leftMax), Math.abs(rightMin), Math.abs(rightMax));
      }
      const height = trackPeak ? Math.max(2, Math.round((binPeak / trackPeak) * 100)) : 2;
      return `<i class="wave-bar" style="height:${height}%"></i>`;
    }).join("");
    waveform.innerHTML = bars;
    $("#waveformMode").textContent = "· ANALYZED LOCAL AUDIO";
    $("#waveGridLabel").textContent = "SAMPLE PEAK ENVELOPE · STEREO";
    return;
  }

  const seed = [...track.id].reduce((total, char) => (total * 31 + char.charCodeAt(0)) >>> 0, 7);
  let value = seed || 1;
  const bars = Array.from({ length: 110 }, (_, index) => {
    value = (value * 1664525 + 1013904223) >>> 0;
    const random = value / 4294967296;
    const swell = 0.38 + 0.62 * Math.abs(Math.sin((index / 110) * Math.PI * 3));
    const height = Math.max(8, Math.round((0.12 + random * 0.82) * swell * 100));
    return `<i class="wave-bar" style="height:${height}%"></i>`;
  }).join("");
  waveform.innerHTML = bars;
  $("#waveformMode").textContent = "· DEMO DISPLAY";
  $("#waveGridLabel").textContent = "SIMULATED GRID · 4/4";
}

function renderPlayhead() {
  const track = getCurrentTrack();
  const duration = durationFor(track);
  const percent = Math.max(0, Math.min(100, (playheadSeconds / duration) * 100));
  wavePlayhead.style.left = `${percent}%`;
  waveProgress.style.width = `${percent}%`;
  waveformWrap.setAttribute("aria-valuenow", String(Math.round(percent)));
  $("#elapsedTime").textContent = formatTime(playheadSeconds);
  $("#miniTime").textContent = formatTime(playheadSeconds);
  $("#miniProgress").style.width = `${percent}%`;
}

function getAdjustedBpm(track) {
  if (track.bpm == null) return 0;
  return track.bpm * (1 + Number(tempoPercent) / 100);
}

function renderAll() {
  renderFilters();
  renderTrackList(trackList);
  renderCurrentTrack();
  renderTrackList(recentTrackList, recentTrackIds.map((id) => tracks.find((track) => track.id === id)).filter(Boolean), false);
  $("#recentEmpty").hidden = recentTrackIds.length > 0;
  $("#recentCount").textContent = formatCount(recentTrackIds.length);
  const streamCount = tracks.filter((track) => track.streamUrl).length;
  $("#collectionStatus").textContent = tracks.length === referenceTracks.length && !streamCount
    ? "REFERENCE TRACKLIST · 13 TRACKS"
    : `${formatCount(tracks.length)} · ${streamCount ? `${streamCount} STREAM ${streamCount === 1 ? "LINK" : "LINKS"}` : "LOCAL CATALOG"}`;
}

function selectTrack(trackId) {
  if (!tracks.some((track) => track.id === trackId)) return;
  currentTrackId = trackId;
  playheadSeconds = 0;
  tempoPercent = 0;
  activeCueSlot = null;
  pendingCueSlot = null;
  if (getCurrentTrack().streamUrl) {
    isPlaying = false;
    streamPositionKnown = false;
    streamPlaybackSeconds = 0;
  }
  saveState();
  renderAll();
  updateEnergyGlow(getCurrentTrack());
}

function setView(view) {
  if (view !== "player" && activeStreamTrackId) stopStreamPlayer();
  currentView = view;
  document.body.classList.toggle("player-screen-active", view === "player");
  $$(".screen-view").forEach((element) => {
    element.hidden = element.id !== `${view}View`;
  });
  $$("[data-view]").forEach((button) => {
    const active = button.dataset.view === view;
    button.classList.toggle("active", active);
    if (button.classList.contains("nav-button")) {
      if (active) button.setAttribute("aria-current", "page");
      else button.removeAttribute("aria-current");
    }
  });
  if (view === "player") renderCurrentTrack();
}

function togglePlayback(forceOn) {
  if (getCurrentTrack().streamUrl) {
    setView("player");
    showToast("Use the online service player to listen; cue timestamps are saved in this catalog.");
    return;
  }
  isPlaying = typeof forceOn === "boolean" ? forceOn : !isPlaying;
  $("#miniLed").classList.toggle("playing", isPlaying);
  renderCurrentTrack();
  if (isPlaying) {
    if (!playbackTimer) playbackTimer = setInterval(tickPlayback, 250);
    showToast("Visual demo only — no audio file is connected yet.");
  }
}

function tickPlayback() {
  if (!isPlaying) return;
  const track = getCurrentTrack();
  if (track.streamUrl) return;
  playheadSeconds += 0.25;
  if (playheadSeconds >= durationFor(track)) {
    playheadSeconds = 0;
    if (shuffleEnabled) playNextShuffled();
    else playNextInList();
    return;
  }
  renderPlayhead();
}

function updatePlayback() {
  if (!playbackTimer && isPlaying) playbackTimer = setInterval(tickPlayback, 250);
  renderCurrentTrack();
}

function getPlaybackPool() {
  const visible = getVisibleTracks();
  return visible.length ? visible : tracks;
}

function playNextInList() {
  const pool = getPlaybackPool();
  const currentIndex = pool.findIndex((track) => track.id === currentTrackId);
  const next = pool[(currentIndex + 1) % pool.length];
  if (next) selectTrack(next.id);
  if (getCurrentTrack().streamUrl) {
    setView("player");
    showToast("Use the selected service's player to listen.");
    return;
  }
  isPlaying = true;
  renderCurrentTrack();
}

function playNextShuffled() {
  const pool = getPlaybackPool();
  if (pool.length < 2) {
    playNextInList();
    return;
  }
  playedInShuffle.add(currentTrackId);
  let choices = pool.filter((track) => !playedInShuffle.has(track.id));
  if (!choices.length) {
    playedInShuffle.clear();
    playedInShuffle.add(currentTrackId);
    choices = pool.filter((track) => track.id !== currentTrackId);
  }
  const next = choices[Math.floor(Math.random() * choices.length)];
  if (next) {
    currentTrackId = next.id;
    playheadSeconds = 0;
    tempoPercent = 0;
    activeCueSlot = null;
    saveState();
    renderAll();
    updateEnergyGlow(next);
  }
  if (getCurrentTrack().streamUrl) {
    isPlaying = false;
    setView("player");
    showToast("Use the selected service's player to listen.");
    return;
  }
  isPlaying = true;
  renderCurrentTrack();
}

function playPrevious() {
  const pool = getPlaybackPool();
  if (playheadSeconds > 3) {
    playheadSeconds = 0;
    renderPlayhead();
    return;
  }
  const currentIndex = pool.findIndex((track) => track.id === currentTrackId);
  const previous = pool[(currentIndex - 1 + pool.length) % pool.length];
  if (previous) selectTrack(previous.id);
}

function updateEnergyGlow(track) {
  const color = track.energy == null ? "#ff713b" : scoreColor(track.energy);
  document.documentElement.style.setProperty("--active-glow", color);
  window.dispatchEvent(new CustomEvent("trackchange", { detail: { color } }));
}

function toggleScore(field, value) {
  const track = getCurrentTrack();
  track[field] = track[field] === value ? null : value;
  track.approved = false;
  saveState();
  renderAll();
  updateEnergyGlow(track);
}

function stageFromPlaylist(name) {
  const normalized = name.trim().toUpperCase();
  const result = [];
  if (/\b01$/.test(normalized)) result.push("01");
  if (/\b02$/.test(normalized)) result.push("02");
  if (/\b03$/.test(normalized)) result.push("03");
  if (normalized === "OPENING" || normalized.startsWith("STARTING")) result.push("01");
  if (normalized === "CLOSING") result.push("CLOSING");
  return result;
}

function normalizeName(value) {
  return String(value || "").toLocaleLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

function extractCommentTags(comment) {
  const normalized = String(comment || "").toLocaleUpperCase();
  const tags = new Set();
  const mappings = [
    ["DARK", /\bDARK\b/], ["VOCALS", /\bVOCAL(S)?\b/], ["HYP", /\bHYP\b/],
    ["SUSP", /\bSUSP\b/], ["EUPHORIC", /\bEUPHORIC\b/], ["PEAK", /\bPEAK\b/],
    ["DISCO", /\bDISCO\b/], ["LOOPY", /\bLOOPY\b/], ["PSY", /\bPSY\b/],
    ["GROOVE", /\bGROOVE\b/], ["DRIVING", /\bDRIVING\b/], ["STRESS", /\bSTRESS\b/],
    ["BREAK BEAR", /\bBREAK\s*BEAR\b/], ["GOOFY", /\bGOOFY\b/],
    ["OPENING", /\bOPENING\b/], ["STARTING", /\bSTARTING\b/],
    ["CLOSING", /\bCLOSING\b/], ["INSTRUMENTAL", /\bINSTRUMENTAL\b/]
  ];
  mappings.forEach(([label, pattern]) => { if (pattern.test(normalized)) tags.add(label); });
  return [...tags];
}

function xmlEscape(value) {
  return String(value ?? "")
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF]/g, "")
    .replace(/[<>&"'\n\r\t]/g, (character) => ({
      "<": "&lt;",
      ">": "&gt;",
      "&": "&amp;",
      "\"": "&quot;",
      "'": "&apos;",
      "\n": "&#10;",
      "\r": "&#13;",
      "\t": "&#9;"
    })[character]);
}

function cueRgb(color) {
  return ({
    ember: [241, 59, 44],
    orange: [255, 113, 59],
    gold: [255, 185, 102],
    red: [215, 44, 33],
    hotspot: [255, 240, 203]
  })[color] || [255, 113, 59];
}

function collectRekordboxExportEntries() {
  const records = new Map();
  const libraryById = new Map(rekordboxLibrary.map((record) => [record.id, record]));
  tracks.forEach((track) => {
    const targetId = track.rekordboxMatchId || (track.source === "REKORDBOX XML" ? track.id : "");
    if (!targetId || !Object.keys(track.cues || {}).length) return;
    const localTrack = libraryById.get(targetId) || (track.id === targetId ? track : null);
    if (!localTrack || !isLocalRekordboxLocation(localTrack.location) || !(localTrack.rekordboxTrackId || localTrack.xmlAttributes?.TrackID)) return;
    const entry = records.get(targetId) || { track: localTrack, cues: new Map() };
    Object.entries(track.cues).forEach(([slot, cue]) => {
      const cueIndex = "ABCDEFGH".indexOf(slot);
      if (cueIndex < 0 || !Number.isFinite(cue.seconds) || cue.seconds < 0) return;
      const previous = entry.cues.get(cueIndex);
      if (previous && Math.abs(previous.seconds - cue.seconds) > 0.05) {
        throw new Error(`Cue ${slot} has conflicting times for ${localTrack.title}. Resolve the duplicate before exporting.`);
      }
      entry.cues.set(cueIndex, cue);
    });
    records.set(targetId, entry);
  });
  return [...records.values()].filter((entry) => entry.cues.size);
}

function isLocalRekordboxLocation(location) {
  return typeof location === "string" && /^file:\/\//i.test(location);
}

function buildRekordboxXml() {
  const entries = collectRekordboxExportEntries();
  if (!entries.length) {
    throw new Error("No hot cues are ready to export. Import your Rekordbox XML, add cues, and confirm local track matches.");
  }
  const product = rekordboxProduct || { Name: "rekordbox", Version: "6.0.0", Company: "AlphaTheta" };
  const tracksXml = entries.map(({ track, cues }) => {
    const attributes = {
      ...(track.xmlAttributes || {}),
      TrackID: track.rekordboxTrackId || track.xmlAttributes?.TrackID || "",
      Name: track.title,
      Artist: track.artist,
      Location: track.location
    };
    const attrs = Object.entries(attributes)
      .filter(([, value]) => value !== undefined && value !== null)
      .map(([name, value]) => ` ${name}="${xmlEscape(value)}"`)
      .join("");
    const marks = new Map((track.xmlPositionMarks || []).map((mark, markIndex) => [
      mark.Type === "0" && mark.Num !== undefined && mark.Num !== "-1" ? `hot:${mark.Num}` : `original:${markIndex}`,
      mark
    ]));
    cues.forEach((cue, index) => {
      const [red, green, blue] = cueRgb(cue.color);
      marks.set(`hot:${index}`, {
        Name: cue.note || `HOT CUE ${String.fromCharCode(65 + index)}`,
        Type: "0",
        Start: Number(cue.seconds).toFixed(3),
        Num: String(index),
        Red: String(red),
        Green: String(green),
        Blue: String(blue)
      });
    });
    const positionMarks = [...marks.values()].map((mark) => {
      const markAttrs = Object.entries(mark).map(([name, value]) => ` ${name}="${xmlEscape(value)}"`).join("");
      return `      <POSITION_MARK${markAttrs} />`;
    }).join("\n");
    const tempos = (track.xmlTempos || []).map((tempo) => {
      const tempoAttrs = Object.entries(tempo).map(([name, value]) => ` ${name}="${xmlEscape(value)}"`).join("");
      return `      <TEMPO${tempoAttrs} />`;
    }).join("\n");
    return `    <TRACK${attrs}>\n${tempos}${tempos && positionMarks ? "\n" : ""}${positionMarks}\n    </TRACK>`;
  }).join("\n");
  const playlistTracks = entries.map(({ track }) => `        <TRACK Key="${xmlEscape(track.rekordboxTrackId || track.xmlAttributes?.TrackID || "")}" />`).join("\n");
  const productAttrs = Object.entries(product).map(([name, value]) => ` ${name}="${xmlEscape(value)}"`).join("");
  return `<?xml version="1.0" encoding="UTF-8"?>\n<DJ_PLAYLISTS Version="1.0.0">\n  <PRODUCT${productAttrs} />\n  <COLLECTION Entries="${entries.length}">\n${tracksXml}\n  </COLLECTION>\n  <PLAYLISTS>\n    <NODE Type="0" Name="ROOT" Count="1">\n      <NODE Type="1" Name="GRAIN DELAY PREMIUM EXPORT" KeyType="0" Entries="${entries.length}">\n${playlistTracks}\n      </NODE>\n    </NODE>\n  </PLAYLISTS>\n</DJ_PLAYLISTS>`;
}

function openPremiumDialog(exportReady = false) {
  $("#premiumDialogStatus").textContent = exportReady
    ? "Your confirmed local cue matches are ready for a Rekordbox XML export."
    : "";
  $("#premiumDialog").showModal();
}

function showPremiumExportGate() {
  let exportReady = false;
  try {
    buildRekordboxXml();
    exportReady = true;
  } catch (error) {
    showToast(error.message);
    return;
  }
  openPremiumDialog(exportReady);
}

function downloadRekordboxXml() {
  const xml = buildRekordboxXml();
  const blob = new Blob([xml], { type: "application/xml;charset=utf-8" });
  const objectUrl = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = objectUrl;
  anchor.download = "grain-delay-rekordbox-export.xml";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 0);
}

function importRekordboxXml(file) {
  const reader = new FileReader();
  reader.onerror = () => showToast("Could not read that XML file.");
  reader.onload = () => {
    const parser = new DOMParser();
    const xml = parser.parseFromString(String(reader.result), "application/xml");
    if (xml.querySelector("parsererror")) {
      showToast("That file is not valid Rekordbox XML.");
      return;
    }
    const trackElements = Array.from(xml.querySelectorAll("COLLECTION > TRACK"));

    const playlistLabelsById = new Map();
    xml.querySelectorAll("PLAYLISTS NODE").forEach((node) => {
      if (node.getAttribute("Type") !== "1") return;
      const name = (node.getAttribute("Name") || "").trim();
      if (!name) return;
      node.querySelectorAll(":scope > TRACK").forEach((reference) => {
        const key = reference.getAttribute("Key");
        if (!key) return;
        const labels = playlistLabelsById.get(key) || [];
        if (!labels.includes(name)) labels.push(name);
        playlistLabelsById.set(key, labels);
      });
    });

    const cutoff = new Date();
    cutoff.setMonth(cutoff.getMonth() - 3);
    const savedState = readSavedState();
    const savedTracks = savedState.tracks || {};
    const savedCatalogById = new Map((savedState.catalogTracks || []).map((track) => [track.id, track]));
    const library = trackElements.map((element) => {
      const dateAdded = element.getAttribute("DateAdded") || "";
      const originalId = element.getAttribute("TrackID") || "";
      const name = element.getAttribute("Name") || "Untitled track";
      const artist = element.getAttribute("Artist") || "Unknown artist";
      const comments = element.getAttribute("Comments") || "";
      const playlistLabels = playlistLabelsById.get(originalId) || [];
      const catalogLabels = playlistLabels.filter(isCatalogPlaylist).map((label) => label.toUpperCase());
      const commentTags = extractCommentTags(comments);
      const id = `rekordbox-${originalId}`;
      const stored = { ...(savedCatalogById.get(id) || {}), ...(savedTracks[id] || {}) };
      const xmlAttributes = Object.fromEntries(Array.from(element.attributes, (attribute) => [attribute.name, attribute.value]));
      const xmlPositionMarks = Array.from(element.querySelectorAll(":scope > POSITION_MARK"), (mark) =>
        Object.fromEntries(Array.from(mark.attributes, (attribute) => [attribute.name, attribute.value]))
      );
      const xmlTempos = Array.from(element.querySelectorAll(":scope > TEMPO"), (tempo) =>
        Object.fromEntries(Array.from(tempo.attributes, (attribute) => [attribute.name, attribute.value]))
      );
      return {
        ...stored,
        id,
        rekordboxTrackId: originalId,
        title: name,
        artist,
        bpm: parseFloat(element.getAttribute("AverageBpm")) || null,
        key: element.getAttribute("Tonality") || "—",
        duration: parseInt(element.getAttribute("TotalTime"), 10) || null,
        source: "REKORDBOX XML",
        type: "TRACK",
        stages: Array.isArray(stored.stages) ? stored.stages : [...new Set(catalogLabels.flatMap(stageFromPlaylist))],
        tags: Array.isArray(stored.tags) ? stored.tags : [...new Set([...catalogLabels, ...commentTags])],
        playlistLabels,
        energy: stored.energy ?? null,
        bass: stored.bass ?? null,
        approved: Boolean(stored.approved),
        dateAdded,
        genre: element.getAttribute("Genre") || "",
        comments,
        location: element.getAttribute("Location") || "",
        cues: stored.cues || {},
        xmlAttributes,
        xmlPositionMarks,
        xmlTempos
      };
    });
    const product = xml.querySelector("PRODUCT");
    rekordboxProduct = product
      ? Object.fromEntries(Array.from(product.attributes, (attribute) => [attribute.name, attribute.value]))
      : { Name: "rekordbox", Version: "6.0.0", Company: "AlphaTheta" };
    rekordboxLibrary = library;
    const imported = library.filter((track) => {
      const parsedDate = track.dateAdded ? new Date(`${track.dateAdded}T00:00:00`) : null;
      return parsedDate && !Number.isNaN(parsedDate.getTime()) && parsedDate >= cutoff;
    }).sort((a, b) => b.dateAdded.localeCompare(a.dateAdded));
    const streamTracks = tracks.filter((track) => track.streamUrl);
    const catalogTracks = [...imported, ...streamTracks.filter((streamTrack) => !imported.some((track) => track.id === streamTrack.id))];
    if (catalogTracks.length) tracks = catalogTracks;
    recentTrackIds = imported.map((track) => track.id);
    if (imported.length) {
      currentTrackId = imported[0].id;
      activeFilter = "unreviewed";
    } else if (!tracks.some((track) => track.id === currentTrackId)) {
      currentTrackId = tracks[0]?.id || referenceTracks[0].id;
    }
    playheadSeconds = 0;
    saveState();
    renderAll();
    setView(imported.length ? "recent" : "browse");
    showToast(imported.length
      ? `${imported.length} recent tracks loaded; ${library.length} local tracks are available for matching.`
      : `Rekordbox library loaded for matching; no tracks were added in the last three months.`);
  };
  reader.readAsText(file);
}

function openRekordboxMatchDialog() {
  const track = getCurrentTrack();
  if (!track.streamUrl) return;
  if (!rekordboxLibrary.length) {
    showToast("Import your Rekordbox XML first to match this stream to a local track.");
    return;
  }
  $("#rekordboxMatchSearch").value = "";
  renderRekordboxMatchCandidates();
  $("#rekordboxMatchDialog").showModal();
}

function renderRekordboxMatchCandidates() {
  const track = getCurrentTrack();
  const query = normalizeName($("#rekordboxMatchSearch").value);
  const title = normalizeName(track.title);
  const artist = normalizeName(track.artist);
  const candidates = rekordboxLibrary
    .filter((candidate) => isLocalRekordboxLocation(candidate.location) && candidate.rekordboxTrackId)
    .filter((candidate) => !query || normalizeName(`${candidate.title} ${candidate.artist}`).includes(query))
    .sort((left, right) => {
      const score = (candidate) => {
        const sameTitle = normalizeName(candidate.title) === title;
        const sameArtist = normalizeName(candidate.artist) === artist;
        return sameTitle && sameArtist ? 0 : sameTitle ? 1 : 2;
      };
      return score(left) - score(right) || left.title.localeCompare(right.title);
    });
  const select = $("#rekordboxMatchSelect");
  select.innerHTML = candidates.length
    ? candidates.map((candidate) =>
      `<option value="${esc(candidate.id)}">${esc(candidate.title)} — ${esc(candidate.artist)}${normalizeName(candidate.title) === title && normalizeName(candidate.artist) === artist ? " · MATCH" : ""}</option>`
    ).join("")
    : `<option value="">No local tracks with file paths found. Import a Rekordbox XML collection.</option>`;
  if (track.rekordboxMatchId && candidates.some((candidate) => candidate.id === track.rekordboxMatchId)) {
    select.value = track.rekordboxMatchId;
  } else if (candidates.length) {
    select.selectedIndex = 0;
  }
}

function confirmRekordboxMatch() {
  const track = getCurrentTrack();
  const candidate = rekordboxLibrary.find((record) => record.id === $("#rekordboxMatchSelect").value);
  if (!track.streamUrl || !candidate || !isLocalRekordboxLocation(candidate.location)) {
    showToast("Choose a local Rekordbox track with a file location.");
    return;
  }
  track.rekordboxMatchId = candidate.id;
  saveState();
  renderCurrentTrack();
  $("#rekordboxMatchDialog").close();
  showToast(`Local Rekordbox track linked: ${candidate.title}.`);
}

function isCatalogPlaylist(name) {
  const normalized = name.trim().toUpperCase();
  return knownLabels.some((label) => normalized === label || normalized.startsWith(`${label} `))
    || normalized === "OPENING"
    || normalized.startsWith("STARTING ")
    || normalized === "CLOSING";
}

function renderClock() {
  $("#clock").textContent = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", hour12: false });
}

function setupWaveform() {
  waveformWrap.addEventListener("pointerdown", (event) => {
    const bounds = waveformWrap.getBoundingClientRect();
    const percentage = Math.max(0, Math.min(1, (event.clientX - bounds.left) / bounds.width));
    playheadSeconds = percentage * durationFor(getCurrentTrack());
    renderPlayhead();
  });
  waveformWrap.addEventListener("keydown", (event) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    if (event.key === "Home") playheadSeconds = 0;
    else if (event.key === "End") playheadSeconds = durationFor(getCurrentTrack());
    else playheadSeconds = Math.max(0, Math.min(durationFor(getCurrentTrack()), playheadSeconds + (event.key === "ArrowRight" ? 5 : -5)));
    renderPlayhead();
  });
}

function setupEvents() {
  $$("[data-view]").forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));
  searchInput.addEventListener("input", () => renderTrackList(trackList));
  streamUrlInput.addEventListener("input", () => {
    if (streamUrlInput.value.trim() !== streamMetadataUrl) {
      $("#streamTitleInput").value = "";
      $("#streamArtistInput").value = "";
    }
  });
  streamUrlInput.addEventListener("change", () => { autofillStreamMetadata(); });
  $("#addStreamTrackForm").addEventListener("submit", (event) => { addStreamTrack(event); });
  $("#subscribePremiumButton").addEventListener("click", () => openPremiumDialog());
  $("#exportRekordboxButton").addEventListener("click", showPremiumExportGate);
  $("#matchLocalTrackButton").addEventListener("click", openRekordboxMatchDialog);
  $("#rekordboxMatchSearch").addEventListener("input", renderRekordboxMatchCandidates);
  $("#confirmRekordboxMatch").addEventListener("click", confirmRekordboxMatch);
  $("#rekordboxMatchForm").addEventListener("submit", (event) => event.preventDefault());
  $$("[data-close-dialog]").forEach((button) => button.addEventListener("click", () => {
    const dialog = document.getElementById(button.dataset.closeDialog);
    if (dialog?.open) dialog.close();
  }));
  $("#filterStrip").addEventListener("click", (event) => {
    const button = event.target.closest("[data-filter]");
    if (!button) return;
    activeFilter = button.dataset.filter;
    renderFilters();
    renderTrackList(trackList);
  });
  $$(".toggle-button").forEach((button) => button.addEventListener("click", () => {
    activeLayout = button.dataset.layout;
    $$(".toggle-button").forEach((item) => {
      const active = item === button;
      item.classList.toggle("active", active);
      item.setAttribute("aria-pressed", String(active));
    });
    renderTrackList(trackList);
  }));
  $("#transportPlayButton").addEventListener("click", () => togglePlayback());
  $("#miniPlayButton").addEventListener("click", () => togglePlayback());
  $("#previousButton").addEventListener("click", playPrevious);
  $("#nextButton").addEventListener("click", () => shuffleEnabled ? playNextShuffled() : playNextInList());
  $("#shuffleButton").addEventListener("click", (event) => {
    shuffleEnabled = !shuffleEnabled;
    event.currentTarget.classList.toggle("active", shuffleEnabled);
    event.currentTarget.setAttribute("aria-pressed", String(shuffleEnabled));
    showToast(shuffleEnabled ? "Shuffle on · no repeats until this view is played." : "Shuffle off · following the visible list.");
  });
  $("#cueButton").addEventListener("click", () => {
    const track = getCurrentTrack();
    const firstCue = Object.values(track.cues || {}).sort((a, b) => a.seconds - b.seconds)[0];
    if (track.streamUrl) {
      if (firstCue) seekStream(track, firstCue.seconds);
      else showToast("Set a stream cue first.");
      return;
    }
    playheadSeconds = firstCue ? firstCue.seconds : 0;
    renderPlayhead();
  });
  $("#approveButton").addEventListener("click", () => {
    const track = getCurrentTrack();
    track.approved = !track.approved;
    saveState();
    renderAll();
    showToast(track.approved ? "Track approved in this browser." : "Track returned to review.");
  });
  $("#genreInput").addEventListener("change", (event) => {
    const track = getCurrentTrack();
    track.genre = event.currentTarget.value.trim().replace(/\s+/g, " ");
    track.approved = false;
    saveState();
    renderAll();
    showToast(track.genre ? `Genre saved: ${track.genre}.` : "Genre cleared.");
  });
  $("#tempoSlider").addEventListener("input", (event) => {
    tempoPercent = Number(event.target.value);
    renderCurrentTrack();
  });
  $("#keyLockButton").addEventListener("click", () => {
    keyLockEnabled = !keyLockEnabled;
    renderCurrentTrack();
    showToast(`Key lock ${keyLockEnabled ? "on" : "off"}.`);
  });
  $("#newTagForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = $("#newTagInput");
    const label = input.value.trim().toUpperCase().replace(/\s+/g, " ");
    if (!label) return;
    if (label.length > 24) {
      showToast("Keep labels to 24 characters or fewer.");
      return;
    }
    const track = getCurrentTrack();
    if (!track.tags.includes(label)) track.tags.push(label);
    track.approved = false;
    input.value = "";
    saveState();
    renderAll();
    showToast(`New label “${label}” added to this track.`);
  });
  $("#categoryPathForm").addEventListener("submit", (event) => {
    event.preventDefault();
    const input = $("#categoryPathInput");
    const path = normalizeCategoryPath(input.value);
    if (!path) {
      showToast("Enter a folder path using / between levels.");
      return;
    }
    if (path.length > 120) {
      showToast("Keep folder paths to 120 characters or fewer.");
      return;
    }
    const track = getCurrentTrack();
    input.value = "";
    addCategoryPath(track, path);
  });
  $("#cueNoteForm").addEventListener("submit", (event) => {
    event.preventDefault();
    if (!activeCueSlot) {
      showToast("Set or select a hot cue before saving a note.");
      return;
    }
    const track = getCurrentTrack();
    const isStreamTrack = Boolean(track.streamUrl);
    let cue = track.cues[activeCueSlot];
    if (isStreamTrack) {
      const seconds = parseCueTimestamp($("#cueTimestampInput").value);
      if (seconds === null) {
        showToast("Enter a valid MM:SS cue timestamp.");
        $("#cueTimestampInput").focus();
        return;
      }
      if (Number.isFinite(track.duration) && seconds > track.duration) {
        showToast("Cue timestamp is past this track's duration.");
        $("#cueTimestampInput").focus();
        return;
      }
      if (!cue) {
        track.cues[activeCueSlot] = { seconds, note: "", color: $("#cueColorInput").value };
        cue = track.cues[activeCueSlot];
      } else {
        cue.seconds = seconds;
      }
      pendingCueSlot = null;
      $("#cueTimestampInput").value = formatCueTimestamp(seconds);
      $("#cueEditorHeading").textContent = `CUE ${activeCueSlot} · ${formatTime(seconds)}`;
      $("#cueEditorTime").textContent = "STREAM TIMESTAMP";
    } else if (!cue) {
      showToast("Set or select a hot cue before saving a note.");
      return;
    }
    cue.note = $("#cueNoteInput").value.trim();
    cue.color = $("#cueColorInput").value;
    saveState();
    renderCueSlots(track);
    renderCueMarkers(track);
    $("#cueEditorTime").textContent = track.cues[activeCueSlot].note || "NO NOTE";
    $("#memoryNote").textContent = Object.values(track.cues).map((cue) => cue.note).filter(Boolean).join(" · ") || "No listening note yet";
    showToast(`Cue ${activeCueSlot} note saved locally.`);
  });
  $("#tempoSlider").addEventListener("change", () => saveState());
  xmlInput.addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    if (file) importRekordboxXml(file);
    event.target.value = "";
  });
  recentXmlInput.addEventListener("change", (event) => {
    const file = event.target.files?.[0];
    if (file) importRekordboxXml(file);
    event.target.value = "";
  });
  audioFileInput.addEventListener("change", async (event) => {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (file) await analyzeLocalAudio(file);
    input.value = "";
  });
  document.addEventListener("keydown", (event) => {
    if (event.target instanceof HTMLInputElement || event.target instanceof HTMLSelectElement) return;
    if (event.key === "/" && currentView === "browse") {
      event.preventDefault();
      searchInput.focus();
    } else if (event.code === "Space" && !event.repeat) {
      event.preventDefault();
      togglePlayback();
    } else if (event.key.toLowerCase() === "p" && currentView === "player") {
      togglePlayback();
    }
  });
  window.addEventListener("beforeunload", () => {
    if (playbackTimer) clearInterval(playbackTimer);
  });
}

function setupAmbientCanvas() {
  const canvas = $("#bgCanvas");
  const ctx = canvas.getContext("2d");
  if (!canvas || !ctx) return;
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let width = 0;
  let height = 0;
  let cols = 0;
  let rows = 0;
  const cell = window.innerWidth < 760 ? 9 : 11;
  let pixels = [];
  let snake = [];
  let snakeStep = 0;
  let energyColor = "#ff713b";
  let rafId = 0;
  const mouse = { x: -9999, y: -9999 };

  function resize() {
    const ratio = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.ceil(width * ratio);
    canvas.height = Math.ceil(height * ratio);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    cols = Math.ceil(width / cell);
    rows = Math.ceil(height / cell);
    pixels = Array.from({ length: Math.min(180, Math.floor(cols * rows * 0.055)) }, () => ({
      x: Math.random() * width,
      y: Math.random() * height,
      size: cell * (0.65 + Math.random() * 0.75),
      vx: (Math.random() - 0.5) * 0.24,
      vy: -0.14 - Math.random() * 0.34,
      bobAmp: 1.5 + Math.random() * 3.5,
      phase: Math.random() * Math.PI * 2,
      speed: 0.0018 + Math.random() * 0.0024,
      baseAlpha: 0.14 + Math.random() * 0.2
    }));
    const startX = Math.floor(cols * 0.7);
    const startY = Math.floor(rows * 0.52);
    snake = [{ x: startX, y: startY }, { x: startX - 1, y: startY }, { x: startX - 2, y: startY }];
  }

  function closestTarget() {
    const current = document.querySelector(".track-row.selected, .track-row.recent-selected");
    const bounds = current?.getBoundingClientRect();
    if (bounds) return { x: Math.floor((bounds.left + bounds.width / 2) / cell), y: Math.floor((bounds.top + bounds.height / 2) / cell) };
    return { x: Math.floor(cols * 0.73), y: Math.floor(rows * 0.5) };
  }

  function animate(now) {
    rafId = 0;
    if (reducedMotion || document.hidden) return;
    ctx.clearRect(0, 0, width, height);

    for (const pixel of pixels) {
      pixel.x += pixel.vx;
      pixel.y += pixel.vy;
      if (pixel.y + pixel.size < 0) pixel.y = height + pixel.size;
      if (pixel.x + pixel.size < 0) pixel.x = width + pixel.size;
      if (pixel.x - pixel.size > width) pixel.x = -pixel.size;

      const hoverY = pixel.y + Math.sin(now * pixel.speed + pixel.phase) * pixel.bobAmp;
      const pulse = 0.5 + 0.5 * Math.sin(now * pixel.speed * 1.4 + pixel.phase);
      let alpha = pixel.baseAlpha + pulse * 0.34;
      let blur = 8 + pulse * 14;

      const dx = (pixel.x + pixel.size / 2) - mouse.x;
      const dy = (hoverY + pixel.size / 2) - mouse.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 150) {
        const boost = 1 - dist / 150;
        alpha = Math.min(0.95, alpha + boost * 0.55);
        blur += boost * 20;
      }

      ctx.save();
      ctx.shadowColor = energyColor;
      ctx.shadowBlur = blur;
      ctx.fillStyle = energyColor;
      ctx.globalAlpha = alpha;
      ctx.fillRect(pixel.x, hoverY, pixel.size, pixel.size);
      ctx.restore();
    }

    if (now - snakeStep > 180 && snake.length) {
      snakeStep = now;
      const head = snake[0];
      const target = closestTarget();
      const dx = Math.sign(target.x - head.x);
      const dy = Math.sign(target.y - head.y);
      const options = Math.random() < 0.68
        ? (Math.abs(target.x - head.x) >= Math.abs(target.y - head.y) ? [{ x: dx || 1, y: 0 }, { x: 0, y: dy || 1 }] : [{ x: 0, y: dy || 1 }, { x: dx || 1, y: 0 }])
        : [{ x: 1, y: 0 }, { x: -1, y: 0 }, { x: 0, y: 1 }, { x: 0, y: -1 }];
      const direction = options[Math.floor(Math.random() * options.length)];
      snake.unshift({ x: (head.x + direction.x + cols) % cols, y: (head.y + direction.y + rows) % rows });
      if (snake.length > 9) snake.pop();
    }

    snake.forEach((segment, index) => {
      const fade = (1 - index / snake.length) * 0.24;
      ctx.save();
      ctx.fillStyle = energyColor;
      ctx.globalAlpha = fade;
      ctx.shadowColor = energyColor;
      ctx.shadowBlur = index === 0 ? 12 : 4;
      ctx.fillRect(segment.x * cell + 1, segment.y * cell + 1, cell - 2, cell - 2);
      ctx.restore();
    });

    rafId = requestAnimationFrame(animate);
  }

  window.addEventListener("resize", resize);
  window.addEventListener("mousemove", (event) => {
    mouse.x = event.clientX;
    mouse.y = event.clientY;
  });
  window.addEventListener("mouseleave", () => {
    mouse.x = -9999;
    mouse.y = -9999;
  });
  window.addEventListener("trackchange", (event) => { energyColor = event.detail?.color || "#ff713b"; });
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !reducedMotion && !rafId) rafId = requestAnimationFrame(animate);
  });
  resize();
  if (!reducedMotion) rafId = requestAnimationFrame(animate);
}

applySavedState();
renderClock();
setInterval(renderClock, 15000);
setupEvents();
setupWaveform();
renderAll();
setView("browse");
updateEnergyGlow(getCurrentTrack());
setupAmbientCanvas();
