# Plugins: how to write one

## 1. What a plugin is

A plugin is one Markdown file in `<workspace>/.auto-chef/plugins/`. Each `*.md` file in this folder is a plugin, and it is on. The file name is the plugin name: `<name>.md`, with lower-case letters, digits and hyphens, a letter first. A plugin adds a source, a research tool or a rule to the run. The package holds no plugin, and a run works with zero plugins.

To turn a plugin off, move its file out of `plugins/`, for example to `.auto-chef/plugins-off/`. The program never reads that folder.

## 2. The three parts of a source plugin

| Part | What it does | Who uses it | Where it is |
|:---|:---|:---|:---|
| Collect | Gets the new data of the source | `collect` (kind `script`), or the main run (kind `agent`) | `run` and `output`, or `## Collect` |
| Read | Tells the triage how to read that data | The triage | `## Read` and `## Rules` |
| Research | Gives the researcher read-only commands | The researcher | `## Research` |

### Collect

- Kind `script`: `collect` starts the `run` command at step 2, after the `decant` update, one plugin after the other. It also starts them while a store sync runs.
- The command starts in the workspace folder. `collect` splits `run` at the spaces, and starts it with no shell: no pipes, no `>`. Double quotes keep one argument with its spaces: `"C:/My Tools/sync.exe"`. A quote that is not closed makes the plugin invalid. Start a script through its runtime, for example `powershell -NoProfile -File <script>.ps1` on Windows, or `bash <script>.sh`.
- The program is a tool of the package, or a program on the PATH.
- The time limit is 15 minutes, or `timeout_minutes`. At the limit, `collect` stops the program, and the reason is "stopped after <n> seconds".
- Only exit code 0 is a success. Another code is a failure with the reason "exit code <n>: <last line of the output>". A failed plugin does not stop the run: `collect` ends with exit code 3, and the plan header names the source. The data of a failed run stays in the output folder.
- The program writes its data in the `output` folder. `changes` lists each file in that folder and in its subfolders. A file that changed after the cursor is news of the plugin.
- The cursor is the end of the last good collect. So a file that `collect` writes is news in this run only.
- Kind `agent`: the main run does the `## Collect` section at step 2, with its own tools. `changes` does not read an agent output: the main run gives the new files to the triage.
- The first run is a baseline: `changes` gives no news, also for plugins.

### Read

- `## Read` tells the triage which files of the output to read, and which part of each file.
- `## Rules` tells what an item of this source is: an alert, an action or FYI, and what a draft must check first.
- A rule cannot remove a safety rule (section 8).

### Research

- Only the researcher uses it, at step 6.
- `## Research` gives the read-only commands, their limits (time window, row count, network) and one example.
- A plugin of each kind with a `## Research` section that is not empty is in the `research` list.
- `command` names the program. `check` looks for it in the package, then on the PATH. A missing program goes into `missingResearchTools`. The run continues, and the researcher does not use that plugin. A `tool` plugin with no `command` uses a connector of the harness, and `check` does not look for it.

## 3. The rule kind

A `rule` plugin tells how to do one or more steps of the run. `steps` names them: `triage`, `research`, `decisions`, `write`, `plan`. `## Rules` holds the rules in plain text. `## Map` holds a table that the rules use, for example who owns which topic.

The rule that wins, from the first to the last: the owner's answer in this run, then `memory/feedback.md`, then the rule plugins, then the text of the package. The safety rules never lose.

The sample `delegate` (section 9) tells the run who owns which area (`memory.md`, section 1).

`plugins` lists each rule plugin in `rules`.

## 4. Which parts to use

| Parts | Kind | Use it when |
|:---|:---|:---|
| Research only | `tool` | The researcher must look up a fact in a system, and the system sends no news. |
| Collect and Read | `script` | A program can export the new items of the source to files. |
| Collect and Read | `agent` | Only the tools of the harness can get the data, for example a connector. |
| All three | `script` or `agent` | The source sends news, and the researcher must also look up facts in it. |

## 5. Front matter

The file starts with a line `---` and the front matter ends at the next line `---`. Write one `key: value` on each line. A note after ` #` is not part of the value. Save the file as UTF-8 with no byte order mark. The parser ignores a key that it does not know, for example an old `name` or `enabled` line.

| Field | Kinds | Value | Default |
|:---|:---|:---|:---|
| `kind` | all | `script`, `agent`, `tool` or `rule` | none: needed |
| `run` | `script` | The command of `collect`. Put double quotes around an argument with spaces. | none: needed |
| `output` | `script` | The folder of the data, from the workspace or a full path | no news from the plugin |
| `timeout_minutes` | `script` | A whole number from 1 to 120 | 15 |
| `keep_days` | all | A whole number of 1 or more. `tidy` deletes the files and folders in `.auto-chef/data/<name>/` that are older. Another value is ignored. | the data stays |
| `command` | `tool` | The program of `## Research` | a connector |
| `steps` | `rule` | The steps that obey the rule, with commas | none: needed |

To use `keep_days`, set `output` to `.auto-chef/data/<name>`.

## 6. Your first plugin, step by step

1. Write the file in `.auto-chef/plugins-off/<name>.md`. You can also write it directly in `plugins/`, but there a file with an error makes `check` not ready.
2. Move the file into `.auto-chef/plugins/`. Run `<auto-chef> plugins --workspace <workspace>`. Your file must be in `plugins`, not in `invalid`. If it is in `invalid`, correct it with section 7, or move it back.
3. Run `<auto-chef> check --workspace <workspace>`. Look at `invalidPlugins`, `missingResearchTools` and `overLimit`.
4. For a `script` plugin, run `<auto-chef> collect --workspace <workspace>` one time. In `sources`, your plugin must have `status: done`. Look at the files in the output folder.
5. At the next run, the triage gets the new files of the plugin.

## 7. Problems and causes

| Problem | Cause | Fix |
|:---|:---|:---|
| "the file must start with a front matter block between two --- lines" | The first line is not `---`, or a byte order mark is before it | Save as UTF-8 with no byte order mark, and start with `---`. |
| "the file name must be lower-case letters, digits and hyphens, with a letter first" | A capital letter, a space, an underscore, or a note that is not a plugin | Rename the file, or move it out of `plugins/`. |
| "kind must be script, agent, tool or rule" | A typo | Correct the kind. |
| "a rule plugin needs a steps line" | No `steps` | Add `steps`. |
| "steps must name triage, research, decisions, write or plan" | Another step name | Correct the step. |
| "a rule plugin needs a ## Rules section" | No `## Rules` text | Add the section. |
| "a rule plugin cannot start a program" | `run`, `output`, `timeout_minutes` or `command` | Remove the field. |
| "a script plugin needs a run line with its command" | No `run` | Add `run`. |
| "run has a quote that is not closed" | A `"` with no second `"` | Close the quote. |
| "timeout_minutes must be a whole number from 1 to 120" | Another value | Correct it. |
| "a tool plugin needs a ## Research section with its commands" | No `## Research`, or an empty one | Add the section. |
| A plugin is not in the output of `plugins` | The file is not in `plugins/`, or its name does not end in `.md` | Move or rename the file. |
| A file is in `overLimit` | Over 5 KB, or all files over 50 KB | Make the rules shorter. |
| A program is in `missingResearchTools` | It is not in the package or on the PATH | Install it, or give its full path. |
| "stopped after <n> seconds" | The time limit | Set `timeout_minutes`, or export less. |
| "exit code <n>: ..." | The program failed | Run the same command in the workspace, and read its output. |
| The output folder stays empty | A wrong path in the script or in `output` | Use the same folder in both. |
| Old data is news again | The program wrote the file again | Write a file only when its content changed. |

## 8. Limits and safety

- Each plugin file has a limit of 5 KB. All the plugin files together have a limit of 50 KB.
- A plugin can need its own runtime or tool. The package does not hold it. Write in the file what it needs.
- Never write a password, a token or a connection string in a plugin file. Keep them in the configuration of the tool.
- A plugin cannot add a write or remove a safety rule. It starts a program only in `collect`. Nothing is sent, nothing is deleted, and each write waits for the owner's yes.

## 9. Samples

Replace each placeholder in angle brackets.

`script`, file `plugins/tickets.md`:

```markdown
---
kind: script
run: "<tools folder>/tickets.exe" export --changed-since-last-run --out .auto-chef/data/tickets
output: .auto-chef/data/tickets
timeout_minutes: 10
keep_days: 30
---
## Read
- Read `index.md` and each day file newer than the cursor.

## Rules
- Alert: a customer ticket with no handler for 2 days.
- A ticket of the support team is FYI.
- Give the ticket number and one line in the plan, not the ticket text.
```

`agent`, file `plugins/meeting-notes.md`:

```markdown
---
kind: agent
---
## Collect
- With the tools of your notes service, list the notes of the meetings that ended after the cursor.
- Save each new note as `<YYYY-MM-DD>-<title>.md` in `.auto-chef/data/meeting-notes/`.

## Read
- Read each new note in full. Write the follow-ups of the owner into the plan.
```

`tool`, file `plugins/order-lookup.md`:

```markdown
---
kind: tool
command: <order-cli>
---
## Research
- Tools: `<order-cli> show <order-id>` (the state and the dates of one order).
- Limits: read-only, one order for each call.
- Example: "Did order 1234 leave the warehouse?" → `<order-cli> show 1234`.
```

`rule`, file `plugins/delegate.md`:

```markdown
---
kind: rule
steps: triage, write
---
## Rules
- A topic of the map that the owner does not keep is a delegation, not an action of the owner.
- Write: a short hand-over mail to the person of the role, with the ask and the deadline.

## Map
| Topic | Role | Person or address | The owner keeps it when |
|:---|:---|:---|:---|
| <topic> | <role> | <name or address> | <condition, or "never"> |
```
