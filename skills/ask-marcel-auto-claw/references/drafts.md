# Drafts: rules, layout and the mail style method

A script will check the rules marked **(code, planned)**. Until then, the drafter checks them after each write.

## 1. The mail style method

The voice of the owner is personal. It lives in `memory/mail-style.md` (10 KB at most, with examples). This file gives only the method.

1. Read `memory/mail-style.md` before the first draft of a run. Apply each pattern.
2. Read `memory/profile.md` for the language and the settings (for example the tense of future actions), and `memory/feedback.md` for the person and customer rules.
3. When a pattern and a rule of this file do not agree, the pattern wins: it comes from the owner's own edits.
4. The learn loop (`learn-loop.md`) adds and merges the patterns. A drafter never edits `mail-style.md`.

## 2. Layout of a mail draft

A draft has three parts, in this order:

1. **The context box (code, planned: present on each draft).** The owner deletes it before the send.
2. **The mail text** in the owner's voice.
3. **The signature**: the HTML of `ask-marcel-office-read get-mail-signature`, pasted as it is. Never type the signature again. After each write, read the body back and check that the signature is there one time.

### Context box

- HTML: `<div style="border:2px solid #C00000; background:#FFF4E5; padding:8px; font-family:Aptos,Calibri,sans-serif; font-size:10pt">`.
- Title in bold red: `CONTEXT FOR <OWNER> – DELETE THIS BOX BEFORE SENDING` (the owner's first name in capitals, from `memory/profile.md`).
- Sections, in this order:
  - **Situation**: the history of the thread, 3 to 8 bullets, with dates and the time zone.
  - **People**: role and company of each person who matters, one line each.
  - **Related facts**: decisions, other threads, tickets, deadlines, the files to attach. Mark each fact that is not certain.
  - **What they ask from you / open points**: the exact ask, and what the owner must check before the send. A position in the text comes from the owner: "Your decision (<date>): ...".
  - **Draft status**: "New draft, <date>" or "Draft updated <date>: <what changed>" or "Draft kept: only context added".
  - **Sources**: mail subjects with dates, files, chats, plugin outputs.
- Write the box in the plan language of `memory/profile.md`.

### HTML (code, planned: layout check)

- Paragraphs `<p style="margin:0cm">...</p>`, with `<div><br></div>` as the blank line.
- Lists are real `<ul><li>` items. Never "- " or "**" as plain text.
- Links have a short name. Never a raw URL.
- "Thanks" (or the sign-off of `mail-style.md`) and the signature are separate from the last paragraph.
- A reply has the divider `<hr align="center" size="2" style="margin-right:0cm; margin-left:0cm; width:98%">` before the quoted mail.
- `update-mail-draft` with HTML needs `--body-content-type HTML`, else the owner sees the tags.
- When a draft fails the layout check, rebuild only the layout: the same words, figures and recipients. Do this also for drafts that another session made.

## 3. Hard rules for each draft

- **No bracket placeholder (code, planned).** Never "[to confirm]", "[date]", "[attach ...]" in the mail text. When a fact is missing, ask the owner before the draft (a decision or a question), or leave the point out and put it in the box. After each write, scan the text outside the box for `[`.
- **No position that the owner did not give.** A decision goes to `decisions.md` first. Never "Proposed position – check".
- **Promise only what exists.** No document, date, figure or attachment that you did not confirm.
- **Do not contradict a decision** that the owner took (`memory/decisions.md`, the owner's sent mails).
- **No internal tracking talk in the text**: no task list, plan, local file, memory file or side mail. The box carries that.
- **No secret in writing.** Never copy a password, a token or a connection string into a draft, a box, a Teams text or a file. This includes a password that a person posted in a chat. Write "the password in the mail of <date>". A secret point goes in the box as a proposal for a word in person.
- **No public correction of one person in a group mail.** A correction to one person is a short direct mail, a word in person, or nothing.
- **No meeting slot in a draft when the owner is not the organizer.** The owner of the topic sets the meeting ("@Name can you set up a meeting?"). When the owner is the organizer, give one concrete slot checked with `get-schedule` for each attendee, in their working hours and time zones, and propose the prep and actions blocks as calendar drafts.
- **Dates:** only the dates that the thread has or that the owner gave. Write the date, never "today" or "yesterday" for a past day. A date that you propose goes in the box.
- **No people prices** (salary, rate, fee) unless the thread has them.
- **Attachments:** attach a file to an unsent draft with `add-mail-draft-attachment`, in a write plan (`writes.md`), or write "ATTACH IN OUTLOOK: <path>" in the box and in the report.

## 4. Mechanics

- **Check before an update.** List the Drafts folder and check that the id is still there. When it is gone, look in Deleted Items (by subject, `isDraft`) and in Sent Items (by subject). Record "deleted by the owner" or "sent". Never create it again.
- **Read the current body before an update.** When the owner changed the draft (the box is gone, text is cut), keep the owner's version and change only the stale point.
- **Read the thread again** for messages newer than the draft, and Sent Items for a reply of the owner in this thread or a parallel thread. If the owner answered, do not draft.
- **One writer for each draft.** A drafter touches only the drafts and threads of its task list.
- **Message ids change** when a mail moves or a draft is sent. List the thread again before you read or update.
- **Links:** take the `webLink` field of the Drafts listing after the last write. Never build a link from the id.
- **Command-line limit (about 32,000 characters on Windows):** write the HTML to a file with the file tool, never with a shell here-document. Pass it with `--body-file <file>` and `--body-content-type HTML`, in an argument array, never in one shell string.
- **After each write, read the draft back** (`convert-mail-to-markdown --keep-quoted true`): the box title, the greeting, a key phrase, the signature, the quoted "From:" line for a reply, and no `[` in the text.

## 5. Which draft

- **Current draft on the thread:** update it (with the rules of section 4).
- **No draft, and the owner must answer** (a question to the owner, a decision, a review, an approval, an escalation): a reply under the newest message, reply-all by default. If a colleague owns the answer, write a short internal mail to that person and say so in the box.
- **No answer needed** (newsletter, notification, FYI, Cc only, already answered, draft deleted by the owner): no draft. One line in the report with the reason.
- **Not sure, but a short reply helps** (an acknowledgement that a manager expects): a short draft marked "optional" in the box.
- **A major alert of an operations plugin:** a draft only after a drafter verified each fact of the alert in its source, and only when it has a new fact. The plugin file gives the owner of each area.

## 6. Teams texts

The run never posts a Teams text. Write the texts in `<workspace>/teams-texts-<date>.md`: one table (Chat | Ask | Reply), then one block for each chat that the owner can copy. Short, direct, first person, the voice of `mail-style.md`.

When a reply needs a decision, ask it first. No text for a recording notice, a meeting chat with no ask, or a chat that the team owns. At each refresh, read the chats where the owner wrote last and mark each text "✅ posted <time>" or "overtaken".

## 7. Documents

When the owner asks for a document (a deck, a job description, a report, minutes):

- Start from the template or the build script that `memory/profile.md` names for that kind of document.
- Name each fact source in the box of the cover mail. Mark what the owner must check (for example a reporting line).
- The cover mail is a draft. The file goes in a write plan (`add-mail-draft-attachment`, `writes.md`), or "ATTACH IN OUTLOOK: <path>".
- For a document of another person (review, comments), the document reader (`agents/document-reader.md`) reads it first. Compare versions with `diff-drive-item-versions` when the owner changed the document.
