# Grain Delay Track Catalog Prototype

A standalone, local-first visual prototype for the CDJ/XDJ-inspired music catalog.

## Run it

From this directory, run:

```sh
python3 -m http.server 8000
```

Then open `http://localhost:8000` in a browser. The prototype uses the 13-track list and two deck tools from the provided PDF as sample data.

Use **Import XML** to load a Rekordbox collection export. The page reads it in the browser and displays tracks added during the last three months, newest first. Rekordbox playlist memberships are retained as track-memory evidence; recognized catalog playlists also provide review labels and stages. It does not upload or move your audio files.

Tracks can also be assigned multiple nested catalog paths, such as `EUPHORIC 01 / GROOVE`. The example paths are suggestions based on the folders shown; paths can be extended to additional levels, and browsing a parent path includes its descendants.

The player keeps track classification visible beside the hot cues: energy and bass scores, editable genre with common and previously used suggestions, opening/build/middle/peak/closing stage buttons, vibe labels, and nested sub-vibe paths. Saved paths can be picked as datalist suggestions or quickly added as chips. Less-used deck and track-memory controls stay collapsed until needed. Its pixel-memory artwork is generated consistently from each track's identity and labels. Tapping an already-set hot cue a second time clears the cue, including its note and color.

The **Visual Memory** panel decodes a selected local audio file into a 1,024-bin stereo sample-peak envelope; the main waveform uses the same analyzed data when available. Audio stays on this device, and only the derived peaks and file name are saved in this browser. Stream-only entries need a local file for waveform analysis; provider audio is not extracted.

Use **Add a track link** to add one Apple Music, Spotify, SoundCloud, or Bandcamp track at a time. The catalog keeps the service link with your labels, scores, folder paths, notes, and cues. Provider metadata lookup is best-effort; enter or correct the title and artist when a provider does not return them. Spotify and SoundCloud players can report playback time when their embedded APIs are available; Apple Music uses the embed with manual cue timestamps, and Bandcamp opens at the service with manual timestamps.

Import a Rekordbox collection XML to make local tracks available for matching; the visible review list still focuses on tracks added in the last three months. A stream-only entry can suggest and confirm a matching local track by title and artist. The XML generator prepares an import-ready file for confirmed local matches with cues, but the Premium gate currently keeps the download locked because checkout is not connected. Rekordbox must import that file; the website does not control Rekordbox directly. The Premium icon and gate are a prototype only—there are no user accounts, subscription payments, or secure entitlements.

## Prototype limitations

- Playback and playhead movement are still simulated. A waveform is calculated from a local file when one is loaded, otherwise the display is a labeled demo; beat-grid and BPM analysis are not implemented. Provider embeds are subject to each service's availability, subscription, region, and browser rules; unsupported players fall back to the service link and manual cue timestamps.
- Labels, scores, review status, stream links, cue notes, Rekordbox metadata, and derived waveform peaks are saved only in this browser.
- Premium checkout and live Rekordbox synchronization are not connected. Stream audio is not downloaded; a local audio file is still required for waveform analysis and local Rekordbox playback.
