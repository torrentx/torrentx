## 1. Model and capabilities

- [ ] 1.1 `torrentx-core`: `TorrentOptions` (all fields nullable), `SeedLimits`, `AddOptions.options`,
      `TorrentDetails.options`; verify serde round-trip unit tests incl. a partial PATCH body
- [ ] 1.2 Add the nine feature keys to `FEATURE_KEYS`; verify the `builder_marks_features` test still passes
      and an unknown key still panics
- [ ] 1.3 Update the drift fixture `tests/fixtures/torrent.json` and `packages/api-client` types together;
      verify `cargo test -p torrentx-core` and `packages/api-client/src/fixture.check.ts` pass

## 2. Engines

- [ ] 2.1 rqbit: check whether librqbit 9 can change a running torrent's rate limits; implement
      `torrentSpeedLimits` if so, else leave it unsupported and record the finding in design.md; verify with a
      unit test or the `--ignored` network test
- [ ] 2.2 rqbit: capability matrix for the new keys per the design table; apply `options` on add; verify a
      capabilities unit test
- [ ] 2.3 Transmission: read and write speed limits, seed ratio mode and limit, sequential (rpc-version >= 18),
      `torrent-start-now`, `torrent-rename-path`; verify mock-RPC unit tests for each request body and for the
      rpc-version gate
- [ ] 2.4 `Engine` enum: dispatch `options`, `set_options`, `rename_file`, `add_peers`; verify
      `cargo test --workspace`

## 3. Server

- [ ] 3.1 `store.rs`: optional `options` and `comments` maps in `state.json`, dropped when a torrent is
      removed; verify a test that a v3 file without them loads and that removal clears both
- [ ] 3.2 `policy.rs`: `plan()` takes per-torrent seed limits and force start; verify new unit tests (custom
      ratio, unlimited, force start not counted) and that existing `plan()` tests pass unchanged
- [ ] 3.3 `api.rs`: `PATCH /torrents/{id}/options` (whole-request reject on unsupported), `options` in details,
      `options` in `POST /torrents`, `POST /torrents/{id}/files/rename`, `POST /torrents/{id}/peers`,
      `PUT /torrents/{id}/comment`; verify tower `oneshot` tests for each scenario in `torrent-options`
- [ ] 3.4 Verify `cargo test --workspace` and `cargo clippy --workspace` pass

## 4. UI

- [ ] 4.1 `api-client` methods; `OptionsSection` in `components/detail/` using the settings `Row` and
      `RowStatus`; section route `options` in `lib/route.ts`; verify save-on-change, failed save and disabled
      unsupported fields in `pnpm dev:web`
- [ ] 4.2 Files section: in-place rename for file and folder rows; Peers section: "Add peers"; both registered
      in `lib/commands.ts` with `data-command`; verify rename keeps the folder expanded and a collision shows
      the server message
- [ ] 4.3 Add flow: collapsed Options group, changed count, untouched group sends no `options`; verify with a
      pure test of the "changed fields only" helper and a manual add
- [ ] 4.4 i18n keys in all six dictionaries; verify `pnpm lint`, `pnpm typecheck`, `pnpm test` pass

## 5. Docs and release

- [ ] 5.1 Update `CLAUDE.md` (Options section, endpoints, capability keys); verify the text matches the
      implementation
- [ ] 5.2 Add a `.changeset/` file (`minor`); verify the CI `changes` job accepts it
