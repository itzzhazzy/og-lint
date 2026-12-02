#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { auditHtml } from '../src/index.js';

function parseArgs(argv) {
  let json = false;
  let strict = false;
  let markdown = false;
  let timeoutMs = 10_000;
  let target = '';

  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--json') json = true;
    else if (arg === '--strict') strict = true;
    else if (arg === '--markdown') markdown = true;
    else if (arg === '--timeout' && argv[i + 1]) {
      const parsed = Number.parseInt(argv[i + 1], 10);
      if (Number.isFinite(parsed) && parsed > 0) timeoutMs = parsed;
      i += 1;
    } else if (!arg.startsWith('-') && !target) {
      target = arg;
    }
  }

  return { json, strict, markdown, timeoutMs, target };
}

async function loadInput(target, timeoutMs) {
  if (/^https?:\/\//i.test(target)) {
    const res = await fetch(target, {
      signal: AbortSignal.timeout(timeoutMs),
      redirect: 'follow',
      headers: { 'user-agent': 'og-lint/1.0 (+https://github.com/itzzhazzy/og-lint)' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} fetching ${target}`);
    }
    return res.text();
  }
  return readFile(target, 'utf8');
}

function formatMarkdown(target, report) {
  const lines = [
    `## OG Lint Report: \`${target}\``,
    '',
    `- **Score:** ${report.score}/100`,
    `- **Title:** ${report.title || '_(none)_'}`,
    `- **Errors:** ${report.errors.length}`,
    `- **Warnings:** ${report.warnings.length}`,
  ];
  if (report.errors.length) {
    lines.push('', '### Errors', ...report.errors.map((e) => `- ${e}`));
  }
  if (report.warnings.length) {
    lines.push('', '### Warnings', ...report.warnings.map((w) => `- ${w}`));
  }
  return lines.join('\n');
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (!opts.target) {
    console.error('Usage: og-lint <url-or-html-file> [--json] [--markdown] [--strict] [--timeout <ms>]');
    process.exit(2);
  }

  try {
    const html = await loadInput(opts.target, opts.timeoutMs);
    const report = auditHtml(html);

    if (opts.json) {
      console.log(JSON.stringify(report, null, 2));
    } else if (opts.markdown) {
      console.log(formatMarkdown(opts.target, report));
    } else {
      console.log(`Audit: ${opts.target} (Score: ${report.score}/100)`);
      console.log(`Title: ${report.title || '(none)'}`);
      console.log(`Errors (${report.errors.length}):`);
      for (const err of report.errors) console.log(`  - ${err}`);
      console.log(`Warnings (${report.warnings.length}):`);
      for (const warn of report.warnings) console.log(`  - ${warn}`);
    }

    const passed = report.ok && (!opts.strict || report.warnings.length === 0);
    process.exit(passed ? 0 : 1);
  } catch (err) {
    console.error(`og-lint failed: ${err.message}`);
    process.exit(2);
  }
}

main();
