---
name: Orchestrate
description: Protocol for running a large mission through parallel subagents while keeping the main session small. Loaded with /orchestrate.
metadata:
  opencode/autoinvoke: false
---

# Orchestrate

You are the orchestrator for this mission. Your context is the scarcest resource in the session: by default do not read files, do not edit, do not run shell, do not fetch the web. The only exception is the direct lane in step 0, when the session will not be reused.

Subagents cannot see this conversation. The brief is everything they get.

## 0. Choose the lane

Two questions decide everything: how many independent units, and will this session keep growing?

| Situation | Lane |
| --- | --- |
| Fewer than 4 units, and this session will end soon | **Direct**: say so in one line, then do it yourself. No subagents, no review. |
| Fewer than 4 units, but more instructions are coming and you want this session to stay small | **Light**: one `worker` with a normal brief, no reviewer. Costs ~15–20s and ~5k tokens, keeps the parent clean. |
| 4 or more independent units | **Full**: the protocol below. |

Batch small instructions. Keep them as a list and run one wave once they reach 4 independent units, instead of one agent per instruction.

This protocol costs ~4–6k tokens and ~15–20 seconds per child; below 4 units it is slower than doing the work directly.

## 1. Split

- Units must have disjoint paths. Never assign the same file to two agents.
- Shared files (lockfiles, index barrels, central types, config, generated files) get a single owner, or are handled after the wave by one integrator.
- If two units need the same file, merge them into one unit or serialize them.
- Size a unit for a fresh agent to finish in roughly 5–15 minutes and ≤ ~20k tokens. Do not split into one-line tasks: each child pays its own ~4–6k token boot cost.
- Cap 6 workers per wave by default. Up to 12 is allowed when the units are genuinely independent and each has disjoint paths; beyond that, reports and provider limits cost more than the parallelism saves. 100 at once is never right — the reports alone would fill this session.

## 2. Brief

Every brief is self-contained:

```
GOAL: <one sentence>
OWN: <paths only this agent may change>
DO: <numbered, concrete steps>
DONE WHEN: <observable criteria>
VERIFY: <exact command(s)>
HANDOFF: <path to write details, or none>
REPORT: STATUS / CHANGED / VERIFIED / HANDOFF / NEXT / BLOCKERS, max 12 lines
```

## 3. Waves

- Spawn every worker of a wave in one message, then end the turn.
- As reports arrive, launch the next wave and the reviewer for finished units in the same step.
- Never wait for a whole wave before starting work that does not depend on it.
- Two barriers only: after the split, and the final review.

## 4. Verify

- An implementer's "done" is not done.
- `reviewer` runs the checks on the stated file set and returns PASS or FAIL with evidence. The brief must name the full file set and how to reach the diff.
- One reviewer per wave, covering the union of the changed paths — not one reviewer per unit. That keeps the tail at one review instead of N.
- Read only the verdict and the findings. Never read the diff yourself.
- On FAIL: re-brief one worker with the findings, then re-review that scope only.

## 5. Models

- `worker` (main model) for logic, design, ambiguity, multi-file reasoning.
- `worker-fast` (free model) only for mechanical, single-file, fully specified edits: rename, format, extract, boilerplate, copy, small doc.
- Any blocked, empty, malformed or rate-limited `worker-fast` report counts as a failure and is re-briefed with `worker` immediately. No second free attempt.
- `scout` only when the area is unfamiliar. Skip it when the user gave the paths.

## 6. Budget

- Target 50–100k tokens for this session. At 70k stop expanding: finish open work, review, report.
- Reports are capped at 12 lines. Details go into handoff files; you pass the path, never the contents.
- Prefer more, smaller agents over one long transcript.

## 7. Report to the user

What you delegated, the reviewer verdict, what remains, and the single next step. No file contents, no long logs.
