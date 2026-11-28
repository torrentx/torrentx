## Why

Every limit and behavior in TorrentX is global: one speed limit, one seeding rule, one queue. A user cannot
throttle one torrent, keep one seeding forever, let one jump the queue, or stream one in order. Both current
engines can do most of this per torrent (Transmission natively, rqbit through the server policy loop), and the
planned qBittorrent engine can do all of it.

## What Changes

- **Options per torrent**: `GET /torrents/{id}` gains `options`; `PATCH /torrents/{id}/options` changes any
  subset. Options: download and upload speed limit, seeding limits (follow global / custom ratio and time /
  unlimited), force start (exempt from queue limits), sequential download, first and last pieces first, super
  seeding.
- **Options at add time**: `POST /torrents` accepts the same `options` object; the add flow gets an "Options"
  group.
- **File and folder rename**: `POST /torrents/{id}/files/rename` renames one file or folder inside a torrent.
- **Add peers**: `POST /torrents/{id}/peers` connects a torrent to peers the user types.
- **Editable comment**: `PUT /torrents/{id}/comment` stores the user's own comment, shown instead of the one
  from the `.torrent` file.
- **Capabilities**: nine new feature keys, one per option, so each control is enabled only where the engine or
  the server can honor it.
- **Detail page**: a new Options section (`#/torrent/<id>/options`).
- **Policy**: the seeding and queue policy reads per-torrent seeding limits and force start before the global
  values.

## Capabilities

### New Capabilities
- `torrent-options`: the per-torrent options model, how each option behaves, the options, file-rename,
  add-peers and comment endpoints, and the options accepted when adding.

### Modified Capabilities
- `engine-capabilities`: adds the per-torrent feature keys and their values per engine.
- `web-ui`: adds the Options section of the detail page and the Options group of the add flow.

## Impact

- **Crates**: `torrentx-core` (`TorrentOptions`, `AddOptions.options`, feature keys), `torrentx-rqbit` and
  `torrentx-transmission` (engine-native options, file rename), `torrentx-server` (`api.rs` routes, `store.rs`
  per-torrent options and comment in `state.json`, `policy.rs` per-torrent limits and force start).
- **TS**: `packages/api-client` types and the drift fixture, `packages/ui` (detail `OptionsSection`, add flow
  group, i18n in six dictionaries, commands in `lib/commands.ts`).
- **Ordering with `multi-provider-engines`**: this change is written for today's single engine and bare
  info-hash ids. If `multi-provider-engines` lands first, `state.json` keys and ids are provider-scoped and the
  qBittorrent engine reports its own values for the new keys; nothing else changes.
- **Non-goals**: options on a multi-selection; query fields for the options; skip-hash-check and
  stop-after-metadata on add; a per-torrent action when a seeding limit is reached (the global action belongs
  to `server-automation`); banning peers.
