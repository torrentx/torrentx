## Purpose

Lets the user change how one torrent behaves, apart from the global settings: its speed limits, seeding
limits, queue exemption, piece order, file names, peers and comment.

## ADDED Requirements

### Requirement: Options model and endpoint
`GET /api/v1/torrents/{id}` SHALL include `options: {downloadLimitKBps, uploadLimitKBps, seedLimits: {mode:
"global"|"custom"|"unlimited", ratio, minutes}, forceStart, sequential, firstLastPieceFirst, superSeeding}`. A
field whose feature is unsupported SHALL be `null`. `PATCH /api/v1/torrents/{id}/options` SHALL accept any
subset of these fields and return 200 with the full updated `options`. A request containing a field whose
feature is unsupported SHALL fail with `unsupported` (501) and SHALL change nothing. Invalid values (negative
limits, `custom` without `ratio` or `minutes`) SHALL fail with `invalid_input`. An unknown id SHALL fail with
`not_found`.

#### Scenario: Partial update
- **WHEN** a client PATCHes `{"uploadLimitKBps": 200}` on a torrent whose engine supports per-torrent speed
  limits
- **THEN** the response reports `uploadLimitKBps: 200` and every other option unchanged

#### Scenario: Unsupported field rejects the whole request
- **WHEN** a client PATCHes `{"uploadLimitKBps": 200, "superSeeding": true}` and super seeding is unsupported
- **THEN** the response is 501 `unsupported` and the upload limit is unchanged

#### Scenario: Unsupported field reads as null
- **WHEN** the engine cannot download sequentially per torrent
- **THEN** `options.sequential` is `null`

### Requirement: Per-torrent speed limits
`downloadLimitKBps` and `uploadLimitKBps` SHALL cap that torrent's transfer rate in KB/s, with 0 meaning no
per-torrent limit. The global speed limits SHALL still apply to the sum of all torrents.

#### Scenario: Limit one torrent
- **WHEN** a torrent's `downloadLimitKBps` is set to 500 while the global download limit is unlimited
- **THEN** that torrent downloads at no more than 500 KB/s and other torrents are not limited

### Requirement: Per-torrent seeding limits
`seedLimits.mode` SHALL decide which seeding limits apply to the torrent: `global` uses the global minimum
ratio and seeding time, `custom` uses the torrent's own `ratio` and `minutes` (0 = no limit for that value),
and `unlimited` never stops the torrent for a seeding limit. New torrents SHALL start with `mode: "global"`.

#### Scenario: Seed one torrent forever
- **WHEN** the global minimum ratio is 1.0 and a torrent has `seedLimits.mode: "unlimited"`
- **THEN** that torrent keeps seeding past ratio 1.0 while other torrents are paused at 1.0

#### Scenario: Custom ratio
- **WHEN** a torrent has `seedLimits: {mode: "custom", ratio: 3, minutes: 0}` and reaches ratio 3.0
- **THEN** within one policy interval (≤ 10 s) it becomes `paused`

### Requirement: Force start
A torrent with `forceStart: true` SHALL NOT be counted toward the max active downloads or max active torrents
limits and SHALL NOT be `queued` because of them. Seeding limits SHALL still apply to it.

#### Scenario: Jump the queue
- **WHEN** max active downloads is 2, two torrents are downloading, and `forceStart` is set on a third that is
  `queued`
- **THEN** the third starts downloading and the first two keep downloading

### Requirement: Piece order options
`sequential: true` SHALL make the torrent download its pieces in order. `firstLastPieceFirst: true` SHALL make
it download the first and last pieces of each file before the rest. `superSeeding: true` SHALL make it seed in
initial-seeding mode. Each SHALL be provided only by an engine that supports it natively.

#### Scenario: Sequential on a supporting engine
- **WHEN** `sequential` is set to true on a torrent of an engine that supports it
- **THEN** `GET /torrents/{id}` reports `options.sequential: true`

### Requirement: Options when adding
`POST /api/v1/torrents` SHALL accept an optional `options` object with the same fields and SHALL apply it
before the torrent starts. A field whose feature is unsupported SHALL fail the add with `unsupported` and no
torrent SHALL be added.

#### Scenario: Add force-started
- **WHEN** the queue is full and a torrent is added with `options: {"forceStart": true}`
- **THEN** it starts downloading without first reporting `queued`

### Requirement: Rename a file or folder
`POST /api/v1/torrents/{id}/files/rename` with `{path, name}` SHALL rename the file or folder at `path`
(relative to the torrent's root, as listed in `files`) to `name` on disk and in the file list, and return 204.
`name` containing a path separator, an empty `name`, or a name already used by a sibling SHALL fail with
`invalid_input`; an unknown `path` SHALL fail with `not_found`; an engine without the feature SHALL fail with
`unsupported`.

#### Scenario: Rename a folder
- **WHEN** a client renames `Show.S01` to `Show Season 1`
- **THEN** every file that was under `Show.S01/` is listed under `Show Season 1/` with the same index

#### Scenario: Name collision
- **WHEN** a client renames `a.mkv` to `b.mkv` and `b.mkv` exists in the same folder
- **THEN** the response is `invalid_input` and nothing is renamed

### Requirement: Add peers
`POST /api/v1/torrents/{id}/peers` with `{peers: ["<ip>:<port>", …]}` (IPv4, or IPv6 in brackets; at most 64)
SHALL ask the engine to connect the torrent to those peers and return `{added: <count>}`. A malformed address
SHALL fail the request with `invalid_input` naming it. An engine without the feature SHALL fail with
`unsupported`.

#### Scenario: Malformed address
- **WHEN** a client posts `{"peers": ["10.0.0.5"]}`
- **THEN** the response is `invalid_input` naming `10.0.0.5` and no peer is added

### Requirement: Editable comment
`PUT /api/v1/torrents/{id}/comment` with `{comment}` (at most 2000 characters) SHALL store the user's comment
for the torrent, and `GET /torrents/{id}` SHALL report it as `comment` instead of the comment from the torrent
file. An empty string SHALL remove the user's comment so the original is reported again. The torrent file and
its info-hash SHALL NOT change.

#### Scenario: Override and restore
- **WHEN** a torrent's file comment is "Ubuntu CD" and the user sets "office mirror", then sets ""
- **THEN** `comment` reports "office mirror" after the first call and "Ubuntu CD" after the second
