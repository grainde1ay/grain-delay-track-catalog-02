// rekordbox-xml.js — Export Rekordbox XML with AIFF Master Relinking & Import
(() => {
  const CUE_STORAGE_KEY = "grain_delay_hot_cues_v1";
  const MASTER_DIR_KEY = "grain_delay_aiff_master_dir_v1";

  const COLOR_TO_RGB = {
    red:     { Red: "255", Green: "59",  Blue: "48"  },
    orange:  { Red: "255", Green: "140", Blue: "26"  },
    ember:   { Red: "255", Green: "90",  Blue: "31"  },
    gold:    { Red: "255", Green: "212", Blue: "0"   },
    green:   { Red: "47",  Green: "214", Blue: "109" },
    aqua:    { Red: "24",  Green: "210", Blue: "232" },
    blue:    { Red: "59",  Green: "130", Blue: "246" },
    pink:    { Red: "232", Green: "67",  Blue: "147" },
    hotspot: { Red: "255", Green: "242", Blue: "214" },
  };

  function escapeXml(str = "") {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&apos;");
  }

  function normalizeStem(name = "") {
    return name.replace(/\.[^.]+$/, "").replace(/[_]+/g, " ").replace(/\s+/g, " ").trim().toLowerCase();
  }

  function toFileUrl(masterDir, filenameAiff) {
    const cleanDir = (masterDir || "").trim().replace(/\/+$/, "");
    const encodedFile = encodeURIComponent(filenameAiff);
    if (!cleanDir) return `file://localhost/${encodedFile}`;
    if (cleanDir.startsWith("file://")) return `${cleanDir}/${encodedFile}`;
    const withSlash = cleanDir.startsWith("/") ? cleanDir : `/${cleanDir}`;
    return `file://localhost${encodeURI(withSlash)}/${encodedFile}`;
  }

  function readJson(key, fallback) {
    try {
      return JSON.parse(localStorage.getItem(key) || JSON.stringify(fallback));
    } catch {
      return fallback;
    }
  }

  function getCurrentTrackRecord() {
    const file = window.GrainDelayAudio?.getCurrentFile?.();
    const titleEl = document.getElementById("playerTrackName");
    const artistEl = document.getElementById("playerArtist");
    const bpmEl = document.querySelector("[data-bpm], #metricBpm");
    const keyEl = document.querySelector("[data-key], #metricKey");

    const rawFilename = file?.name || `${artistEl?.textContent || "Artist"} - ${titleEl?.textContent || "Track"}.aiff`;
    const stem = normalizeStem(rawFilename);
    const aiffFilename = `${rawFilename.replace(/\.[^.]+$/, "")}.aiff`;

    const parsed = window.GrainDelayAudio?.parseArtistTitle?.(rawFilename) || {
      artist: artistEl?.textContent?.trim() || "Unknown Artist",
      title: titleEl?.textContent?.trim() || "Untitled",
    };

    const cueState = readJson(CUE_STORAGE_KEY, {});
    const trackNumText = (document.getElementById("playerTrackNumber")?.textContent || "track-01")
      .toLowerCase()
      .replace(/\s+/g, "-");

    const cues =
      cueState[trackNumText] ||
      cueState[stem] ||
      Object.values(cueState).find((arr) => Array.isArray(arr) && arr.some((c) => c.timeSec != null)) ||
      [];

    return {
      stem,
      artist: parsed.artist,
      title: parsed.title,
      aiffFilename,
      durationSec: Math.round(window.GrainDelayAudio?.getDuration?.() || 0),
      bpm: (bpmEl?.textContent || "").replace(/[^\d.]/g, "") || "130.0",
      tonality: (keyEl?.textContent || "").trim(),
      cues,
    };
  }

  function buildRekordboxXml(tracks, masterDir) {
    const trackNodes = tracks
      .map((t, idx) => {
        const location = toFileUrl(masterDir, t.aiffFilename);
        const marks = (t.cues || [])
          .filter((c) => typeof c.timeSec === "number" && Number.isFinite(c.timeSec))
          .map((c, cIdx) => {
            const rgb = COLOR_TO_RGB[c.color] || COLOR_TO_RGB.ember;
            const label = c.note ? `${c.pad}: ${c.note}` : `Cue ${c.pad}`;
            return `      <POSITION_MARK Name="${escapeXml(label)}" Type="0" Start="${c.timeSec.toFixed(3)}" Num="${cIdx}" Red="${rgb.Red}" Green="${rgb.Green}" Blue="${rgb.Blue}" />`;
          })
          .join("\n");

        return [
          `    <TRACK TrackID="${idx + 1}" Name="${escapeXml(t.title)}" Artist="${escapeXml(t.artist)}" AverageBpm="${escapeXml(t.bpm)}" TotalTime="${t.durationSec}" Tonality="${escapeXml(t.tonality)}" Location="${escapeXml(location)}">`,
          marks,
          `    </TRACK>`,
        ]
          .filter(Boolean)
          .join("\n");
      })
      .join("\n");

    const playlistItems = tracks.map((_, idx) => `        <TRACK Key="${idx + 1}" />`).join("\n");

    return `<?xml version="1.0" encoding="UTF-8"?>
<DJ_PLAYLISTS Version="1.0.0" Product="Grain Delay Track Catalog">
  <COLLECTION Entries="${tracks.length}">
${trackNodes}
  </COLLECTION>
  <PLAYLISTS>
    <NODE Type="0" Name="ROOT" Count="1">
      <NODE Name="Grain Delay Triage" Type="1" KeyType="0" Entries="${tracks.length}">
${playlistItems}
      </NODE>
    </NODE>
  </PLAYLISTS>
</DJ_PLAYLISTS>
`;
  }

  function downloadXml(xmlString, filename = "grain-delay-rekordbox.xml") {
    const blob = new Blob([xmlString], { type: "application/xml;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  function exportCurrentTrackXml() {
    const savedDir = localStorage.getItem(MASTER_DIR_KEY) || "/Users/YOUR_USER/Desktop/Crash Test";
    const masterDir = window.prompt(
      "Folder path containing your MASTER .AIFF files (relinked in XML Location):",
      savedDir
    );
    if (masterDir === null) return;
    localStorage.setItem(MASTER_DIR_KEY, masterDir.trim());

    const track = getCurrentTrackRecord();
    downloadXml(buildRekordboxXml([track], masterDir.trim()), `${track.stem || "grain-delay"}-rekordbox.xml`);
  }

  function mountExportBar() {
    if (document.getElementById("rekordboxXmlBar")) return;
    const host = document.getElementById("cueEditor") || document.querySelector(".player-view, main") || document.body;

    const bar = document.createElement("div");
    bar.id = "rekordboxXmlBar";
    bar.style.cssText =
      "display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0;padding:8px 10px;border:1px solid rgba(255,145,77,0.28);background:rgba(18,12,10,0.9);border-radius:6px;font-size:11px;";

    const exportBtn = document.createElement("button");
    exportBtn.type = "button";
    exportBtn.textContent = "EXPORT REKORDBOX XML (.AIFF)";
    exportBtn.style.cssText =
      "padding:6px 10px;cursor:pointer;background:#ff5a1f;color:#140c09;border:none;border-radius:4px;font-weight:700;";
    exportBtn.addEventListener("click", exportCurrentTrackXml);

    const hint = document.createElement("span");
    hint.textContent = "Relinks triage cues → master AIFF Location";
    hint.style.opacity = "0.75";

    bar.append(exportBtn, hint);
    host.appendChild(bar);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", mountExportBar);
  } else {
    mountExportBar();
  }

  window.GrainDelayRekordbox = { exportCurrentTrackXml };
})();
