import { h } from '../util.js';
import { FRAMEWORK, FRAMEWORK_TEXT, TOPICS, ISSUES, LOOKALIKES, MESSAGES, EXAMPLES, PHRASES, TERMS } from '../content/templates.js';
import { QUESTION_BY_ID } from '../content/index.js';
import { pageHeader, link } from '../ui/common.js';
import { toast } from '../ui/modal.js';

const TABS = [['quick', '1. Quick start'], ['map', '2. Issue map'], ['alike', '3. Look-alike'], ['msg', '4. Messages to teams'], ['ex', '5. Full examples'], ['phrases', '6. Phrases & terms']];
const byId = Object.fromEntries(ISSUES.map((i) => [i.id, i]));
const topicName = (id) => (TOPICS.find((t) => t[0] === id) || [])[1];

export function matchIssue(i, q) {
  if (!q) return true;
  const hay = [i.issue, i.evidence, i.means, i.check, i.action, i.dont, i.idn, ...i.terms].join(' ').toLowerCase();
  return q.toLowerCase().split(/\s+/).filter(Boolean).every((t) => hay.includes(t));
}

async function copy(text, btn) {
  try { await navigator.clipboard.writeText(text); toast('Copied'); } catch { toast('Select the text and copy it manually', 'warn'); }
  if (btn) { const old = btn.textContent; btn.textContent = 'Copied'; setTimeout(() => { btn.textContent = old; }, 1200); }
}
const copyBtn = (text, label = 'Copy') => { const b = h('button', { type: 'button', class: 'btn tiny' }, label); b.addEventListener('click', () => copy(text, b)); return b; };
const box = (text) => h('pre', { class: 'tplbox' }, text);
const practiceLink = (id) => (id && QUESTION_BY_ID[id] ? link(`#/practice?q=${id}`, 'Practice this →', 'btn tiny') : null);

export function templatesView(ctx, params = {}) {
  let tab = TABS.some((t) => t[0] === params.tab) ? params.tab : 'quick';
  const state = { q: params.q || '', topic: params.topic || '' };
  const root = h('div', {});
  root.appendChild(pageHeader('Answer Templates', 'Cheat sheet for written "diagnose and follow-up" questions. Plain English you can reuse in answers, short Indonesian notes for revision. Facts and guesses stay separate; no root cause is stated as proven.'));
  const tabs = h('div', { class: 'tabs', role: 'tablist', 'aria-label': 'Template sections' });
  const body = h('div', {});
  root.append(tabs, body);

  const drawTabs = () => tabs.replaceChildren(...TABS.map(([id, t]) => h('button', { type: 'button', role: 'tab', 'aria-selected': String(tab === id), class: `tab ${tab === id ? 'on' : ''}`, onclick: () => { tab = id; draw(); } }, t)));

  function quick() {
    const w = h('div', {});
    w.appendChild(h('section', { class: 'card' },
      h('div', { class: 'cardhead' }, h('h2', {}, 'Answer framework (7 points)'), copyBtn(FRAMEWORK_TEXT, 'Copy empty template')),
      h('p', { class: 'muted' }, 'Use this order for any written question about an issue. One or two sentences per point. Short and structured scores better than long.'),
      h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['#', 'Point', 'What to write', 'Catatan (ID)'].map((t) => h('th', {}, t)))),
        h('tbody', {}, FRAMEWORK.map(([n, d, idn], i) => h('tr', {}, h('td', { class: 'num' }, String(i + 1)), h('td', {}, h('strong', {}, n)), h('td', {}, d), h('td', { class: 'muted' }, idn)))))),
      h('div', { class: 'notice' }, h('strong', {}, 'Three rules: '), '(1) Say "could be", not "is", until the evidence proves it. (2) Check read-only things first, change things later. (3) Always say how you will verify.')));
    w.appendChild(h('section', { class: 'card' }, h('h2', {}, 'Night-before shortcut (5 minutes)'),
      h('ol', {}, [
        'Read the 7 points above once.',
        'Open "Look-alike": same symptom, different cause. Remember the one clue that tells them apart.',
        'Pick two examples from "Full examples" and read how the answer is built.',
        'Read the phrases for facts, guesses and "not known yet".',
      ].map((t) => h('li', {}, t))),
      h('p', { class: 'muted small' }, 'Ringkasan: struktur dulu, bukti kedua, jangan menuduh penyebab, dan selalu tutup dengan verify dan jam update berikutnya.')));
    w.appendChild(h('section', { class: 'card' }, h('h2', {}, 'Where do you want to go?'),
      h('div', { class: 'actions' }, TABS.slice(1).map(([id, t]) => h('button', { type: 'button', class: 'btn', onclick: () => { tab = id; draw(); } }, t)))));
    return w;
  }

  function issueMap() {
    const w = h('div', {});
    const input = h('input', { type: 'search', id: 'tp-q', value: state.q, placeholder: 'Search an issue, evidence or term: oom, 502, pool, inode...', 'aria-label': 'Search issues' });
    input.addEventListener('input', () => { state.q = input.value; drawRows(); });
    const sel = h('select', { id: 'tp-topic', 'aria-label': 'Topic' }, [['', 'All topics'], ...TOPICS].map(([v, t]) => h('option', { value: v, selected: v === state.topic }, t)));
    sel.addEventListener('change', () => { state.topic = sel.value; drawRows(); });
    const count = h('p', { class: 'muted small', 'aria-live': 'polite' });
    const list = h('div', { class: 'issuelist' });
    w.append(h('div', { class: 'filters' }, h('label', { class: 'filter grow', for: 'tp-q' }, h('span', { class: 'small muted' }, 'Search'), input), h('label', { class: 'filter', for: 'tp-topic' }, h('span', { class: 'small muted' }, 'Topic'), sel)), count, list);
    function drawRows() {
      const rows = ISSUES.filter((i) => (!state.topic || i.topic === state.topic) && matchIssue(i, state.q));
      count.textContent = `${rows.length} of ${ISSUES.length} issues`;
      const out = [];
      TOPICS.forEach(([tid, tname]) => {
        const g = rows.filter((r) => r.topic === tid);
        if (!g.length) return;
        out.push(h('h2', { class: 'sechead' }, tname));
        g.forEach((i) => {
          const alikes = LOOKALIKES.filter((l) => l.issues.includes(i.id));
          out.push(h('article', { class: 'issue' },
            h('h3', {}, i.issue),
            h('dl', { class: 'issuegrid' },
              h('dt', {}, 'First evidence'), h('dd', {}, i.evidence),
              h('dt', {}, 'What it means'), h('dd', {}, i.means),
              h('dt', {}, 'Check next'), h('dd', {}, i.check),
              h('dt', {}, 'Safe action'), h('dd', {}, i.action),
              h('dt', { class: 'dont' }, "Don't"), h('dd', { class: 'dont' }, i.dont),
              h('dt', {}, 'Terms to use'), h('dd', {}, i.terms.map((t) => h('span', { class: 'pill' }, t)))),
            h('p', { class: 'muted small' }, `ID: ${i.idn}`),
            h('div', { class: 'actions' },
              copyBtn(`Issue: ${i.issue}\nEvidence: ${i.evidence}\nMeans: ${i.means}\nCheck next: ${i.check}\nSafe action: ${i.action}\nDo not: ${i.dont}`),
              practiceLink(i.practice),
              alikes.length ? h('span', { class: 'small muted' }, 'Looks like: ', alikes.map((l, k) => [k ? ', ' : '', h('a', { href: '#/templates?tab=alike' }, l.title)])) : null)));
        });
      });
      list.replaceChildren(...(out.length ? out : [h('p', { class: 'muted' }, 'No issue matches. Try a shorter word.')]));
    }
    drawRows();
    return w;
  }

  function alike() {
    const w = h('div', {});
    w.appendChild(h('p', { class: 'muted' }, 'The same symptom can have different causes. Find the one clue that separates them before you name a cause. Gejala sama, penyebab beda: cari satu bukti pembeda.'));
    LOOKALIKES.forEach((l) => w.appendChild(h('section', { class: 'card', id: `alike-${l.id}` },
      h('h2', {}, l.title), h('p', { class: 'muted small' }, l.idn),
      h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, h('th', {}, 'If you see...'), h('th', {}, 'Think of...'))), h('tbody', {}, l.tell.map(([a, b]) => h('tr', {}, h('td', {}, a), h('td', {}, h('strong', {}, b))))))),
      h('p', { class: 'small' }, h('strong', {}, 'Issues in this group: '), l.issues.map((id) => byId[id]).filter(Boolean).map((i, k) => [k ? ' · ' : '', i.issue]).flat()))));
    return w;
  }

  function messages() {
    const w = h('div', {});
    w.appendChild(h('p', { class: 'muted' }, 'Message pattern: what I see, what I checked, what I need, by when. Keep it short and give a time. Pola pesan: apa yang terlihat, apa yang sudah dicek, apa yang diminta, batas waktu.'));
    MESSAGES.forEach((m) => w.appendChild(h('section', { class: 'card' },
      h('div', { class: 'cardhead' }, h('h2', {}, `To: ${m.to}`), copyBtn(m.text)),
      h('p', { class: 'small' }, h('strong', {}, 'When: '), m.when), h('p', { class: 'muted small' }, m.idn), box(m.text))));
    return w;
  }

  function examples() {
    const w = h('div', {});
    w.appendChild(h('p', { class: 'muted' }, 'These use different facts from the mock exam on purpose, so the mock answers stay hidden until you submit.'));
    EXAMPLES.forEach((e, k) => w.appendChild(h('details', { class: 'card exs', open: k === 0 },
      h('summary', {}, e.title),
      h('p', {}, h('strong', {}, 'Task: '), e.task), h('p', { class: 'muted small' }, e.idn),
      h('div', { class: 'cardhead' }, h('strong', {}, 'Sample answer'), copyBtn(e.text)), box(e.text),
      h('h4', {}, 'Why this scores well'), h('ul', {}, e.why.map((x) => h('li', {}, x))),
      h('div', { class: 'actions' }, practiceLink(e.practice)))));
    return w;
  }

  function phrases() {
    const w = h('div', {});
    w.appendChild(h('div', { class: 'grid2' }, PHRASES.map((g) => h('section', { class: 'card' }, h('h2', {}, g.group), h('p', { class: 'muted small' }, g.idn), h('ul', {}, g.items.map((x) => h('li', {}, x)))))));
    w.appendChild(h('section', { class: 'card' }, h('h2', {}, 'Technical terms you can use in answers'), h('p', { class: 'muted small' }, 'Use a term only when you can explain it. Arti dalam bahasa Indonesia, plus kalimat contoh untuk jawaban.'),
      TERMS.map((g) => h('div', {}, h('h3', {}, topicName(g.topic)),
        h('div', { class: 'tablewrap' }, h('table', {}, h('thead', {}, h('tr', {}, ['Term', 'Arti (ID)', 'Example sentence'].map((t) => h('th', {}, t)))),
          h('tbody', {}, g.items.map(([t, idn, ex]) => h('tr', {}, h('td', {}, h('strong', {}, t)), h('td', {}, idn), h('td', {}, ex))))))))));
    return w;
  }

  function draw() {
    drawTabs();
    const fn = { quick, map: issueMap, alike, msg: messages, ex: examples, phrases }[tab];
    body.replaceChildren(fn());
  }
  draw();
  return root;
}
