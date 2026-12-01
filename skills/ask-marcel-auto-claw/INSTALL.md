# Install the skill ask-marcel-auto-claw

For the agent that installs or updates this skill. Its program is one Windows x64 exe, `auto-claw.exe`, which holds its tools.

The skill comes in one of two ways:

- Case A: the user gave the zip `ask-marcel-auto-claw-<version>-win-x64.zip`, or its path. The skill has `bin/`.
- Case B: `npx skills add` copied the skill folder from git. The skill has no `bin/`.

## Case A: copy the zip

Do not start a program of the zip, download a file or change a setting.

1. Find your user skills folder (`~` is `%USERPROFILE%`). If your agent is not in the table, or you are not sure, ask the user. Do not guess.

   | Agent | User skills folder |
   |:---|:---|
   | Claude Code | `~\.claude\skills\` |
   | Codex | `~\.agents\skills\` |
   | GitHub Copilot | `~\.copilot\skills\` or `~\.agents\skills\` |
   | Gemini CLI | `~\.gemini\skills\` or `~\.agents\skills\` |
   | OpenCode, Goose, Amp | `~\.agents\skills\` |
   | Cursor, Windsurf | not verified |

2. If the user gives the SHA-256 checksum of the release, compare it with `certutil -hashfile "<zip>" SHA256`. Stop if the values differ.
3. If `<skills folder>\ask-marcel-auto-claw\` exists, this is an update. Tell the user the old and the new version (`VERSION.json`), and ask for a yes. Then remove the old folder: it holds no user data.
4. Extract: `tar -xf "<zip>" -C "<skills folder>"`. The result must be `<skills folder>\ask-marcel-auto-claw\SKILL.md`.
5. Check that `SKILL.md`, `INSTRUCTIONS.md`, `VERSION.json`, `bin\auto-claw.exe` and `bin\node_modules\` exist. If one is missing, stop and tell the user.

## Case B: get the program

The skill folder has the text, but not the program. Tell the user, and ask for a yes. Then run `get-tools.ps1` of the skill folder, first with `-DryRun`, then without it:

```
powershell -NoProfile -ExecutionPolicy Bypass -File "<skill folder>\get-tools.ps1" -DryRun
```

The script:

- downloads the zip of the skill version and its `.sha256` file from the GitHub release,
- stops if the SHA-256, the version or the signature of the exe is not correct,
- puts `bin\` and `VERSION.json` in `%LOCALAPPDATA%\ask-marcel\auto-claw\<version>\`.

If it stops, tell the user its last line. An update with `npx skills` keeps that folder. A new version needs the script again.

## Both cases

Find the auto-claw program in this order:

1. `<skill folder>\bin\auto-claw.exe`
2. `%LOCALAPPDATA%\ask-marcel\auto-claw\<version>\bin\auto-claw.exe`, with the version of the skill
3. `auto-claw.exe` on the PATH

Optional, with the user's yes (it starts a program): `auto-claw.exe --version` must print the version of the skill.

The exe of a public release is signed. Check the signature in the file properties ("Digital Signatures"), or with `Get-AuthenticodeSignature "<exe>"` in PowerShell: the status must be `Valid`.

Then tell the user:

- The version and the folder of the installed skill.
- Start a new session of the agent, so that it finds the skill.
- In the folder that will hold the work files, say "first auto-claw run". The first run asks for the Microsoft 365 sign-in and for the role of each mail folder.
