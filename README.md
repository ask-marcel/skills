# ask-marcel skills

Skills for coding agents that work with Microsoft 365. Each skill has its text in `skills/<name>/` and its code in `packages/`.

## Skills

| Skill | Text | Code | What it does |
|:---|:---|:---|:---|
| ask-marcel-auto-claw | [`skills/ask-marcel-auto-claw/`](skills/ask-marcel-auto-claw/) | [`packages/auto-claw/`](packages/auto-claw/) | Makes a daily action plan and unsent reply drafts from Microsoft 365, with a local markdown store |

## Install

There are two ways. Both put the folder `ask-marcel-auto-claw` into the user skills folder of your agent. Your data stays in the workspace folder `.auto-claw/`, outside the skill folder.

| Way | What you do |
|:---|:---|
| The zip | Download `ask-marcel-auto-claw-<version>-win-x64.zip` from the release, drop it into your agent, and ask it to install this skill locally. The agent follows `INSTALL.md` of the zip: it copies the folder, and starts no program. The zip has one exe, `bin/auto-claw.exe`, which also holds decant and the three office tools, so the machine needs nothing else: no Bun, no Node, no npm. |
| `npx skills` | `npx skills add ask-marcel/skills` copies the text of the skill, with no exes. At the first run, the agent asks you, then runs `get-tools.ps1` of the skill: it gets the zip of the same version from the release, checks its SHA-256 and the signature, and puts the exe in `%LOCALAPPDATA%\ask-marcel\auto-claw\<version>`. |

To update, replace the folder `ask-marcel-auto-claw` with the one of the new version.

## Releases

Each release has the tag `<skill>-v<version>`, for example `auto-claw-v0.1.0`, and holds two files:

| File | Content |
|:---|:---|
| `ask-marcel-auto-claw-<version>-win-x64.zip` | The skill for Windows x64: the text, `VERSION.json` and `bin/auto-claw.exe` |
| `ask-marcel-auto-claw-<version>-win-x64.zip.sha256` | The SHA-256 checksum of the zip |

```bash
gh release download auto-claw-v0.1.0 --repo ask-marcel/skills
```

## Verify a release zip

1. Compare the checksum of the zip with the `.sha256` file:

   ```powershell
   Get-FileHash .\ask-marcel-auto-claw-0.1.0-win-x64.zip -Algorithm SHA256
   ```

2. Read `ask-marcel-auto-claw/VERSION.json`: it names the version of the skill, the signer of the exe, and the version and the commit of each tool inside it.
3. Check the signature of the exe, then run it:

   ```powershell
   Get-AuthenticodeSignature .\ask-marcel-auto-claw\bin\auto-claw.exe
   .\ask-marcel-auto-claw\bin\auto-claw.exe --version
   .\ask-marcel-auto-claw\bin\auto-claw.exe paths
   ```

   `paths` must name each tool with `"place": "package"` and the command `["<path of auto-claw.exe>", "tool", "<tool>"]`.

## Build from the source

The code, the tests, the gates and the build of each skill are in its package. For auto-claw: [`packages/auto-claw/README.md`](packages/auto-claw/README.md), section Package. The hooks of the repository are in `.githooks/`:

```bash
git config core.hooksPath .githooks
```

## License

MIT, see [LICENSE](LICENSE).
