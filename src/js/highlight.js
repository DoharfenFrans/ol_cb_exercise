// Minimal, safe syntax highlighter for bash, sql, yaml and plain logs.
import { esc } from './util.js';

const BASH_KW = 'if|then|else|elif|fi|for|while|until|do|done|case|esac|in|function|return|local|exit|break|continue|set|trap|export|readonly|declare|shift|read|echo|printf|test|source|unset';
const SQL_KW = 'select|from|where|group|by|order|having|join|inner|left|right|full|outer|cross|on|as|and|or|not|in|is|null|distinct|top|insert|into|values|update|set|delete|begin|tran|transaction|commit|rollback|try|catch|end|case|when|then|else|with|union|all|exists|between|like|count|sum|avg|min|max|coalesce|isnull|getdate|dateadd|datediff|declare|int|varchar|datetime|go|if|print|throw|use|create|index|table|on|over|partition|row_number|desc|asc|offset|fetch|next|rows|only|cast|convert|nolock|option|recompile';

const RULES = {
  bash: [
    ['c', '#[^\\n]*'],
    ['s', '"(?:\\\\.|[^"\\\\])*"|\'[^\']*\''],
    ['v', '\\$\\{[^}]*\\}|\\$\\(|\\$[A-Za-z_][A-Za-z0-9_]*|\\$[@#?*!$0-9-]'],
    ['k', `\\b(?:${BASH_KW})\\b`],
    ['f', '(?<=\\s)--?[A-Za-z][\\w-]*'],
    ['n', '\\b\\d+\\b'],
  ],
  sql: [
    ['c', '--[^\\n]*|/\\*[\\s\\S]*?\\*/'],
    ['s', "N?'(?:''|[^'])*'"],
    ['v', '@@?[A-Za-z_]\\w*'],
    ['k', `\\b(?:${SQL_KW})\\b`],
    ['n', '\\b\\d+(?:\\.\\d+)?\\b'],
  ],
  yaml: [
    ['c', '#[^\\n]*'],
    ['s', '"(?:\\\\.|[^"\\\\])*"|\'[^\']*\''],
    ['k', '^[ \\t-]*[\\w./-]+(?=:)'],
    ['n', '\\b\\d+[A-Za-z]*\\b'],
  ],
  log: [
    ['k', '\\b(?:ERROR|FATAL|CRIT(?:ICAL)?)\\b'],
    ['v', '\\bWARN(?:ING)?\\b'],
    ['c', '\\b(?:INFO|DEBUG)\\b'],
    ['n', '\\b\\d{2,}[:.\\-]\\d[\\d:.\\-TZ]*'],
  ],
};
RULES.sh = RULES.bash;
RULES.tsql = RULES.sql;
RULES.yml = RULES.yaml;

const cache = {};
function compile(lang) {
  if (cache[lang]) return cache[lang];
  const rules = RULES[lang];
  if (!rules) return null;
  const flags = lang === 'sql' || lang === 'tsql' ? 'gim' : 'gm';
  const re = new RegExp(rules.map((r) => `(${r[1]})`).join('|'), flags);
  cache[lang] = { re, classes: rules.map((r) => r[0]) };
  return cache[lang];
}

export function highlight(code, lang) {
  const c = compile((lang || '').toLowerCase());
  if (!c) return esc(code);
  let out = '';
  let last = 0;
  c.re.lastIndex = 0;
  let m;
  while ((m = c.re.exec(code)) !== null) {
    if (m[0] === '') { c.re.lastIndex++; continue; }
    out += esc(code.slice(last, m.index));
    const idx = m.findIndex((g, i) => i > 0 && g !== undefined) - 1;
    out += `<span class="tok-${c.classes[idx]}">${esc(m[0])}</span>`;
    last = m.index + m[0].length;
  }
  return out + esc(code.slice(last));
}
