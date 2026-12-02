import { describe, expect, it } from 'bun:test';
import { pluginNameUnsafe } from '../domain/plugin.ts';
import { createFilesFake } from '../test-helpers/files-fake.ts';
import { createLoggerFake } from '../test-helpers/logger-fake.ts';
import { createListPlugins } from './list-plugins.ts';

const FOLDER = '.auto-claw/plugins';
const NO_FRONT_MATTER = 'the file must start with a front matter block between two --- lines';

// The rules hold a line that looks like a field: only the front matter block gives the fields.
const transcripts = [
  '---',
  'name: transcripts',
  'kind: agent   # the agent obeys the rules',
  'enabled: true',
  '---',
  '## Collect',
  '- Always download each new transcript.',
  'kind: internal and external meetings',
  '',
].join('\n');
const transcriptsRules = '## Collect\n- Always download each new transcript.\nkind: internal and external meetings';
const tickets = ['---', 'name: tickets', 'kind: script', 'run: bun tools/tickets.ts', 'enabled: false', '---', '## Read', '- Read the open tickets.'].join('\n');

const invalidTexts = {
  'no-name.md': '---\nkind: script\n---\nrules',
  'upper.md': '---\nname: Tickets\nkind: script\n---\nrules',
  'space.md': '---\nname: my plugin\nkind: script\n---\nrules',
  'metrics.md': '---\nname: metrics\nkind: robot\n---\nrules',
  'no-kind.md': '---\nname: alerts\n---\nrules',
  'notes.md': 'no front matter here',
  'open.md': '---\nname: open\nkind: agent',
  'late.md': 'name: late\n---\nkind: agent\n---\nrules',
};

// Research tools: a tool plugin is used for research only, a source with a Research section is also a research tool.
const cloudLogs = [
  '---',
  'name: cloud-logs',
  'kind: tool   # research only',
  'command: cloudcli',
  '---',
  '## Rules',
  '- Use it for the cause of an error.',
  '## Research',
  '',
  '- Tools: `cloudcli logs query --store app-prod`.',
  '- Limits: read-only, 24 hours in one query.',
].join('\n');
const codeCommits = [
  '---',
  'name: code-commits',
  'kind: script',
  'run: bun --cwd C:/collectors sync-all.ts',
  '---',
  '## Collect',
  '- Update the clones.',
  '## Research',
  '- Tools: `git log -S "statusRule" --oneline`.',
  '### Example',
  '- When did the status rule change?',
  '',
  '## Rules',
  '- Never fetch.',
].join('\n');
const crm = '---\nname: crm\nkind: tool\n---\n## Research\n- Tools: the MCP tool `crm_search`.';
const oldDatabase = '---\nname: old-database\nkind: tool\nenabled: false\n---\n## Research\n- Tools: `bun db-read.ts`.';
const ledger = '---\nname: ledger\nkind: tool\ncommand: bun\n---\nThe ledger of the finance team.\n## Rules\n- Read only.';
const emptyResearch = '---\nname: empty\nkind: tool\n---\n## Research\n\n## Rules\n- Read only.';
const NO_RESEARCH = 'a tool plugin needs a ## Research section with its commands';
const logsResearch = '- Tools: `cloudcli logs query --store app-prod`.\n- Limits: read-only, 24 hours in one query.';
const commitsResearch = '- Tools: `git log -S "statusRule" --oneline`.\n### Example\n- When did the status rule change?';

const scriptWithTimeout = (name: string, minutes: string): string => `---\nname: ${name}\nkind: script\nrun: bun ${name}.ts\ntimeout_minutes: ${minutes}   # minutes\n---\n## Read`;
const timeoutReason = (value: string): string => `timeout_minutes must be a whole number from 1 to 120, not "${value}"`;

const pathsOf = (texts: Readonly<Record<string, string>>): Record<string, string> => Object.fromEntries(Object.entries(texts).map(([file, text]) => [`${FOLDER}/${file}`, text]));

describe('listing the plugin files of the workspace', () => {
  it('an enabled plugin file is listed with its name, its kind and its rules', async () => {
    const files = createFilesFake({ folders: { [FOLDER]: ['transcripts.md'] }, texts: { [`${FOLDER}/transcripts.md`]: transcripts } });
    const logger = createLoggerFake();

    const list = await createListPlugins({ files, logger, pluginsFolder: FOLDER })();

    expect(list).toEqual({
      ok: true,
      value: { enabled: [{ name: pluginNameUnsafe('transcripts'), kind: 'agent', enabled: true, rules: transcriptsRules }], disabled: [], invalid: [], research: [] },
    });
    expect(logger.calls).toEqual([{ level: 'info', event: 'plugins.listed', meta: { enabled: 1, disabled: 0, invalid: 0 } }]);
  });

  it('a plugin file with enabled false is left out of the run and named as disabled', async () => {
    const files = createFilesFake({ folders: { [FOLDER]: ['tickets.md'] }, texts: { [`${FOLDER}/tickets.md`]: tickets } });

    const list = await createListPlugins({ files, logger: createLoggerFake(), pluginsFolder: FOLDER })();

    expect(list).toEqual({ ok: true, value: { enabled: [], disabled: ['tickets'], invalid: [], research: [] } });
  });

  it('only the .md files of the plugins folder are plugins: README.md, a name that starts with _ and other files are not read', async () => {
    const names = ['tickets.md', 'README.md', 'readme.md', '_draft.md', 'notes.txt', 'tickets.md.bak'];
    const files = createFilesFake({
      folders: { [FOLDER]: names },
      texts: Object.fromEntries(names.map((name) => [`${FOLDER}/${name}`, name === 'tickets.md' ? tickets : 'no front matter here'])),
    });

    const list = await createListPlugins({ files, logger: createLoggerFake(), pluginsFolder: FOLDER })();

    expect(list).toEqual({ ok: true, value: { enabled: [], disabled: ['tickets'], invalid: [], research: [] } });
  });

  it('a plugin file with no name or an unknown kind is reported as invalid with its file name, and the other plugins still load', async () => {
    const files = createFilesFake({
      folders: { [FOLDER]: [...Object.keys(invalidTexts), 'gone.md', 'transcripts.md'] },
      texts: { ...pathsOf(invalidTexts), [`${FOLDER}/transcripts.md`]: transcripts },
    });

    const list = await createListPlugins({ files, logger: createLoggerFake(), pluginsFolder: FOLDER })();

    expect(list).toEqual({
      ok: true,
      value: {
        enabled: [{ name: pluginNameUnsafe('transcripts'), kind: 'agent', enabled: true, rules: transcriptsRules }],
        disabled: [],
        invalid: [
          { file: 'no-name.md', reason: 'name must be lower-case letters, digits and hyphens, not ""' },
          { file: 'upper.md', reason: 'name must be lower-case letters, digits and hyphens, not "Tickets"' },
          { file: 'space.md', reason: 'name must be lower-case letters, digits and hyphens, not "my plugin"' },
          { file: 'metrics.md', reason: 'kind must be script, agent or tool, not "robot"' },
          { file: 'no-kind.md', reason: 'kind must be script, agent or tool, not ""' },
          { file: 'notes.md', reason: NO_FRONT_MATTER },
          { file: 'open.md', reason: NO_FRONT_MATTER },
          { file: 'late.md', reason: NO_FRONT_MATTER },
          { file: 'gone.md', reason: `no such path: ${FOLDER}/gone.md` },
        ],
        research: [],
      },
    });
  });

  it('when the plugins folder cannot be read, the command stops with the folder error', async () => {
    const files = createFilesFake({ failListWith: { kind: 'read-failed', path: FOLDER, message: 'access denied' } });

    const list = await createListPlugins({ files, logger: createLoggerFake(), pluginsFolder: FOLDER })();

    expect(list).toEqual({ ok: false, error: { step: 'listPlugins', cause: 'read-failed', message: 'access denied' } });
  });

  it('a script plugin with no run command is reported as invalid', async () => {
    const files = createFilesFake({
      folders: { [FOLDER]: ['commits.md', 'alerts.md'] },
      texts: {
        [`${FOLDER}/commits.md`]: '---\nname: commits\nkind: script\nrun: bun C:/tools/commits.ts --since 2d   # each run\n---\n## Read\n- Read the summary.',
        [`${FOLDER}/alerts.md`]: '---\nname: alerts\nkind: script\n---\n## Read\n- Read the alerts.',
      },
    });

    const list = await createListPlugins({ files, logger: createLoggerFake(), pluginsFolder: FOLDER })();

    expect(list).toEqual({
      ok: true,
      value: {
        enabled: [{ name: pluginNameUnsafe('commits'), kind: 'script', enabled: true, rules: '## Read\n- Read the summary.', run: 'bun C:/tools/commits.ts --since 2d' }],
        disabled: [],
        invalid: [{ file: 'alerts.md', reason: 'a script plugin needs a run line with its command' }],
        research: [],
      },
    });
  });

  it('a script plugin whose run has a quote that is not closed is reported as invalid, and a quoted path with spaces is valid', async () => {
    const files = createFilesFake({
      folders: { [FOLDER]: ['sync.md', 'broken.md'] },
      texts: {
        [`${FOLDER}/sync.md`]: ['---', 'name: sync', 'kind: script', 'run: "C:/My Tools/sync.exe"  --since 2d', '---', '## Read'].join('\n'),
        [`${FOLDER}/broken.md`]: ['---', 'name: broken', 'kind: script', 'run: "C:/My Tools/sync.exe --since 2d', '---', '## Read'].join('\n'),
      },
    });

    const list = await createListPlugins({ files, logger: createLoggerFake(), pluginsFolder: FOLDER })();

    expect(list.ok && list.value.enabled.map((plugin) => plugin.name)).toEqual([pluginNameUnsafe('sync')]);
    expect(list.ok && list.value.invalid).toEqual([{ file: 'broken.md', reason: 'run has a quote that is not closed' }]);
  });

  it('a tool plugin loads as a tool with its program, and the research list gives each enabled tool and each enabled source with a Research section', async () => {
    const files = createFilesFake({
      folders: { [FOLDER]: ['cloud-logs.md', 'code-commits.md', 'transcripts.md', 'crm.md', 'old-database.md'] },
      texts: pathsOf({ 'cloud-logs.md': cloudLogs, 'code-commits.md': codeCommits, 'transcripts.md': transcripts, 'crm.md': crm, 'old-database.md': oldDatabase }),
    });

    const list = await createListPlugins({ files, logger: createLoggerFake(), pluginsFolder: FOLDER })();

    const logsRules = `## Rules\n- Use it for the cause of an error.\n## Research\n\n${logsResearch}`;
    const commitsRules = `## Collect\n- Update the clones.\n## Research\n${commitsResearch}\n\n## Rules\n- Never fetch.`;
    expect(list).toEqual({
      ok: true,
      value: {
        enabled: [
          { name: pluginNameUnsafe('cloud-logs'), kind: 'tool', enabled: true, command: 'cloudcli', rules: logsRules },
          { name: pluginNameUnsafe('code-commits'), kind: 'script', enabled: true, run: 'bun --cwd C:/collectors sync-all.ts', rules: commitsRules },
          { name: pluginNameUnsafe('transcripts'), kind: 'agent', enabled: true, rules: transcriptsRules },
          { name: pluginNameUnsafe('crm'), kind: 'tool', enabled: true, rules: '## Research\n- Tools: the MCP tool `crm_search`.' },
        ],
        disabled: ['old-database'],
        invalid: [],
        research: [
          { name: 'cloud-logs', kind: 'tool', research: logsResearch },
          { name: 'code-commits', kind: 'script', research: commitsResearch },
          { name: 'crm', kind: 'tool', research: '- Tools: the MCP tool `crm_search`.' },
        ],
      },
    });
  });

  it('a tool plugin with no Research section, or an empty one, is reported as invalid', async () => {
    const files = createFilesFake({ folders: { [FOLDER]: ['ledger.md', 'empty.md'] }, texts: pathsOf({ 'ledger.md': ledger, 'empty.md': emptyResearch }) });

    const list = await createListPlugins({ files, logger: createLoggerFake(), pluginsFolder: FOLDER })();

    const invalid = [
      { file: 'ledger.md', reason: NO_RESEARCH },
      { file: 'empty.md', reason: NO_RESEARCH },
    ];
    expect(list).toEqual({ ok: true, value: { enabled: [], disabled: [], invalid, research: [] } });
  });

  it('a workspace with no plugins folder has no plugins, so that plugins lists none and collect updates only the store', async () => {
    const list = await createListPlugins({ files: createFilesFake(), logger: createLoggerFake(), pluginsFolder: FOLDER })();

    expect(list).toEqual({ ok: true, value: { enabled: [], disabled: [], invalid: [], research: [] } });
  });

  it('a script plugin with timeout_minutes from 1 to 120 keeps that time limit, and any other value makes the plugin invalid', async () => {
    const texts = {
      'slow.md': scriptWithTimeout('slow', '120'),
      'quick.md': scriptWithTimeout('quick', '1'),
      'zero.md': scriptWithTimeout('zero', '0'),
      'big.md': scriptWithTimeout('big', '121'),
      'word.md': scriptWithTimeout('word', 'ten'),
      'half.md': scriptWithTimeout('half', '2.5'),
    };
    const files = createFilesFake({ folders: { [FOLDER]: Object.keys(texts) }, texts: pathsOf(texts) });

    const list = await createListPlugins({ files, logger: createLoggerFake(), pluginsFolder: FOLDER })();

    expect(list).toEqual({
      ok: true,
      value: {
        enabled: [
          { name: pluginNameUnsafe('slow'), kind: 'script', enabled: true, run: 'bun slow.ts', timeoutMinutes: 120, rules: '## Read' },
          { name: pluginNameUnsafe('quick'), kind: 'script', enabled: true, run: 'bun quick.ts', timeoutMinutes: 1, rules: '## Read' },
        ],
        disabled: [],
        invalid: [
          { file: 'zero.md', reason: timeoutReason('0') },
          { file: 'big.md', reason: timeoutReason('121') },
          { file: 'word.md', reason: timeoutReason('ten') },
          { file: 'half.md', reason: timeoutReason('2.5') },
        ],
        research: [],
      },
    });
  });

  it('a plugin file with keep_days keeps it for tidy, and a value that is not a whole number of 1 or more is left out, so that the data of the plugin stays', async () => {
    const texts = {
      'tickets.md': '---\nname: tickets\nkind: script\nrun: bun tickets.ts\nkeep_days: 7\n---\n## Read',
      'transcripts.md': '---\nname: transcripts\nkind: agent\nkeep_days: 1\n---\n## Read',
      'commits.md': '---\nname: commits\nkind: script\nrun: bun commits.ts\nkeep_days: 0\n---\n## Read',
      'alerts.md': '---\nname: alerts\nkind: agent\nkeep_days: a week\n---\n## Read',
      'logs.md': '---\nname: logs\nkind: agent\nkeep_days: 1.5\n---\n## Read',
    };
    const files = createFilesFake({ folders: { [FOLDER]: Object.keys(texts) }, texts: pathsOf(texts) });

    const list = await createListPlugins({ files, logger: createLoggerFake(), pluginsFolder: FOLDER })();

    const keepDays = list.ok ? list.value.enabled.map((plugin) => `${plugin.name}: ${String(plugin.keepDays)}`) : [];
    expect(keepDays).toEqual(['tickets: 7', 'transcripts: 1', 'commits: undefined', 'alerts: undefined', 'logs: undefined']);
  });
});
