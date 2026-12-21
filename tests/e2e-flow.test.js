import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom, mkEl } from './dom-shim.js';
test('end-to-end UI flow: practice, hints, mock timer, auto-submit, export/import', { timeout: 30000 }, async () => {
const env = installDom();
for (const id of ['app','nav','menu','mockbadge','themebtn','menubtn']) { const e = mkEl(id==='themebtn'||id==='menubtn'?'button':'div',{id}); env.byId[id]=e; env.body.appendChild(e); }

await import('../src/js/app.js');
const { store } = window.__exercise; const app = env.byId.app;
const go = (h) => { location.hash = h; window.listeners.hashchange.forEach(f=>f()); };
const fail = (m) => assert.fail(m);
const btn = (txt, root=app) => root.querySelectorAll('button').find(b => b.allText.includes(txt));
// 1. practice: submit an MCQ
go('#/module/infra');
const card = app.querySelector('#q-infra-1');
card.querySelectorAll('input')[1].click();
btn('Submit and check', card).click();
const a = store.lastAttempt('infra-1');
if (!a || a.ratio !== 1) fail('mcq attempt ' + JSON.stringify(a)); else (()=>{})('ok mcq scored', a.final);
if (!/Corrector/.test(app.querySelector('#q-infra-1').allText)) fail('no corrector'); else (()=>{})('ok corrector shown');
// answer key hidden before submit
const c2 = app.querySelector('#q-infra-2');
if (/Corrector|Answer key \(/.test(c2.allText)) fail('key leaked before submit'); else (()=>{})('ok key hidden');
// hints
btn('Show hint 1', c2).click();
if (store.hintsUsed('infra-2') !== 1) fail('hint'); else (()=>{})('ok hint');
// 2. mark understood
go('#/module/infra'); btn('Mark as understood').click();
if (!store.moduleDone('infra')) fail('understood'); else (()=>{})('ok understood');
// 3. mock
go('#/mock');
if (!/webcam/.test(app.allText)) fail('no webcam warning'); else (()=>{})('ok webcam warning');
const startP = btn('Start the mock'); startP.click();
await new Promise(r=>setTimeout(r,20));
const ok = document.querySelectorAll('button').find(b=>b.allText.includes('Start now')); ok.click();
await new Promise(r=>setTimeout(r,20));
const s = store.state.mock.session;
if (!s || s.deadlineAt - s.startedAt !== 105*60000) fail('session'); else (()=>{})('ok mock started 105min');
if (/Correct option|why/i.test(app.allText) && /Correct option/.test(app.allText)) fail('solutions visible in mock'); else (()=>{})('ok no solutions in mock');
app.querySelectorAll('input')[0].click();
if (Object.keys(store.state.mock.session.answers).length !== 1) fail('autosave'); else (()=>{})('ok autosave');
// refresh: simulate reload
const startedAt = s.startedAt;
go('#/'); go('#/mock');
if (store.state.mock.session.startedAt !== startedAt) fail('timer reset'); else (()=>{})('ok refresh keeps start');
if (btn('Start the mock')) fail('second start offered'); else (()=>{})('ok no second mock');
// expired on load
store.update(st => { st.mock.session.deadlineAt = Date.now() - 1000; });
go('#/'); go('#/mock');
await new Promise(r=>setTimeout(r,50));
if (store.state.mock.session || store.state.mock.results.length !== 1 || !store.state.mock.results[0].auto) fail('auto submit on load'); else (()=>{})('ok auto-submit on load', store.state.mock.results[0].scored.total);
go('#/results?id=' + encodeURIComponent(store.state.mock.results[0].id));
if (!/Corrections & full answer key/.test(app.allText) || !/Unanswered/.test(app.allText)) fail('results'); else (()=>{})('ok results page');
go('#/settings');
const bj = store.exportJSON(); store.reset(); if (store.state.mock.results.length) fail('reset');
if (!store.importJSON(bj).ok || store.state.mock.results.length !== 1) fail('import'); else (()=>{})('ok export/import/reset');


// app timers are intentionally left running; node --test isolates each file in its own process
});
