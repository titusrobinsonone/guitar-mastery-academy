// State, persistence, cross-device sync, mastery engine and daily planner.
import * as React from 'react';
import { SKILLS, SKILL, Skill, SONG_SEED, DOM_KEYS, EXAM_KINDS, AEROBICS_DAYS } from './data';

// ---------- dates
export const pad = (n: number) => String(n).padStart(2, '0');
export const dstr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const today = () => dstr(new Date());
export const dnum = (s: string) => { const [y, m, d] = s.split('-').map(Number); return Math.round(Date.UTC(y, m - 1, d) / 864e5); };
export const addDays = (s: string, n: number) => { const [y, m, d] = s.split('-').map(Number); return dstr(new Date(y, m - 1, d + n)); };
export const uid = () => Math.random().toString(36).slice(2, 10);
export const fmtDay = (s: string) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d).toLocaleDateString(undefined, { month: 'short', day: 'numeric' }); };

// ---------- state
export type Rec = { k: { step: number; due: string; hist: any[] }; p: { step: number; due: string; hist: any[] }; placed?: number; conf?: number; delayed: any[] };
export const PARTS = ['core', 'skills', 'log', 'journal', 'lib', 'exams'] as const;
export type Part = (typeof PARTS)[number];
export function defaults(): any {
  return {
    core: { created: today(), settings: { minutes: 90, theme: 'dark', lefty: false, inst: 'guitar', tuning: 'standard', volume: 0.8, speed: 1, sargam: false }, placement: null, plan: null, tutor: [] },
    skills: {},
    log: { days: {}, fb: {}, ear: {}, tech: {}, aero: {} },
    journal: { entries: [], reflections: [] },
    lib: { songs: SONG_SEED.map(([t, a, l], i) => ({ id: 's' + i, t, a, lang: l, key: '', sig: '', bpm: '', prog: '', nns: '', tech: '', diff: 0, status: 'Not started', steps: [], m: [0, 0, 0, 0, 0, 0], notes: '', trans: '' })), tones: [], books: {} },
    exams: { hist: [] },
    meta: { core: 0, skills: 0, log: 0, journal: 0, lib: 0, exams: 0 },
  };
}
const LS = 'gma.v1';
const DEV = (() => { try { let d = localStorage.getItem('gma.dev'); if (!d) { d = uid(); localStorage.setItem('gma.dev', d); } return d; } catch { return uid(); } })();
function loadLocal() {
  try {
    const raw = localStorage.getItem(LS);
    if (raw) { const s = JSON.parse(raw); const d = defaults(); for (const p of PARTS) if (!s[p]) s[p] = d[p]; s.meta = { ...d.meta, ...(s.meta || {}) }; s.core.settings = { ...d.core.settings, ...s.core.settings }; return s; }
  } catch {}
  return defaults();
}
export const S: { state: any; ver: number; sync: { status: string; last: number; msg: string } } = { state: loadLocal(), ver: 0, sync: { status: 'starting', last: 0, msg: '' } };
const bootMeta = { ...S.state.meta };
const listeners = new Set<() => void>();
const emit = () => { S.ver++; listeners.forEach((l) => l()); };
export function useStore() {
  React.useSyncExternalStore((cb: any) => { listeners.add(cb); return () => listeners.delete(cb); }, () => S.ver);
  return S.state;
}
let lsTimer: any = null;
function persistLocal() {
  clearTimeout(lsTimer);
  lsTimer = setTimeout(() => { try { localStorage.setItem(LS, JSON.stringify(S.state)); } catch {} }, 300);
}
const dirty = new Set<Part>();
export function mut(part: Part, fn: (d: any) => void) {
  const d = JSON.parse(JSON.stringify(S.state[part]));
  fn(d);
  S.state = { ...S.state, [part]: d, meta: { ...S.state.meta, [part]: Date.now() } };
  dirty.add(part); persistLocal(); schedulePush(); emit();
}
export const setting = (k: string) => S.state.core.settings[k];
export const setSetting = (k: string, v: any) => mut('core', (c) => { c.settings[k] = v; });

// ---------- sync (Claude artifact storage, private per signed-in person)
let col: any = null, pushTimer: any = null, pushing = false, definitive = false;
function setSync(status: string, msg = '') { S.sync = { ...S.sync, status, msg, last: status === 'synced' ? Date.now() : S.sync.last }; emit(); }
function schedulePush() { if (col) { clearTimeout(pushTimer); pushTimer = setTimeout(push, 1800); } else if (gh) { clearTimeout(pushTimer); pushTimer = setTimeout(() => ghSync(), 2500); } }
function trimForSync(part: Part, data: any) {
  let json = JSON.stringify(data);
  if (json.length < 230000) return json;
  const d = JSON.parse(json);
  if (part === 'log') { const keys = Object.keys(d.days).sort(); for (const k of keys.slice(0, Math.floor(keys.length / 3))) delete d.days[k]; }
  if (part === 'journal') d.entries = d.entries.slice(-150);
  if (part === 'exams') d.hist = d.hist.slice(-12);
  if (part === 'core') d.tutor = [];
  json = JSON.stringify(d);
  return json.length < 250000 ? json : null;
}
async function push() {
  if (!col || pushing || !definitive) return;
  pushing = true;
  try {
    while (dirty.size) {
      const part = dirty.values().next().value as Part;
      dirty.delete(part);
      const json = trimForSync(part, S.state[part]);
      if (!json) { setSync('error', 'One section is too large to sync. Export a backup and trim old entries.'); continue; }
      setSync('syncing');
      await col.doc('gma-' + part).set({ t: S.state.meta[part], json, dev: DEV });
    }
    setSync('synced');
  } catch (e: any) {
    const code = e?.code || '';
    setSync(code === 'invalid_argument' ? 'readonly' : 'error', code === 'quota_exceeded' ? 'Storage is full.' : code === 'invalid_argument' ? 'This view cannot save to the cloud. Progress is kept on this device.' : 'Could not reach cloud storage. Will retry on the next change.');
  }
  pushing = false;
}
function adopt(part: Part, data: any) {
  try {
    const val = data.data ?? JSON.parse(data.json);
    S.state = { ...S.state, [part]: val, meta: { ...S.state.meta, [part]: data.t } };
    if (part === 'core') { const d = defaults(); S.state.core.settings = { ...d.core.settings, ...S.state.core.settings }; }
    dirty.delete(part); persistLocal();
  } catch {}
}
// ---------- sync outside Claude: a private GitHub gist, one JSON file per section
const GH_KEY = 'gma.gh', GH_DESC = 'Guitar Mastery Academy sync data';
let gh: { token: string; gist: string; login?: string } | null = null, ghBusy = false, ghAgain = false, ghStarted = false;
export const inClaude = () => !!(window as any).claude?.use;
export const ghInfo = () => (gh && gh.gist ? { gist: gh.gist, login: gh.login || '' } : null);
async function ghApi(path: string, init: any = {}) {
  const r = await fetch('https://api.github.com' + path, { ...init, cache: 'no-store', headers: { Accept: 'application/vnd.github+json', Authorization: 'Bearer ' + gh!.token, ...(init.body ? { 'Content-Type': 'application/json' } : {}) } });
  if (!r.ok) { const e: any = new Error('GitHub ' + r.status); e.status = r.status; throw e; }
  return r.json();
}
async function ghRead() {
  const g = await ghApi('/gists/' + gh!.gist); const out: Record<string, any> = {};
  for (const part of PARTS) {
    const f = g.files?.['gma-' + part + '.json']; if (!f) continue;
    let txt = f.content; if (f.truncated && f.raw_url) txt = await (await fetch(f.raw_url)).text();
    try { const v = JSON.parse(txt); if (v && typeof v.t === 'number' && v.data && typeof v.data === 'object') out[part] = v; } catch {}
  }
  return out;
}
// mode: merge = newest edit of each section wins; remote = GitHub replaces this device; local = this device replaces GitHub
async function ghSync(mode: 'merge' | 'remote' | 'local' = 'merge') {
  if (!gh || !gh.gist) return;
  if (ghBusy) { ghAgain = true; return; }
  ghBusy = true; setSync('syncing');
  let sent: Part[] = [];
  try {
    const remote = await ghRead();
    for (const part of PARTS) {
      const r = remote[part]; const local = S.state.meta[part] || 0;
      if (!r) { if (local > 0) dirty.add(part); continue; }
      if (mode === 'local') { dirty.add(part); continue; }
      if (r.t === local) { dirty.delete(part); continue; }
      if (mode === 'remote' || r.t > local || (!definitive && bootMeta[part] === 0)) adopt(part, r); else dirty.add(part);
    }
    definitive = true;
    if (dirty.size) {
      sent = Array.from(dirty); dirty.clear();
      const files: Record<string, any> = {};
      for (const part of sent) { const json = trimForSync(part, S.state[part]); if (json) files['gma-' + part + '.json'] = { content: `{"t":${S.state.meta[part]},"dev":"${DEV}","data":${json}}` }; }
      if (Object.keys(files).length) await ghApi('/gists/' + gh.gist, { method: 'PATCH', body: JSON.stringify({ files }) });
      sent = [];
    }
    setSync('synced');
  } catch (e: any) {
    for (const p of sent) dirty.add(p);
    if (e?.status === 401) setSync('error', 'GitHub rejected the saved token. It may have expired: create a new one and connect again in Settings.');
    else if (e?.status === 404) setSync('error', 'The sync gist was not found. Disconnect and connect again in Settings to create a new one.');
    else if (e?.status === 403) setSync('error', 'GitHub refused the request (rate limit or missing gist permission). It will retry later.');
    else setSync('offline', 'GitHub cannot be reached. Changes are kept on this device and sent when you are back online.');
  }
  ghBusy = false;
  if (ghAgain) { ghAgain = false; schedulePush(); }
}
function ghStart() {
  if (ghStarted) return; ghStarted = true;
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') ghSync(); });
  window.addEventListener('online', () => ghSync());
  setInterval(() => { if (document.visibilityState === 'visible') ghSync(); }, 120000);
}
export const syncNow = () => ghSync();
export type GhConnect = { ok?: boolean; error?: string; conflict?: boolean };
export async function connectGitHub(token: string, choice?: 'merge' | 'remote' | 'local'): Promise<GhConnect> {
  token = token.trim();
  if (!/^[A-Za-z0-9_]{20,255}$/.test(token)) return { error: 'That does not look like a GitHub token. Paste the whole token, with nothing before or after it.' };
  const prev = gh; gh = { token, gist: '' };
  try {
    const me = await ghApi('/user'); gh.login = me.login;
    let found: any = null;
    for (let page = 1; page <= 3 && !found; page++) { const list = await ghApi('/gists?per_page=100&page=' + page); found = list.find((g: any) => g.description === GH_DESC) || null; if (list.length < 100) break; }
    if (!found) found = await ghApi('/gists', { method: 'POST', body: JSON.stringify({ description: GH_DESC, public: false, files: { 'README.md': { content: 'Practice data for Guitar Mastery Academy. The app edits these files; do not change them by hand.' } } }) });
    gh.gist = found.id;
    const remote = await ghRead();
    const hasRemote = Object.keys(remote).length > 0; const hasLocal = PARTS.some((p) => S.state.meta[p] > 0);
    const differs = PARTS.some((p) => (remote[p]?.t || 0) !== (S.state.meta[p] || 0));
    if (hasRemote && hasLocal && differs && !choice) { gh = prev; return { conflict: true }; }
    if (choice === 'local') { const now = Date.now(); const meta: any = { ...S.state.meta }; for (const p of PARTS) meta[p] = now; S.state = { ...S.state, meta }; persistLocal(); }
    try { localStorage.setItem(GH_KEY, JSON.stringify(gh)); } catch {}
    definitive = false; ghStart();
    await ghSync(choice || (hasLocal ? 'merge' : 'remote'));
    return S.sync.status === 'synced' ? { ok: true } : { error: S.sync.msg || 'Connected, but the first sync did not finish. It will retry.' };
  } catch (e: any) {
    gh = prev;
    return { error: e?.status === 401 ? 'GitHub rejected that token. Check it was copied in full and has not expired.' : e?.status === 403 || e?.status === 404 ? 'The token works but is not allowed to use gists. Create it with only the "gist" box ticked.' : 'GitHub could not be reached. Check your connection and try again.' };
  }
}
export function disconnectGitHub() { gh = null; try { localStorage.removeItem(GH_KEY); } catch {} setSync('local', 'Connect GitHub in Settings to sync between devices.'); }
function initGitHub() {
  try { const raw = localStorage.getItem(GH_KEY); const v = raw ? JSON.parse(raw) : null; if (v && v.token && v.gist) gh = v; } catch {}
  if (gh) { ghStart(); ghSync(); } else setSync('local', 'Connect GitHub in Settings to sync between devices.');
}
export async function initSync() {
  try {
    let cl = (window as any).claude;
    if (!cl?.use) {
      initGitHub();
      if (gh) return;
      await new Promise((r) => setTimeout(r, 1500)); // a Claude frame may expose its runtime a moment after load
      cl = (window as any).claude; if (!cl?.use || gh) return;
    }
    const [db, user] = await Promise.all([cl.use('db'), cl.use('user')]);
    if (!db || !user) return setSync('local', 'Cloud storage is not available in this view.');
    const id = await user.id();
    if (!id) return setSync('local', 'Sign in to Claude to sync between devices.');
    col = db.collection('data/users/' + id);
    const timer = setTimeout(() => { if (!definitive) setSync('offline', 'Cloud storage cannot be reached yet. Changes are kept on this device.'); }, 10000);
    col.onSnapshot((snap: any) => {
      let changed = false;
      const seen = new Set<string>();
      for (const doc of snap.docs) {
        const part = doc.id.replace('gma-', '') as Part;
        if (!PARTS.includes(part)) continue;
        seen.add(part);
        const data = doc.data();
        if (!data || typeof data.json !== 'string') continue;
        const local = S.state.meta[part] || 0;
        if (data.t === local) continue;
        if (data.t > local || (!definitive && bootMeta[part] === 0)) { adopt(part, data); changed = true; }
        else dirty.add(part);
      }
      if (!snap.metadata?.fromCache && !definitive) {
        definitive = true; clearTimeout(timer);
        for (const p of PARTS) if (!seen.has(p) && S.state.meta[p] > 0) dirty.add(p);
        if (dirty.size) push(); else setSync('synced');
      } else if (definitive && dirty.size) schedulePush();
      if (changed) emit();
    }, (e: any) => { clearTimeout(timer); setSync('error', e?.code === 'revoked' ? 'Access to cloud storage changed.' : 'Cloud storage stopped responding. Changes are kept on this device.'); });
  } catch { setSync('local', 'Cloud storage is not available in this view.'); }
}
export function exportJSON() { return JSON.stringify({ app: 'guitar-mastery-academy', v: 1, exported: new Date().toISOString(), state: S.state }, null, 1); }
export function importJSON(text: string): string | null {
  let o: any;
  try { o = JSON.parse(text); } catch { return 'That file is not valid JSON.'; }
  const st = o?.state || o;
  if (!st || typeof st !== 'object' || !st.core || !st.skills || !st.core.settings) return 'That file is not a Guitar Mastery Academy backup.';
  const d = defaults();
  const now = Date.now();
  const next: any = { meta: {} };
  for (const p of PARTS) { next[p] = st[p] && typeof st[p] === 'object' ? st[p] : d[p]; next.meta[p] = now; dirty.add(p); }
  next.core.settings = { ...d.core.settings, ...next.core.settings };
  S.state = next; persistLocal(); schedulePush(); emit();
  return null;
}
export function resetAll() { const d = defaults(); const now = Date.now(); for (const p of PARTS) { d.meta[p] = now; dirty.add(p); } S.state = d; persistLocal(); schedulePush(); emit(); }

// ---------- mastery engine
const K_STEPS = [1, 3, 7, 14, 30, 60, 120];
const P_STEPS = [2, 5, 10, 21, 45, 90];
export const LEVELS = ['Not started', 'Learning', 'Proficient', 'Mastered'];
const emptyRec = (): Rec => ({ k: { step: 0, due: '', hist: [] }, p: { step: 0, due: '', hist: [] }, delayed: [] });
export const recOf = (st: any, id: string): Rec => st.skills[id] || emptyRec();
export function thrOf(sk: Skill) { return sk.thr ?? (sk.dom === 'ear' || sk.dom === 'rhythm' ? 0.85 : 0.9); }
export function minQ(sk: Skill) { const t = sk.drill?.[0] || ''; return ['earMelody', 'earProg', 'earKey', 'earMod', 'fbFindAll', 'fbChordTones', 'fbBox', 'fbScale1'].includes(t) ? 6 : 8; }
export const FLUENT_MS = 4500;
export function level(sk: Skill, r: Rec): number {
  const ks = sk.drill ? r.k.step : 99;
  const ps = sk.prac ? (r.p.step >= 3 ? 4 : r.p.step >= 1 ? 2 : 0) : 99;
  const eff = Math.min(ks, ps);
  if (eff >= 4) return 3;
  if (eff >= 2) return 2;
  return r.k.hist.length || r.p.hist.length ? 1 : 0;
}
export const levelOf = (st: any, id: string) => level(SKILL[id], recOf(st, id));
export const unlocked = (st: any, sk: Skill) => sk.pre.every((p) => levelOf(st, p) >= 2);
export function accOf(r: Rec, last = 3) { const h = r.k.hist.slice(-last); const n = h.reduce((s, x) => s + x[2], 0); return n ? h.reduce((s, x) => s + x[1], 0) / n : null; }
export function dueOf(sk: Skill, r: Rec): string { const ds = [sk.drill && r.k.step > 0 ? r.k.due : '', sk.prac && r.p.step > 0 ? r.p.due : ''].filter(Boolean).sort(); return ds[0] || ''; }
export const isDue = (sk: Skill, r: Rec) => { const d = dueOf(sk, r); return !!d && dnum(d) <= dnum(today()); };
function bumpDay(l: any, dom: string, c: number, n: number) { const day = today(); const d = (l.days[day] = l.days[day] || { min: 0, k: {} }); const cur = d.k[dom] || [0, 0]; d.k[dom] = [cur[0] + c, cur[1] + n]; }

export type KResult = { passed: boolean; advanced: boolean; msg: string };
export function recordK(id: string, c: number, n: number, medMs: number): KResult {
  const sk = SKILL[id];
  const day = today();
  const acc = n ? c / n : 0;
  const thr = thrOf(sk);
  const needFast = sk.drill?.[0] === 'fbName';
  const fastOk = !needFast || medMs <= FLUENT_MS;
  const enough = n >= minQ(sk);
  let res: KResult = { passed: false, advanced: false, msg: '' };
  mut('skills', (d) => {
    const r: Rec = (d[id] = d[id] || emptyRec());
    r.k.hist.push([day, c, n, Math.round(medMs)]);
    if (r.k.hist.length > 40) r.k.hist.shift();
    if (!enough) { res.msg = `Logged. A session needs at least ${minQ(sk)} questions to count toward mastery.`; return; }
    const review = r.k.step > 0 && !!r.k.due && dnum(day) >= dnum(r.k.due);
    if (acc >= thr && fastOk) {
      res.passed = true;
      if (r.k.step === 0 || review) {
        if (review) r.delayed.push([day, 1]);
        r.k.step++; res.advanced = true;
        const gap = K_STEPS[Math.min(r.k.step - 1, K_STEPS.length - 1)];
        r.k.due = addDays(day, gap);
        res.msg = r.k.step >= 4 ? `Passed a delayed reassessment. Next review in ${gap} days.` : `Passed (${Math.round(acc * 100)}%). To prove it sticks, the next assessment opens in ${gap} day${gap > 1 ? 's' : ''}.`;
      } else res.msg = `Passed again today. It will count toward mastery when the next assessment opens on ${fmtDay(r.k.due)}.`;
    } else {
      if (review) { r.delayed.push([day, 0]); r.k.step = Math.max(1, r.k.step - 1); r.k.due = addDays(day, 1); }
      res.msg = acc >= thr ? `Accurate (${Math.round(acc * 100)}%) but too slow: median ${(medMs / 1000).toFixed(1)} s, target ${(FLUENT_MS / 1000).toFixed(1)} s. Speed is part of knowing the neck.` : `${Math.round(acc * 100)}%. The pass mark is ${Math.round(thr * 100)}%.` + (review ? ' This was a delayed reassessment, so the skill steps back one stage and returns tomorrow.' : '');
    }
    if (r.delayed.length > 30) r.delayed.shift();
  });
  mut('log', (l) => bumpDay(l, sk.dom, c, n));
  return res;
}
export function recordP(id: string, rating: number, allMet: boolean, bpm = 0): KResult {
  const day = today();
  let res: KResult = { passed: false, advanced: false, msg: '' };
  mut('skills', (d) => {
    const r: Rec = (d[id] = d[id] || emptyRec());
    r.p.hist.push([day, rating, bpm, allMet ? 1 : 0]);
    if (r.p.hist.length > 40) r.p.hist.shift();
    const review = r.p.step > 0 && !!r.p.due && dnum(day) >= dnum(r.p.due);
    if (rating >= 4 && allMet) {
      res.passed = true;
      if (r.p.step === 0 || review) {
        if (review) r.delayed.push([day, 1]);
        r.p.step++; res.advanced = true;
        const gap = P_STEPS[Math.min(r.p.step - 1, P_STEPS.length - 1)];
        r.p.due = addDays(day, gap);
        res.msg = `Practical evidence recorded (self-assessed). Play it again in ${gap} days to confirm it has stuck.`;
      } else res.msg = `Recorded. The next counted check opens on ${fmtDay(r.p.due)}.`;
    } else {
      if (review) { r.delayed.push([day, 0]); r.p.step = Math.max(1, r.p.step - 1); r.p.due = addDays(day, 1); }
      res.msg = 'Recorded as not yet met. This stays in your plan until every criterion is met at a rating of 4 or more.';
    }
    r.conf = rating;
  });
  return res;
}
export function placeOut(ids: string[], practical: boolean) {
  mut('skills', (d) => {
    for (const id of ids) {
      const r: Rec = (d[id] = d[id] || emptyRec());
      r.placed = 1;
      if (practical) { if (r.p.step < 1) { r.p.step = 1; r.p.due = addDays(today(), 3); } if (SKILL[id].drill && r.k.step < 2) { r.k.step = 2; r.k.due = addDays(today(), 3); } }
      else { if (r.k.step < 2) { r.k.step = 2; r.k.due = addDays(today(), 3); } if (SKILL[id].prac && r.p.step < 1) { r.p.step = 1; r.p.due = addDays(today(), 3); } }
    }
  });
}
export function logMinutes(min: number, dom?: string) {
  if (min <= 0) return;
  mut('log', (l) => { const day = today(); const d = (l.days[day] = l.days[day] || { min: 0, k: {} }); d.min = Math.round((d.min + min) * 10) / 10; if (dom) { d.t = d.t || {}; d.t[dom] = Math.round(((d.t[dom] || 0) + min) * 10) / 10; } });
}
export function logFb(pos: [number, number], ok: boolean, ms: number) {
  mut('log', (l) => {
    const k = pos[0] + '-' + pos[1]; const c = l.fb[k] || [0, 0, 0];
    l.fb[k] = [c[0] + (ok ? 1 : 0), c[1] + (ok ? 0 : 1), c[2] + Math.min(ms, 15000)];
    const day = today(); const d = (l.days[day] = l.days[day] || { min: 0, k: {} }); const f = d.fb || [0, 0]; if (ok) d.fb = [f[0] + Math.min(ms, 15000), f[1] + 1];
  });
}
export function logMiss(type: string, prompt: string, yours: string, correct: string) {
  mut('log', (l) => { l.miss = [...(l.miss || []), { t: type, p: String(prompt).slice(0, 180), y: String(yours).slice(0, 70), c: String(correct).slice(0, 70), d: today() }].slice(-12); });
}
export function logEar(type: string, tag: string, chosen: string, ok: boolean) {
  mut('log', (l) => { const e = (l.ear[type] = l.ear[type] || { n: 0, c: 0, x: {} }); e.n++; if (ok) e.c++; else if (tag && chosen) { const k = tag + '>' + chosen; e.x[k] = (e.x[k] || 0) + 1; } });
}

// ---------- derived views
export function domainStats(st: any) {
  const out: Record<string, { pts: number; n: number; mastered: number; prof: number; learning: number; acc: number | null }> = {};
  for (const d of DOM_KEYS) out[d] = { pts: 0, n: 0, mastered: 0, prof: 0, learning: 0, acc: null };
  const accSum: Record<string, [number, number]> = {};
  for (const sk of SKILLS) {
    const r = recOf(st, sk.id); const lv = level(sk, r); const o = out[sk.dom];
    o.n++; o.pts += [0, 0.25, 0.6, 1][lv];
    if (lv === 3) o.mastered++; else if (lv === 2) o.prof++; else if (lv === 1) o.learning++;
    const h = r.k.hist.slice(-3); for (const x of h) { const a = (accSum[sk.dom] = accSum[sk.dom] || [0, 0]); a[0] += x[1]; a[1] += x[2]; }
  }
  for (const d of DOM_KEYS) if (accSum[d]?.[1]) out[d].acc = accSum[d][0] / accSum[d][1];
  return out;
}
export function currentMonth(st: any) {
  const m = SKILLS.filter((s) => levelOf(st, s.id) < 2).map((s) => s.mo);
  return m.length ? Math.min(...m) : 24;
}
export const paceMonth = (st: any) => Math.min(24, Math.floor((dnum(today()) - dnum(st.core.created)) / 30.4) + 1);
export function dueList(st: any) { return SKILLS.filter((s) => isDue(s, recOf(st, s.id))); }
export function retention(st: any) { let ok = 0, n = 0; for (const id in st.skills) for (const d of st.skills[id].delayed || []) { n++; ok += d[1]; } return { ok, n }; }
export function streak(st: any) { let n = 0; let d = today(); if (!(st.log.days[d]?.min > 0)) d = addDays(d, -1); while (st.log.days[d]?.min > 0) { n++; d = addDays(d, -1); } return n; }
export function nextAerobics(st: any) {
  for (let w = 1; w <= 52; w++) for (let d = 1; d <= 7; d++) if (!st.log.aero[w + '-' + d]) return { w, d, tech: AEROBICS_DAYS[d - 1] };
  return { w: 52, d: 7, tech: AEROBICS_DAYS[6] };
}
export function examDue(st: any) {
  const start = dnum(st.core.created); const now = dnum(today());
  return Object.entries(EXAM_KINDS).filter(([k]) => k !== 'daily').map(([k, e]) => {
    const last = [...st.exams.hist].reverse().find((h: any) => h.kind === k);
    const base = last ? dnum(last.date) : start;
    const due = base + e.every;
    return { kind: k, n: e.n, inDays: due - now };
  }).sort((a, b) => a.inDays - b.inDays);
}
export function weakTags(st: any): Record<string, number> {
  const out: Record<string, number> = {};
  const cut = dnum(today()) - 7;
  for (const e of st.journal.entries) if (dnum(e.date) >= cut) for (const t of e.tags || []) out[t] = (out[t] || 0) + 1;
  const lastExam = st.exams.hist[st.exams.hist.length - 1];
  if (lastExam) for (const [d, v] of Object.entries(lastExam.byDom || {}) as any) if (v[1] >= 2 && v[0] / v[1] < 0.7) out[d] = (out[d] || 0) + 2;
  return out;
}

// ---------- planner
export type Block = { id: string; slot: string; dom: string; skill?: string; mode: string; mins: number; done?: boolean; res?: string; review?: boolean };
const TEMPLATES: Record<number, [string, number][]> = {
  15: [['earmix', 5], ['know', 5], ['tech', 5]],
  30: [['earmix', 7], ['know', 7], ['tech', 8], ['apply', 8]],
  45: [['earmix', 9], ['theory', 7], ['fret', 7], ['tech', 10], ['apply', 12]],
  60: [['ear', 9], ['rhythm', 4], ['theory', 8], ['fret', 7], ['tech', 12], ['improv', 10], ['spec', 10]],
  90: [['ear', 14], ['rhythm', 5], ['theory', 10], ['fret', 10], ['aero', 8], ['tech', 8], ['improv', 12], ['spec', 14], ['song', 9]],
  120: [['ear', 16], ['rhythm', 6], ['theory', 12], ['fret', 12], ['aero', 10], ['tech', 12], ['improv', 16], ['spec', 18], ['song', 18]],
};
export function buildPlan(st: any, minutes: number): Block[] {
  const day = dnum(today());
  const weak = weakTags(st);
  const used = new Set<string>();
  const tpl = TEMPLATES[minutes] || TEMPLATES[90];
  let reviews = 0;
  const maxReviews = Math.ceil(tpl.length / 2);
  const slotDoms = (slot: string): string[] => {
    switch (slot) {
      case 'ear': return ['ear', 'rhythm'];
      case 'rhythm': return ['rhythm', 'ear'];
      case 'earmix': return day % 3 === 0 ? ['rhythm', 'ear'] : ['ear', 'rhythm'];
      case 'theory': return ['theory', 'harmony'];
      case 'fret': return ['fret'];
      case 'know': return day % 2 ? ['theory', 'harmony', 'fret'] : ['fret', 'theory', 'harmony'];
      case 'tech': case 'aero': return ['tech'];
      case 'improv': return ['improv'];
      case 'spec': return day % 2 ? ['worship', 'finger'] : ['finger', 'worship'];
      case 'apply': return day % 2 ? ['improv', 'worship', 'finger', 'live'] : ['finger', 'worship', 'improv', 'live'];
      case 'song': return ['live'];
    }
    return [];
  };
  const pick = (doms: string[]) => {
    let best: Skill | null = null, bs = -1, bReview = false;
    for (const sk of SKILLS) {
      const di = doms.indexOf(sk.dom);
      if (di < 0 || used.has(sk.id) || !unlocked(st, sk)) continue;
      const r = recOf(st, sk.id); const lv = level(sk, r); const due = isDue(sk, r);
      let s = 0;
      if (due) s = reviews < maxReviews ? 100 + Math.min(30, day - dnum(dueOf(sk, r))) : 30;
      else if (lv === 1) s = 60 + (1 - (accOf(r) ?? 0.5)) * 20;
      else if (lv === 0) s = 45 - sk.mo;
      else if (lv === 2) s = 5; else s = 1;
      if (lv < 2 && !due && r.k.step > 0 && r.k.due && dnum(r.k.due) > day && (!sk.prac || r.p.step > 0)) s = 8; // waiting for its spaced reassessment
      s += (weak[sk.dom] || 0) * 8 - di * 6;
      if (s > bs) { bs = s; best = sk; bReview = due; }
    }
    if (best && bReview) reviews++;
    return best ? { sk: best, review: bReview } : null;
  };
  const blocks: Block[] = [];
  for (const [slot, mins] of tpl) {
    if (slot === 'aero') { blocks.push({ id: uid(), slot, dom: 'tech', mode: 'aerobics', mins }); continue; }
    if (slot === 'song') { blocks.push({ id: uid(), slot, dom: 'live', mode: 'song', mins }); continue; }
    const p = pick(slotDoms(slot));
    if (!p) {
      const dom = slot === 'improv' || slot === 'apply' ? 'improv' : slot === 'spec' ? 'finger' : slotDoms(slot)[0];
      blocks.push({ id: uid(), slot, dom, mode: dom === 'improv' ? 'explore-improv' : dom === 'finger' ? 'explore-finger' : 'song', mins });
      continue;
    }
    used.add(p.sk.id);
    const r = recOf(st, p.sk.id);
    const kDue = p.sk.drill && (r.k.step === 0 || !r.k.due || dnum(r.k.due) <= day);
    const pDue = p.sk.prac && (r.p.step === 0 || !r.p.due || dnum(r.p.due) <= day);
    let mode = 'drill';
    if (!p.sk.drill) mode = 'practice';
    else if (p.sk.prac) mode = kDue && !pDue ? 'drill' : pDue && !kDue ? 'practice' : (r.k.step <= r.p.step * 2 ? 'drill' : 'practice');
    blocks.push({ id: uid(), slot, dom: p.sk.dom, skill: p.sk.id, mode, mins, review: p.review });
  }
  return blocks;
}
export function ensurePlan(minutes?: number, force = false) {
  const st = S.state; const day = today();
  const m = minutes || st.core.plan?.minutes || st.core.settings.minutes;
  if (!force && st.core.plan && st.core.plan.date === day && st.core.plan.minutes === m) return;
  const blocks = buildPlan(st, m);
  mut('core', (c) => { c.plan = { date: day, minutes: m, blocks }; });
}
export function recommend(st: any): { t: string; route: string } {
  if (!st.core.placement) return { t: 'Take the placement assessment so the plan starts at your level.', route: 'placement' };
  const plan = st.core.plan;
  if (!plan || plan.date !== today() || plan.blocks.some((b: Block) => !b.done)) return { t: 'Start today\'s practice session.', route: 'today' };
  const ex = examDue(st)[0];
  if (ex && ex.inDays <= 0) return { t: `Your ${ex.n.toLowerCase()} is due.`, route: 'exams' };
  return { t: 'Today\'s plan is complete. Write your journal entry.', route: 'journal' };
}
