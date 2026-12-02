# Store set-up

Do it when `check` gives `storeSetUp: false`: the store has no source, so `collect` cannot update it. It is always with the owner, at the first start, never in phase 1.

1. Ask the owner one choice question: "Which first sync?". The options:
   - "Small: 14 days (Recommended)": the mailbox, the calendar, the To Do lists, the people and the Teams chats, from 14 days ago. A small store makes the first sync and the first run fast.
   - "Small: 30 days": the same sources, from 30 days ago.
   - "Large: 14 days": the same sources, plus the Teams channels, OneDrive, the SharePoint sites, the OneNote notebooks, the group inboxes and the Planner plans.
2. Check the sign-in (`INSTRUCTIONS.md`, step 1, "Sign-in"). `decant` never opens a browser: with no sign-in, `store-setup` stops (`not_authenticated`).
3. Run `store-setup` as a background command:
   - Small, 14 days: `<auto-claw> store-setup --workspace <workspace> --days 14 --mailbox --calendar --todo-lists all --people --chats all`
   - Small, 30 days: the same command with `--days 30`.
   - Large: `<auto-claw> store-setup --workspace <workspace> --days 14 --mailbox --calendar --todo-lists all --people --chats all --teams all --onedrive --sites all --notebooks all --groups all --plans all`

   Give one of `--days` and `--since` only: `store-setup` refuses two in one command.
4. Tell the owner that the first sync is long (time limit 4 hours), and that the owner can do other work during the sync. If `ok` is false, show the owner `lastLine`, and stop the set-up.
5. When the sync ends, run `check` again and continue the run. The first run after the set-up is the baseline (`INSTRUCTIONS.md`, step 3).
6. After the first good run on a small store, ask the owner if the store will add the other sources. Add them with `<auto-claw> store-setup --workspace <workspace> --since <the first day of the store> --teams all --onedrive --sites all --notebooks all --groups all --plans all`. The store has one first day for all its sources.
