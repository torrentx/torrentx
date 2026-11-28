## ADDED Requirements

### Requirement: Automation capabilities
The capability matrix SHALL also report the keys `altSpeed`, `queueIgnoreSlow` and `autoTrackers`. `altSpeed`
SHALL be supported, `via: "server"`, exactly when `speedLimits` is supported. `queueIgnoreSlow` SHALL be
supported, `via: "server"`, exactly when `queue` is `via: "server"`. `autoTrackers` SHALL be supported when
TorrentX can add trackers to a new torrent on that engine, with a note when some kinds of source are not
covered. Watch folders, category save paths at add time and event programs SHALL work with every engine and
have no key.

#### Scenario: Engine with its own queue
- **WHEN** the engine enforces queue limits itself (`queue.via` is `engine`)
- **THEN** `queueIgnoreSlow.supported` is false

#### Scenario: Speed limits available
- **WHEN** `speedLimits.supported` is true
- **THEN** `altSpeed` reports `supported: true, via: "server"`
