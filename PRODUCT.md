# Product

<!-- impeccable:product-schema 1 -->

## Platform

web

## Users

TorrentX prioritizes people who manage many torrents and return frequently to check transfers, investigate stalls, and organize their library. They need to find a particular set of torrents and act on it repeatedly. A first-time user should be able to add a torrent, choose where it goes, and follow its progress without learning query syntax or shortcuts.

## Product Purpose

TorrentX is a BitTorrent client for managing downloads and seeding. Success means users can tell what is happening, identify which transfers need attention, and act on exactly the intended items. When they return, they can reuse a saved view of the library as its contents change.

## Positioning

One query language connects tabs, filters, sorting, and Spotlight. A tab saves a query. A lens narrows the active tab. Spotlight lets users enter queries, jump to items, and run commands. The filter builder and column controls let people express the same choices with a pointer.

For example, `state:active tag:4k size:>4GB sort:ratio desc` finds active transfers tagged `4k` over 4 GB and orders them by share ratio, highest first. A user can build this view with controls, edit the query in Spotlight, and save it as a tab. Each route should produce the same ordered results.

## Operating Context

- **Browser** (`apps/web`). Users connect to a local TorrentX server or manage a headless server remotely. Save paths refer to the machine running the server. Actions that open or reveal files locally require a local connection.
- **Desktop** (`apps/desktop`). The Tauri tray app on macOS, Windows, and Linux runs the server in-process or attaches to an existing one. Hiding the window leaves transfers running. Quitting can stop transfers when the app owns the server.
- **Shared interface** (`packages/ui`). Both hosts use the same React application. Query behavior, commands, and terminology carry across hosts. Window controls, menus, and shortcuts respect the host platform.

## Capabilities and Constraints

- Accept magnets, torrent URLs, and `.torrent` files. Let users review the destination, tags, and starting state before confirming. Offer file selection when the engine can preview metadata. Explain when all files will be added.
- Show live transfer state, progress, speeds, peers, and ratio. Users can inspect files, trackers, and peers, then manage individual torrents or a group.
- Distinguish the current selection, all matches, and the entire tab before applying an action. Removing a torrent can keep the downloaded data. Deleting files requires an explicit choice and must never be the default Return action.
- Support the built-in rqbit engine and an existing Transmission daemon. Disable unsupported actions and name the engine responsible for the limitation.

## Brand Commitments

Use the name **TorrentX**. Keep the terms **tab**, **lens**, and **Spotlight** consistent across the interface, help, and commands. The app and tray icon sources are in `pen/icons/v4/`. Browser icons live in `apps/web/public/icon/`.

## Evidence on Hand

- `README.md` describes workflows and links to screenshots of the real interface using a sample library in `docs/images/`.
- `packages/query/src/index.test.ts` contains tested query examples. `packages/ui/src/lib/lens.ts` and `packages/ui/src/lib/palette.ts` show how the interface uses them.
- `packages/ui/src/components/RemoveDialog.tsx` defines removal and deletion safeguards. `apps/desktop/src-tauri/src/lib.rs` defines the server and tray lifecycle.

## Product Principles

1. **Keep one meaning for each query.** Editing a filter, sorting a column, or typing in Spotlight should preserve the user's intent.
2. **Make frequent work repeatable.** Let people save a useful query and act on its current results without rebuilding the search.
3. **Make the first transfer straightforward.** Provide visible controls for core tasks and let people learn keyboard commands and query syntax as they go.
4. **Show the consequences before acting.** Make the affected items, storage location, and risk of data loss clear, especially for bulk and remote operations.

## Accessibility & Inclusion

Keep core workflows usable by keyboard and pointer. Move focus into dialogs, keep it inside while open, and return it to the previous control on close. Respect reduced-motion preferences. Maintain English, French, German, Spanish, Russian, and Chinese translations in `packages/ui/src/i18n/`.
