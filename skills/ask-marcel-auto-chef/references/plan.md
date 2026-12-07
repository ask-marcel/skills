# The plan: judgment rules and layout

A script with a test will check the rules marked **(code, planned)**. Until the script exists, the run obeys them by hand.

## 1. What is an action of the owner

Give each item one state:

| State | When |
|:---|:---|
| **Action** | A decision, a reply, a deliverable or a promise of the owner that is not done. |
| **Decision** | A choice that commits the owner (`decisions.md`). Ask it. Do not choose. |
| **Waiting** | The owner asked; another person must deliver. Give who, what and a chase date. Its row in `memory/follow-ups.md` is the truth. |
| **Done** | Sent Items has the owner's reply after the ask, or a later message of the owner (chat or mail) says that it is done. A promise is done when a later message of the owner confirms it. |
| **FYI** | The owner's team owns it, or the owner is only in Cc with no ask. |
| **No answer wanted** | The owner deleted the draft for this message (`learn-loop.md`). |

Rules:

- **Before an action row, read the owner's last messages on the topic.** A promise that the owner made in a chat can already be done.
- **A team-owned item is FYI**, unless a person asks the owner to act or escalates to the owner. Never "urgent" for the owner.
- **A draft never counts as sent.** Only Sent Items proves a send.
- **A calendar event with the name of a person as title is a meeting with that person**, not a focus block. It gets a prep row and a follow-up row.
- **A note-to-self is a task or context.** A note that asks for an action ("ask X", "check Y") is a dated task and stays in each new plan until the owner says that it is done. A note or a screenshot that only gives context feeds "Need to know" and the prep rows. Read the notes-to-self (and their images) first at each run: a note with "urgent" or "top priority" goes on top of the plan and gets the first slots of the day.
- **Each meeting gets a prep row before it and a follow-up row after it**, in the timeline. No separate follow-up table. When the calendar has no block for them, propose a prep block and an actions block in a free slot, as calendar drafts in the write batch (`writes.md`). For a past meeting, read the transcript plugin first, when there is one: the follow-up row says what the owner owes (mail to whom, which points). Never write "not recorded" before you read it.
- **No second chase with no new fact.** A chase needs a new figure, a new ticket or a new risk. Without it, the point goes to "Waiting on others".
- **No secret in the plan.** Never copy a password, a token or a connection string from a chat or a mail into the plan. Write "the password in the chat of <date>".
- **A source that the owner does not share stays out.** When the owner says that a transcript will not come, say one time that the source is not readable. Do not add "ask for the transcript" to the plan.
- **Every task and every chase has a date (code, planned).** When no date is fixed, propose one and mark it as a proposal.
- **Every plan row has a visible id (code, planned).** Write it as `#<n>` in the first cell of each action, task, waiting and decision row. An item keeps its id from run to run and from one week file to the next. A new item gets the next free number. Until the open-items command exists, the triage checks that each open id of the last plan is in its list.
- **Every thread in a folder with a work role has a row (code, planned).** The roles are in `memory/folder-rules.md` (`memory.md`, "Folder roles"). Each thread gets a dated action (do on, chase on, read by) or an Archive verdict with evidence.
- **Fill the day:** first the fixed slots of the calendar, then the actions by priority: deadline today, customer escalation, the owner's promises, the rest.

## 2. File and header

- One file for each week, in the workspace root: `<workspace>/auto-chef-plan-<first day>.md`. Never write or edit an `action-plan-*.md` file: another planning tool of the owner can own those files. The "last plan" is the newest `auto-chef-plan-*.md` file. A new week starts a new file. Put one line on top of the old file that points to the new one, and carry over the tables "Your tasks" and "Waiting on others".
- A refresh changes the same file. Keep a copy before a rebuild, and rebuild long sections with a script that writes the whole file. Check the headings after the write.
- **Header (code, planned):**
  - "Made / Updated": the date and the time of each update, the last one in bold.
  - "Sources": each source that the run read (store, live reads, each plugin), and each source that failed or was skipped, with the reason.
  - "Planned command missing": the planned commands that the run did by hand.
  - "No access": `<n> files (<new> new), <u> report lines not read`, also with 0 (`access.md`).
  - "Version": the `version` of `paths`. The next run compares it (`INSTRUCTIONS.md`, step 3).
- Compute the counts (moves by folder, drafts by state) from the JSON files. Do not type them.

## 3. Layout

- **"Need to know (<date>)" on top**: one bullet for each fact that the owner must know today (deadlines, decisions taken, state of big topics, risks, people changes). Bold lead words. Refresh it at each update.
- **"Decisions for you"** under "Need to know": Question | Options | Recommended | Blocks, with "Answered (<date>)" or "WAITING FOR YOUR DECISION".
- **"Learned since last run"**: each new rule and its cause (`learn-loop.md`). The owner can refuse a rule here.
- **Tables when the data has columns, bullets for lists, no paragraphs.** One fact for each bullet.
- **Links at the place of use**, relative Markdown links: the alerts row links the alerts file, the clean-up heading links the clean-up file, a draft row links the draft (`webLink`). No list of files at the start.
- **Draft link (code, planned)** on each plan row and each answer that names a draft. A draft row also has "Check before the send: ..." (open points, files to attach, "optional") and links its context file (`drafts.md`).

Day section:

```
## <Day> <date> (plan made HH:MM)

Done since last plan:
- <one fact>

| Time | Type | Action |
|---|---|---|
| 08:45–09:15 | Follow-up (<meeting>) | open follow-ups of past meetings, early in the day<br>• point |
| 10:30–11:00 | **Prep** <meeting> | what to read, figures to bring, decision to reach, linked drafts |
| 11:00–11:30 | Meeting | <title> (organizer, key attendees) |
| 11:30–11:45 | Follow-up | mail or actions: to whom, what |

FYI (team handles, no action):
- <topic> — <owner>
```

Then, at the end of the file, three dated parts:

- **Folder mails → priority actions**: one table for each folder with a work role (for example "Id | Date | Mail | Action | Where" for own action, "Id | Read by | Mail | Why" for to read). The folder with the waiting-for-others role has no table here: "Waiting on others" shows it.
- **Your tasks — next days** (Id | Date | Task | With / note), sorted by date.
- **Waiting on others** (Id | Chase on | Who | What), sorted by date. It shows `memory/follow-ups.md`, the truth for the waiting items.

Also: "This week — fixed points" (When | Item), and "Calendar drafts" (Date | Time | Block | Meeting | state).

## 4. Clean-up section (each full run)

- **Drafts:** one row for each draft with one state: `✅ SENT hh:mm`, `🗑 DELETED by you`, or the verdict SEND / CHECK (what) / HOLD / OLD DRAFT – DELETE. A deleted row stays for the day.
- **Threads you answered:** for each mail in Sent Items since the last run, the thread and its target folder (waiting-for-others role: who and what, and a row in `follow-ups.md`. Archive role: closed).
- **To Do and Planner:** each open task: close (evidence) / new date / keep / merge. A task with no date gets a proposed date. Give the task id and the list or plan id.
- **Waiting items:** compare the folder with the waiting-for-others role with `memory/follow-ups.md`. Propose a move for each thread that does not agree with the file. The file wins.
- **Mail:** each thread in each folder except the folders with the archive or reference role → its folder now, by the folder roles, with a short reason. **Each Archive proposal has a one-sentence summary** (what it says and how it ended), so that the owner knows the content before the archive. Sent mails too, with "answered? yes / no (since when)".
- **Bounces:** non-delivery reports of the owner's mails go on top of "Need to know" ("send again").
- **Files:** `cleanup-<date>.md` and the JSON files (`-moves.json` with thread id, message ids, target, current folder, summary, and `-tasks.json` with verdict, task id, list id, proposed date, reason). They are the input of the write plans. Until the code builds them (planned), the main run writes them by hand in this format.
- **Control:** do it before the plan is final. Give the count of Inbox threads and the count of moves for each target folder. Give the count of threads that stay, with the reason. "0 moves" with threads in the Inbox needs a reason for each group of threads. "No move rules yet" is not a valid reason (`writes.md`, section 8).

## 5. After a send

When the owner says that a mail is sent, check Sent Items first. Then, at once:

1. Plan: mark the row ✅ with the send time, update "Need to know" and "Done", add the update time to the header.
2. Follow: first a row in `memory/follow-ups.md` with the message id and a chase date. Then, if the owner has a folder with the waiting-for-others role, a move of the thread to it in the write plan.
3. Tasks: one dated task for each promise in the mail ("I will come back with ...") in the task write plan.

## 6. Operations alerts

The operations plugins (ticket dumps, commits, monitoring, cloud inventory, dashboards) give alerts. Each plugin file says what an alert is for its source. With no operations plugin, skip this section.

- Compare the newest output of the plugin with the output that the last plan used.
- Write the alerts to `<workspace>/ops-alerts-<date>.md`: Area | Alert | Severity | Evidence | Owner | Owner's action? (yes / no) | Proposed action. Add a section "Verified facts": each fact that an agent checked in the source before it went into a draft.
- **A team-owned operational item is FYI**, not an action of the owner. Mark "Owner's action? yes" only for: a top-priority task closed but not done, a security task that slips, a risky revert, a bypass of the release gate, an account of a person who left, a cost or an expiry that needs the owner's decision.
- The top alerts go into "Need to know". Each alert with "yes" gets a draft to the owner of the area (`drafts.md`, section 5), after a drafter verified each fact, and only when it has a new fact. Else it goes to "Waiting on others".
- When a verified fact was wrong, put a correction note on top of the alerts file.

## 7. Before the last write

Read the Inbox, Sent Items, the drafts and the plugin outputs one more time. Use the newest data in the plan and in the drafts.
