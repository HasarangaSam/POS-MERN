// PostToolUse hook: run Prettier on the file Claude just edited, using that folder's Prettier.
// Silent on success; never blocks the edit (exit 0 even if formatting fails).
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';

const FORMATTABLE = /\.(ts|tsx|js|mjs|cjs|json|css|md|html|ya?ml)$/i;

try {
  const input = JSON.parse(readFileSync(0, 'utf8'));
  const file = input?.tool_input?.file_path;
  if (!file || !FORMATTABLE.test(file) || !existsSync(file)) process.exit(0);

  const root = process.env.CLAUDE_PROJECT_DIR ?? process.cwd();
  const rel = path.relative(root, file);
  if (rel.startsWith('..') || /node_modules|dist/.test(rel)) process.exit(0);

  const pkg = ['client', 'server'].find((p) => rel.startsWith(p + path.sep));
  // Root-level files (docs, CLAUDE.md, workflows) use the server's Prettier with the root config.
  const bin = path.join(root, pkg ?? 'server', 'node_modules', 'prettier', 'bin', 'prettier.cjs');
  if (!existsSync(bin)) process.exit(0);

  execFileSync(process.execPath, [bin, '--write', '--log-level', 'warn', file], {
    cwd: pkg ? path.join(root, pkg) : root,
    stdio: 'ignore',
  });
} catch {
  // Formatting is best-effort; ignore errors.
}
process.exit(0);
