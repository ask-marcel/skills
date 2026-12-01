# Plugins: how to write one

A plugin is one Markdown file in `<workspace>/.auto-claw/plugins/`. The package holds no plugin: the owner writes each file. A full run works with zero plugins. A plugin only adds a source, a research tool or a rule.

To add a plugin, write the file, then run `plugins` and `check`. The file must be in the `enabled` list of `plugins`, not in `invalid`. To remove a plugin, delete its file or set `enabled: false`. The package does not change.

## 1. Kinds

| Kind | What it is | Who uses it |
|:---|:---|:---|
| `script` | A source. `collect` starts its `run` command, and its `output` folder holds the result. | `collect`, `changes`, the triage |
| `agent` | A source or a set of rules that the main run does itself (`## Collect`, `## Read`, `## Rules`). No program starts it. | The main run |
| `tool` | Research only: the commands of its `## Research` section. | The researcher |
| `rule` | A way to do one or more steps of the run. The body holds the rules in plain text. | The helper agent of each step that it names |

The parser does not know `kind: rule` yet (planned). Until `plugins` prints a `rules` list, keep a rule plugin in `<workspace>/.auto-claw/plugins-pending/`.

## 2. Front matter

| Field | Kinds | Value |
|:---|:---|:---|
| `name` | all | A short name, the same as the file name. |
| `kind` | all | `script`, `agent`, `tool` or `rule`. |
| `enabled` | all | `true` or `false`. A new file starts with `false`. |
| `run` | `script` | The command that `collect` starts in the workspace folder. `collect` splits it at each space and starts it with no shell. |
| `output` | `script`, `agent` | The folder of the results. `changes` counts each file there that is newer than the cursor as news of the plugin. |
| `timeout_minutes` | `script` | A whole number from 1 to 120. The default is 15. |
| `keep_days` | `script`, `agent` | `tidy` deletes the output data that is older. With no `keep_days`, the data stays. |
| `command` | `tool` | The program that `check` looks for on the PATH. A missing program goes into `missingResearchTools`. |
| `steps` | `rule` | The steps that obey the rule: `triage`, `research`, `decisions`, `write`, `plan`. |

## 3. Sections

| Section | Kinds | What it holds |
|:---|:---|:---|
| `## Collect` | `agent` | What the main run does at step 2 to get the new data, and where it writes it. |
| `## Read` | `script`, `agent` | Which files of the output the triage reads, and which part of each file. |
| `## Rules` | all | Rules for the items of this source: what is an alert, what is FYI, what a draft must check first. For a `rule` plugin: the rules of its steps. |
| `## Research` | all | The read-only commands for the researcher, their limits, and one example. Each enabled plugin with this section is in the `research` list of `plugins`. |
| `## Map` | `rule` | A table that the rules use, for example who owns which topic. |

## 4. Limits and safety

- Each plugin file has a limit of 4 KB. All the plugin files together have a limit of 40 KB. `check` lists a file over its limit in `overLimit`.
- A plugin can need its own runtime or tool (a script runtime, a command line tool, a database client, or a connector of one agent harness). The package does not hold it. Write in the file what it needs.
- Never write a password, a token or a connection string in a plugin file. Keep them in the configuration of the tool.
- A research command reads only. Write its limits: time window, row count, network.
- A plugin cannot add a write, start a program in a step that is not `collect`, or remove a safety rule: nothing is sent, nothing is deleted, and each write waits for the owner's yes.
- A rule plugin with the name `delegate` and a `## Map` of topics, roles and persons tells the run who owns which area (`memory.md`, section 1).

## 5. Samples

The samples use placeholders in angle brackets. Replace them with the names of your systems.

**`script`:** a source that a program exports.

```markdown
---
name: tickets
kind: script
enabled: false
run: <tickets-tool> export --changed-since-last-run --out <data>/tickets
output: <data>/tickets
timeout_minutes: 10
keep_days: 30
---
## Read
- Read `index.md` and each day file newer than the cursor.

## Rules
- Alert: a customer ticket with no handler for 2 days.
- A ticket that the support team handles is FYI.
- The export holds personal data: give the ticket number and one line in the plan, not the ticket text.
```

**`agent`:** a source that the main run gets with its own tools.

```markdown
---
name: meeting-notes
kind: agent
enabled: false
output: <data>/meeting-notes
keep_days: 60
---
## Collect
- With the tools of your notes service, list the notes of the meetings that ended after the cursor.
- Save each new note as `<YYYY-MM-DD>-<title>.md` in the output folder.

## Read
- Read each new note in full before the plan. Write the follow-ups of the owner into the plan.
```

**`tool`:** a research command.

```markdown
---
name: order-lookup
kind: tool
enabled: false
command: <order-cli>
---
## Research
- Tools: `<order-cli> show <order-id>` (the state and the dates of one order).
- Limits: read-only, one order for each call.
- Example: "Did order 1234 leave the warehouse?" → `<order-cli> show 1234`.
```

**`rule`:** a way to do some steps.

```markdown
---
name: delegate
kind: rule
enabled: false
steps: triage, write
---
## Rules
- A topic of the map that the owner does not keep is a delegation, not an action of the owner.
- Write: a short hand-over mail to the person of the role, with the ask and the deadline. No position of the owner on the content.

## Map
| Topic | Role | Person or address | The owner keeps it when |
|:---|:---|:---|:---|
| <topic> | <role> | <name or address> | <condition, or "never"> |
```
