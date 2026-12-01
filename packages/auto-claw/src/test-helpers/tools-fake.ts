import { err, ok } from '../domain/result.ts';
import type { FoundTool, Tools } from '../use-cases/ports/tools.ts';

// A tool of the package: in the folder of auto-claw.exe, with its version from VERSION.json.
export const packagedTool = (tool: string): FoundTool => ({ tool, path: `C:/auto-claw/bin/${tool}.exe`, place: 'package', version: '1.0.0' });

// A tool that only the PATH has: auto-claw does not know its version.
export const toolOnPath = (tool: string): FoundTool => ({ tool, path: `C:/tools/${tool}.exe`, place: 'path', version: 'unknown' });

// A machine with the named tools in the package folder, the named tools on the PATH, and the named
// tools whose lookup fails.
export const createToolsFake = (packaged: ReadonlyArray<string>, onPath: ReadonlyArray<string> = [], failing: ReadonlyArray<string> = []): Tools => ({
  find: async (tool) => {
    if (failing.includes(tool)) return err({ kind: 'lookup-failed', tool, message: `cannot look for ${tool}` });
    if (packaged.includes(tool)) return ok(packagedTool(tool));
    return ok(onPath.includes(tool) ? toolOnPath(tool) : undefined);
  },
});
