## 1. Settings model

- [ ] 1.1 `torrentx-core/src/settings.rs`: `AltSpeed` + `Schedule` on `NetworkSettings`; `seed_limit_action`,
      `ignore_slow`, `excluded_file_names`, `categories`, `relocate_on_category_change` on `DownloadSettings`;
      new `AutomationSettings` (watch folders, trackers); verify serde tests that a config without the new
      keys loads with defaults equal to today's behavior
- [ ] 1.2 `config.rs`: `[automation] on_added` / `on_completed` argv arrays, read from the file only;
      validation of the new fields; verify unit tests for each `invalid_input` case in the spec
- [ ] 1.3 Feature keys `altSpeed`, `queueIgnoreSlow`, `autoTrackers` and their values in both engines; verify
      capability unit tests for the two scenarios in `engine-capabilities`
- [ ] 1.4 `packages/api-client` settings types; verify `pnpm typecheck`

## 2. Policy

- [ ] 2.1 `plan()`: `Action::Remove { with_data }` for the seeding action; `slow_since` in `PolicyRec` and the
      slow rule for server-side queues; verify new pure tests (remove, remove with data, slow torrent frees a
      slot, recovers when fast) and that existing `plan()` tests pass unchanged
- [ ] 2.2 Excluded file names: pure glob matcher and "apply once" flag in `PolicyRec`, applied at add and when
      magnet metadata arrives, skipped when the add request lists wanted files; verify matcher unit tests
      (case, `*`, `?`, folder ignored) and an API test for the re-enable scenario
- [ ] 2.3 Automatic trackers on the `added` path, skipping private torrents and existing URLs; verify an API
      test for a public and a private torrent
- [ ] 2.4 Verify `cargo test --workspace`

## 3. Automation runtime

- [ ] 3.1 Alternative speed: effective limit pair from `altSpeed.active`; pure `schedule_state(now, schedule)`
      and boundary detection; apply on start; `stats.altSpeed`; verify pure tests (weekday window, over
      midnight, manual override holds until the next boundary)
- [ ] 3.2 Watch folders: 10 s scan, two-scan stability rule, add with the folder's options, delete / rename /
      `.failed`, per-folder `status` and `pending` in `GET /settings`; verify tests on a temp directory for
      each watch-folder scenario
- [ ] 3.3 Category paths: resolve at add time; relocate on category change behind the option and the `relocate`
      capability; verify API tests for the three category scenarios
- [ ] 3.4 Event programs: argv substitution without a shell, 60 s kill, logging; `programs` booleans in
      `GET /settings`, ignored on `PUT`; verify a unit test that a name with `;` and spaces stays one argument
      and an API test that no command text is returned
- [ ] 3.5 Verify `cargo test --workspace` and `cargo clippy --workspace` pass

## 4. UI

- [ ] 4.1 Bandwidth and Queue sections: alternative limits, schedule with server time, seeding action with the
      confirmation, slow torrents; verify staging, apply and revert in `pnpm dev:web`
- [ ] 4.2 Folders section: category paths, watch folders with status, excluded names; new `automation` entry
      in `SETTINGS_SECTIONS` with trackers and read-only programs; verify `tx://settings/automation` opens it
      and settings search finds the new rows
- [ ] 4.3 Status bar alternative-speed toggle, registered in `lib/commands.ts` with `data-command`; verify it
      follows a schedule change and switches limits on click
- [ ] 4.4 i18n keys in all six dictionaries; verify `pnpm lint`, `pnpm typecheck`, `pnpm test` pass

## 5. Docs and release

- [ ] 5.1 Update `CLAUDE.md` (automation settings, `[automation]` config keys, policy actions) and
      `docs/linux-service.md` (event programs); verify the text matches the implementation
- [ ] 5.2 Add a `.changeset/` file (`minor`); verify the CI `changes` job accepts it
