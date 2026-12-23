# Private game history in ChatGPT

Ask “How did the version I played last month do at four-player tables?” You need archive read access and ownership of the ordinary deck. Publishing a list gives other members no access to its results, opponent labels or notes. After a transfer, the new owner starts with their own history. The previous owner's records stay private and require ownership of the deck to open.

## Record or correct a game

1. Use `read_deck_plan` with the `inspect` operation to choose the saved version you played. If the current list still matches, you can first save a named version through `edit_deck_plan`. Later deck edits leave those games attached to the selected version.
2. With archive changes enabled, ask for a `preview_member_change` using `record_game_result`. Check the list, game and private details before confirming in a subsequent message. Retrying the same confirmed preview returns its receipt. A new manual entry represents a different game.
3. To correct an entry, ask for `get_deck_performance` with `historyOffset` set to 0. Include the chosen entry's `resultId` and `revision` in the `correct` object of the next change. Review the full replacement, including anything to keep. Omitted optional details are cleared. Refresh history if the record changed.

A four-player entry can use this change object.

```json
{
  "kind": "record_game_result",
  "deckId": "your-deck-id",
  "versionId": "saved-version-id",
  "game": { "type": "CASUAL", "playedOn": "2026-04-20", "playerCount": 4, "outcome": "DRAW" },
  "turns": 9,
  "opponents": [{ "commander": "Krenko, Mob Boss" }, { "archetype": "Control" }],
  "notes": "Kept a two-land hand. Missed the third land drop."
}
```

Manual games use `CASUAL` or `TOURNAMENT`. Give a calendar date (YYYY-MM-DD), total players including yourself (2–32) and `WIN`, `LOSS`, `DRAW` or `INCOMPLETE`. Omit unknown facts, including turns. An unfinished game is different from an unknown result. Give at most one entry per opposing seat and omit personal identifiers.

## Link an official result

Choose a completed game from `list_league_games` and use `"game": { "type": "LEAGUE", "gameId": "official-game-id" }`. The archive checks that you are an active league member who played and that the version matches your submitted list by card name, quantity, commander and section. Printing differences and maybeboard ideas are ignored. Each member can link that game once across their decks.

The link reads the official UTC date, result and number of players present. A private correction keeps the link and can change your version or notes. Official scoring stays with the league organizer. If the game or permission becomes unavailable, the report omits the entry and counts it under `coverage.unavailableLeagueLinks`.

## Read the comparisons

- `get_deck_performance` groups by `version` by default. Choose `month`, `playerCount` or `gameType` to change it. Only an explicit `historyOffset` request returns individual games and private notes.
- `get_matchup_statistics` groups by `commander` or `archetype`. One game counts once overall and once per distinct label. A missing label or unreported seat can put the same game in the null group. Do not add the groups together.
- Both reads take `deckId`. Supply `versionId` for one list and add `compareVersionId` for the second. The difference is the second win rate minus the first. Filter by inclusive `from` and `through` dates, `playerCount`, `gameType`, `commander` or `archetype`. A date filter excludes undated games. Two opponent filters must match the same seat.
- Follow `groups.nextOffset` as `groupOffset` or `history.nextOffset` as `historyOffset` until null. Totals include all matching pages. Coverage starts with accessible games for the selected versions and counts exclusions separately.
- For a separate simulation comparison, pass up to four saved run IDs from `get_playtest_history` as `simulationIds` to `get_deck_performance`. Only matching saved versions appear. Unsaved proposals are excluded. Check model versions, scenarios, incomplete trials and assumptions. A modeled milestone never counts as an observed win.

Win rate divides wins by completed games, including draws. With no completed games it is null. The turn distribution includes every reported length, even for incomplete games. Missing counts are per game. The 95% Wilson intervals assume independent games. Small samples, repeated opponents, different table sizes and selective logging can all skew a comparison. A difference alone cannot show that a deck change caused it. Reports never edit a deck.

See the [member connector guide](MEMBER_CONNECTOR.md) for connection and confirmation details.
