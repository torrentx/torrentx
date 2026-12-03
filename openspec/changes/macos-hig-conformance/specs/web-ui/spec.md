## ADDED Requirements

### Requirement: macOS system shortcuts
On macOS the UI SHALL NOT bind a key that the system reserves for another meaning: ⌘P (Print), ⌘H, ⌘M, ⌘Q, ⌘W,
⌘Space, ⌘Tab and ⌘`. On macOS the palette SHALL open with ⌘T, ⌘I SHALL show the cursor torrent in the detail
pane, and ⌃⌘S SHALL toggle the sidebar in addition to ⌘B. Bindings on Windows and Linux SHALL NOT change.

#### Scenario: Print key is free
- **WHEN** the UI runs on macOS and the user presses ⌘P
- **THEN** the palette does not open

#### Scenario: Get Info
- **WHEN** the UI runs on macOS, the cursor is on a torrent row and the user presses ⌘I
- **THEN** the detail pane shows that torrent

#### Scenario: Other platforms unchanged
- **WHEN** the UI runs on Windows and the user presses Ctrl+P
- **THEN** the palette opens

### Requirement: Desktop window chrome
In the desktop window, interface chrome (labels, buttons, headers, tabs, menus) SHALL NOT be selectable as text
and SHALL show the arrow cursor; torrent names, hashes, paths, figures, terminal output and text fields SHALL
stay selectable. A right click SHALL show either a TorrentX menu or, in a text field or on selectable content,
the system text menu; it SHALL NOT show the web view's page menu. The page SHALL NOT scroll or bounce as a
whole. In a browser these rules SHALL NOT apply.

#### Scenario: Drag across the sidebar
- **WHEN** the user drags the pointer across sidebar tab names in the desktop window
- **THEN** no text is highlighted

#### Scenario: Copy a hash
- **WHEN** the user selects the info-hash on the torrent page and presses ⌘C
- **THEN** the hash is on the clipboard

#### Scenario: Right click on empty space
- **WHEN** the user right-clicks the status bar in the desktop window
- **THEN** no menu with Reload or Inspect Element appears

#### Scenario: Browser keeps browser behaviour
- **WHEN** the UI runs in a browser tab and the user right-clicks the status bar
- **THEN** the browser's own menu appears

### Requirement: System accessibility settings
The UI SHALL honour the system's Increase Contrast setting by strengthening borders and secondary text so that
secondary text meets a 7:1 contrast ratio and control borders meet 3:1 against their surface, in both modes. It
SHALL honour Reduce Transparency by replacing every blurred or translucent backdrop with an opaque surface.
Both SHALL apply live, without a reload.

#### Scenario: Increase Contrast
- **WHEN** the user turns on Increase Contrast while the list is open
- **THEN** row separators, input borders and secondary text become visibly stronger without a reload

#### Scenario: Reduce Transparency
- **WHEN** Reduce Transparency is on and the user opens the palette
- **THEN** the content behind the panel is covered by an opaque surface with no blur

### Requirement: Confirmation dialogs
A dialog that asks the user to confirm an action SHALL have a title that names the action, a Cancel button and
one action button labelled with a verb, the action button rightmost, and no separate close button. Esc SHALL
cancel. Return SHALL trigger the action button unless the action deletes downloaded files; then no button is
the Return default and the action button is styled as destructive.

#### Scenario: Remove keeping files
- **WHEN** the remove dialog is open with "delete files" off and the user presses Return
- **THEN** the torrent is removed and its files are kept

#### Scenario: Remove with files
- **WHEN** the remove dialog is open with "delete files" on and the user presses Return
- **THEN** nothing is removed

#### Scenario: Escape
- **WHEN** a confirmation dialog is open and the user presses Esc
- **THEN** the dialog closes and nothing changes

### Requirement: Interface writing
English titles, buttons, tab labels and menu items SHALL use title-style capitalization; sentences, hints and
messages SHALL use sentence-style capitalization. A command that needs more input before it acts SHALL end with
an ellipsis. The ellipsis SHALL be the single character `…`.

#### Scenario: Button label
- **WHEN** the remove dialog opens in English
- **THEN** its title reads "Remove Torrent"

#### Scenario: Ellipsis
- **WHEN** the row menu lists the relocate command in English
- **THEN** its label ends with `…`

### Requirement: Minimum text size
No text SHALL render below 10 px. Body copy in dialogs and settings row labels SHALL render at 13 px or larger.
`pnpm lint` SHALL fail on a text size below 10 px.

#### Scenario: Lint guard
- **WHEN** a component uses `text-[9px]`
- **THEN** `pnpm lint` fails and names the file

#### Scenario: Dialog body
- **WHEN** the remove dialog opens
- **THEN** its message text is at least 13 px
