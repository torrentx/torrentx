## ADDED Requirements

### Requirement: Per-torrent option capabilities
The capability matrix SHALL also report the keys `torrentSpeedLimits`, `torrentSeedLimits`, `forceStart`,
`torrentSequential`, `firstLastPiece`, `torrentSuperSeeding`, `renameFile`, `addPeers` and `editComment`, each
accurate for the engine and version connected. `torrentSeedLimits`, `forceStart` and `editComment` SHALL be
supported for every engine, natively or through TorrentX. When seeding time is enforced by TorrentX rather than
the engine, `torrentSeedLimits` SHALL carry a note saying so. The piece-order keys (`torrentSequential`,
`firstLastPiece`, `torrentSuperSeeding`) SHALL be supported only when the engine provides them natively.

#### Scenario: rqbit
- **WHEN** the engine is rqbit
- **THEN** `torrentSeedLimits` and `forceStart` report `via: "server"`, and `torrentSequential`,
  `firstLastPiece`, `torrentSuperSeeding`, `renameFile` and `addPeers` report `supported: false`

#### Scenario: Transmission by version
- **WHEN** the connected Transmission daemon lacks sequential download support
- **THEN** `torrentSequential.supported` is false while `torrentSpeedLimits` and `renameFile` report
  `via: "engine"`
