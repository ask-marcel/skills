import { describe, expect, it } from 'bun:test';
import { renderPlugins } from './render-plugins.ts';

describe('printing the plugins of a workspace', () => {
  it('the plugin summary prints as one JSON document with enabled, invalid, research and rules', () => {
    const summary = {
      enabled: [{ name: 'tickets', kind: 'script' as const, rules: '## Read' }],
      invalid: [{ file: 'plain.md', reason: 'no-front-matter' }],
      research: [],
      rules: [],
    };

    const printed = renderPlugins(summary);

    expect(JSON.parse(printed)).toEqual(summary);
    expect(printed.startsWith('{\n  "enabled": [')).toBe(true);
  });
});
