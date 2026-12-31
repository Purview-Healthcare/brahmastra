/* Browser check: every page for every kind of user (admin, AR team lead, manager, biller, posting, submission and
   their leads), in each theme. Fails when a page shows a script error or an error box, or a menu item opens the
   wrong page.   node tools/browser/crawl.cjs        (THEMES=light,navy,gold for more themes) */
const { chromium } = require("playwright");
const fs = require("fs");
const path = require("path");
const { REPO, prepareDemo, serve, routeCdn } = require("./demo.cjs");
const OUT = path.join(REPO, "tools", "test-results", "crawl"); fs.mkdirSync(OUT, { recursive: true });
const SHOTS = process.env.SHOTS === "1";
const P = (o) => Object.assign({ emp_id: '', name: '', position: 'Agent', function: 'Operations', department: 'AR', also_in_departments: '', status: 'Working', project: 'Sunrise Eye Care', also_on_projects: '', reports_to: 'Tina Lead', shift: '18:30-03:30', location: 'Pune', doj: '2026-03-01', exit_date: null, email: '' }, o);
const FEED = [P({ emp_id: 'E1', name: 'Tina Lead', position: 'Team Lead', reports_to: 'Mo Manager', email: 'tina@purview-healthcare.com' }), P({ emp_id: 'E2', name: 'Arun Agent', email: 'arun@purview-healthcare.com' }),
  P({ emp_id: 'E4', name: 'Snail Post', department: 'Posting', reports_to: 'Paula PostLead', email: 'snail@purview-healthcare.com' }), P({ emp_id: 'E5', name: 'Mark Sub', department: 'Submission', reports_to: 'Sam SubLead', email: 'mark@purview-healthcare.com' }),
  P({ emp_id: 'E6', name: 'Paula PostLead', position: 'Team Lead', department: 'Posting', reports_to: 'Mo Manager', email: 'paula@purview-healthcare.com' }), P({ emp_id: 'E12', name: 'Sam SubLead', position: 'Team Lead', department: 'Submission', reports_to: 'Mo Manager', email: 'sam@purview-healthcare.com' }),
  P({ emp_id: 'E13', name: 'Eva EvLead', position: 'Team Lead', department: 'Eligibility Verification', reports_to: 'Mo Manager', email: 'eva@purview-healthcare.com' }),
  P({ emp_id: 'E10', name: 'Mo Manager', position: 'Manager', department: 'All', project: '', reports_to: '', email: 'mo@purview-healthcare.com' })];
const ROLES = [['admin', null], ['ar-lead', 'tina@purview-healthcare.com'], ['manager', 'mo@purview-healthcare.com'], ['biller', 'arun@purview-healthcare.com'], ['posting', 'snail@purview-healthcare.com'], ['submission', 'mark@purview-healthcare.com'], ['posting-lead', 'paula@purview-healthcare.com'], ['submission-lead', 'sam@purview-healthcare.com'], ['ev-lead', 'eva@purview-healthcare.com']].filter(([r]) => !process.env.ROLES || process.env.ROLES.split(',').includes(r)); // ROLES=admin,biller runs only those, so the crawl can be split
const THEMES = (process.env.THEMES || 'light').split(',');
(async () => {
  const PORT = Number(process.env.BROWSER_PORT) || 8766; // BROWSER_PORT lets two copies of the repo run their checks at once
  const srv = await serve(PORT);
  const url = prepareDemo({ base: "http://localhost:" + PORT });
  const b = await chromium.launch(process.env.CHROME_PATH ? { executablePath: process.env.CHROME_PATH } : {}); const p = await b.newPage({ viewport: { width: 1440, height: 950 } });
  await routeCdn(p);
  await p.route('https://qhbgshnqugxqiwdywsas.supabase.co/**', (r) => r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, rows: FEED }) }));
  await p.route(/brahmastra_live/, (r) => r.fulfill({ status: 404, contentType: 'application/json', body: JSON.stringify({ code: 'PGRST202', message: 'not set up' }) }));
  let errs = []; p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|fonts|net::ERR|brahmastra-api ApiError/.test(m.text())) errs.push('console: ' + m.text().slice(0, 200)); });
  const issues = []; const t = (ms) => p.waitForTimeout(ms);
  const clearModals = async () => { for (let k = 0; k < 4; k++) { const ov = p.locator('.overlay'); if (!(await ov.count())) break; const btn = p.locator('.overlay button:has-text("Later"), .overlay button:has-text("Skip for now"), .overlay button:has-text("Close"), .overlay button:has-text("Cancel")').first(); if (await btn.count()) { await btn.click().catch(() => {}); await t(700); } else break; } };
  /* 2.163.0 (owner, 15 Dec 2026, "check this kind of issues in all app"): no text spills out of its table cell or box onto the
     next one (the ledger's long Brahmastra badge ran over the In AR inventory column). Text that is clipped (overflow hidden,
     ellipsis) or inside a scrolling box is fine; popups, menus and tabs pinned to the screen edge are left out. */
  const spills = () => p.evaluate(() => {
    const out = [], BOX = "td,th,.card,.od-box,.kpi,.tile,.stat,.modal,.ar-tag,.chip-btn,.btn,.badge";
    const clipped = (el, box) => { for (let x = el.parentElement; x && x !== box.parentElement; x = x.parentElement) { const cs = getComputedStyle(x); if (x !== box && /fixed|absolute|sticky/.test(cs.position)) return true; if (/hidden|clip|auto|scroll/.test(cs.overflowX) && x !== box) return true; if (x === box) return /hidden|clip|auto|scroll/.test(cs.overflowX); } return false; };
    for (const el of document.querySelectorAll(".main *, .modal *")) {
      if (out.length >= 6) break;
      if (el.closest(".menu,.bell-menu,.cmdk,.tip,.popover,[role=tooltip],svg,select,option")) continue;
      const own = [...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim()); if (!own) continue;
      const cs = getComputedStyle(el); if (cs.position === "absolute" || cs.position === "fixed" || cs.visibility === "hidden") continue;
      const r = el.getBoundingClientRect(); if (!r.width || !r.height) continue;
      const box = el.parentElement && el.parentElement.closest(BOX); if (!box) continue;
      const bcs = getComputedStyle(box); const b = box.getBoundingClientRect();
      const padR = parseFloat(bcs.paddingRight) || 0;
      if (r.right > b.right + Math.max(2, padR * 0) + 2 && !clipped(el, box)) out.push((el.className || el.tagName) + " in " + (box.className || box.tagName) + ": " + (el.innerText || "").trim().slice(0, 50) + " (+" + Math.round(r.right - b.right) + "px)");
    }
    return out;
  }).catch(() => []);
  const note = (role, where) => { const alerts = []; return p.$$eval('.alert.err', (els) => els.map((e) => e.innerText.slice(0, 160))).then(async (a) => { a.forEach((x) => alerts.push(x)); const sp = await spills(); if (sp.length) alerts.push(...sp.map((x) => 'text spills out: ' + x)); if (errs.length || alerts.length) issues.push({ role, where, errs: errs.slice(0, 5), alerts }); errs = []; }); };
  await p.goto(url); await t(4000);
  await p.click('button:has-text("Load sample data")'); for (let i = 0; i < 15; i++) { await t(3000); if ((await p.innerText('body')).includes('Reports')) break; }
  // roster from the pretend Shastra, then first passwords for everyone
  const tokens = await p.evaluate(async (FEED) => {
    await window.__rpc('roster.syncShastra'); const out = {};
    for (const f of FEED) { const m = (await window.__rpc('auth.lookup', { q: f.name.split(' ')[0] })).matches.find((x) => x.name === f.name); if (!m) { out[f.email] = 'NOT FOUND'; continue; }
      try { await window.__rpc('auth.firstPassword', { user_id: m.id, passHash: await window.__sha('pw-' + f.email) }); } catch (e) {}
      try { out[f.email] = (await window.__rpc('auth.login', { email: f.email, passHash: await window.__sha('pw-' + f.email) })).token; } catch (e) { out[f.email] = 'LOGIN FAILED ' + e.message; } }
    // give the posting / submission people something to work with
    const cl = (await window.__rpc('clients.list')).clients; const sun = cl.find((c) => /Sunrise/.test(c.name)); const us = (await window.__rpc('users.list')).users; const U = (n) => us.find((u) => u.name === n);
    await window.__rpc('clients.saveResponsibility', { client_id: sun.id, dept: 'posting', mode: 'person', lead: U('Snail Post').id, backup: U('Paula PostLead').id });
    await window.__rpc('clients.saveResponsibility', { client_id: sun.id, dept: 'submission', mode: 'person', lead: U('Mark Sub').id, backup: U('Sam SubLead').id });
    // the Workflow tab shows each lead the clients they are set on: AR and EV as well
    await window.__rpc('clients.saveResponsibility', { client_id: sun.id, dept: 'ar', mode: 'person', lead: U('Tina Lead').id });
    await window.__rpc('clients.saveResponsibility', { client_id: sun.id, dept: 'ev', mode: 'person', lead: U('Eva EvLead').id });
    return out;
  }, FEED);
  await p.evaluate(() => window.__flush());
  const adminToken = await p.evaluate(() => sessionStorage.getItem('brahmastra2:token'));
  console.log('TOKENS:', Object.entries(tokens).map(([k, v]) => k.split('@')[0] + ':' + (v.length > 20 ? 'ok' : v)).join(' '));
  for (const theme of THEMES) for (const [role, email] of ROLES) {
    const tok = email ? tokens[email] : adminToken;
    await p.evaluate(([tok, theme]) => { sessionStorage.setItem('brahmastra2:token', tok); localStorage.setItem('brahmastra:prefs', JSON.stringify({ theme, text: 'normal' })); }, [tok, theme]);
    await p.goto(url + '#/'); await p.reload(); await t(5000); await clearModals(); errs = [];
    if (!(await p.$('.nav'))) { const why = await p.evaluate(async () => { try { await window.__rpc('auth.me'); return 'auth.me ok'; } catch (e) { return 'auth.me failed: ' + e.message; } }); console.log('  ' + role + ' not signed in: ' + why + ' · token ' + String(tok).slice(0, 12)); }
    const tops = p.locator('.nav > button, .nav > .nav-group > button');
    const nTop = await tops.count();
    const tabs = []; for (let i = 0; i < nTop; i++) tabs.push((await tops.nth(i).innerText()).replace(/\d+$/, '').trim());
    console.log(`[${theme}] ${role}: ${tabs.join(' | ')}`);
    await note(role, 'landing'); if (SHOTS) await p.screenshot({ path: `${OUT}/${theme}-${role}-0-landing.png` });
    const perTab = async (label, i, j) => {
      await note(role, label); if (SHOTS && theme === 'light') await p.screenshot({ path: `${OUT}/${theme}-${role}-${i + 1}${j != null ? '-' + j : ''}-${label.replace(/[^a-z]+/gi, '_')}.png`, fullPage: false });
      // inside My day & reports: every page of the side menu, and each date preset
      if (/reports/i.test(label)) {
        const items = await p.$$eval('.rh-it', (x) => x.map((e) => e.querySelector('.t').innerText));
        for (let j = 0; j < items.length; j++) { await p.locator('.rh-it').nth(j).click(); await t(2500); await note(role, 'reports/' + items[j]); }
        for (const k of ['This week', 'This month', 'Custom', 'Today']) { const btn = p.locator('.drange button:has-text("' + k + '")').first(); if (await btn.count()) { await btn.click(); await t(1200); await note(role, 'reports date ' + k); } }
      }
      if (/^Claims$/.test(label)) { const row = p.locator('table.t tbody tr.click').first(); if (await row.count()) { await row.click(); await t(2200); await note(role, 'claim drawer'); if (SHOTS && theme === 'light') await p.screenshot({ path: `${OUT}/${theme}-${role}-claim-drawer.png` }); await p.keyboard.press('Escape'); await t(500); const x = p.locator('button:has-text("Close")').first(); if (await x.count()) await x.click().catch(() => {}); } }
      if (/^Dashboard$/.test(label)) for (const k of ['Today', 'This week', 'Custom', 'All time']) { const btn = p.locator('.drange button:has-text("' + k + '")').first(); if (await btn.count()) { await btn.click(); await t(1500); await note(role, 'dashboard date ' + k); } }
    };
    for (let i = 0; i < nTop; i++) {
      await clearModals(); await tops.nth(i).click({ timeout: 8000 }).catch(() => {}); await t(700);
      const m = await p.locator('.nav .menu button').count();
      // To do is a list, not a menu of pages: look at it open, then close it
      if (/^To do/.test(tabs[i])) { await note(role, 'To do'); await p.keyboard.press('Escape'); await t(300); continue; }
      if (m) {
        const items = []; for (let j = 0; j < m; j++) items.push((await p.locator('.nav .menu button').nth(j).innerText()).replace(/\d+$/, '').trim());
        console.log(`  [${theme}] ${role} ${tabs[i]} > ${items.join(' · ')}`);
        for (let j = 0; j < items.length; j++) {
          if (!(await p.locator('.nav .menu button').count())) { await tops.nth(i).click().catch(() => {}); await t(400); }
          await p.locator('.nav .menu button').nth(j).click({ timeout: 8000 }).catch(() => {}); await t(2600); await clearModals();
          const h1 = await p.locator('.main h1').first().innerText().catch(() => '');
          // the start page (Reports since 2.166.0) opened instead of the item asked for
          if (/^(Dashboard|People|Reports)$/.test(h1) && !/^(Dashboard|People|Reports)$/.test(items[j])) issues.push({ role, where: tabs[i] + ' > ' + items[j], alerts: ['opened the start page instead of ' + items[j]] });
          await perTab(items[j], i, j);
        }
      } else { await t(1900); await clearModals(); await perTab(tabs[i], i); }
    }
    // the Workflow side tab: each chart of the first client, for everyone who has it
    if (await p.locator('.wf-tab').count()) { await p.click('.wf-tab').catch(() => {}); await t(1200); const k = await p.locator('.wf-tabs button').count(); if (!(await p.locator('.wf-panel').count())) issues.push({ role, where: 'workflow', alerts: ['the side tab did not open'] });
      for (let i = 0; i < k; i++) { await p.locator('.wf-tabs button').nth(i).click(); await t(250); const cut = await p.$$eval('.wf-n', (x) => x.filter((n) => n.scrollHeight > n.clientHeight + 1).map((n) => n.innerText.slice(0, 40))); if (cut.length) issues.push({ role, where: 'workflow', alerts: cut.map((x) => 'text cut in a box: ' + x) }); await note(role, 'workflow ' + i); }
      console.log(`  [${theme}] ${role} side tab Workflow: ${k} chart(s)`); await p.keyboard.press('Escape'); await t(300); }
    await p.evaluate(() => { location.hash = '#/settings'; }); await t(2000); await note(role, 'settings');
    if (SHOTS && theme === 'light') await p.screenshot({ path: `${OUT}/${theme}-${role}-settings.png`, fullPage: true });
    await p.click('.topbar .btn.sm').catch(() => {}); await t(500);
    const menu = await p.innerText('.menu').catch(() => ''); if (/Change password/.test(menu)) issues.push({ role, where: 'menu', alerts: ['Change password still in menu'] });
  }
  console.log('\nISSUES: ' + issues.length); for (const x of issues) console.log(JSON.stringify(x));
  await b.close(); srv.close();
})();
