# Store set-up

The store gets its data in two syncs: 3 days at the first start, then 14 days at the end of the first run. Only one sync runs at a time. Never start `store-setup` or a second `decant` while `check` gives `storeSync.running: true`.

Give one of `--days` and `--since` only: `store-setup` refuses two in one command.

## 1. The first sync: 3 days, no question

Do it when `check` gives `storeSetUp: false`: the store has no source, so `collect` cannot update it. It is always with the owner, at the first start, never in phase 1.

1. Check the sign-in (`INSTRUCTIONS.md`, step 1, "Sign-in"). `decant` never opens a browser: with no sign-in, `store-setup` stops (`not_authenticated`).
2. Ask no question about the sync. Run this command as a background command: `<auto-claw> store-setup --workspace <workspace> --days 3 --mailbox --calendar --todo-lists all --people --chats all`
3. When the sync starts, the first line of the answer to the owner says three things in plain words. The run now waits for the first sync (the first copy of the last 3 days of your mail, calendar, tasks and chats to this computer). The owner has nothing to do, and can do other work. The run continues by itself when the sync ends: `check`, then the first plan. The summary of the set-up comes after this line. Do not give "decant" or "background" alone as the status: say that the run waits. The time limit is 4 hours.
4. While the sync runs, start each answer with one status line: the run still waits for the first sync, since <time>. When the owner asks for the progress, give three facts only. Give the time since the start and the last line of the sync output. Give the count of files in each source folder of the store. Never guess the time that stays.
5. If `ok` is false, show the owner `lastLine`, and stop the set-up. When the sync ends, say so in the first line of the answer. Then run `check` again and continue the run. The first run after the set-up is the baseline (`INSTRUCTIONS.md`, step 3).

## 2. The 14-day sync, at the end of the first run

1. In the close step of the first run, ask one choice question about the sources only, "Which sources for the copy of 14 days?":
   - "Small (Recommended)": the mailbox, the calendar, the To Do lists, the people and the Teams chats.
   - "Large": the same, plus the Teams channels, OneDrive, the SharePoint sites, the OneNote notebooks, the group inboxes and the Planner plans.
2. Start the sync:
   - Small: `<auto-claw> store-setup --workspace <workspace> --days 14 --mailbox --calendar --todo-lists all --people --chats all --background`
   - Large: `<auto-claw> store-setup --workspace <workspace> --days 14 --mailbox --calendar --todo-lists all --people --chats all --teams all --onedrive --sites all --notebooks all --groups all --plans all --background`

   The command returns at once with `background`, `pid`, `startedAt`, `sources` and `marker`. Always give the small sources again. When the owner asks for a different window in words, use `--days <n>` in this command.
3. Tell the owner in one line: the copy of 14 days runs by itself, and the owner can close the session.

## 3. A run while the 14-day sync runs

`check` gives `storeSync`: `null` when no sync was recorded, else `status` (`running`, `done` or `failed`), `running`, `background`, `startedAt`, `sources`, `endedAt`, `exitCode` and `lastLine`.

| `status` | What the run does |
|:---|:---|
| `running` | `collect` starts no second sync. It gives `storeBusy: true` and `ok: false`, the `decant` source has `status: "busy"`, and the exit code is 3: the run goes on. Make the plan from the store as it is. Write in the plan header that the copy of 14 days still runs, since `startedAt`. Run `done` as usual: it gives `moved: false` with a `reason`, and the cursor stays. |
| `done` | Continue as usual. `changes` gives `extensionBaseline`: the count of the items that the sync added, left out of news one time. |
| `failed` | The sync failed, or its process stopped with no result. Tell the owner `lastLine`. Ask the owner if the run starts the sync again, with the command of section 2. |

While a sync runs, `store-setup` refuses a second sync with exit code 1: "a store sync runs since <time> (process <pid>): wait for its end (check gives storeSync), then run store-setup again".

## 4. More sources later

When the owner asks for the large sources after a small sync, run `<auto-claw> store-setup --workspace <workspace> --since <the first day of the store> --teams all --onedrive --sites all --notebooks all --groups all --plans all`. The store has one first day for all its sources.
