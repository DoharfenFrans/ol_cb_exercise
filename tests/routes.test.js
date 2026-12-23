// Renders every route in the DOM shim and fails on an empty page or an error page.
import test from 'node:test';
import assert from 'node:assert/strict';
import { installDom, mkEl } from './dom-shim.js';

const ROUTES = ['#/', '#/day/1', '#/day/2', '#/module/infra', '#/module/linux', '#/module/bash', '#/module/sql', '#/module/k8s', '#/module/incident', '#/module/comms', '#/module/spoken',
  '#/practice', '#/practice?drill=day1', '#/practice?drill=day2', '#/practice?filter=incorrect', '#/practice?tab=flash', '#/mock', '#/results', '#/reference',
  '#/commands', '#/commands?q=inode', '#/glossary', '#/glossary?q=lock',
  '#/templates', '#/templates?tab=map', '#/templates?tab=map&q=oom', '#/templates?tab=alike', '#/templates?tab=msg', '#/templates?tab=ex', '#/templates?tab=phrases', '#/settings'];

test('every route renders content and none shows the error page', async () => {
  const env = installDom();
  for (const id of ['app', 'nav', 'menu', 'mockbadge', 'themebtn', 'menubtn', 'langbtn']) { const e = mkEl(id.endsWith('btn') ? 'button' : 'div', { id }); env.byId[id] = e; env.body.appendChild(e); }
  await import('../src/js/app.js');
  const app = env.byId.app;
  for (const r of ROUTES) {
    location.hash = r;
    (window.listeners.hashchange || []).forEach((f) => f());
    const t = app.allText;
    assert.ok(t && t.length > 100, `${r} rendered nothing`);
    assert.ok(!/Something went wrong|Page not found/.test(t), `${r} shows an error page: ${t.slice(0, 200)}`);
  }
  // Same pages again in Indonesian mode: nothing may throw or render empty.
  env.byId.langbtn.click();
  for (const r of ROUTES) {
    location.hash = r;
    (window.listeners.hashchange || []).forEach((f) => f());
    const t = app.allText;
    assert.ok(t && t.length > 100, `[id] ${r} rendered nothing`);
    assert.ok(!/Something went wrong/.test(t), `[id] ${r} error page: ${t.slice(0, 200)}`);
  }
  env.byId.langbtn.click();
  location.hash = '#/does-not-exist';
  window.listeners.hashchange.forEach((f) => f());
  assert.match(app.allText, /Page not found/);
  const nav = env.byId.nav.allText;
  for (const label of ['Answer Templates', 'Command Dictionary', 'Glossary', 'Final Mock Assessment']) assert.ok(nav.includes(label), `nav lacks ${label}`);
});
