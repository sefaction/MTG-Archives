# Work queue, issue intake and feature parity

Brian's December 10, 2026 direction. This replaces the November 12 open-issue
ceiling and the agent creation-receipt protocol. There is no cap on open issues;
order comes from the queue below, not from limiting what gets written down.

Goals:

- Things people report while using the site come first.
- Feature requests keep moving and never sink under a pile of small bug reports.
- Agents can file what they notice during work and keep going.
- A feature added to one part of the site is checked against the other parts
  that should behave the same way.

## Labels

| Label | Meaning | Who sets it |
|---|---|---|
| `from: user` | Reported by a person using the site. | The issue forms, automatically. |
| `from: agent` | Found by an agent while working. | The agent, when it creates the issue. |
| `priority: urgent` | Security hole, data loss or corruption, or production down. | Anyone, with evidence. |
| `priority: high` | Wrong results or integrity risk that has not hurt data yet; a broken core workflow. | Triage. |
| `priority: low` | Polish, cleanup, nice-to-have. | Triage. |
| `type: bug` / `type: feature` / `type: improvement` / `type: maintenance` | What kind of work it is. | Triage. |
| `type: parity` | Bring an existing feature to another page or flow. Links the issue or PR it comes from. | Whoever runs the parity check. |
| `area: …` | Part of the site. | Triage. |

An issue with neither `from:` label is treated as `from: user`. When unsure,
a person outranks an agent. Normal priority has no label.

## Queue order

Take the first item that is ready (intent clear, dependencies merged, not
claimed by someone else). Within a tier, oldest first by creation date.

1. **Brian's explicit instruction** for the current session.
2. **`priority: urgent`**, any origin.
3. **`from: user`** issues: bugs, requests and questions from people using the site.
4. **Feature work:** open `type: feature`, then `type: parity` issues that
   finish a feature already merged.
5. **`from: agent`** issues: `priority: high`, then normal, then `priority: low`.

**Fair share.** Tiers 3 and 4 cannot be starved by tier 5. After completing
a `from: agent` item, the next item must come from tiers 3 or 4 if any of
them is ready. So while user or feature work exists, agent-found work gets at
most every other slot. An agent-found item marked `priority: urgent` is tier 2
and is exempt.

**Unclear user issues.** If a user issue's intent is ambiguous, ask one focused
question in the issue, label it `status: needs decision`, and take the next
item. Do not interrogate reporters with templates; a title and a sentence is a
valid report.

## Filing issues during work

Agents should write down real problems they notice and get back to the task.

- **Search first.** If an open issue already covers it, add a comment there.
- **One concrete problem per issue.** Say what is wrong, where (`file:line` or
  page and steps), what it affects, and how to tell it is fixed.
- **Label it:** `from: agent`, a `type:`, an `area:`, and a priority when it is
  not normal.
- **Do not stop to fix it** unless it blocks the current task or is urgent. It
  goes into the queue.
- **Low-priority polish batches by area.** Add small cosmetic findings to one
  open `priority: low` issue per area instead of filing one issue each.

Do not file:

- problems in your own unmerged branch: fix them in that branch;
- "verify", "qualify", "audit" or "investigate" tickets with no defect behind
  them. Write the defect when you find one;
- speculative issues ("might be slow", "could fail") without a reproduction,
  measurement or code path that shows it.

**When the queue is empty, stop.** A scheduled worker with no ready item ends
its run. It does not start an audit to find something to do. Audits happen
when Brian asks for one.

## Feature parity check

Run this in every PR that adds or changes something a user sees: a control,
a list behaviour, a dialog, a filter, a view mode, an import or export.

1. Look the pattern up in [PARITY.md](PARITY.md). It lists the shared patterns,
   the component that implements each, and the pages that should have it.
2. For each page that should match, choose one:
   - **Do it in this PR** when it is small and uses the same component.
   - **File a `type: parity` issue** linking this PR (`from: agent`, same area
     as the page). Parity issues are tier 4, so they follow the feature closely.
   - **Leave it different on purpose** and say why in the PR. If it is not
     already settled that the page should differ, ask Brian first, even when
     the reason is privacy.
3. If the PR introduces a new reusable pattern, add a row to PARITY.md.

The PR template's **Parity** section records the result.

## Closing

Use `Fixes #N` in the PR for each issue it completes, so merging closes it.
For partial work, say `Related to #N` and comment on the issue with what is
left. A merge is not a deployment; production updates stay Brian's call.
