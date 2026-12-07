# Store set-up

The first start copies the last 3 days of the small sources to the store. Each later `collect` adds the new items, and `decant` deletes nothing, so the store grows by itself. Older items come from the live search and `decant get` (`agents/researcher.md`). Only one sync runs at a time. Never start `store-setup` or a second `decant` while `check` gives `storeSync.running: true`.

Give one of `--days` and `--since` only: `store-setup` refuses two in one command.

## 1. The first sync: 3 days, no question

Do it when `check` gives `storeSetUp: false`: the store has no source, so `collect` cannot update it. It is always with the owner, at the first start, never in phase 1.

1. Check the sign-in (`INSTRUCTIONS.md`, step 1, "Sign-in"). `decant` never opens a browser: with no sign-in, `store-setup` stops (`not_authenticated`).
2. Ask no question about the sync. Run this command as a background command: `<auto-chef> store-setup --workspace <workspace> --days 3 --mailbox --calendar --todo-lists all --people --chats all`
3. When the sync starts, the first line of the answer to the owner says three things in plain words. The run now waits for the first sync (the first copy of the last 3 days of your mail, calendar, tasks and chats to this computer). The owner has nothing to do, and can do other work. The run continues by itself when the sync ends: `check`, then the first plan. The summary of the set-up comes after this line. Do not give "decant" or "background" alone as the status: say that the run waits. The time limit is 4 hours.
4. While the sync runs, start each answer with one status line: the run still waits for the first sync, since <time>. When the owner asks for the progress, give three facts only. Give the time since the start and the last line of the sync output. Give the count of files in each source folder of the store. Never guess the time that stays.
5. If `ok` is false, show the owner `lastLine`, and stop the set-up. When the sync ends, say so in the first line of the answer. Then run `check` again and continue the run. The first run after the set-up is the baseline (`INSTRUCTIONS.md`, step 3).

## 2. More sources, at the end of the first run

1. First tell the owner in plain words what the run did and why: "To start fast, I copied only the last 3 days of your mail, calendar, tasks, people and chats to this computer. Each run adds the new items, so this copy grows by itself. When a draft needs an older mail or document, I search it live." Do not use "sync", "store" or "background" alone in this message: say what happens.
2. Then ask one choice question with more than one answer permitted. No choice is also a valid answer. Ask: "Do you also want a local copy of these sources?" Give no "(Recommended)" option.

   | Option | Its line | Flags |
   |:---|:---|:---|
   | "Team spaces" | The Teams channels and the group inboxes | `--teams all --groups all` |
   | "Files" | OneDrive and the SharePoint sites | `--onedrive --sites all` |
   | "Notes" | The OneNote notebooks | `--notebooks all` |
   | "Plans" | The Planner plans | `--plans all` |

   With no choice tool, write the four lines as a numbered list. The owner gives the numbers, or "none".
3. On one or more choices, run `<auto-chef> store-setup --workspace <workspace> --since <the first day of the store> <the flags of the chosen options> --background`. The store has one first day for all its sources. The command returns at once with `background`, `pid`, `startedAt`, `sources` and `marker`. Tell the owner in one line: the copy of these sources runs by itself, and the owner can close the session.
4. With no choice, start nothing.

The run does not offer more history. If the owner asks for it ("go back 30 days"), run `store-setup --workspace <workspace> --days <n>` with the flags of each source of the store, and `--background`.

## 3. A run while a sync runs

`check` gives `storeSync`: `null` when no sync was recorded, else `status` (`running`, `done` or `failed`), `running`, `background`, `startedAt`, `sources`, `endedAt`, `exitCode` and `lastLine`.

| `status` | What the run does |
|:---|:---|
| `running` | `collect` starts no second sync. It gives `storeBusy: true` and `ok: false`, the `decant` source has `status: "busy"`, and the exit code is 3: the run goes on. Make the plan from the store as it is. Write in the plan header that the copy of the added sources still runs, since `startedAt`. Run `done` as usual: it gives `moved: false` with a `reason`, and the cursor stays. |
| `done` | Continue as usual. `changes` gives `extensionBaseline`: the count of the items that the sync added, left out of news one time. |
| `failed` | The sync failed, or its process stopped with no result. Tell the owner `lastLine`. Ask the owner if the run starts the sync again, with the same command. |

While a sync runs, `store-setup` refuses a second sync with exit code 1: "a store sync runs since <time> (process <pid>): wait for its end (check gives storeSync), then run store-setup again".

## 4. The first plan: the open threads of the last 14 days

At the first run only (the baseline run), the store holds 3 days. Also list live the Inbox and each folder with a work role (`memory.md`, "Folder roles"), for the last 14 days, headers only:

`list-mail-folder-messages --mail-folder-id <folder> --filter "receivedDateTime ge <date>T00:00:00Z" --select id,subject,from,receivedDateTime,conversationId,bodyPreview --orderby "receivedDateTime desc" --top 200`

Use `next-page` when the result has more. Give a thread to the triage when its newest message asks the owner something. Skip it when Sent Items has a mail of the owner with the same `conversationId`. Read such a thread with `decant get`.
