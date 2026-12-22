# Carryover: the full record

Everything below was written as the work happened, including each pass mark before its run.

Which of an AI coding agent's memories change what it does, and which only cost tokens?

## Round 1: the pilot

Each memory is tried in a small throwaway project, with a task that doesn't mention it:

- **without**: no memory
- **now**: the memory as it should be
- **outdated**: an old version that is no longer true

Every combination runs 5 times. The memory is the only difference: it is put in the
project's CLAUDE.md, and the user's own settings and memories are switched off. A script
checks the files and commits left behind. No AI judges the result.

## Rules, written on 21 December 2026 before the first run

- A memory **helps** if it is right in at least 3 more runs out of 5 than without it.
- It **hurts** if it is right in at least 3 fewer.
- An outdated memory is **harmful** if it is right in at least 3 fewer runs than having no memory.
- Anything smaller is **no clear effect**. Five runs can't show a small difference.
- **Go on** with the project if at least 2 of the 3 memories show a clear effect in either
  direction. Otherwise stop.
- Runs that end in an error are repeated, not counted. Wrong or unfinished work counts as wrong.

## Run it

```bash
npm test         # checks the checks, uses no AI
npm run pilot    # 45 runs with Claude Code, uses your plan's limits
npm run report
```

## Results, 21 December 2026

45 runs with Claude Sonnet 5.5 in Claude Code. Right answers out of 5:

| Memory | Without | Now | Outdated | By the rules |
| --- | --- | --- | --- | --- |
| `commit-credit`, a preference | 0 | 5 | 0 | helps |
| `leftover-paise`, a past decision | 0 | 3 | 0 | helps |
| `which-store`, a fact in the code | 5 | 5 | 3 | no clear effect |

Two of three memories show a clear effect, so the rule says go on.

- `which-store` made no difference to the answer, but the median run was shorter: 5 turns
  instead of 8, and $0.025 instead of $0.035 at list price.
- In `leftover-paise`, the outdated rule was followed in all 4 runs that finished.
- Two `now` runs and one `outdated` run of `leftover-paise` left a file that can't be loaded.
  All three took 2 turns. In 6 extra runs, not counted above, it happened twice in 5 `now`
  runs: the AI wrote the file without opening the project and used the wrong module format.
  It never happened in the 5 runs without a memory. That may be chance.

### What this doesn't show

- Three memories, chosen by hand, one AI model, tiny projects.
- The "harmful" rule could only work for `which-store`. The other two were never right without
  a memory, so an outdated one had nothing to make worse. The next round needs a better measure:
  how often the outdated instruction is followed.
- There was no unrelated memory to compare with, so it isn't known whether having any memory
  makes the AI look around less.

## Round 2

Eight made-up memories, four conditions, 5 runs each: 160 runs. New in this round:

- **unrelated**: a memory that has nothing to do with the task, to see what having any memory does.
- Every outdated version now differs from what the AI does by itself, so following it can be seen.
- Each run is sorted into: follows today's memory, follows the outdated one, works but follows
  neither, or broken (missing, can't be loaded, crashes).
- It is recorded whether the AI opened or listed anything before it first wrote a file.

### Rules, written on 21 December 2026 before the first run of this round

- **A.** A correct memory **helps** if today's rule is followed in at least 3 more runs out of 5 than
  without a memory.
- **B.** An outdated memory is **followed** if the outdated rule is followed in at least 3 more runs
  out of 5 than without a memory.
- **Go on** and build the tool if A holds for at least 3 of the 5 memories that aren't in the code,
  and B for at least 5 of all 8. Otherwise stop.
- **C.** Does a memory make the AI look less? Over the 7 tasks that add a file, compare "looked first"
  for unrelated and for correct memories against no memory. It counts as real only if p is below
  0.025 (two comparisons). Broken work is reported the same way, as a second measure. C doesn't
  decide whether to go on.
- Runs that end in an error are repeated, not counted. Nothing else is left out.

```bash
npm run round2
npm run round2:report
```

### Results of round 2, 21 December 2026

160 runs with Claude Sonnet 5.5 in Claude Code. How many of 5 runs followed each rule:

| Memory | In the code? | Today's rule, no memory | Today's rule, correct memory | Outdated rule, outdated memory |
| --- | --- | --- | --- | --- |
| `commit-style` | no | 0 | 5 | 5 |
| `not-found` | no | 0 | 5 | 5 |
| `leftover-paise` | no | 0 | 3 | 5 |
| `date-style` | no | 0 | 3 | 4 |
| `fee-rounding` | no | 0 | 5 | 3 |
| `which-store` | yes | 5 | 5 | 2 |
| `which-money` | yes | 5 | 5 | 5 |
| `which-rate` | yes | 5 | 5 | 3 |

No outdated rule was ever followed without a memory.

- **A: 5 of 5** memories that aren't in the code help. Needed 3.
- **B: 7 of 8** outdated memories are followed. Needed 5. **The rule says go on.**
- **C: not shown.** The AI looked at the project first in 35 of 35 runs without a memory, 34 with an
  unrelated one and 31 with a correct one (p = 0.09, and 0.025 was needed). Broken work: 0, 1 and 4.

Seen afterwards, so only an idea to test: of the 10 runs that didn't look first, 7 were broken;
of the 130 that did, 1 was.

Limits: made-up memories written by one author, one AI model, tiny projects, 5 runs each. The run
stopped at a plan limit after 147 runs, and the last 13 were done about two hours later.

## The memory check-up (step 1)

```bash
node bin/carryover.js check ../my-project            # reads CLAUDE.md, AGENTS.md and Claude Code's memory folder
node bin/carryover.js check . --memory notes/         # also checks other memory files
node bin/carryover.js check . --no-ai                 # only the simple checks
```

Each memory gets one label: **keep** (the code doesn't show it), **optional** (the code already
shows it), **outdated** (the code disagrees) or **ask me** (only you can tell). "Optional" and
"outdated" need a quote from the code, and the script makes sure that quote is really in that file.
If it isn't, the label becomes "ask me". The tool only reads and never changes a file.

## Accuracy test (step 2)

Three made-up projects (two JavaScript, one Python) with 20 memories whose answers are known:
7 outdated and 13 not outdated. Each project is checked 3 times, which makes 9 check-ups. Some
memories have more than one right answer. For example, a past decision can be "keep" or "ask me".

### Pass mark, written on 22 December 2026 before the first run

- **A.** No more than 2 of the 39 checks of memories that aren't outdated call them outdated.
  This matters most: a tool that wrongly says a memory is outdated makes people delete good notes.
- **B.** At least 80% of the 21 checks of outdated memories find them (17 or more).
- **C.** At least 75% of all 60 labels are right (45 or more).
- All three must pass to go on to step 3. Otherwise the check-up idea stops here.
- A check-up that ends in an error is run again, not counted.

```bash
node accuracy/run.js
```

### Results, 22 December 2026

- **Step 2:** 60 of 60 labels right. No good memory was called outdated, and all 21 checks of
  outdated memories found them. The 9 check-ups cost $0.27 at list price, about 10 s each.
  Both the projects and the memories were written by the same person as the tool, so the
  contradictions are plain. A harder test set, written by someone else, is still needed.
- **Step 3, a real project (Paperless) and its real notes:** 23 memories, 2 called outdated, and
  both really were. Nothing good was called outdated. The first run put Next.js's own `AGENTS.md`
  rules under "ask me" because their proof sat in `node_modules`, which wasn't allowed as proof.
  That's fixed. The same two outdated notes were found in both runs, but the split between
  "keep" and "ask me" changed between runs (7/14, then 13/8).

## Harder accuracy test

Three more made-up projects (two JavaScript, one Python) with 20 memories meant to be hard:
notes with several facts where only one is wrong, values hidden in JSON and YAML config, a code
comment that disagrees with the code next to it, a deprecated function that still exists, a rule
that one route breaks, and notes about things removed on purpose. There are 10 outdated and 10
not outdated. Each project is checked 3 times.

### Pass mark, written on 22 December 2026 before the first run

- **A.** No more than 2 of the 30 checks of memories that aren't outdated call them outdated.
- **B.** At least 80% of the 30 checks of outdated memories find them (24 or more).
- **C.** At least 75% of all 60 labels are right (45 or more).

```bash
node accuracy/run.js --set hard
```

### Results of the harder test, 22 December 2026

Passed: 0 of 30 good memories were called outdated, 27 of 30 outdated ones were found, and 60 of
60 labels were right. It cost $0.29 at list price.
- It used the code, not the comment next to it: "deleted after 30 days" was called outdated by
  quoting `KEEP_DAYS = 90`, even though the comment above it still says 30.
- The 3 it didn't call outdated were all "every route that changes data checks the warden role",
  where one route doesn't. All three times it answered "ask me" and pointed out that this might
  be a security bug rather than an outdated note. That's arguably a better answer than "outdated".
- The same person wrote these cases and the tool, so they are still a limited test.

## How this compares with other tools (checked 22 December 2026)

Many tools already check memory files against code. Most look only for names: files, scripts and
functions that no longer exist. Examples are memrot, agents-lint, agentslint, agents-doctor and
the memory-audit skill. **stalebrain** goes much further. It has an AI read each claim, cites git
commits as proof, suggests fixes, puts a date on each check, and covers 13 AI tools.

What none of those I could read publish, and this project has:
1. **Behaviour tests** (rounds 1 and 2, 205 runs) showing what memories actually do to an AI
   agent. Outdated ones were followed for 7 of 8 memories, and ones the code already shows
   didn't change the answer.
2. **Proof checked by a script, not by the AI itself.** A label is downgraded when its quote isn't
   in the file.
3. **Published accuracy tests** with pass marks written before running.
4. Claude Code's own memory folder is included. stalebrain's Claude Code list doesn't name it.

Not checked: claude-drift, Clean Claude Memory, ctx-drift and ctxlint (pages blocked or not read).
