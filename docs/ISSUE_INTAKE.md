# Public issue intake and joint review

## Work queue - 2026-12-10

There is no cap on open issues. Pick and file work as described in [WORK_QUEUE.md](WORK_QUEUE.md): user reports first, features never buried under agent-found bugs, a parity check on user-facing changes, and stop when nothing is ready.

Public submission needs a title and one description in the reporter's own words. The optional details box can hold reproduction, expected behavior, screenshots or environment. Users do not need to understand labels, roadmap hierarchy, work done/remaining or acceptance criteria. The general form is the fallback when they are unsure. Maintainers gather any missing context through focused conversation.

[WORK_QUEUE.md](WORK_QUEUE.md) sets the order of work. Pending clarification blocks that decision, not independent authorized work.

## Origin

Brian and the agents share one GitHub account, so the author login cannot tell a person's report from an agent's. The `from:` label does: issue forms apply `from: user`, and agents apply `from: agent` when they create an issue. An issue with neither label is treated as a user report. Enriching an issue never changes its `from:` label.

`triage: complete` is an explicit readiness opt-in for internal structural validation, not permission to implement. A type/area/status label for sorting, or `codex` for worker assignment, must not trigger the checklist before joint review. That must not turn ordinary human submission back into an internal checklist.

## Review before enrichment

1. The recurring reviewer reads new or meaningfully changed human/unknown-origin issues and existing discussion/decision records. Include Brian's hand-written reports even when they already have internal labels. Do not skip solely because `sefaction`, a bot, `codex` or readiness labels appear. A verified agent-origin issue follows its existing authorized scope instead; it receives no new authority from that classification.
2. Discuss intent with Brian first. Offer a short interpretation and ask only unresolved questions needed to agree the intended outcome, uncertainty, boundaries or consequential choices; do not ask him to complete a template. Reuse recorded discussion/decisions, including a clear direct request that already settles intent, instead of repeating questions. Keep an unresolved decision pending review and continue independent authorized work.
3. Once intent is agreed, re-read the latest issue/comments and add a concise current summary: agreed problem/outcome; evidence and limits; delivered work; exact remaining step; acceptance/completion criteria; and relevant parent/dependency/PR links. Scale detail to the work; state when a category is not applicable instead of inventing requirements or evidence. Record the actual discussion/decision reference, preserve the original report/history and defer conflicting concurrent edits.
4. Apply correct internal type/status/area dimensions and scope flags, without guessing a blocked choice. Then explicitly add `triage: complete` to activate internal checks; read back edits. Preserve original human/unknown origin. The implementation worker can act only within agreed scope; intent review is not merge/deployment approval. Removing the readiness label returns validation to intake; it does not itself complete work, prove consent or erase provenance.
5. Save reviewed issue identity, meaningful revision and decision reference in the reviewer checkpoint to avoid repeatedly asking about unchanged reports. Substantive changes or missing decisions return to joint review. Structural validation alone cannot establish this decision gate.

## Internal tracking and follow-up

Before opening or enriching an issue, search open and closed issues and relevant PRs for duplicates, read current parent scope/latest comments and reconcile merged work with what remains. Keep useful bug creation: a distinct actionable defect should record reproduction or uncertainty, impact, expected behavior and its resolving PR. Incidental findings, failed harness attempts and evidence gaps normally belong in the existing issue/PR; create another issue only when independently actionable remaining work needs separate follow-up.

Use these dimensions after triage; they are maintainer responsibilities, not submission requirements. The `from:`, `priority:` and `type: parity` labels are defined in [WORK_QUEUE.md](WORK_QUEUE.md).

- **Work type (exactly one):** `type: bug` (broken behavior), `type: feature` (new capability), `type: improvement` (better existing behavior), `type: maintenance` (upkeep), or `type: validation` (acceptance/evidence work).
- **Workflow status (exactly one):** `status: backlog` (available, unclaimed work), `status: in progress` (implementation/qualification underway, or an actively progressing tracker), `status: investigating` (cause not established), `status: awaiting review` (applicable qualification complete and PR ready for individual review), `status: awaiting validation` (specific acceptance evidence pending), or `status: needs decision` (a consequential choice blocks the next action). A draft with unfinished applicable qualification is not awaiting review. Labels do not replace exact-owner locks or claim comments; preserve the existing `in-progress` claim label where used.
- **Area (one or more):** `area: recognition`, `area: scanner`, `area: review`, `area: inventory`, `area: data integrity`, `area: infrastructure`, `area: test infrastructure`. Add a similarly named area only for a distinct domain that existing areas cannot express.
- **Scope flags:** `roadmap` marks a coordinated top-level product roadmap; `tracker` marks an umbrella/phase issue linking narrower work and acceptance. The top roadmap may carry both. Neither means deferred, and a bug tracker remains `type: bug`.
- **Planning flag:** `deferred` marks intentionally postponed scope. Keep its type, area and workflow status; a deferred bug remains a bug. Record why, its parent and the reconsideration trigger. Do not defer a whole active tracker because some children are future work.

`type: feature` replaces the overloaded `enhancement` label for this queue; `deferred` replaces future-only use of `roadmap`. Do not globally rename/delete legacy labels or remove unrelated labels, assignees or other owners' claims. A GitHub Projects board is not required.

Keep delivered, remaining and deferred scope explicit so completed work is not reimplemented. Preserve older scope as dated history. Investigations require one bounded next test, the evidence it must capture and a stopping criterion; a non-reproducing rerun leaves the historical cause unknown. Audits happen when Brian requests them or a concrete risk warrants them, not to fill an empty queue; they should lead to product improvements rather than an expanding checklist queue.

Each PR identifies affected issues/parents and uses the [PR checklist](../.github/pull_request_template.md). After a merge authorized under AGENTS.md, the merger re-reads those issues/latest comments, updates current summaries with merged PR/revision and evidence limits, reconciles remaining/deferred scope and labels, then reads back edits. Preserve original reports, decisions and failed evidence; never overwrite a concurrent edit. Close only completed scope or a visible transfer of every remainder with criteria and rationale; link resolving PRs and remove open-workflow status labels on closure. Distinguish author evidence, independent review, exact-head CI, merge, named-installation deployment and user acceptance. A partial merge does not close a broad issue or establish deployment/acceptance.

Useful saved filters:

- [Current work](https://github.com/sefaction/MTG-Archives/issues?q=is%3Aissue%20is%3Aopen%20-label%3Adeferred%20-label%3Atracker): non-deferred individual work, including investigations, decisions and review/validation waits; filter for eligibility and order by original issue creation time under AGENTS.md's priorities.
- [Roadmap and acceptance](https://github.com/sefaction/MTG-Archives/issues?q=is%3Aissue%20is%3Aopen%20label%3Atracker%20-label%3Adeferred): current roadmap, phases and broad acceptance trackers; #302 is the top roadmap.
- [Future work](https://github.com/sefaction/MTG-Archives/issues?q=is%3Aissue%20is%3Aopen%20label%3Adeferred): intentionally postponed bugs, features, improvements and validation.

## Scheduling and historical rollout

The designated parent task owns the recurring reviewer and its configuration; do not create a duplicate schedule. Documentation changes do not configure automation, send review messages or establish provenance handling in code. Verify actual scheduling and implementation through their separately authorized workflow.

Historical preparation: October 18 was local-only; Brian separately approved draft publication and readiness-label setup on October 19, not merge/deployment. The batch contained three public forms, scoped validator/workflow, regression tests and guidance. Its rollout required verifying the exact `triage: complete` label and a separately approved default-branch merge before public behavior changed. This history is not a new rollout task or continuing authority; inspect live GitHub for current status. Forms never apply readiness. Review existing issues individually against recorded intent before opting them in; no mass relabel/body rewrite, permissions expansion or duplicate schedule is implied.
