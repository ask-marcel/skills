# Lessons

Append-only journal of the team. Entries: `[mistake]`, `[decision]`, `[gotcha]`.

- [gotcha] 2026-11-17: Stryker with the command runner and `incremental: true` keeps old survivors for files whose tests changed. Run `bunx stryker run --force` to get the true score of a file.
- [gotcha] 2026-11-17: Bun `toEqual` ignores `undefined` items in an array, so a mutant that adds such an item survives. Change the shape of the code (one pass for each state) so that the mutant cannot hide.
- [gotcha] 2026-11-17: `bunx prettier --write` does not use the project options (they are in `eslint.config.js`) and wraps the lines of existing tests. Use `bunx eslint --fix <file>`.
- [gotcha] 2026-11-17: On Windows, `Bun.spawn(['decant', ...])` finds a fake `decant.cmd` that is first on the PATH. A real run with a fake must write a marker file to prove which program ran.
- [gotcha] 2026-12-01: An exe of `bun build --compile` has no source files on disk (`import.meta.dir` is `B:\~BUN\root`). A tool that starts `process.execPath <script>` or reads a file next to its module breaks in the exe; check each tool for both before you bundle it, and run the exe with a PATH that has only the Windows folders.
