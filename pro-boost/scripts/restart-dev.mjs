import { execFileSync } from 'node:child_process';
import { realpathSync } from 'node:fs';
import path from 'node:path';

const normalizeComparablePath = (value) => {
  const resolvedPath = path.resolve(value);

  try {
    return realpathSync.native(resolvedPath);
  } catch {
    return resolvedPath;
  }
};

const isSamePath = (left, right) => normalizeComparablePath(left) === normalizeComparablePath(right);

const rawPort = process.env.PORT ?? '3000';
const port = Number.parseInt(rawPort, 10);
const projectRoot = normalizeComparablePath(process.cwd());

if (!Number.isInteger(port) || port <= 0) {
  throw new Error(`Invalid PORT value: ${rawPort}`);
}

let output = '';

try {
  output = execFileSync('lsof', ['-ti', `tcp:${port}`], { encoding: 'utf8' });
} catch (error) {
  if (error && typeof error === 'object' && 'status' in error && error.status === 1) {
    process.exit(0);
  }

  throw error;
}

const pids = [...new Set(output.split(/\s+/).map((value) => Number.parseInt(value, 10)).filter(Number.isInteger))];
const projectScopedPids = pids.filter((pid) => {
  try {
    const cwdOutput = execFileSync('lsof', ['-a', '-p', String(pid), '-d', 'cwd', '-Fn'], { encoding: 'utf8' });
    return cwdOutput.split('\n').some((line) => line === `n${projectRoot}`);
  } catch {
    return false;
  }
});

for (const pid of projectScopedPids) {
  try {
    process.kill(pid, 'SIGTERM');
  } catch (error) {
    if (!(error instanceof Error) || !('code' in error) || error.code !== 'ESRCH') {
      throw error;
    }
  }
}

await new Promise((resolve) => setTimeout(resolve, 500));
