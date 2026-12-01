# Writes other than mail drafts

Mail drafts go through `ask-marcel-office-write` (unsent). All other writes go through the write port: `write plan`, `write apply`, `write undo` (planned). Until the port exists, use the commands of `ask-marcel-office-write` in section 6. Each command has the same three steps.

## 1. The three steps

1. **Plan (read-only).** Run the command with `--dry-run`. It reads the current state and shows each change. Save its JSON answer as the plan file in `<run>/writes/`.
2. **One yes for each batch.** Put the write plans of the run (moves, tasks, calendar drafts, attachments) in one batch. Show it to the owner as one short table for each kind, with the plan file links, and ask one yes for the batch. The owner can take out single lines. Make sure that each change is correct.
3. **Apply.** Run the same command with no `--dry-run`. Write down the `runId` of its answer, in the plan file of the day and in the clean-up file.

If a change is wrong: `undo <runId>` (a dry run), then `undo <runId> --apply`.

## 2. What the run can write

| Write | Through | Rules |
|:---|:---|:---|
| Mail move | `move-mail-message`, `move-mail-thread` | In the batch. One plan for each target folder. Never to Deleted Items, Junk or Outbox. Before the plan, list the Inbox and Sent Items again: a newer mail of a thread stays where it is, with a proposed folder in the answer. A moved message gets a new id. |
| Mark unread | `mark-mail-message` | Only on the owner's ask. |
| To Do task | `apply-todo-ops` or the single To Do commands | Add, new date, close (with evidence), move. Never a delete. A merge in the owner's own lists closes the duplicate. Each task has a date. |
| Planner task | the Planner commands | Add, new date, close. **No merge and no close of a duplicate in a shared plan**: other people see it. Give it a new date. Assigning another person can send a notice: get the owner's yes for each assignee. |
| Calendar draft | the calendar draft commands | The prep block before each meeting and the actions block after it, in the batch. A draft event with NO attendees and the subject prefix `[DRAFT] `. The planned attendees go into the body as text. The owner sends the invite. Update only the drafts that these commands made. Do not delete a calendar draft: mark it "OLD DRAFT – DELETE" in the plan for the owner. |
| Attachment on a draft | `add-mail-draft-attachment` | Only on an unsent draft, only files that the owner named or confirmed. |

## 3. What the run never does

- Send or forward a mail. No command can do it.
- Delete anything: a mail draft, a task, a step, a bucket, a calendar draft or an attachment. Never use a `delete-*` or `remove-*` command, or the `delete` op of `apply-todo-ops`, also with the owner's yes for the batch. Only the owner deletes items.
- Post in Teams.
- Send an invitation, or add attendees to an event.
- Call Microsoft Graph directly, or read the token cache.
- Use the retired guarded scripts, or edit the deny rules of the settings. If a command needs a change, tell the owner.

## 4. Files

- Write the input files (ops JSON, id files) in `<run>/writes/`, with a file tool (on Windows PowerShell 5.1, `Set-Content` damages non-ASCII text).
- The clean-up JSON files of the plan (`plan.md`, section 4) are the source of the write plans: build one ids file for each target folder from `-moves.json`, and one ops file from `-tasks.json`.
- Record each run id in the plan. The learn loop compares the plan with the state at the next run.

## 5. Write log

`changes` drops each change that `<workspace>/.auto-claw/writes.jsonl` names, so that the learn loop does not learn from the writes of this package. Add one line to this file for each write of the run: a mail draft created or updated, a mail moved, a task added or changed, a calendar draft. The main run adds the lines right after each write: from the reports of the drafters (the draft ids) and from the answer of each apply step (the ids and the run id).

Line format: one JSON object, for example `{"at":"2026-11-30T09:15:00Z","kind":"mail-moved","key":"<id@example.com>","folder":"Archive"}`. `at` is the time of the write in UTC (a line with no `at` is skipped). `kind` says what the run did (`draft-created`, `mail-moved`, `task-added`). `key` is the `internet_message_id` of a mail or a draft. `path` is the path of a store note (for example a To Do task) from the store folder, with `/`. Only a line with `at` after the cursor counts.

## 6. The commands of `ask-marcel-office-write`

Only the main run uses these commands, at step 8 of the run. A helper agent never uses them. Start `ask-marcel-office-write` with its `command` array from `paths` (`INSTRUCTIONS.md`, "Paths and commands"). Run each command with an argument array and `--output json`, never as one shell string. `ask-marcel-office-write docs <command>` gives the options of a command. A command that the tool configuration turns off fails: tell the owner, and do not change the configuration.

- Mail move: `move-mail-message --ids-file <file> --to <folder>`, or `move-mail-thread --conversation-id <conversationId> --from <folder> --to <folder>`.
- Mark unread: `mark-mail-message --ids-file <file> --read false`.
- To Do: `apply-todo-ops --file <ops.json>` for a batch (ops `add`, `update` and `move`, never `delete`), or `create-todo-task`, `update-todo-task`, `complete-todo-task` and `move-todo-task`. The ops format: `ask-marcel-office-write docs apply-todo-ops`.
- Planner: `create-planner-task`, `update-planner-task` (a new date with `--due`, a close with `--status completed`) and `update-planner-task-details`. An assignment to another person needs `--notify-others true`.
- Calendar drafts (no attendees): `create-calendar-draft` and `update-calendar-draft`. The planned attendees go in `--planned-attendees`.
- Attachments on an unsent draft: `add-mail-draft-attachment --message-id <draftId> --file <file>`, one call for each file.
- Undo: `undo <runId>` shows the undo, then `undo <runId> --apply` does it.
- Never: a command whose name starts with `delete-` or `remove-`, and the `delete` op of `apply-todo-ops` (section 3).
