## Context

See proposal.md for why. Current shape:

- `AddOptions` carries save path, subfolder, paused, priority and wanted files. There is no per-torrent
  options object in `Torrent` or `TorrentDetails`.
- `policy.rs` ticks every 5 s; `plan()` is pure and takes the global `DownloadSettings` plus a `PolicyRec` per
  torrent from `state.json` (`seeding_since`, `paused_by`, `moved`, `seed_limit_hit`).
- Capabilities are a flat map of feature keys with `via: engine | server` (`torrentx-core/src/capabilities.rs`).
  The UI disables a control whose key is unsupported.
- rqbit renames and relocates are server-side tricks (display-name override, forget + re-add).

## Goals / Non-Goals

**Goals:**
- One options object, one PATCH endpoint, one capability key per option.
- Options the engine lacks are provided by the server where the policy loop can do it honestly.

**Non-Goals:**
- Emulating piece-order options (sequential, first/last piece, super seeding) on an engine that lacks them.
- A new state file version: the new `state.json` maps are optional and default to empty.

## Decisions

### One `options` object, PATCH with partial bodies
`TorrentOptions { downloadLimitKBps, uploadLimitKBps, seedLimits { mode, ratio, minutes }, forceStart,
sequential, firstLastPieceFirst, superSeeding }`. Every field is nullable: `null` means the engine cannot
report it, following the existing "unknown fields are null, never invented" rule. `PATCH` takes any subset; a
field whose feature is unsupported fails the whole request with `unsupported` and changes nothing.
- *Alternative*: one endpoint per option, like `rename` and `relocate` — nine routes and nine client methods
  for values that are edited together on one screen.
- *Alternative*: put the fields on `Torrent` — the list would carry seven fields per row that only the detail
  page reads.

### Where each option lives

| Option | rqbit | Transmission | Stored in |
|---|---|---|---|
| speed limits | engine if librqbit can change a torrent's limits live, else unsupported | engine (`downloadLimit`, `uploadLimit`, `*Limited`) | engine |
| seeding limits | server (policy loop) | ratio: engine (`seedRatioMode`, `seedRatioLimit`); time: server | engine + `state.json` |
| force start | server (queue is server-side) | engine (`torrent-start-now`) | `state.json` / engine |
| sequential | unsupported | engine, rpc-version >= 18 | engine |
| first/last piece first | unsupported | unsupported | - |
| super seeding | unsupported | unsupported | - |
| file rename | unsupported | engine (`torrent-rename-path`) | engine |
| add peers | unsupported | unsupported | - |
| comment | server | server | `state.json` |

librqbit 9 takes `ratelimits` per torrent when a torrent is added (`AddTorrentOptions.ratelimits`); whether a
running torrent's limits can be changed is checked in task 2.1. If not, `torrentSpeedLimits` is reported
unsupported for rqbit rather than emulated with forget + re-add, because that restarts the transfer.

Three keys (`firstLastPiece`, `torrentSuperSeeding`, `addPeers`) are unsupported by both current engines. They
are specified now so that the qBittorrent engine of `multi-provider-engines` only has to report them.

### Server-side options go through `plan()`
`plan()` gets the per-torrent options next to the global settings. Seeding limits: `mode: global` uses the
global values (today's behavior), `custom` uses the torrent's `ratio` / `minutes`, `unlimited` skips the check.
Force start: the torrent is not counted toward and not held back by the queue limits. `plan()` stays pure and
its existing tests keep passing with every torrent at defaults.
- *Alternative*: a second loop for per-torrent rules — two places deciding pause and resume would fight.

### Comment is an override, like the rqbit display name
`state.json` gets `comments: {<id>: text}`. `decorate` replaces `TorrentDetails.comment` when an override
exists; an empty string removes the override and shows the original again. The `.torrent` file is never
rewritten, so the info-hash cannot change.

### Options at add time reuse the same object
`AddOptions.options: Option<TorrentOptions>`. The engine applies native fields while adding; the server stores
its own fields before the torrent first reaches the policy loop, so a force-started torrent is never queued for
one tick.

### UI
A seventh detail section, Options, after Pieces. It has no mini filter bar (it is a form, not a table). Fields
save on change, one PATCH per field, with the row-level pending and error states the settings page already
uses (`Row`, `RowStatus`). The add flow shows the same fields in a collapsed "Options" group.

## Risks / Trade-offs

- [Unsupported option sent with supported ones] → the request is rejected as a whole; the UI never sends a
  disabled field.
- [Per-torrent seeding time on Transmission is enforced by TorrentX, not the daemon] → the capability note says
  so, like the existing `seedLimits` note; the limit does not apply while TorrentX is stopped.
- [Force start on Transmission also bypasses the daemon's own queue] → that is the meaning of the option.
- [File rename changes paths under the file tree and media view] → the Files section reloads after a rename;
  file indices do not change.

## Migration Plan

No migration. Old `state.json` files load with empty option and comment maps. Rollback: an older binary ignores
the unknown maps.

## Open Questions

- Whether librqbit 9 can change a running torrent's rate limits (task 2.1). It only decides one capability
  value.
