import test from 'node:test';
import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { mkdtemp, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const execFileAsync = promisify(execFile);

test('CLI supports --json, --markdown, and --strict exit codes', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'og-lint-cli-'));
  const htmlPath = join(dir, 'page.html');
  await writeFile(
    htmlPath,
    `<head>
      <title>Demo</title>
      <meta property="og:title" content="Demo" />
      <meta property="og:description" content="Desc" />
      <meta property="og:image" content="https://axilon.app/og.jpg" />
      <meta property="og:url" content="https://axilon.app/" />
      <meta property="og:type" content="website" />
    </head>`,
    'utf8',
  );

  try {
    const { stdout: jsonOut } = await execFileAsync('node', ['bin/og-lint.js', htmlPath, '--json']);
    const parsed = JSON.parse(jsonOut);
    assert.equal(parsed.ok, true);
    assert.ok(parsed.warnings.length > 0);

    const { stdout: mdOut } = await execFileAsync('node', ['bin/og-lint.js', htmlPath, '--markdown']);
    assert.match(mdOut, /## OG Lint Report:/);
    assert.match(mdOut, /\*\*Score:\*\*/);

    await assert.rejects(
      execFileAsync('node', ['bin/og-lint.js', htmlPath, '--strict']),
      (err) => err.code === 1,
    );
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
