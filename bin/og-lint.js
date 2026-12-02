#!/usr/bin/env node
import { readFile } from 'node:fs/promises';
import { auditHtml } from '../src/index.js';

async function loadInput(target) {
  if (/^https?:\/\//i.test(target)) {
    const res = await fetch(target, {
      headers: { 'user-agent': 'og-lint/1.0 (+https://github.com/itzzhazzy/og-lint)' },
    });
    if (!res.ok) {
      throw new Error(`HTTP ${res.status} fetching ${target}`);
    }
    return res.text();
  }
  return readFile(target, 'utf8');
}

async function main() {
  const args = process.argv.slice(2);
  const jsonFlag = args.includes('--json');
  const target = args.find((a) => !a.startsWith('-'));

  if (!target) {
    console.error('Usage: og-lint <url-or-html-file> [--json]');
    process.exit(2);
  }

  try {
    const html = await loadInput(target);
    const report = auditHtml(html);

    if (jsonFlag) {
      console.log(JSON.stringify(report, null, 2));
    } else {
      console.log(`Audit: ${target}`);
      console.log(`Title: ${report.title || '(none)'}`);
      console.log(`Errors (${report.errors.length}):`);
      for (const err of report.errors) console.log(`  - ${err}`);
      console.log(`Warnings (${report.warnings.length}):`);
      for (const warn of report.warnings) console.log(`  - ${warn}`);
    }

    process.exit(report.ok ? 0 : 1);
  } catch (err) {
    console.error(`og-lint failed: ${err.message}`);
    process.exit(2);
  }
}

main();
