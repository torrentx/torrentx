## ADDED Requirements

### Requirement: Options section
The detail page SHALL have an Options section, after Pieces, at `#/torrent/<id>/options`. It SHALL show, in
groups: Speed (download limit, upload limit), Seeding (follow global / custom ratio and time / unlimited),
Queue (force start), Download order (sequential, first and last pieces first), Seeding mode (super seeding) and
Comment. A field SHALL save when changed, show a pending state until the server answers, and on failure show
the error and return to the server's value. A field whose feature is unsupported SHALL be disabled with the
capability note or "not supported by <engine>" and SHALL NOT be sent. The section SHALL have no mini filter
bar.

#### Scenario: Save on change
- **WHEN** the user sets the upload limit to 200 and leaves the field
- **THEN** the field shows a pending state, then 200 as saved, with no separate save button

#### Scenario: Failed save
- **WHEN** the server rejects a change
- **THEN** the field shows the error message and its previous value

#### Scenario: Unsupported option
- **WHEN** the torrent's engine does not support super seeding
- **THEN** the super seeding toggle is disabled with the reason and cannot be changed

#### Scenario: Custom seeding limits
- **WHEN** the user picks "custom" under Seeding
- **THEN** ratio and time inputs appear, prefilled with the global values, and are saved together

### Requirement: Rename files and add peers from the detail page
The Files section SHALL offer "Rename" in the menu of a file row and a folder row when `renameFile` is
supported, editing the name in place: Enter saves, Escape cancels, and a rejected name shows the server's
message next to the field. The Peers section SHALL offer "Add peers" when `addPeers` is supported, taking one
`ip:port` per line and reporting how many were added. Both actions SHALL be registered commands.

#### Scenario: Rename in place
- **WHEN** the user picks Rename on a folder, types a new name and presses Enter
- **THEN** the tree shows the new name, and the folder stays expanded

#### Scenario: Rename hidden when unsupported
- **WHEN** the torrent's engine does not support `renameFile`
- **THEN** the Rename menu item is disabled with "not supported by <engine>"

### Requirement: Options in the add flow
The add flow SHALL show a collapsed "Options" group with the same option fields except Comment. Values left
untouched SHALL NOT be sent. Unsupported fields SHALL be disabled with the reason. The group's header SHALL
show how many options the user changed.

#### Scenario: Untouched group sends nothing
- **WHEN** the user adds a torrent without opening the Options group
- **THEN** the add request carries no `options`

#### Scenario: Changed count
- **WHEN** the user sets force start and an upload limit, then collapses the group
- **THEN** the header shows that 2 options are set
