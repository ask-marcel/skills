import { describe, expect, it } from 'bun:test';
import { createBunProcesses } from './processes-bun.ts';

// A child program can take seconds to start on a busy Windows machine, so these tests get more
// time than the default of the runner.
const TEST_LIMIT = 60_000;
const HERE = { cwd: process.cwd(), timeoutMs: 45_000 };

describe('starting the programs of a run', () => {
  it(
    'a program that ends gives its exit code and what it printed',
    async () => {
      const processes = createBunProcesses();

      const printed = await processes.run([process.execPath, '-e', 'console.log("42 tickets"); console.error("1 warning"); process.exit(3)'], HERE);

      expect(printed.ok && printed.value.exitCode).toBe(3);
      expect(printed.ok && printed.value.output).toContain('42 tickets');
      expect(printed.ok && printed.value.output).toContain('1 warning');
    },
    TEST_LIMIT
  );

  it(
    'a program that passes its time limit is stopped and reported as timed out',
    async () => {
      const stopped = await createBunProcesses().run([process.execPath, '-e', 'await Bun.sleep(120000)'], { cwd: process.cwd(), timeoutMs: 300 });

      expect(stopped).toEqual({ ok: false, error: { kind: 'timed-out', message: 'stopped after 0.3 seconds' } });
    },
    TEST_LIMIT
  );

  it(
    'a name that is no program is reported as not started',
    async () => {
      const missing = await createBunProcesses().run(['no-such-program-of-auto-claw'], HERE);

      expect(!missing.ok && missing.error.kind).toBe('not-started');
    },
    TEST_LIMIT
  );

  it(
    'a program name goes through the resolver first, so that a run starts the tool of the package (a program, or auto-claw.exe tool <name>) and not the one of the PATH',
    async () => {
      const asked: string[] = [];
      const processes = createBunProcesses((program) => {
        asked.push(program);
        return program === 'the-tool-of-the-package' ? [process.execPath, '-e', 'console.log("from the package", process.argv.slice(1).join(" "))'] : [program];
      });

      const printed = await processes.run(['the-tool-of-the-package', 'update', 'now'], HERE);

      expect(printed.ok && printed.value.output).toContain('from the package');
      expect(printed.ok && printed.value.output).toContain('update now');
      expect(asked).toEqual(['the-tool-of-the-package']);
    },
    TEST_LIMIT
  );
});
