# orchestrate — parallel subagents for OpenCode

A skill that turns one message into a small orchestration protocol: split a mission into independent units,
run them in parallel subagents, keep the main session lean, and verify with a read-only reviewer.

It loads only when you ask for it:

```
/orchestrate add tests for every provider in the billing module
```

No agent switch. No permission change. The current agent stays whatever it was.

## Why a loader plugin

A command cannot attach a skill, and `@skill-id` inside a command template arrives as plain text. The
`skill-loader` hook turns the marker into a real skill attachment before the prompt is admitted, so the load
is deterministic rather than left to the model.

## Install

Copy the three pieces into your OpenCode config directory (`~/.config/opencode` on macOS/Linux,
`%USERPROFILE%\.config\opencode` on Windows):

```text
skills/orchestrate/SKILL.md
commands/orchestrate.md
plugins/skill-loader/index.ts
plugins/skill-loader/package.json
```

Then install the plugin dependency and register it:

```powershell
cd "$env:USERPROFILE\.config\opencode\plugins\skill-loader"
npm install --omit=dev
```

```jsonc
// opencode.jsonc
{
  "plugins": ["./plugins/skill-loader"]
}
```

Restart or let OpenCode reload the config. Type `/orchestrate` in a session.

## Lanes

The skill is not a mode switch and it never cancels a request. It picks a lane per message:

| Situation | Lane | Cost |
| --- | --- | --- |
| < 4 units, session ends soon | direct: the model does it itself | fastest, parent context grows |
| < 4 units, more instructions coming | light: one `worker`, no reviewer | ~15–20s, parent stays clean |
| ≥ 4 independent units | full: wave + one reviewer | ~35–50s tail, parallel units |

For incremental work (an instruction now, another in five minutes), the light lane keeps the session reusable.
Batch instructions and run a full wave once they reach 4 independent units.

## What the skill enforces on itself

- units have disjoint paths; shared files get one owner
- one worker per unit, 6 per wave by default, up to 12 when truly independent
- briefs are self-contained; reports are capped at 12 lines; details go to handoff files
- an implementer's "done" is not done: one reviewer per wave returns PASS/FAIL with evidence
- free-model output is never trusted twice; a bad report is re-briefed with the main model
- the parent stops expanding at 70k tokens

## Measured cost

Measured on OpenCode 2.2.5, headless, one run per shape:

| Task | single agent | orchestrated |
| --- | --- | --- |
| 4 files, 1 line each | 9.2s / 16,693 in | 43.4s / 15,849 in |
| 6 files, 20 lines each | 11.1s / 17,624 in | 48.9s / 16,705 in |
| 4 files, 200 lines, forced fan-out | 29.0s / 21,120 in | ≥50.8s / 35,930 in |

Fixed tail ≈ 35–50s; each child costs ~4–6k input and ~15–20s. The protocol is for long missions, not small
edits — the skill says so itself.

## Limits

- A skill is advisory. Only permissions physically stop an agent from reading files.
- The subagents (`worker`, `worker-fast`, `reviewer`, `scout`) are not included; the skill falls back to the
  built-in `general` and `explore` agents if yours are absent.
- n=1 per shape; timings vary with provider load.
