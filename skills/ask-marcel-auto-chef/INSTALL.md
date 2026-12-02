# Install the skill ask-marcel-auto-chef

For the agent that installs or updates this skill. Its program is one Windows x64 exe, `auto-chef.exe`.

- Case A: the user gave the zip `ask-marcel-auto-chef-<version>-win-x64.zip`, or its path. The skill has `bin/`.
- Case B: `npx skills add` copied the skill text from git, with no `bin/`.

## Case A: copy the zip

Do not start a program of the zip, download a file or change a setting.

1. Before any copy, ask the user one choice question: "Where do you want to install this skill?". Show the full path in each option:
   - "For all my projects (Recommended)": the user skills folder of your agent (table, `~` is `%USERPROFILE%`).
   - "Only for this project": the same folder in the current project folder, for example `<project>\.claude\skills\`.
   - Other: a folder that the user names.

   Never choose the place yourself, also when the user said "locally". If your agent is not in the table, ask the user.

   | Agent | User skills folder |
   |:---|:---|
   | Claude Code | `~\.claude\skills\` |
   | Codex, OpenCode, Goose, Amp | `~\.agents\skills\` |
   | GitHub Copilot | `~\.copilot\skills\` or `~\.agents\skills\` |
   | Gemini CLI | `~\.gemini\skills\` or `~\.agents\skills\` |
   | Cursor, Windsurf | not verified |

2. "Only for this project" in a git repository: tell the user that `bin\` holds a program of about 130 MB. Propose to add the `bin\` folder of the skill to `.gitignore`, and change it only after a yes.
3. If the skill is in a different skills folder, tell the user where. Ask if the new install replaces it or is a second copy. Delete the other copy only after a yes.
4. If the user gives the SHA-256 of the release, compare it with `certutil -hashfile "<zip>" SHA256`. Stop if it differs.
5. If `<skills folder>\ask-marcel-auto-chef\` exists, tell the user the old and the new version (`VERSION.json`). After a yes, remove the old folder: it holds no user data.
6. Extract: `tar -xf "<zip>" -C "<skills folder>"`.
7. Check that `SKILL.md`, `INSTRUCTIONS.md`, `VERSION.json`, `bin\auto-chef.exe` and `bin\node_modules\` exist. If one is missing, stop and tell the user.

## Case B: get the program

The skill text is where the user chose in `npx skills` (`-g`, or the project). Tell the user that the program is missing, and ask for a yes. Then run `get-tools.ps1` of the skill folder, first with `-DryRun`, then without it:

```
powershell -NoProfile -ExecutionPolicy Bypass -File "<skill folder>\get-tools.ps1" -DryRun
```

The script checks the SHA-256, the version and the signature, then puts the program in `%LOCALAPPDATA%\ask-marcel\auto-chef\<version>\`. If it stops, tell the user its last line.

## Both cases

The exe of a public release is signed: `Get-AuthenticodeSignature "<exe>"` in PowerShell must give the status `Valid`.

Then tell the user the version and the folder of the installed skill. Tell the user to start a new session of the agent, and to say "first auto-chef run" in the work folder.
