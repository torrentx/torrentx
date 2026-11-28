## Purpose

Lets the server act without the user: add torrents from folders, switch speed limits on a schedule, file
torrents by category, clean up after seeding, and run programs on events, the same way for every engine.

## ADDED Requirements

### Requirement: Automation settings
`GET /api/v1/settings` SHALL include `network.altSpeed {active, downloadKBps, uploadKBps, schedule {enabled,
from, to, days}}`, `downloads.seedLimitAction`, `downloads.ignoreSlow {enabled, downloadKBps, uploadKBps,
seconds}`, `downloads.excludedFileNames`, `downloads.categories [{name, savePath}]`,
`downloads.relocateOnCategoryChange` and `automation {watchFolders, trackers {enabled, urls}, programs
{onAdded, onCompleted}}`. `PUT /api/v1/settings` SHALL accept and persist all of them except
`automation.programs`, which it SHALL ignore. Defaults SHALL keep the behavior of a server without these
settings. Invalid values (time not `HH:MM`, day outside 0–6, tracker URL without an `http`, `https`, `udp` or
`ws` scheme, relative path, duplicate category name) SHALL fail with `invalid_input` naming the field.

#### Scenario: Defaults change nothing
- **WHEN** a server starts with a config file written before this change
- **THEN** no folder is watched, alternative limits are off, the seeding action is `pause`, and no file is
  excluded

#### Scenario: Programs are read-only
- **WHEN** a client PUTs `{"automation": {"programs": {"onAdded": true}}}` and no program is configured
- **THEN** the response is 200 and `GET /settings` still reports `programs.onAdded: false`

### Requirement: Watch folders
For each configured watch folder the server SHALL add every `.torrent` file placed directly in it, within 30 s
of the file being completely written, using the folder's `savePath`, `category`, `tags` and `paused` values
(each optional, falling back to the global defaults). After the torrent is added, or is already present, the
file SHALL be deleted or renamed to `<name>.torrent.added` as the folder's `afterAdd` says. A file that cannot
be added SHALL be renamed to `<name>.torrent.failed` and SHALL NOT be retried. Files with other extensions and
files in subfolders SHALL be left alone. `GET /settings` SHALL report each folder's `status` (`ok` or an error
such as a missing or unreadable folder) and `pending` count.

#### Scenario: File picked up
- **WHEN** `ubuntu.torrent` is copied into a watch folder with `category: "linux"` and `afterAdd: "delete"`
- **THEN** within 30 s the torrent is listed with category `linux` and the file is gone

#### Scenario: Already present
- **WHEN** a `.torrent` file for a torrent that is already in the list appears
- **THEN** no second torrent is added and the file is deleted or renamed as for a successful add

#### Scenario: Broken file
- **WHEN** a file named `x.torrent` that is not a valid torrent appears
- **THEN** it is renamed to `x.torrent.failed` and no torrent is added

#### Scenario: Missing folder
- **WHEN** a configured folder does not exist
- **THEN** its `status` reports the error, and other folders keep working

### Requirement: Alternative speed limits and schedule
While `network.altSpeed.active` is true the server SHALL apply `altSpeed.downloadKBps` and
`altSpeed.uploadKBps` (0 = unlimited) instead of the global speed limits, and SHALL return to the global limits
when it becomes false. With `schedule.enabled`, the server SHALL set `active` to true at `from` and to false at
`to` on the selected `days` (0 = Sunday), in the server's local time; a window whose `from` is later than `to`
SHALL run past midnight. A manual change of `active` SHALL hold until the next schedule boundary. On start
with the schedule enabled, `active` SHALL match the schedule for the current time. `GET /api/v1/stats` SHALL
report `altSpeed: bool`.

#### Scenario: Scheduled window
- **WHEN** the schedule is 08:00–18:00 on weekdays and the server's time passes 08:00 on a Monday
- **THEN** within one policy interval the alternative limits apply and `stats.altSpeed` is true

#### Scenario: Manual override holds
- **WHEN** inside that window the user sets `active` to false
- **THEN** the global limits apply until 08:00 on the next scheduled day

#### Scenario: Over midnight
- **WHEN** the schedule is 23:00–06:00 on Friday
- **THEN** the alternative limits apply from Friday 23:00 to Saturday 06:00

### Requirement: Category save paths
A torrent added with a category that has a `savePath`, and without an explicit save path in the add request,
SHALL be saved under the category's path. With `relocateOnCategoryChange` on, setting a torrent's category to
one that has a `savePath` SHALL move its data there when the engine supports relocation; otherwise the data
SHALL stay where it is. `GET /torrents` SHALL keep reporting the torrent's actual save path.

#### Scenario: Category decides the path
- **WHEN** category `tv` has `savePath: "/data/tv"` and a torrent is added with `category: "tv"` and no save
  path
- **THEN** the torrent's save path is `/data/tv`

#### Scenario: Explicit path wins
- **WHEN** the same add request also carries `savePath: "/tmp/x"`
- **THEN** the torrent's save path is `/tmp/x`

#### Scenario: Category change without relocation
- **WHEN** `relocateOnCategoryChange` is off and a torrent's category is changed to `tv`
- **THEN** its save path does not change

### Requirement: Seeding limit action
When a torrent reaches a seeding limit, the server SHALL apply `downloads.seedLimitAction`: `pause` pauses it,
`remove` removes it from the list and keeps its data, `removeWithData` removes it and deletes its data. A
removal SHALL emit the same event as a removal by the user and SHALL be logged with the torrent's name and the
limit that was reached.

#### Scenario: Remove and keep data
- **WHEN** the action is `remove` and a torrent reaches the minimum ratio
- **THEN** within one policy interval (≤ 10 s) it is no longer listed and its files are still on disk

### Requirement: Slow torrents and queue limits
With `downloads.ignoreSlow.enabled`, a downloading torrent whose download rate has stayed below
`downloadKBps`, or a seeding torrent whose upload rate has stayed below `uploadKBps`, for `seconds` SHALL NOT
count toward max active downloads or max active torrents, so a queued torrent can start. The slow torrent SHALL
keep running. It SHALL count again as soon as its rate is at or above the threshold.

#### Scenario: Stalled download frees a slot
- **WHEN** max active downloads is 1, the only downloading torrent stays below the threshold for the configured
  time, and another torrent is `queued`
- **THEN** the queued torrent starts and the slow one keeps its `downloading` status

### Requirement: Automatic trackers
With `automation.trackers.enabled`, the server SHALL add the configured tracker URLs to every torrent added
afterwards that is not private, skipping URLs the torrent already has. Private torrents SHALL NOT be changed.
Torrents that were already in the list SHALL NOT be changed.

#### Scenario: Public torrent
- **WHEN** a public magnet is added and two tracker URLs are configured
- **THEN** the torrent's tracker list contains both URLs

#### Scenario: Private torrent
- **WHEN** a private torrent is added
- **THEN** its tracker list is exactly the one from its torrent file

### Requirement: Excluded file names
When a torrent is added, each of its files whose name matches one of `downloads.excludedFileNames` (glob
patterns with `*` and `?`, matched case-insensitively against the file name without its folder) SHALL be marked
not wanted. For a magnet the rule SHALL apply when the file list becomes known. The rule SHALL apply once per
torrent: a file the user marks wanted afterwards SHALL stay wanted. A wanted-files list given explicitly in the
add request SHALL take precedence over the patterns.

#### Scenario: Pattern skips a file
- **WHEN** the patterns are `*.lnk` and `*.exe` and a torrent with `movie.mkv` and `Setup.EXE` is added
- **THEN** `movie.mkv` is wanted and `Setup.EXE` is not

#### Scenario: User re-enables
- **WHEN** the user then marks `Setup.EXE` wanted
- **THEN** it stays wanted

### Requirement: Event programs
The server SHALL run the program configured as `on_added` in the config file when a torrent is added, and
`on_completed` when a torrent finishes downloading. A program SHALL be an argument list executed directly,
without a shell, with the placeholders `%N` (name), `%I` (id), `%D` (save path), `%C` (category) and `%G` (tags
joined by commas) replaced inside single arguments. A program SHALL be stopped after 60 s. A program that fails
or cannot be started SHALL NOT affect the torrent and SHALL be logged. Programs SHALL NOT be settable through
the HTTP API; `GET /settings` SHALL report only whether each is configured.

#### Scenario: Name with shell characters
- **WHEN** `on_completed` is `["/bin/notify", "%N"]` and a torrent named `a; rm -rf ~` completes
- **THEN** `/bin/notify` is started with exactly one argument, `a; rm -rf ~`, and nothing else is executed

#### Scenario: Not exposed
- **WHEN** a client reads `GET /settings`
- **THEN** `automation.programs` holds two booleans and no command text
