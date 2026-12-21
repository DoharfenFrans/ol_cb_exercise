// Dependency-free lint: syntax (node --check), import resolution, and a few project rules.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const files = [];
(function walk(d) {
  for (const e of fs.readdirSync(d, { withFileTypes: true })) {
    if (['node_modules', 'dist', '.git'].includes(e.name)) continue;
    const p = path.join(d, e.name);
    if (e.isDirectory()) walk(p); else if (p.endsWith('.js')) files.push(p);
  }
})(root);

const problems = [];
for (const f of files) {
  const rel = path.relative(root, f);
  const r = spawnSync(process.execPath, ['--check', f], { encoding: 'utf8' });
  if (r.status !== 0) problems.push(`${rel}: syntax error\n${r.stderr}`);
  const src = fs.readFileSync(f, 'utf8');
  const browser = rel.startsWith('src' + path.sep);
  if (browser) {
    if (/\beval\s*\(|new Function\s*\(/.test(src)) problems.push(`${rel}: eval/new Function is not allowed`);
    if (/\bfetch\s*\(|XMLHttpRequest|navigator\.sendBeacon|WebSocket/.test(src)) problems.push(`${rel}: network calls are not allowed (offline, no telemetry)`);
    if (/https?:\/\/(?!www\.gnu\.org|www\.man7\.org|learn\.microsoft\.com|kubernetes\.io|sre\.google|opentelemetry\.io|registry\.example|api\.|health\.|db\.|example\.com|10\.|localhost|[\w.-]*example)/.test(src.replace(/`[^`]*`/g, ''))) { /* informational only */ }
    if (/console\.log\(/.test(src)) problems.push(`${rel}: console.log left in browser code`);
    if (/\.innerHTML\s*=/.test(src) && !/(util|md|results)\.js$/.test(rel)) problems.push(`${rel}: direct innerHTML assignment (use h() with html only for trusted markdown)`);
  }
  // relative imports must resolve
  for (const m of src.matchAll(/(?:import|export)[^'"\n]*?from\s+['"](\.[^'"]+)['"]|import\(\s*['"](\.[^'"]+)['"]\s*\)/g)) {
    const spec = m[1] || m[2];
    if (!fs.existsSync(path.resolve(path.dirname(f), spec))) problems.push(`${rel}: unresolved import ${spec}`);
  }
}
const html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
for (const m of html.matchAll(/(?:src|href)="((?!#|http)[^"]+)"/g)) if (!fs.existsSync(path.join(root, m[1]))) problems.push(`index.html: missing ${m[1]}`);

if (problems.length) { console.error(problems.join('\n')); process.exit(1); }
console.log(`Lint OK (${files.length} files).`);
