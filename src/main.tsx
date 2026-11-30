// App shell: navigation, routing on plain #name hashes, theme, pointer response, sync start.
import * as React from 'react';
import { createRoot } from 'react-dom/client';
import * as A from './audio';
import { SKILL } from './data';
import { S, useStore, initSync } from './store';
import { Icon, Toasts, go, cx, Btn } from './ui';
import { Dashboard, Today, Curriculum, SkillPage, Textbooks, Placement } from './pages1';
import { FretLab, TheoryLab, EarLab } from './pages2';
import { Technique, Improv, Fingerstyle, Worship } from './pages3';
import { Songs, ToneLab, Exams, Analytics, Journal, Settings } from './pages4';
import { Tutor } from './tutor';
const { useState, useEffect, useRef } = React;

const NAV: [string, [string, string][]][] = [
  ['Learn', [['dashboard', 'Dashboard'], ['today', 'Today\'s Practice'], ['curriculum', 'Curriculum'], ['textbooks', 'My Textbooks']]],
  ['Labs', [['fretboard', 'Fretboard Lab'], ['theory', 'Music Theory Lab'], ['ear', 'Ear Training'], ['technique', 'Technical Exercises']]],
  ['Studios', [['improv', 'Improvisation Studio'], ['fingerstyle', 'Fingerstyle Studio'], ['worship', 'Worship Guitar Studio'], ['songs', 'Song Library'], ['tone', 'Tone Lab']]],
  ['Review', [['exams', 'Examinations'], ['analytics', 'Progress Analytics'], ['journal', 'Practice Journal']]],
  ['Support', [['tutor', 'AI Tutor'], ['preferences', 'Settings']]],
];
const TITLES: Record<string, string> = Object.fromEntries(NAV.flatMap(([, items]) => items));
TITLES.placement = 'Placement Assessment';
const PAGES: Record<string, any> = { dashboard: Dashboard, today: Today, curriculum: Curriculum, textbooks: Textbooks, fretboard: FretLab, theory: TheoryLab, ear: EarLab, technique: Technique, improv: Improv, fingerstyle: Fingerstyle, worship: Worship, songs: Songs, tone: ToneLab, exams: Exams, analytics: Analytics, journal: Journal, tutor: Tutor, preferences: Settings, placement: Placement };
window.addEventListener('beforeinstallprompt', (e: any) => { e.preventDefault(); (window as any).__gmaInstall = e; window.dispatchEvent(new Event('gma-install')); });
const readRoute = () => { const h = location.hash.replace(/^#/, ''); return h || 'dashboard'; };

class Boundary extends React.Component {
  state: any = { err: null };
  static getDerivedStateFromError(err: any) { return { err }; }
  componentDidUpdate(prev: any) { if (prev.route !== this.props.route && this.state.err) this.setState({ err: null }); }
  render() { return this.state.err ? <section className="glass card"><h3>This section hit a problem</h3><p className="muted">Your saved progress is not affected. Try another section, or reload the page.</p><p className="small mono">{String(this.state.err?.message || this.state.err)}</p></section> : this.props.children; }
}

function usePointerFx() {
  useEffect(() => {
    const aura = document.getElementById('aura'); if (!aura) return;
    const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    let tx = innerWidth * 0.6, ty = innerHeight * 0.25, x = tx, y = ty, raf = 0;
    const tick = () => { x += (tx - x) * 0.14; y += (ty - y) * 0.14; aura.style.transform = `translate3d(${x}px,${y}px,0)`; raf = Math.abs(tx - x) + Math.abs(ty - y) > 0.5 ? requestAnimationFrame(tick) : 0; };
    const light = (el: Element | null, cxp: number, cyp: number) => { const g = el && (el as Element).closest ? ((el as Element).closest('.glass') as HTMLElement | null) : null; if (g) { const r = g.getBoundingClientRect(); g.style.setProperty('--mx', cxp - r.left + 'px'); g.style.setProperty('--my', cyp - r.top + 'px'); } return g; };
    const onMove = (e: PointerEvent) => { if (e.pointerType === 'touch') return; tx = e.clientX; ty = e.clientY; light(e.target as Element, e.clientX, e.clientY); if (!raf && !reduce) raf = requestAnimationFrame(tick); else if (reduce) aura.style.transform = `translate3d(${tx}px,${ty}px,0)`; };
    const onDown = (e: PointerEvent) => {
      const g = light(e.target as Element, e.clientX, e.clientY);
      if (e.pointerType !== 'mouse') { tx = e.clientX; ty = e.clientY; x = tx; y = ty; aura.style.transform = `translate3d(${x}px,${y}px,0)`; aura.classList.add('tap'); setTimeout(() => aura.classList.remove('tap'), 700); if (g) { g.classList.add('lit'); setTimeout(() => g.classList.remove('lit'), 700); } }
      if (reduce) return;
      const r = document.createElement('span'); r.className = 'ripple'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.body.appendChild(r); setTimeout(() => r.remove(), 650);
    };
    aura.style.transform = `translate3d(${x}px,${y}px,0)`;
    window.addEventListener('pointermove', onMove, { passive: true }); window.addEventListener('pointerdown', onDown, { passive: true });
    return () => { window.removeEventListener('pointermove', onMove); window.removeEventListener('pointerdown', onDown); cancelAnimationFrame(raf); };
  }, []);
}

function App() {
  const st = useStore(); const [route, setRoute] = useState(readRoute); const [sheet, setSheet] = useState(false); const mainRef = useRef<any>(null);
  usePointerFx();
  useEffect(() => { const on = () => { A.stopAll(); setRoute(readRoute()); setSheet(false); mainRef.current?.scrollTo({ top: 0 }); }; window.addEventListener('hashchange', on); return () => window.removeEventListener('hashchange', on); }, []);
  useEffect(() => { document.body.dataset.mode = st.core.settings.theme; }, [st.core.settings.theme]);
  useEffect(() => { A.setVolume(st.core.settings.volume); }, [st.core.settings.volume]);
  useEffect(() => {
    initSync();
    try { if (!(window as any).claude?.use && 'serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) navigator.serviceWorker.register('./sw.js').catch(() => {}); } catch {}
  }, []);
  const skillId = route.startsWith('skill-') ? route.slice(6).replace('-', '.') : '';
  const Page = PAGES[route]; const title = skillId ? 'Lesson' : TITLES[route] || 'Guitar Mastery Academy';
  const active = skillId ? 'curriculum' : route === 'placement' ? 'today' : route;
  const sync = S.sync; const syncLabel = sync.status === 'synced' ? 'Synced' : sync.status === 'syncing' ? 'Saving' : sync.status === 'starting' ? 'Connecting' : sync.status === 'error' ? 'Sync problem' : 'This device only';
  const navList = (onPick?: () => void) => NAV.map(([group, items]) => (
    <div key={group} className="nav-g"><p>{group}</p>{items.map(([r, label]) => <a key={r} href={'#' + r} className={cx('navb', active === r && 'on')} aria-current={active === r ? 'page' : undefined} onClick={onPick}><Icon n={r} /><span>{label}</span></a>)}</div>
  ));
  return (
    <div className="app">
      <aside className="side glass" aria-label="Main navigation">
        <a className="brand" href="#dashboard"><span className="brand-m" aria-hidden="true"><i /><i /><i /><i /><i /><i /></span><span><b>Guitar Mastery</b><em>Academy</em></span></a>
        <nav>{navList()}</nav>
      </aside>
      <div className="main" ref={mainRef}>
        <header className="top">
          <h1>{title}</h1>
          <div className="row">
            <button type="button" className={cx('sync', 's-' + sync.status)} onClick={() => go('preferences')} title={sync.msg || syncLabel}><i aria-hidden="true" />{syncLabel}</button>
            {route !== 'today' && route !== 'placement' && <Btn kind="accent" className="hide-s" onClick={() => go(st.core.placement ? 'today' : 'placement')}><Icon n="today" /> {st.core.placement ? 'Practice' : 'Placement'}</Btn>}
          </div>
        </header>
        <main className="page" id="page">
          <Boundary route={route}>{skillId ? (SKILL[skillId] ? <SkillPage key={skillId} id={skillId} /> : <Dashboard />) : Page ? <Page key={route} /> : <Dashboard />}</Boundary>
        </main>
      </div>
      <nav className="tabbar glass" aria-label="Quick navigation">
        {[['dashboard', 'Home'], ['today', 'Today'], ['ear', 'Ear'], ['fretboard', 'Neck']].map(([r, l]) => <a key={r} href={'#' + r} className={cx(active === r && 'on')}><Icon n={r} size={20} /><span>{l}</span></a>)}
        <button type="button" className={cx(sheet && 'on')} onClick={() => setSheet(!sheet)} aria-expanded={sheet}><Icon n="more" size={20} /><span>All</span></button>
      </nav>
      {sheet && <div className="sheet" role="dialog" aria-label="All sections" onClick={(e: any) => e.target === e.currentTarget && setSheet(false)}><div className="sheet-in glass">{navList(() => setSheet(false))}</div></div>}
      <Toasts />
    </div>
  );
}
const rootEl = document.getElementById('root')!;
rootEl.textContent = '';
createRoot(rootEl).render(<App />);
