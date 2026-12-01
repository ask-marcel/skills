import { describe, expect, it } from 'bun:test';
import { parseOptions, USAGE } from './options.ts';

describe('reading the command line', () => {
  it('plugins with a workspace reads the plugin files of that workspace, and with no flag it uses the current folder', () => {
    expect(parseOptions(['plugins', '--workspace', 'C:/work'], 'C:/here')).toEqual({ ok: true, value: { command: 'plugins', pluginsFolder: 'C:/work/.auto-claw/plugins' } });
    expect(parseOptions(['plugins'], 'C:/here')).toEqual({ ok: true, value: { command: 'plugins', pluginsFolder: 'C:/here/.auto-claw/plugins' } });
  });

  it('--version asks for the version of auto-claw, and paths asks where the tools of the package are; the two need no workspace', () => {
    expect(parseOptions(['--version'], 'C:/here')).toEqual({ ok: true, value: { command: 'version' } });
    expect(parseOptions(['paths', '--workspace', 'C:/work'], 'C:/here')).toEqual({ ok: true, value: { command: 'paths' } });
    expect(USAGE).toContain('auto-claw --version');
    expect(USAGE).toContain('auto-claw paths');
  });

  it('an unknown command, or no command, is refused with the usage text', () => {
    expect(parseOptions(['explode'], 'C:/here')).toEqual({ ok: false, error: { message: `unknown command: explode\n\n${USAGE}` } });
    expect(parseOptions([], 'C:/here')).toEqual({ ok: false, error: { message: `no command\n\n${USAGE}` } });
    expect(USAGE).toContain('plugins [--workspace <folder>]');
  });

  it('check with a workspace reads the plugin files and the memory files of that workspace', () => {
    expect(parseOptions(['check', '--workspace', 'C:/work'], 'C:/here')).toEqual({
      ok: true,
      value: { command: 'check', pluginsFolder: 'C:/work/.auto-claw/plugins', memoryFolder: 'C:/work/.auto-claw/memory', store: 'C:/work/.auto-claw/store' },
    });
    expect(USAGE).toContain('check [--workspace <folder>] [--store <folder>]');
  });

  it('collect reads the plugins of the workspace and updates its store, or the store that the command line names', () => {
    expect(parseOptions(['collect', '--workspace', 'C:/work'], 'C:/here')).toEqual({
      ok: true,
      value: { command: 'collect', pluginsFolder: 'C:/work/.auto-claw/plugins', workspace: 'C:/work', store: 'C:/work/.auto-claw/store' },
    });
    expect(parseOptions(['collect', '--store', 'D:/kb'], 'C:/here')).toEqual({
      ok: true,
      value: { command: 'collect', pluginsFolder: 'C:/here/.auto-claw/plugins', workspace: 'C:/here', store: 'D:/kb' },
    });
    expect(USAGE).toContain('collect [--workspace <folder>] [--store <folder>]');
  });

  it('changes reads the collect file, the state of the workspace and its store, or the store that the command line names', () => {
    expect(parseOptions(['changes', '--collect', 'C:/work/collect.json', '--workspace', 'C:/work'], 'C:/here')).toEqual({
      ok: true,
      value: {
        command: 'changes',
        home: 'C:/work/.auto-claw',
        store: 'C:/work/.auto-claw/store',
        collectFile: 'C:/work/collect.json',
        pluginsFolder: 'C:/work/.auto-claw/plugins',
        workspace: 'C:/work',
      },
    });
    expect(parseOptions(['changes', '--collect', 'c.json', '--store', 'D:/kb'], 'C:/here')).toEqual({
      ok: true,
      value: { command: 'changes', home: 'C:/here/.auto-claw', store: 'D:/kb', collectFile: 'c.json', pluginsFolder: 'C:/here/.auto-claw/plugins', workspace: 'C:/here' },
    });
    expect(parseOptions(['changes'], 'C:/here')).toEqual({ ok: false, error: { message: `changes needs --collect <file>, the JSON that collect printed\n\n${USAGE}` } });
    expect(USAGE).toContain('changes --collect <file> [--workspace <folder>] [--store <folder>]');
  });

  it('done reads the collect file that the command line names, and with no collect file it is refused with the usage text', () => {
    expect(parseOptions(['done', '--collect', 'C:/work/collect.json', '--workspace', 'C:/work'], 'C:/here')).toEqual({
      ok: true,
      value: { command: 'done', home: 'C:/work/.auto-claw', store: 'C:/work/.auto-claw/store', collectFile: 'C:/work/collect.json' },
    });
    expect(parseOptions(['done'], 'C:/here')).toEqual({ ok: false, error: { message: `done needs --collect <file>, the JSON that collect printed\n\n${USAGE}` } });
    expect(USAGE).toContain('done --collect <file> [--workspace <folder>] [--store <folder>]');
  });

  it('tidy cleans the workspace, and it deletes the old archive months only with the delete-archives flag', () => {
    expect(parseOptions(['tidy', '--workspace', 'C:/work'], 'C:/here')).toEqual({
      ok: true,
      value: { command: 'tidy', pluginsFolder: 'C:/work/.auto-claw/plugins', home: 'C:/work/.auto-claw', deleteArchives: false },
    });
    expect(parseOptions(['tidy', '--delete-archives'], 'C:/here')).toEqual({
      ok: true,
      value: { command: 'tidy', pluginsFolder: 'C:/here/.auto-claw/plugins', home: 'C:/here/.auto-claw', deleteArchives: true },
    });
    expect(USAGE).toContain('tidy [--workspace <folder>] [--delete-archives]');
  });

  it('snapshot reads the collect file and the input file of the skill, and it is refused without one of them', () => {
    expect(parseOptions(['snapshot', '--collect', 'c.json', '--input', 'in.json', '--workspace', 'C:/work'], 'C:/here')).toEqual({
      ok: true,
      value: { command: 'snapshot', home: 'C:/work/.auto-claw', collectFile: 'c.json', inputFile: 'in.json' },
    });
    expect(parseOptions(['snapshot', '--collect', 'c.json'], 'C:/here')).toEqual({
      ok: false,
      error: { message: `snapshot needs --input <file>, the JSON of what the run proposed\n\n${USAGE}` },
    });
    expect(parseOptions(['snapshot', '--input', 'in.json'], 'C:/here')).toEqual({
      ok: false,
      error: { message: `snapshot needs --collect <file>, the JSON that collect printed\n\n${USAGE}` },
    });
    expect(USAGE).toContain('snapshot --collect <file> --input <file> [--workspace <folder>]');
  });

  it('diff reads the collect file, the workspace and the store', () => {
    expect(parseOptions(['diff', '--collect', 'c.json', '--store', 'D:/kb'], 'C:/here')).toEqual({
      ok: true,
      value: { command: 'diff', home: 'C:/here/.auto-claw', store: 'D:/kb', collectFile: 'c.json' },
    });
    expect(parseOptions(['diff'], 'C:/here')).toEqual({ ok: false, error: { message: `diff needs --collect <file>, the JSON that collect printed\n\n${USAGE}` } });
    expect(USAGE).toContain('diff --collect <file> [--workspace <folder>] [--store <folder>]');
  });

  it('store-setup reads the first day and the decant source flags, and refuses a flag that is not a source or no source at all', () => {
    const argv = ['store-setup', '--since', '2026-11-01', '--mailbox', '--team', 'Operations', '--workspace', 'C:/work', '--sites', 'all', '--people'];

    expect(parseOptions(argv, 'C:/here')).toEqual({
      ok: true,
      value: {
        command: 'store-setup',
        workspace: 'C:/work',
        store: 'C:/work/.auto-claw/store',
        since: '2026-11-01',
        sources: ['--mailbox', '--team', 'Operations', '--sites', 'all', '--people'],
      },
    });
    const refused = (argvOf: ReadonlyArray<string>): string => {
      const parsed = parseOptions(argvOf, 'C:/here');
      return parsed.ok ? '' : (parsed.error.message.split(String.fromCodePoint(10))[0] ?? '');
    };
    expect(refused(['store-setup', '--mailbox'])).toBe('store-setup needs --since <YYYY-MM-DD|all> or --days <n>, the first day of the store');
    expect(refused(['store-setup', '--since', 'all'])).toBe('store-setup needs at least one source flag, for example --mailbox');
    expect(refused(['store-setup', '--since', 'all', '--dry-run'])).toBe(
      'store-setup does not pass "--dry-run" to decant: give source flags such as --mailbox, --team <name> or --sites all'
    );
    expect(refused(['store-setup', '--since', 'all', '--sites', 'ACME'])).toBe(
      'store-setup does not pass "--sites" to decant: give source flags such as --mailbox, --team <name> or --sites all'
    );
    expect(refused(['store-setup', '--since', 'all', '--team'])).toBe(
      'store-setup does not pass "--team" to decant: give source flags such as --mailbox, --team <name> or --sites all'
    );
    expect(USAGE).toContain('store-setup --since <YYYY-MM-DD|all> | --days <n> <decant source flags> [--workspace <folder>] [--store <folder>]');
  });

  it('store-setup --days 14 starts the store 14 days before today, the small first sync, and refuses a count that is not a whole number of 1 or more', () => {
    const now = new Date('2026-11-30T08:00:00.000Z');
    const small = ['store-setup', '--days', '14', '--mailbox', '--calendar', '--todo-lists', 'all', '--people'];

    expect(parseOptions(small, 'C:/work', now)).toEqual({
      ok: true,
      value: {
        command: 'store-setup',
        workspace: 'C:/work',
        store: 'C:/work/.auto-claw/store',
        since: '2026-11-16',
        sources: ['--mailbox', '--calendar', '--todo-lists', 'all', '--people'],
      },
    });
    for (const days of ['0', 'two', '1.5']) expect(parseOptions(['store-setup', '--days', days, '--mailbox'], 'C:/work', now).ok).toBe(false);
  });
});
