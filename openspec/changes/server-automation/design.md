## Context

See proposal.md for why. Current shape:

- `policy.rs` ticks every 5 s. `plan()` is pure: torrents + settings + `PolicyRec` in, `Action`s out. It already
  enforces queue limits, seeding limits (pause only) and move-completed, and emits `added` / `completed`
  `ServerEvent`s.
- Settings sections `network`, `downloads`, `advanced` live in `torrentx-core/src/settings.rs`; the server
  writes them to the config file on `PUT /settings` and pushes them to the engine as `EngineTuning`.
- Categories are a string per torrent in `state.json`, set with `PUT /torrents/{id}/category`.
- Speed limits are applied live through the engine (`speedLimits` capability).

## Goals / Non-Goals

**Goals:**
- Every feature works the same on rqbit and Transmission, because the server does the work.
- Decisions stay pure and unit-tested, like `plan()`.

**Non-Goals:**
- Using an engine's own version of a feature (Transmission `watch-dir`, `alt-speed-*`,
  `script-torrent-done-filename`). One implementation, one behavior, and it keeps working when the engine is
  swapped.
- inotify / FSEvents. Watch folders are polled.

## Decisions

### Settings shape
New fields on existing sections plus one new section:

```
network.altSpeed    { active, downloadKBps, uploadKBps,
                      schedule { enabled, from "HH:MM", to "HH:MM", days [0..6] } }
downloads           + seedLimitAction "pause"|"remove"|"removeWithData"
                    + ignoreSlow { enabled, downloadKBps, uploadKBps, seconds }
                    + excludedFileNames [glob]
                    + categories [{ name, savePath }], relocateOnCategoryChange
automation          { watchFolders [{ path, savePath, category, tags, paused, afterAdd "delete"|"rename" }],
                      trackers { enabled, urls [] },
                      programs { onAdded: bool, onCompleted: bool }   // read-only
```
- *Alternative*: one big `automation` section for everything — the UI already has Bandwidth, Queue and Folders
  sections, and each setting belongs next to the one it modifies.

### Watch folders: poll, add, then mark the file
A task scans each folder every 10 s for `*.torrent` (not recursive). A file is taken only when its size and
modification time were the same on the previous scan, so a file still being written is left alone. After a
successful add, or a `duplicate` result, the file is deleted or renamed to `<name>.torrent.added`. On any other
failure it is renamed to `<name>.torrent.failed` and the reason is logged, so it is not retried forever.
- *Alternative*: `notify` crate — a new dependency and per-OS edge cases for a ten-second gain.
- *Alternative*: remember processed files in `state.json` and leave them in place — the folder fills up and
  the state grows without bound.

### Alternative speed: one flag, the schedule flips it at boundaries
`altSpeed.active` is the single source of truth for which limit pair is applied. The schedule sets it to true
at `from` and false at `to` on the selected days, in the server's local time. A manual toggle between
boundaries holds until the next boundary. `from` later than `to` spans midnight and belongs to the day it
starts on. The effective pair goes through the existing live speed-limit call; nothing new is asked of the
engines.
- *Alternative*: compute "inside the window" on every tick — a manual toggle would be undone 5 s later.

### Category paths resolve at add time
An explicit `savePath` in the add request wins; otherwise the category's `savePath`; otherwise the default.
`relocateOnCategoryChange` (default off) makes `PUT /torrents/{id}/category` relocate the data to the new
category's path when it has one and `relocate` is supported. Move-completed still runs afterwards if enabled:
the category path is the download location, not a second destination.

### Seeding action and slow rule extend `plan()`
`Action` gains `Remove { with_data }`. `plan()` emits it instead of `Pause` when a seeding limit is reached and
the action says so. The slow rule needs how long a torrent has been below the thresholds: `PolicyRec` gets
`slow_since`, updated in the tick and read by `plan()`. A slow torrent keeps running but is not counted toward
the limits. The rule applies only where the queue is `via: server`; an engine with its own queue keeps its own
rule.

### Automatic trackers and exclusions run on the `added` event
Trackers: for a new torrent that is not private, append the configured URLs through the engine's add-tracker
operation; for a magnet or URL source on an engine without that operation, append `tr=` parameters before
adding. For `.torrent` bytes on such an engine, the server appends the URLs to the file's `announce-list`
before adding; that key is outside the `info` dictionary, so the info-hash does not change. If an engine turns
out to ignore the rewritten list, `autoTrackers` carries a note naming that source. Exclusions: when a torrent's file list is first known
(at add, or when magnet metadata arrives), files matching a pattern are marked unwanted once; a `PolicyRec`
flag stops it from being applied again, so the user can re-enable a file.

### Event programs: config file only, no shell
```toml
[automation]
on_added = ["/usr/local/bin/notify", "%N", "%D"]
on_completed = ["/usr/local/bin/post.sh", "%I", "%C"]
```
An argv array, executed directly (no shell). Placeholders `%N` name, `%I` id, `%D` save path, `%C` category,
`%G` tags joined by commas are replaced inside single arguments, so a torrent name cannot add arguments or
commands. The process gets 60 s, then is killed; exit status and stderr are logged. `GET /settings` reports
only `automation.programs.{onAdded,onCompleted}` as booleans; `PUT /settings` ignores them.
- *Alternative*: editable in the UI — anyone who reaches the API (auth is off by default) could run commands
  as the server's user.
- *Alternative*: a shell string like qBittorrent — torrent names come from the network; quoting them safely in
  a shell line is the user's problem and they get it wrong.

### Capabilities
Three new keys for features that depend on the engine: `altSpeed` (needs `speedLimits`), `queueIgnoreSlow`
(needs a server-side queue), `autoTrackers`. Exclusions gate on `fileSkip`, the relocate option on `relocate`,
the seeding action on `seedLimits`. Watch folders, category paths at add time and programs need nothing from
the engine and have no key.

## Risks / Trade-offs

- ["Remove with data" deletes files without a click] → off by default; the UI asks for confirmation when the
  user selects it and labels the setting as destructive; the removal is logged with the torrent name.
- [Watch folder on a network share never reports a stable size] → the two-scan rule waits; a file that never
  settles is never added, and the folder's status shows the pending count.
- [Server clock or time zone is not the user's] → the settings screen shows the server's current local time
  next to the schedule.
- [A program hangs] → 60 s kill; runs are not queued behind each other.
- [Schedule boundary missed while the server was down] → on start the server sets `active` to what the schedule
  says for the current time, when the schedule is enabled.

## Migration Plan

No migration: every new field has a default equal to today's behavior (no folders, alternative limits off,
action `pause`, no patterns, no trackers, no programs). Rollback: an older binary ignores the unknown config
keys; `.torrent.added` files stay as they are.
