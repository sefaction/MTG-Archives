# Record a Commander League result

An active administrator of a classic Commander League can record a completed game for an open monthly round. In **Settings → Connections**, select **Allow league scoring** on the connection with archive write access. This permission starts off for each connection. A site administrator still needs the league role. Disabling scoring immediately blocks outstanding confirmations and receipt retrieval through that connection.

1. Use `list_leagues` and `list_league_rounds` to identify the league and round. Use `get_league_game_options` to check active players, their submitted decks and the configured win, draw and loss points.
2. Call `preview_member_change` with `kind` set to `record_league_game`. Supply `leagueId`, `roundId`, `playedAt` as an ISO date or timestamp, and two to eight distinct `participants`. Each needs `memberId`, `deckId`, `result` and `finishPosition`. Notes are optional.
3. Review the exact players, decks, points, positions, date and notes. A single winner takes first place and all places must be unique. In a draw every player gets the configured draw points and every finish position is null. The server calculates all points.
4. **Recording permanently freezes the submitted decks.** Correct mistakes by requesting a new preview. Only after explicit confirmation in a subsequent chat message should the connector call `confirm_member_change` with the exact preview token. A changed decklist, membership, round or score requires a new preview.
5. The receipt contains the game ID, a history link and refreshed standings. Retry with the same token if delivery is interrupted. Check the round's history before making a new request after expiration.

Completed games are read-only. If a recorded result is wrong, give the game ID and proposed correction to the league organizer. A second entry would count as another game. Use the site for historical entries. Season organizers can correct draft pod outcomes in the season workspace before finalization. Drafts, cancelled games and playtests never count toward these standings. Recording a result does not move inventory.
