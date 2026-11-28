## ADDED Requirements

### Requirement: Automation settings in the settings screen
The settings screen SHALL show the automation settings where they belong: Bandwidth gets "Alternative limits"
(download, upload, active toggle) and "Schedule" (from, to, days, and the server's current local time); Queue
gets "When a seeding limit is reached" (pause / remove / remove with data) and "Slow torrents" (enable,
thresholds, time); Folders gets "Category paths" (rows of category and path, with "move data when the category
changes"), "Watch folders" (rows with path, save path, category, tags, paused, after-add, and each folder's
status and pending count) and "Excluded file names" (one pattern per line). A new Automation section,
`tx://settings/automation`, SHALL hold "Automatic trackers" (enable, one URL per line) and "Programs". All of
these SHALL follow the staging, apply, revert and search behavior of the existing settings rows. A control
whose capability is unsupported SHALL be disabled with the reason.

#### Scenario: Destructive action asks first
- **WHEN** the user selects "remove with data" as the seeding limit action
- **THEN** a confirmation states that data will be deleted without further prompts, and declining keeps the
  previous value

#### Scenario: Watch folder error
- **WHEN** a watch folder's path does not exist on the server
- **THEN** its row shows the server's error next to the path

#### Scenario: Programs are shown, not edited
- **WHEN** the user opens the Automation section
- **THEN** "Programs" shows for each event whether a program is configured and that it is set in the config
  file, with no input field

#### Scenario: Unsupported slow rule
- **WHEN** `queueIgnoreSlow` is unsupported
- **THEN** the "Slow torrents" controls are disabled with the reason

### Requirement: Alternative speed toggle in the status bar
The status bar SHALL show a toggle for the alternative speed limits next to the speed figures when `altSpeed`
is supported. It SHALL reflect `stats.altSpeed`, including changes made by the schedule, and clicking it SHALL
switch the limits at once. The toggle SHALL be a registered command.

#### Scenario: Schedule turns it on
- **WHEN** the schedule activates the alternative limits while the window is open
- **THEN** the toggle shows active within one stats poll

#### Scenario: Manual switch
- **WHEN** the user clicks the toggle while it is inactive
- **THEN** the alternative limits apply and the toggle shows active
