import { describe, expect, it } from 'bun:test';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { parsePlugin } from '../src/domain/plugin.ts';

// The plugin guide of the skill text must not drift from the parser: each sample of the guide goes through the real
// parser, and each parser reason that the guide prints must be the text that the parser gives.
const GUIDE = path.join(import.meta.dir, '..', '..', '..', 'skills', 'ask-marcel-auto-chef', 'references', 'plugins.md');
const guide = readFileSync(GUIDE, 'utf8').replaceAll('\r\n', '\n');

// Each sample: the label line before it (`script`:, `agent`:, ...), and the text of its fenced block.
const samplesOf = (text: string): ReadonlyArray<{ readonly label: string; readonly body: string }> =>
  Array.from(text.matchAll(/^`(\w+)`[^\n]*:\n\n```markdown\n(---\n[\s\S]*?)\n```$/gm), (match) => ({ label: match[1] ?? '', body: match[2] ?? '' }));

// The first cell of each row of the problem table that quotes a reason.
const quotedReasonsOf = (text: string): ReadonlyArray<string> => Array.from(text.matchAll(/^\| "([^"]+)" \|/gm), (match) => match[1] ?? '');

const lines = (...parts: ReadonlyArray<string>): string => parts.join('\n');

// An input that gives each reason of the parser. The reasons of a run (`stopped after`, `exit code`) come from collect.
const PARSER_INPUTS: Readonly<Record<string, string>> = {
  'the file must start with a front matter block between two --- lines': 'no front matter',
  'name must be lower-case letters, digits and hyphens': lines('---', 'name: My Plugin', 'kind: agent', '---', 'rules'),
  'kind must be script, agent or tool': lines('---', 'name: notes', 'kind: robot', '---', 'rules'),
  'a script plugin needs a run line with its command': lines('---', 'name: notes', 'kind: script', '---', 'rules'),
  'run has a quote that is not closed': lines('---', 'name: notes', 'kind: script', 'run: "C:/My Tools/x.exe', '---', 'rules'),
  'timeout_minutes must be a whole number from 1 to 120': lines('---', 'name: notes', 'kind: script', 'run: x.exe', 'timeout_minutes: 500', '---', 'rules'),
  'a tool plugin needs a ## Research section with its commands': lines('---', 'name: notes', 'kind: tool', '---', '## Rules', '- Read only.'),
};
const RUN_REASONS: ReadonlySet<string> = new Set(['stopped after <n> seconds', 'exit code <n>: ...']);

describe('the plugin guide of the skill text', () => {
  it('each sample of the guide is valid for the parser, with its kind, and the rule sample gets the refusal that the guide names', () => {
    const samples = samplesOf(guide);

    expect(samples.map((sample) => sample.label)).toEqual(['script', 'agent', 'tool', 'rule']);
    for (const sample of samples) {
      if (sample.label === 'rule') continue;
      const plugin = parsePlugin(sample.body);
      expect([sample.label, plugin.ok && plugin.value.kind]).toEqual([sample.label, sample.label]);
    }
    const rule = parsePlugin(samples.find((sample) => sample.label === 'rule')?.body ?? '');
    expect(rule).toEqual({ ok: false, error: { message: 'kind must be script, agent or tool, not "rule"' } });
    expect(guide).toContain('The parser does not know `kind: rule` yet');
  });

  it('each reason that the guide quotes is the text of the parser, or a reason of collect', () => {
    const reasons = quotedReasonsOf(guide);

    expect(reasons.length).toBeGreaterThanOrEqual(Object.keys(PARSER_INPUTS).length);
    for (const reason of reasons) {
      if (RUN_REASONS.has(reason)) continue;
      const input = PARSER_INPUTS[reason];
      expect([reason, input === undefined ? 'no input for this reason' : 'input']).toEqual([reason, 'input']);
      const parsed = parsePlugin(input ?? '');
      expect([reason, !parsed.ok && parsed.error.message.startsWith(reason)]).toEqual([reason, true]);
    }
    for (const reason of Object.keys(PARSER_INPUTS)) expect([reason, reasons.includes(reason)]).toEqual([reason, true]);
  });
});
