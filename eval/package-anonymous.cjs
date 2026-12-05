#!/usr/bin/env node
'use strict';
/**
 * Build double-blind anonymous supplementary package (release/opengtm_bench_anonymous.zip)
 * and SHA-256 manifest (release/MANIFEST.sha256) matching VeriLoop release discipline.
 */
const fs = require('node:fs');
const path = require('node:path');
const crypto = require('node:crypto');
const { execFileSync } = require('node:child_process');

const ROOT = path.resolve(__dirname, '..');
const RELEASE_DIR = path.join(ROOT, 'release');

const INCLUDE_ROOTS = [
  'README.md',
  'LICENSE',
  'package.json',
  'PREREG.md',
  'DATA.md',
  'claims.json',
  'board.html',
  'apps',
  'datasets',
  'docs',
  'eval',
  'leaderboard',
  'out',
  'runtime',
  'tasks',
  'tests',
  'paper/main.tex',
  'paper/macros.tex',
  'paper/refs.bib',
  'paper/main.pdf',
  'paper/figs',
];

function walk(relPath, acc) {
  const abs = path.join(ROOT, relPath);
  if (!fs.existsSync(abs)) return;
  const st = fs.statSync(abs);
  if (st.isDirectory()) {
    for (const entry of fs.readdirSync(abs).sort()) {
      if (entry === '.git' || entry === 'node_modules' || entry === '__pycache__') continue;
      walk(path.join(relPath, entry), acc);
    }
  } else {
    acc.push(relPath);
  }
}

function main() {
  fs.mkdirSync(RELEASE_DIR, { recursive: true });
  const files = [];
  for (const r of INCLUDE_ROOTS) walk(r, files);
  const unique = [...new Set(files)].sort();

  // Check for accidental local author path leakage in text files
  const leaks = [];
  for (const rel of unique) {
    if (/\.(png|pdf|zip)$/i.test(rel)) continue;
    const txt = fs.readFileSync(path.join(ROOT, rel), 'utf8');
    if (/\/home\/[a-z0-9_-]+\/|\/Users\/[a-z0-9_-]+\//i.test(txt)) {
      leaks.push(rel);
    }
  }
  if (leaks.length > 0) {
    console.warn('Warning: potential identity tokens found in:', leaks.join(', '));
  }

  const manifestLines = unique.map(rel => {
    const h = crypto.createHash('sha256').update(fs.readFileSync(path.join(ROOT, rel))).digest('hex');
    return `${h}  ${rel}`;
  });
  const manifestPath = path.join(RELEASE_DIR, 'MANIFEST.sha256');
  fs.writeFileSync(manifestPath, manifestLines.join('\n') + '\n');

  const zipPath = path.join(RELEASE_DIR, 'opengtm_bench_anonymous.zip');
  if (fs.existsSync(zipPath)) fs.unlinkSync(zipPath);
  execFileSync('zip', ['-q', zipPath, 'release/MANIFEST.sha256', ...unique], { cwd: ROOT });

  const zipSha = crypto.createHash('sha256').update(fs.readFileSync(zipPath)).digest('hex');
  const zipSize = fs.statSync(zipPath).size;
  console.log(`Packaged ${unique.length} files -> release/opengtm_bench_anonymous.zip (${zipSize} bytes, sha256=${zipSha.slice(0, 16)})`);
}

main();
