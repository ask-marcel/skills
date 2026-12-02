const HEADING = '## Research';

// The text of the `## Research` section of the rules: the commands or the MCP tools that an agent
// can call for research, their limits and an example. The section ends at the next `## ` heading.
export const researchOf = (rules: string): string | undefined => {
  const lines = rules.split('\n');
  const start = lines.indexOf(HEADING);
  if (start === -1) return undefined;
  const after = lines.slice(start + 1);
  const end = after.findIndex((line) => line.startsWith('## '));
  const text = after
    .slice(0, end === -1 ? after.length : end)
    .join('\n')
    .trim();
  return text === '' ? undefined : text;
};
