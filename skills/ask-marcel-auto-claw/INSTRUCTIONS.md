# auto-claw: the run

One run reads all the sources, writes one plan file, and prepares the work of the owner. The owner decides. The run prepares and sends nothing.

Write the plan, the answers to the owner and the memory files in the language and style that `memory/profile.md` and `memory/feedback.md` give. Write each mail draft in the voice of `memory/mail-style.md`.

This text works with each agent harness. It names capabilities, not the tools of one product.

## Principles

- **The owner decides, the run prepares.** Ask each decision before the draft that depends on it (`references/decisions.md`). A wrong position in a mail can commit the owner.
- **Nothing goes out.** Mail drafts stay unsent. Teams texts go into a file. Calendar events are drafts with no attendees. The write tool cannot send a mail or an invitation. The run never uses a `delete-*` or `remove-*` command (`references/writes.md`).
- **Only new things.** The change gate stops the run when nothing is new. Each step works on the changes, not on the full mailbox.
- **Learn from two paths.** The owner's corrections during the run, and the owner's edits of the drafts against the sent mail. The next run uses them (`references/learn-loop.md`).
- **Facts need a source.** A fact in a mail has High certainty (`agents/researcher.md`). A fact that is not certain goes into the context box, never into the mail text.
- **The main context stays small.** Helper agents read the large files and give back short files. The main run keeps the decisions, the plan and the checks.

## Harness capabilities

Before step 1, find the tool of your harness for each capability. Use only the tools that your harness shows you, and do not guess a tool name. When your harness has no tool for a capability, use the fallback.

| Capability | With it | Without it |
|:---|:---|:---|
| Choice question | Ask with the tool: one question, 2 to 4 options, the recommended option first with "(Recommended)". | Ask in plain text: the question, then the options as a numbered list, the recommended option first. Wait for the answer. Ask one question at a time. |
| Helper agents | Start one helper agent for each brief of `agents/`, with the model class of the brief. Start the agents of one step at the same time when the harness permits it. | Do each brief yourself, one after the other. Write the result of each brief to its file, as the agent does, and keep only that file in mind. |
| Model classes | "Strong model": the best model of the harness. "Fast model": a faster model with a lower cost. | Use the model of the main run for each brief. |
| Background commands | Start a long command in the background, and continue with other work. | Start it and wait for its end. |
| Scheduled runs | A scheduled task can start phase 1 ("Two phases"). | Do one interactive run with the owner. There is no phase 1 alone. |
| File tool | Write each file with the file tool. | Write it with a command that keeps UTF-8 text. |

In this text, "ask the owner" means a choice question, and "a helper agent" means the capability above or its fallback.

## Paths and commands

- `<package>`: the folder of this file. Give absolute paths in each brief, so that no helper agent searches the disk.
- `<auto-claw>`: the auto-claw program. Find it in this order: `<package>/bin/auto-claw.exe`, then `%LOCALAPPDATA%\ask-marcel\auto-claw\<version>\bin\auto-claw.exe` with the version of this skill, then `auto-claw.exe` on the PATH. If you find none, read `INSTALL.md`.
- A tool as a command (`decant get <address>`, `ask-marcel-office-read <command>`): start the `command` array of that tool in the output of `paths`, then the arguments. That is `<auto-claw> tool <tool> <arguments>`. Give the array in each brief that uses a tool.
- `<workspace>`: the folder where the owner starts the run. Its data is in `<workspace>/.auto-claw/`.
- `<run>`: `<workspace>/.auto-claw/runs/<stamp>/`, the work folder of this run (kept 2 days). `<stamp>` is the start of the collect in UTC, for example `2026-11-17T08-00-00Z`.
- `<collect-file>`: `<workspace>/.auto-claw/collect-last.json`, the stdout of the last `collect`. `changes` and `done` read it.
- `<writes-log>`: `<workspace>/.auto-claw/writes.jsonl`, one line for each write of this package (`references/writes.md`, section 5). `changes` drops the changes that it names.
- `<pending-file>`: `<workspace>/.auto-claw/pending-run.json`. Phase 1 of a morning run writes it, and phase 2 deletes it ("Two phases").

Run each command as `<auto-claw> <command> --workspace <workspace>`. Each command prints one JSON document on stdout. Logs go to stderr.

| Command | State | What it does |
|:---|:---|:---|
| `paths` | exists | Prints `version`, `tools` (for each tool: `tool`, `path`, `place`, `version`, `command`) and `missing`. |
| `plugins` | exists | Lists the plugin files: `enabled`, `disabled`, `invalid`, and `research` (each enabled plugin with a `## Research` section). The `rules` list (the enabled rule plugins of each step) is planned. |
| `check [--store <folder>]` | exists | Tells if the workspace is ready: tools, memory files, plugin files, research tools, and the store (`storeSetUp: false` when the store has no source). Exit 3 = not ready. Also prints `overLimit` (each file over its size limit, in bytes) and `staleFollowUps` (each open follow-up older than 60 days). These two do not change `ready`. |
| `store-setup --days <n> \| --since <YYYY-MM-DD\|all> <decant source flags>` | exists | Starts the first `decant` sync with the sources that the owner chose, with a time limit of 4 hours (`references/store-setup.md`). Prints `ok`, `since`, `sources`, `lastLine`. Exit 1 = failed. |
| `collect` | exists | `decant update`, then each enabled `script` plugin, one after the other, each with a time limit (15 min, or `timeout_minutes` of the plugin). Exit 3 = the store is updated and one or more plugins failed. A store with no source is a failed collect ("the store is not set up"). |
| `changes --collect <collect-file>` | exists | The change gate. It reads the store, and the `output` folder of each script plugin: a file there that is newer than the cursor is news of that plugin. It gives each change after the cursor, with no cap. Writes `<run>/changes.jsonl` and `<run>/digest.md`, and prints `baseline`, `nothingNew`, `since`, `news`, `owner`, `ownWrites`. |
| `tidy [--delete-archives]` | exists | Moves the old rows of `decisions.md`, `follow-ups.md` and `key-dates.md` to `memory/archive/<YYYY-MM>/`, and deletes expired data (old runs, research cache, old snapshots, old candidates, old lines of `<writes-log>`, plugin data after its `keep_days`). Prints `deleted`, `moved`, `unreadRows`, `expiredArchives`, `expiredRows`. |
| `done --collect <collect-file>` | exists | Moves the cursor and keeps the message snapshot for the next `changes`. Exit 1 = refused (a collect with `ok: false`, or older than the cursor): the cursor stays. |
| `snapshot --collect <collect-file> --input <file>` | exists | Saves the drafts and the moves that the run proposed, from an input file, in `learn/snapshots/<stamp>/` (`references/learn-loop.md`, section 3). |
| `diff --collect <collect-file>` | exists | Compares the last snapshot with the store now, and writes plain facts to `<run>/learn-facts.jsonl` (`references/learn-loop.md`, section 4). |
| `write plan`, `write apply`, `write undo` | planned | The write port for mail moves, tasks, calendar drafts and attachments. |
| `plan` | planned | Builds the plan file from a template: the draft links and the counts come from the JSON files. |
| `open-items` (name not fixed) | planned | Keeps `.auto-claw/open-items.jsonl`: one row for each open item, with a stable id, its state and its dates. The plan file is only a view of it. |

When a command is planned, do its step by hand as this table says, and write "planned command missing: `<name>`" in the plan header.

| Planned command | Do this by hand until it exists |
|:---|:---|
| `write` | Use the commands of `ask-marcel-office-write` in `references/writes.md`: plan (`--dry-run`), one yes for the batch, apply, record the run id. |
| `plan` | Write the plan file with `references/plan.md`. Take each draft link (`webLink`) and each count from the JSON outputs of the run, never from memory. |
| `open-items` | Give each plan row a visible id (`references/plan.md`, section 1). The triage checks that each open id of the last plan is in its list, and it reports each missing id. |

Microsoft 365: read the local store (`<workspace>/.auto-claw/store/`, made by `decant`) first, then `ask-marcel-office-read` for live data. Write mail drafts with `ask-marcel-office-write`. For the other writes (moves, tasks, calendar drafts, attachments), use the write port, or until it exists, the commands in `references/writes.md`.

## Plugins

Plugins are optional: a full run works with zero plugins. With no plugin, skip each plugin item of the steps. The package holds no plugin. A plugin is one file in `<workspace>/.auto-claw/plugins/` that the owner writes: `references/plugins.md` gives the format and one sample of each kind. The owner adds, removes or disables a file, and this package does not change.

| Kind | What it is | Who uses it |
|:---|:---|:---|
| `script` | A source. `collect` starts its `run` command, and its `output` folder holds the result. | `collect`, `changes`, the triage |
| `agent` | A source or a set of rules for the main run (`## Collect`, `## Read`, `## Rules`). | The main run |
| `tool` | Research only: the commands of its `## Research` section. | The researcher |
| `rule` | A way to do one or more steps. The front matter line `steps:` names the steps (`triage`, `research`, `decisions`, `write`, `plan`). The body holds the rules in plain text. `collect` never starts it. | The helper agent of each step that it names |

A rule plugin can change how a step decides: for example, who owns a topic, what is an action, what a draft says, what a plan row shows. It cannot add a tool, start a program or remove a safety rule.

The parser does not know `kind: rule` yet (planned): until `plugins` prints a `rules` list, it shows each rule plugin as invalid, also a disabled one, and `check` lists it in `invalidPlugins`. So do not copy a rule plugin into the plugins folder until then. Keep a prepared rule plugin in `<workspace>/.auto-claw/plugins-pending/`. The run gives its `## Map` to the triage, the researcher and the drafters as facts (who owns which area), and does not obey its rules.

**Which rule wins**, from the first to the last:

1. The owner's answer in this run.
2. `memory/profile.md` and `memory/feedback.md`.
3. The rule plugins.
4. The text of this package.

The safety rules never lose: nothing is sent, nothing is deleted, and each write waits for the owner's yes. When a rule plugin asks for one of these, do not obey that rule, and tell the owner.

## The run

### 1. Start check

1. Run `paths`, then `check`. Then act on each list of the result:
   - `missingTools`: stop. Tell the owner the tool and how to install it. Never install a tool for the owner.
   - `missingMemory`: ask the owner for each file before the run continues. **Folder roles first**: the plan, the moves and the clean-up need them. List the real mail folders of the mailbox, and ask the owner what each folder is for (`references/memory.md`, "Folder roles" and "First start"). The first start is always with the owner.
   - `invalidPlugins`: show each file and its reason. Ask the owner: repair the file, or set `enabled: false`. Continue with the valid plugins.
   - `missingResearchTools`: write one line for each tool in the plan header. The run continues: the researcher does not use that plugin.
   - `overLimit`: a warning, not a stop. In a full run, the clean-up (`references/memory.md`, "Over the limit") is the first question. In phase 1, write the warning in the plan header and in `questions.md`, and continue.
   - `staleFollowUps`: ask the owner to close or to keep each row (`references/memory.md`, section 2). In phase 1, write the rows in `questions.md`.
   - `storeSetUp: false`: the store has no source, so `collect` cannot update it. Do the store set-up with the owner (`references/store-setup.md`), never in phase 1. Then run `check` again.
2. Read all the active memory files (`references/memory.md`). They win over the rule plugins and over this package ("Which rule wins").
3. Run `plugins`. Keep the `enabled` list, the `research` list for the researcher, and the `rules` list (planned) for the helper agents of steps 5 to 9. All the lists can be empty.

### 2. Collect

1. Run `collect` as a background command, and save its stdout in `<collect-file>`: `<auto-claw> collect --workspace <workspace> > <collect-file>`. It takes up to 30 min for the store and 15 min for each script plugin.
2. For each enabled `agent` plugin, do its `## Collect` section now (for example: download each new meeting transcript to the plugin output folder).
3. Write each failed source in the plan header with its reason. If `ok` is false, the store is not updated: tell the owner (an expired sign-in is the usual cause: `<auto-claw> tool ask-marcel-office-auth login`), do not move the cursor, and continue with the old store and live reads.

### 3. Change gate

1. Run `changes --collect <collect-file>`. Read `<run>/digest.md`, not the full `changes.jsonl`. It gives two groups: **news** (changes from other people: to triage) and **owner's changes** (to the learn loop, and to close plan rows).
2. Read the Teams chats live with `ask-marcel-office-read`: each chat message after the `since` value of `changes`. `changes` does not read the chats until the store has them. Save the messages in `<run>/chats.json`, and do not read the file in full: the triage reads it. A message from another person is news. A message of the owner is an owner's change.
3. Stop only when nothing is new: no mail, no store file, no plugin file and no chat. `nothingNew` covers the mail, the store files and the plugin files. Item 2 gives the chats. So stop only when `nothingNew` is true and no chat message is new. Then write one line to the owner ("nothing new since <time>"), run `done --collect <collect-file>`, and stop. When only chat messages are new, continue the run with them.
4. `baseline` is true (the first run): `changes` gives no news, and `since` is 2 days before the run. So the first plan comes from the store and the chats of the last 2 days. Give the triage the messages and notes of the last 2 days in the store, and the chats of item 2. Also give it the open threads of the folders with a work role (`references/memory.md`, "Folder roles").
5. `changes` drops each change that `<writes-log>` names: a write of this package is not an owner's change. If the digest still shows a write of this package (a draft of the last snapshot, or a line of `<writes-log>`), drop it by hand.

### 4. Learn loop

The run learns on two paths only (`references/learn-loop.md`). Path 1: a correction of the owner during the run is a rule at once, at any time of the run.

Path 2: before any draft, run `diff --collect <collect-file>` and read `<run>/learn-facts.jsonl` (when `snapshot` is `null`, skip path 2). Keep the owner's edits.

Record each difference of a draft against the sent mail as a candidate. Apply the rules that passed the guards, and fill the plan section "Learned since last run". A new rule replaces or merges an old rule: no memory file and no package file only grows. A draft that the owner deleted means "no answer wanted".

### 5. Triage

Start one triage helper agent (`agents/triage.md`, strong model). Before it sorts, it reads `memory/profile.md` and `memory/feedback.md` in full, the folder rules, `follow-ups.md`, `key-dates.md` and the open items of the last plan. Then it sorts the changes, the new chat messages (`<run>/chats.json`) and the plugin outputs, and writes `<run>/triage.md` and the research batches. Read only `triage.md`. Give the agent the rule plugins of this step (`steps: triage`). If `triage.md` starts with "open item <id> of the last plan is missing", tell the owner at once, and carry that item from the last plan as it is.

Write the first version of the plan at once (`references/plan.md`): the meetings, the urgent items, the carried items. The owner can use it while the run continues.

### 6. Research, only when necessary

Research an item only when a draft or a decision needs a fact. Do it when the triage line, the thread and the memory files do not give that fact with High certainty. Start one researcher for each batch (`agents/researcher.md`, fast model), all at the same time when the harness permits it. Give each one the `research` list of the plugins, which can be empty, and the rule plugins of this step (`steps: research`). For a long document, a researcher or a drafter uses the document reader (`agents/document-reader.md`). Read only the `summary-<N>.md` files.

### 7. Decisions

Follow `references/decisions.md`, and obey the rule plugins of this step (`steps: decisions`). Search `memory/decisions.md` first. Ask the owner each open decision as soon as its research is ready, before the draft.

In phase 1 of a morning run, ask nothing: write each question to `<run>/questions.md` ("Two phases"). The run continues on the other items. Record each answer in `memory/decisions.md` at once.

### 8. Write agents

Start one drafter for each topic group (`agents/drafter.md`, fast model), all at the same time when the harness permits it. One writer for each draft. Give the agent the rule plugins of this step (`steps: write`). They write:

- **Mail drafts** with the context box (`references/drafts.md`).
- **Teams texts** in `<workspace>/teams-texts-<date>.md`. Never posted.
- **Calendar drafts** for the prep block and the actions block of each meeting: events with no attendees, in the write batch (`references/writes.md`).
- **To Do and Planner tasks** for each promise of the owner and each dated task of the plan, as a write plan.
- **Mail moves** after the folder roles, as a write plan. Apply them only after the owner's yes. The folder with the waiting-for-others role is a view of `memory/follow-ups.md`: propose the moves that make the folder agree with that file.
- **Documents** that the owner asked for (`references/drafts.md`, "Documents").

Mail drafts and Teams texts are not sent, so they need no yes. All other writes go into one batch: the write plans of the moves, the tasks and the calendar drafts. Ask the owner one yes for the batch, then apply. Record each run id (undo). Add one line to `<writes-log>` for each write of the run, the mail drafts too (`references/writes.md`, section 5).

### 9. Plan file and registers

Write the plan with `references/plan.md`, and obey the rule plugins of this step (`steps: plan`). The plan file is `<workspace>/auto-claw-plan-<first day>.md`. Never write or edit an `action-plan-*.md` file: another planning tool of the owner can own those files.

Read the Inbox, Sent Items and the drafts one more time right before the last write: the owner works during the run. Then update the registers: `memory/follow-ups.md` (the one register of the waiting items, with the message id as key), `memory/key-dates.md` (new deadlines), `memory/decisions.md` (answers of this run).

### 10. Close

1. Write the input file of `snapshot` (`references/learn-loop.md`, section 3), and run `snapshot --collect <collect-file> --input <file>`.
2. Run `done --collect <collect-file>`. If it refuses the collect (exit 1), the cursor stays: write the reason in the plan header, and the next run reads the same changes again.
3. Run `tidy`. Tell the owner each row in `unreadRows`. If `expiredArchives` is not empty, ask the owner before you run `tidy --delete-archives`.
4. Give the owner a short answer: what changed, the day in compact form, and the drafts with their links. Add the write plans that wait for a yes, and the link to the plan file. Ask each decision that is still open as a choice question, never as a line only.

## Two phases

A morning run can start with no owner, from a scheduled run. Then it has two phases. Phase 1 asks nothing. Phase 2 starts when the owner opens it. When the harness has no scheduled runs, do one interactive run with the owner.

**Phase 1** ("run auto-claw phase 1"):

1. Do steps 1 to 6. The first start is always with the owner: when `check` gives `setUp: false`, `storeSetUp: false` or a `missingMemory` list, stop after step 1, and write the reason in `<pending-file>`.
2. Do step 7 with no question: write each open question to `<run>/questions.md`. For each question: its context (`references/decisions.md`, section 3), 2 to 4 options with their risks, and the recommended option first with its reason.
3. Do step 8 for the items that wait for no decision: the mail drafts and the Teams texts. Write the write plans, but do not apply them: the batch needs the owner's yes.
4. Write the plan (step 9). It shows the open questions in "Decisions for you".
5. Run `snapshot` (step 10), then run `done --collect <collect-file>`.
6. Write `<pending-file>`: the run folder, the end time of phase 1, the count of questions, and the write plans that wait.

**Phase 2** ("continue auto-claw", or the owner opens the session of phase 1):

1. Read `<pending-file>` to find the run folder of phase 1. If the file does not exist, no phase 1 is open: do a full run.
2. If phase 1 ended more than 4 hours ago, do step 2 (collect) and step 3 (change gate) again before the questions. This makes a new run folder. Give the triage only the new changes, and add them to the same plan. Remove each question that a new message answered.
3. Ask the clean-up of the files over their limit first. Then ask the owner the questions of `questions.md`, the most urgent first. Record each answer (step 7).
4. Do step 8 for the items that waited: the last drafts, then the write batch with one yes.
5. Do steps 9 and 10. Run `done` only if phase 2 ran a new collect. Delete `<pending-file>` at the end.

## Modes

- **Full run** (first run of the day or "make the plan"): all steps in one session. Ask each question as soon as it is ready.
- **Morning run** (a scheduled run, then the owner): the two phases above.
- **Refresh** ("update the plan", same day): a delta run. Same plan file, the changed sections only. Check each open draft: still valid / update / overtaken (marked "OLD DRAFT – DELETE").
- **One mail** ("answer this mail"): no collect and no plan. Research, decision, one drafter, snapshot.
- **A helper agent stops early** (the computer sleeps, an error of the model service): read the files it wrote in `<run>` and compare the Drafts folder with its task list. Give only the missing items to a new helper agent. Do not start the same brief again on the same drafts.
- **The owner says a mail is sent**: check Sent Items, then the three actions of `references/plan.md` ("After a send").

## References

| File | Read it when |
|:---|:---|
| `references/plan.md` | You decide what is an action, and you write the plan and the clean-up. |
| `references/drafts.md` | You write or brief a mail draft, a Teams text or a document. |
| `references/decisions.md` | An item needs a choice of the owner, or the run has open questions. |
| `references/learn-loop.md` | Step 4, and each time the owner corrects an output. |
| `references/memory.md` | Step 1, and each time you write a memory file. |
| `references/writes.md` | Any write other than a mail draft. |
| `references/store-setup.md` | `check` gives `storeSetUp: false`. |
| `references/plugins.md` | The owner adds or changes a plugin, or `check` lists an invalid plugin. |
| `agents/*.md` | You start a helper agent: give it the path of its brief. Without helper agents, do the brief yourself. |
