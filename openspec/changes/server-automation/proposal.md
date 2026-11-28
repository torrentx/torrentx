## Why

TorrentX only acts when the user clicks. Clients such as qBittorrent also act on their own: they pick up
`.torrent` files from a folder, slow down during the day, file torrents by category, and clean up when seeding
is done. TorrentX already has the pieces to do this for every engine: a server-side policy loop, `added` and
`completed` events, tags and categories in its own state.

## What Changes

All of these are server-side and work with any engine. They live in the global settings.

- **Watch folders**: the server adds `.torrent` files that appear in configured folders, with a save path,
  category, tags and paused state per folder, then deletes or renames the file.
- **Alternative speed limits and schedule**: a second pair of speed limits, switched on by hand or by a weekly
  schedule.
- **Category save paths**: a category can have a save path; a torrent added with that category goes there, and
  changing a torrent's category can move its data.
- **Seeding limit action**: when a seeding limit is reached the server pauses (today's behavior), removes the
  torrent, or removes it with its data.
- **Slow torrents do not count toward queue limits**: a torrent below a rate threshold for a set time frees
  its queue slot.
- **Automatic trackers**: a list of tracker URLs added to every new public torrent.
- **Excluded file names**: glob patterns; matching files are not downloaded when a torrent is added.
- **Run a program on added / completed**: commands set in the config file only. The API reports whether they
  are configured and never accepts them.
- **Settings UI**: the new settings appear in the Bandwidth, Queue and Folders sections and in a new
  Automation section.

## Capabilities

### New Capabilities
- `server-automation`: watch folders, alternative speed limits and schedule, category save paths, seeding limit
  action, slow-torrent queue rule, automatic trackers, excluded file names, event programs, and their settings.

### Modified Capabilities
- `engine-capabilities`: adds the keys `altSpeed`, `queueIgnoreSlow` and `autoTrackers`.
- `web-ui`: adds the automation settings to the settings screen and the alternative-speed toggle to the status
  bar.

## Impact

- **Crates**: `torrentx-core` (settings sections, feature keys), `torrentx-server` (`config.rs` new sections
  and `[automation]` programs, new `automation.rs` for watch folders and the schedule, `policy.rs` for the
  seeding action, slow rule and exclusions, `api.rs` settings, `store.rs` category paths).
- **TS**: `packages/api-client` settings types, `packages/ui` (settings sections, status bar toggle, i18n in
  six dictionaries, `SETTINGS_SECTIONS` gains `automation`).
- **Security**: watch folders and category paths are paths on the server host, set through the API like the
  download directory today. Event programs are not settable through the API.
- **Ordering with `multi-provider-engines`**: written for today's single engine. With several providers, a
  watch folder and a category path target the default provider unless they name one, and policy rules run per
  provider; that wiring belongs to whichever change lands second.
- **Non-goals**: RSS and auto-download rules; magnet links in watch folders; email notification; a per-torrent
  seeding action; scripting beyond a single command per event.
