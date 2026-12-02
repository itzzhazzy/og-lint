import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { auditDirectory, auditHtml, extractJsonLd, extractMeta } from '../src/index.js';

test('extractMeta parses property, name, title, and canonical regardless of attribute order', () => {
  const html = `
    <html>
      <head>
        <title>Axilon Studio</title>
        <link rel="canonical" href="https://axilon.app/" />
        <meta content="Axilon" property="og:title" />
        <meta name="twitter:card" content="summary_large_image" />
      </head>
    </html>
  `;
  const meta = extractMeta(html);
  assert.equal(meta.title, 'Axilon Studio');
  assert.equal(meta.canonical, 'https://axilon.app/');
  assert.equal(meta.tags['og:title'], 'Axilon');
  assert.equal(meta.tags['twitter:card'], 'summary_large_image');
});

test('auditHtml passes on complete OpenGraph + Twitter + Discord metadata', () => {
  const html = `
    <head>
      <title>Axilon</title>
      <link rel="canonical" href="https://axilon.app/" />
      <meta name="theme-color" content="#0f172a" />
      <meta property="og:title" content="Axilon" />
      <meta property="og:description" content="Design engineering studio" />
      <meta property="og:image" content="https://axilon.app/og.jpg" />
      <meta property="og:url" content="https://axilon.app/" />
      <meta property="og:type" content="website" />
      <meta name="twitter:card" content="summary_large_image" />
    </head>
  `;
  const report = auditHtml(html);
  assert.equal(report.ok, true);
  assert.equal(report.score, 100);
  assert.deepEqual(report.errors, []);
  assert.deepEqual(report.warnings, []);
});

test('auditHtml reports errors when required OG tags are missing', () => {
  const report = auditHtml('<head><title>Minimal</title></head>');
  assert.equal(report.ok, false);
  assert.ok(report.score < 50);
  assert.ok(report.errors.some((e) => e.includes('og:title')));
  assert.ok(report.errors.some((e) => e.includes('og:image')));
});

test('extractMeta decodes named and numeric HTML entities in titles and attributes', () => {
  const html = `
    <head>
      <title>Hassan &amp; Axilon &#8212; Studio</title>
      <meta property="og:title" content="Design &quot;Engineering&quot; &#x26; Code" />
    </head>
  `;
  const meta = extractMeta(html);
  assert.equal(meta.title, 'Hassan & Axilon — Studio');
  assert.equal(meta.tags['og:title'], 'Design "Engineering" & Code');
});

test('auditHtml warns on invalid twitter:card and non-hex theme-color', () => {
  const html = `
    <head>
      <title>Test</title>
      <link rel="canonical" href="https://axilon.app/" />
      <meta name="theme-color" content="blue" />
      <meta property="og:title" content="Axilon" />
      <meta property="og:description" content="Studio" />
      <meta property="og:image" content="https://axilon.app/og.jpg" />
      <meta property="og:url" content="https://axilon.app/" />
      <meta property="og:type" content="website" />
      <meta name="twitter:card" content="invalid_card" />
    </head>
  `;
  const report = auditHtml(html);
  assert.equal(report.ok, true);
  assert.ok(report.warnings.some((w) => w.includes('Unrecognized twitter:card')));
  assert.ok(report.warnings.some((w) => w.includes('theme-color should be a hex color')));
});

test('extractJsonLd parses valid JSON-LD blocks and reports malformed JSON', () => {
  const validHtml = '<script type="application/ld+json">{"@type":"WebSite","name":"Axilon"}</script>';
  const valid = extractJsonLd(validHtml);
  assert.equal(valid.errors.length, 0);
  assert.equal(valid.items[0].name, 'Axilon');

  const brokenHtml = '<script type="application/ld+json">{bad json}</script>';
  const broken = extractJsonLd(brokenHtml);
  assert.equal(broken.errors.length, 1);
  assert.match(broken.errors[0], /Invalid JSON-LD block/);
});

test('auditHtml suggests resolved absolute URL for relative og:image and warns on relative canonical', () => {
  const html = `
    <head>
      <title>Test</title>
      <link rel="canonical" href="/about" />
      <meta name="theme-color" content="#112233" />
      <meta property="og:title" content="Axilon" />
      <meta property="og:description" content="Studio" />
      <meta property="og:image" content="/og.jpg" />
      <meta property="og:url" content="https://axilon.app/about" />
      <meta property="og:type" content="website" />
      <meta name="twitter:card" content="summary_large_image" />
    </head>
  `;
  const report = auditHtml(html);
  assert.equal(report.ok, true);
  assert.ok(report.warnings.some((w) => w.includes('https://axilon.app/og.jpg')));
  assert.ok(report.warnings.some((w) => w.includes('Canonical link should be an absolute URL')));
});

test('auditDirectory recursively audits HTML files and skips node_modules', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'og-lint-dir-'));
  try {
    await mkdir(join(dir, 'nested'), { recursive: true });
    await mkdir(join(dir, 'node_modules', 'pkg'), { recursive: true });
    await writeFile(
      join(dir, 'index.html'),
      `<head>
        <title>Home</title>
        <meta property="og:title" content="Home" />
        <meta property="og:description" content="Desc" />
        <meta property="og:image" content="https://axilon.app/og.jpg" />
        <meta property="og:url" content="https://axilon.app/" />
        <meta property="og:type" content="website" />
      </head>`,
      'utf8',
    );
    await writeFile(join(dir, 'nested', 'bad.htm'), '<head><title>Bad</title></head>', 'utf8');
    await writeFile(join(dir, 'node_modules', 'pkg', 'ignored.html'), '<head></head>', 'utf8');

    const batch = await auditDirectory(dir);
    assert.equal(batch.total, 2);
    assert.equal(batch.passed, 1);
    assert.equal(batch.failed, 1);
    assert.equal(batch.ok, false);
    assert.ok(batch.averageScore > 0 && batch.averageScore < 100);
  } finally {
    await rm(dir, { recursive: true, force: true });
  }
});
