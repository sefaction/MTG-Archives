# Testing deck changes in ChatGPT

Ask “If I replace two spells with Islands, how often could I pay for my commander by turn four?” Use an ordinary deck you own or a private saved version. Simulation reads require archive read access. They leave the list, reservations and physical inventory alone.

## Choose a scenario

Use `simulate_deck` with a baseline and a scenario. For example, this tests whether you can pay two generic mana and one blue by turn four.

```json
{
  "baseline": { "deckId": "your-deck-id" },
  "scenario": {
    "seed": "blue-lands",
    "trials": 5000,
    "turns": 4,
    "playOrder": "play",
    "openingAtLeastLands": 2,
    "mulligan": { "minLands": 2, "maxLands": 5, "maxMulligans": 1 },
    "milestone": { "kind": "mana", "cost": "{2}{U}" }
  }
}
```

Use `versionId` alongside `deckId` for a saved version. To detect a changed list or catalog, pass the returned simulation `revision` on that reference. This fingerprint covers list rows and relevant catalog data. Deck editing has its own revision.

| Milestone | What it measures |
| --- | --- |
| `{"kind":"mana","cost":"{2}{U}"}` | The first turn that available sources can cover that cost. |
| `{"kind":"commander","cardId":"printing-id"}` | Whether the selected commander starts in the command zone and when its front-face cost can be paid. |
| `{"kind":"line","cardIds":["first-id","second-id"]}` | When all required copies are in hand or the command zone and when their combined printed costs can be paid that turn. Repeat a printing ID to require multiple copies. |

For a damage line, include `"winCondition":{"kind":"direct_damage","opponentLife":6}` in the line milestone. The model recognizes only instant or sorcery text consisting entirely of a fixed amount of damage to any target, target opponent or each opponent. Each piece must qualify. It assumes one opponent, a legal target, full resolution and no responses, prevention or life changes. Missing support leaves damage unknown. **A payable line does not establish a game win.** Use recorded results to measure actual wins.

## Read the estimates

- `opening` compares the first seven cards (or the entire smaller library) with exact odds without replacement. It also reports the kept hand after London mulligans. The default keep range is two through five lands with at most one redraw. Set `maxMulligans` to zero to keep every hand. Each redraw returns all cards, then one card per mulligan goes to the bottom after keeping. The policy protects required spells where possible, then bottoms lands above the range and spare nonlands.
- `byTurn` shows cumulative `piecesAvailable`, `canPay` and, when requested, `modeledLethal`. A failed draw stops further progress in that trial. Earlier milestones still count. `meanKnownMana` describes that turn alone, with zero after a failed draw.
- Each metric counts successes, failures and unknowns over **all completed trials**. Rates run from 0 to 1. Lower and upper rates treat every unknown as a failure or a success respectively. The 95% Wilson interval spans those cases and estimates sampling uncertainty. It cannot measure how well the model describes your games.
- Review `landSources`, `unsupported`, `target.pieces` and `target.warnings`. An unresolved type can affect the keep decision. An unmodeled land can leave payment unknown. A missing required printing prevents assembling the line. A missing or unsupported cost can leave a fully assembled line unpriced.

## Compare and save

Call `compare_simulations` with the same input plus a `variant`. Supply another deck and optional saved version, or preview up to 50 edits from the deck plan workflow. For a basic swap, set `variant` to the following object using the row IDs and desired final counts.

```json
{
  "edits": [
    { "type": "set", "rowId": "island-row", "quantity": 26 },
    { "type": "set", "rowId": "spell-row", "quantity": 34 }
  ]
}
```

Both lists use the same scenario and seed sequence. Check `listChanges`, `landDelta` and `trialsPerList` together. Rate changes are variant minus baseline. Their conservative uncertainty range uses two 97.5% Wilson intervals so it does not require independent samples. If either run stops early the response shows completed pairs and suppresses deltas. The connector never selects or applies a variant.

To keep a private record, enable archive writes and use `preview_member_change` with a `change` containing `"kind":"save_simulation"`, the same baseline, optional variant and scenario. Review the rerun, then explicitly confirm in a later message using `confirm_member_change`. A changed preview or incomplete run cannot be saved. Retrying the same confirmation returns the same run ID.

Use `get_playtest_history` with an optional baseline `deckId`. Pass `nextBefore` as `before` for the next page. Supply `runId` alone to reopen the stored lists, model, settings and results after later edits. Add `compareToRunId` to compare the two stored baselines. Different assumptions, seeds, model revisions or incomplete trials block numerical comparison. History belongs to the person who saved it, even if a deck is published or transferred.

## Model limits

The library uses the mainboard ordered by printing. Commanders stay outside it. Sideboards and maybeboards are excluded. Each trial uses the Sample Hands shuffle with the supplied seed followed by a colon and its zero-based trial number. On the play, skip the first draw. On the draw, draw on turn one.

The model plays at most one land per turn. It recognizes basic land types, simple unconditional one-mana tap abilities and unconditional tapped entry. A modal spell with a playable land face can fill either role, once per copy. A transformation alone does not make a land playable from hand. The land policy prefers immediate payment, then matching colors and playing tapped sources early. It can miss an optimal sequence. Generic, colored and explicitly colorless costs are supported. Hybrid, variable, snow and Phyrexian costs, conditional sources, ramp, extra draws, tax, discounts, alternative or additional costs, combat and other card effects are outside the model. Payability checks omit timing and other casting restrictions.

Each list supports up to 250 rows and 500 copies across all sections. A request allows 1–10,000 trials, 1–15 turns, up to six mulligans and eight line pieces. The trial time budget defaults to five seconds and caps at eight seconds. Cancellation and timeouts stop between trials or pairs. A partial run can be repeated with fewer trials and the same seed.
