# Carryover

**Do an AI coding agent's memories help it, or mislead it? I measured it.**

AI coding agents such as Claude Code and Codex keep notes between sessions: `CLAUDE.md`,
`AGENTS.md` and memory folders. They are meant to save the agent from relearning a project.
Carryover tests what those notes actually do to the agent's work, and includes a small tool
that checks a project's notes against its code.

## What I found

I ran Claude Code (Sonnet) 205 times on small made-up projects. Each task was run without a
memory, with a correct one, with an outdated one, and with one unrelated to the task. Scripts
checked every result, with no AI judging, and each pass mark was written down before its run.

| Kind of memory | Without it | With it | With an outdated version |
| --- | --- | --- | --- |
| A preference or decision the code doesn't show (5 memories) | wrong in every run | right in 21 of 25 runs | followed the old rule in 22 of 25 runs |
| A fact the code already shows (3 memories) | right in every run | right in every run | followed the old version in 10 of 15 runs |

- **Memories matter when the code can't tell the agent.** Without them, it fell back on its own
  habits every time.
- **Outdated memories are followed.** The agent used the old rule even when the project's code
  showed the new one, for example a 12% tax rate when the code used 18%.
- **Notes that repeat the code didn't change the answer**, though they sometimes saved a few steps.
- An unrelated note made no measurable difference.
- When the agent wrote a file without looking at the project first, the code was often broken
  (7 of 10 times, against 1 in 130 when it looked). Every case where it skipped looking had a
  memory in its notes, but this was noticed afterwards, and the planned test didn't confirm it.

These are small projects, one model and 5 runs per combination. They're a reason to look
closer, not a general law. See [docs/experiments.md](docs/experiments.md) for every rule and result.

## The memory check-up

The findings suggest one practical step: regularly look for notes that the code now contradicts.

```bash
git clone https://github.com/SanthoshShreeram/carryover && cd carryover
node bin/carryover.js check ../your-project
```

It reads `CLAUDE.md`, `CLAUDE.local.md`, `AGENTS.md` and Claude Code's own memory folder for that
project, and gives every note one label:

| Label | Meaning |
| --- | --- |
| **outdated** | The code disagrees. A quote from the code is shown as proof. |
| **optional** | The code already shows this. A quote is shown. |
| **keep** | The code doesn't show it, and nothing contradicts it. |
| **ask me** | It's about things outside the code, or the check can't tell. |

Claude Code reads the project, with read-only tools, and labels the notes. Then a script makes
sure each quote really is in the file it names. If it isn't, the label becomes "ask me". Memory
files and secrets never count as proof. The tool only reads and never changes your files.

Use `--memory <file or folder>` to add other notes, `--no-ai` for the simple checks only, and
`--json` for machine-readable output. It needs Node 20+ and a signed-in
[Claude Code](https://docs.claude.com/en/docs/claude-code). A check takes 10 to 30 seconds.

**Accuracy.** On 40 made-up notes in 6 small projects (JavaScript and Python), each checked
3 times, it never called a good note outdated (0 of 69 checks). It found 48 of 51 checks of
outdated notes, and the 3 it missed were labelled "ask me" with a warning about a likely security
bug. I wrote these test cases myself, which makes them easier than real notes. On one real
project, it found two outdated notes in my own memory files and called nothing good outdated.

**Note:** the check sends your notes and parts of your code to Claude, through your own
Claude Code sign-in.

## Other tools

Checking agent notes against code isn't new. memrot, agents-lint, agentslint, agents-doctor and
the memory-audit skill check that the files, scripts and functions a note names still exist.
[stalebrain](https://pypi.org/project/stalebrain/) goes much further: it checks the meaning of
each claim, cites git commits, suggests fixes and supports 13 AI tools. Use it if you want a
complete tool.

What Carryover adds is evidence:
- the behaviour tests above
- proof checked by a script rather than by the AI that made the claim
- accuracy tests with pass marks set before running

## Run the experiments

```bash
npm test                          # checks the checks; uses no AI
node pilot/run.js                 # round 1: 45 runs
node round2/run.js                # round 2: 160 runs (this can reach a Claude plan's usage limit)
node round2/report.js
node accuracy/run.js              # check-up accuracy, easy set
node accuracy/run.js --set hard   # harder set
```

The runs use Claude Code with your own sign-in, in throwaway folders, with your settings and
memories switched off. Raw results are in `results/`.

## Licence

MIT
