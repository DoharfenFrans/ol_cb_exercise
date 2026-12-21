// Dependency-free production build: bundles the ES modules into dist/ (one JS file, one CSS file, index.html).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const dist = path.join(root, 'dist');
const entry = path.join(root, 'src/js/app.js');

const order = [];
const seen = new Set();
const modules = new Map();

function visit(file) {
  if (seen.has(file)) return;
  seen.add(file);
  const src = fs.readFileSync(file, 'utf8');
  const deps = [];
  const re = /^\s*(?:import\s+(?:[^'"]*?\s+from\s+)?|export\s+(?:\*|\{[^}]*\})\s+from\s+)['"](\.[^'"]+)['"]/gm;
  for (const m of src.matchAll(re)) deps.push(path.resolve(path.dirname(file), m[1]));
  if (/import\(/.test(src)) throw new Error(`${file}: dynamic import() is not supported by the bundler`);
  deps.forEach(visit);
  order.push(file);
  modules.set(file, src);
}
visit(entry);

// Rename every top-level binding with a per-module prefix by wrapping each module in a function scope.
// Each module becomes: const __m<N> = (() => { ...; return {exports} })();
const idOf = new Map(order.map((f, i) => [f, i]));
let out = '"use strict";\n';
for (const file of order) {
  let src = modules.get(file);
  const exportsList = [];
  const imports = [];
  src = src.replace(/^\s*import\s+([^'"]*?)\s+from\s+['"](\.[^'"]+)['"];?\s*$/gm, (_, what, spec) => { imports.push([what.trim(), idOf.get(path.resolve(path.dirname(file), spec))]); return ''; });
  src = src.replace(/^\s*export\s+\*\s+from\s+['"](\.[^'"]+)['"];?\s*$/gm, (_, spec) => { exportsList.push(['*', idOf.get(path.resolve(path.dirname(file), spec))]); return ''; });
  let defaultExpr = null;
  src = src.replace(/^export\s+default\s+/m, () => { defaultExpr = true; return 'const __default = '; });
  src = src.replace(/^export\s+(async\s+function|function|const|let|class)\s+([A-Za-z_$][\w$]*)/gm, (_, kw, name) => { exportsList.push([name, null]); return `${kw} ${name}`; });
  src = src.replace(/^export\s+\{([^}]*)\};?\s*$/gm, (_, names) => { names.split(',').map((s) => s.trim()).filter(Boolean).forEach((n) => exportsList.push([n.split(/\s+as\s+/).pop(), null, n.split(/\s+as\s+/)[0]])); return ''; });
  let head = '';
  for (const [what, id] of imports) {
    if (what.startsWith('{')) {
      const parts = what.slice(1, -1).split(',').map((s) => s.trim()).filter(Boolean).map((s) => s.replace(/\s+as\s+/, ': '));
      head += `const { ${parts.join(', ')} } = __m${id};\n`;
    } else if (what.startsWith('* as')) head += `const ${what.slice(4).trim()} = __m${id};\n`;
    else head += `const ${what} = __m${id}.default;\n`;
  }
  const names = exportsList.filter((e) => e[0] !== '*').map((e) => (e[2] && e[2] !== e[0] ? `${e[0]}: ${e[2]}` : e[0]));
  const star = exportsList.filter((e) => e[0] === '*').map((e) => `...__m${e[1]}`);
  const ret = `return { ${[...star, ...names, defaultExpr ? 'default: __default' : ''].filter(Boolean).join(', ')} };`;
  out += `const __m${idOf.get(file)} = (() => {\n${head}${src}\n${ret}\n})();\n`;
}

fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
fs.writeFileSync(path.join(dist, 'assets/app.js'), out);
fs.copyFileSync(path.join(root, 'src/styles.css'), path.join(dist, 'assets/app.css'));
let html = fs.readFileSync(path.join(root, 'index.html'), 'utf8');
html = html.replace('href="src/styles.css"', 'href="assets/app.css"').replace('<script type="module" src="src/js/app.js"></script>', '<script defer src="assets/app.js"></script>');
fs.writeFileSync(path.join(dist, 'index.html'), html);
const kb = (f) => (fs.statSync(f).size / 1024).toFixed(0);
console.log(`Build OK: dist/index.html, dist/assets/app.js (${kb(path.join(dist, 'assets/app.js'))} KB), dist/assets/app.css (${kb(path.join(dist, 'assets/app.css'))} KB), ${order.length} modules bundled.`);
