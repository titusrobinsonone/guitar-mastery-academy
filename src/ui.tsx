// Shared interface pieces: fretboard, piano, drill runner, metronome, charts, tab, lesson parts.
import * as React from 'react';
import * as T from './theory';
import * as A from './audio';
import { Q, Mark, gen, earCfg, DRILL_NAMES } from './drills';
import { SKILL, TECH, DOMS, BOOKS } from './data';
import { S, useStore, recordK, recordP, logFb, logEar, logMiss, recOf, level, LEVELS, thrOf, minQ, dueOf, fmtDay, unlocked, KResult, today, dnum } from './store';
const { useState, useEffect, useRef, useMemo, useCallback } = React;

// ---------- navigation (plain #name hashes)
let navParams: any = {};
export function go(route: string, params: any = {}) { navParams = params; if (location.hash === '#' + route) window.dispatchEvent(new HashChangeEvent('hashchange')); else location.hash = route; }
export const takeParams = () => { const p = navParams; navParams = {}; return p; };
export const skillRoute = (id: string) => 'skill-' + id.replace('.', '-');

// ---------- atoms
export const cx = (...a: any[]) => a.filter(Boolean).join(' ');
export function Card({ children, className, title, right, sub, ...rest }: any) {
  return (
    <section className={cx('glass card', className)} {...rest}>
      {(title || right) && <header className="card-h"><div><h3>{title}</h3>{sub && <p className="muted small">{sub}</p>}</div>{right}</header>}
      {children}
    </section>
  );
}
export function Btn({ children, kind = 'ghost', className, ...rest }: any) { return <button type="button" className={cx('btn', 'btn-' + kind, className)} {...rest}>{children}</button>; }
export function Seg({ value, onChange, options, label, small }: { value: any; onChange: (v: any) => void; options: any[]; label?: string; small?: boolean }) {
  return (
    <div className={cx('seg', small && 'seg-s')} role="group" aria-label={label}>
      {options.map((o) => { const v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return <button type="button" key={String(v)} className={v === value ? 'on' : ''} aria-pressed={v === value} onClick={() => onChange(v)}>{l}</button>; })}
    </div>
  );
}
export function Sel({ value, onChange, options, label, id }: any) {
  return (
    <label className="field"><span>{label}</span>
      <select id={id} value={value} onChange={(e: any) => onChange(e.target.value)}>
        {options.map((o: any) => { const v = Array.isArray(o) ? o[0] : o, l = Array.isArray(o) ? o[1] : o; return <option key={v} value={v}>{l}</option>; })}
      </select>
    </label>
  );
}
export function Field({ label, value, onChange, id, type = 'text', area, ...rest }: any) {
  return (
    <label className="field"><span>{label}</span>
      {area ? <textarea id={id} value={value} onChange={(e: any) => onChange(e.target.value)} rows={3} {...rest} /> : <input id={id} type={type} value={value} onChange={(e: any) => onChange(e.target.value)} {...rest} />}
    </label>
  );
}
export const Chip = ({ children, tone = '', title }: any) => <span className={cx('chip', tone && 'chip-' + tone)} title={title}>{children}</span>;
export const LevelChip = ({ lv }: { lv: number }) => <Chip tone={['', 'warn', 'cool', 'good'][lv]}>{LEVELS[lv]}</Chip>;
export function Stat({ label, value, sub }: any) { return <div className="stat"><div className="stat-v">{value}</div><div className="stat-l">{label}</div>{sub && <div className="muted small">{sub}</div>}</div>; }
export function Empty({ children }: any) { return <p className="empty">{children}</p>; }
export function Meter({ v, tone }: { v: number; tone?: string }) { return <div className="meter" role="img" aria-label={Math.round(v * 100) + '%'}><i className={tone || ''} style={{ width: Math.max(0, Math.min(1, v)) * 100 + '%' }} /></div>; }
const ICONS: Record<string, string> = {
  dashboard: 'M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-3H4zM14 7h6V4h-6z', today: 'M8 5v14l11-7z', curriculum: 'M4 6h16M4 12h16M4 18h10', textbooks: 'M5 4h6v16H5zM13 4h6v16h-6z',
  fretboard: 'M3 8h18M3 12h18M3 16h18M8 6v12M14 6v12', theory: 'M12 3a9 9 0 100 18 9 9 0 000-18zM12 7v5l3 3', ear: 'M9 18a3 3 0 006 0c0-3 3-4 3-8a6 6 0 00-12 0', technique: 'M4 18l6-12 4 8 3-5 3 9',
  improv: 'M4 16c4-10 6 6 10-4s4 2 6 0', fingerstyle: 'M7 20V9M11 20V5M15 20V8M19 20v-9', worship: 'M12 3v18M6 9h12', songs: 'M9 18V6l10-2v12M9 18a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0zM19 16a2.5 2.5 0 11-5 0 2.5 2.5 0 015 0z',
  tone: 'M4 12h3l2-6 4 12 2-6h5', exams: 'M6 4h12v16H6zM9 9h6M9 13h6', analytics: 'M4 20V10M10 20V4M16 20v-7M22 20H2', journal: 'M5 4h12l2 2v14H5zM9 9h6M9 13h6M9 17h3',
  tutor: 'M4 5h16v11H9l-5 4z', preferences: 'M12 9a3 3 0 100 6 3 3 0 000-6zM4 12h2M18 12h2M12 4v2M12 18v2', more: 'M5 12h.01M12 12h.01M19 12h.01', play: 'M8 5v14l11-7z', stop: 'M7 7h10v10H7z',
};
export const Icon = ({ n, size = 18 }: { n: string; size?: number }) => <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={ICONS[n] || ICONS.more} /></svg>;
let toastFn: (s: string) => void = () => {};
export const toast = (s: string) => toastFn(s);
export function Toasts() { const [m, setM] = useState(''); useEffect(() => { toastFn = (s) => { setM(s); setTimeout(() => setM((c) => (c === s ? '' : c)), 3800); }; }, []); return m ? <div className="toast glass" role="status">{m}</div> : null; }

// ---------- fretboard
const FW = 46, SPY = 30, PADL = 8, TOP = 26;
export function Fretboard({ marks = [], onTap, lo, hi, frets = 22, tuning, lefty, compact }: { marks?: Mark[]; onTap?: (s: number, f: number) => void; lo?: number; hi?: number; frets?: number; tuning?: number[]; lefty?: boolean; compact?: boolean }) {
  const st = useStore();
  const tu = tuning || T.TUNINGS[st.core.settings.tuning]?.m || T.STD;
  const left = lefty ?? st.core.settings.lefty;
  const W = PADL * 2 + (frets + 1) * FW, H = TOP + 5 * SPY + 34;
  const fx = (f: number) => { const x = PADL + f * FW + FW / 2; return left ? W - x : x; };
  const wx = (f: number) => { const x = PADL + (f + 1) * FW; return left ? W - x : x; };
  const y = (s: number) => TOP + (5 - s) * SPY;
  const ref = useRef<any>(null);
  useEffect(() => { if (ref.current && lo != null) { const x = fx(Math.max(0, lo - 1)); ref.current.scrollTo({ left: left ? Math.max(0, x - ref.current.clientWidth + 60) : Math.max(0, x - 60), behavior: 'smooth' }); } }, [lo, hi, left]);
  const inl = [3, 5, 7, 9, 15, 17, 19, 21];
  return (
    <div className="fb-scroll" ref={ref}>
      <svg className="fb" viewBox={`0 0 ${W} ${H}`} width={W} height={H} style={compact ? { height: H * 0.86 } : undefined} role="group" aria-label="Guitar fretboard">
        <rect x={Math.min(wx(0), wx(frets))} y={TOP - 10} width={frets * FW} height={5 * SPY + 20} rx="6" className="fb-board" />
        {lo != null && hi != null && <rect x={Math.min(fx(lo), fx(hi)) - FW / 2} y={TOP - 14} width={(hi - lo + 1) * FW} height={5 * SPY + 28} rx="10" className="fb-window" />}
        {inl.filter((f) => f <= frets).map((f) => <circle key={f} cx={fx(f)} cy={TOP + 2.5 * SPY} r="5" className="fb-inlay" />)}
        {frets >= 12 && [1.5, 3.5].map((k) => <circle key={k} cx={fx(12)} cy={TOP + k * SPY} r="5" className="fb-inlay" />)}
        {Array.from({ length: frets + 1 }, (_, f) => <line key={f} x1={wx(f)} x2={wx(f)} y1={TOP - 10} y2={TOP + 5 * SPY + 10} className={f === 0 ? 'fb-nut' : 'fb-wire'} />)}
        {[0, 1, 2, 3, 4, 5].map((s) => <line key={s} x1={PADL} x2={W - PADL} y1={y(s)} y2={y(s)} className="fb-string" strokeWidth={2.6 - s * 0.32} />)}
        {Array.from({ length: frets + 1 }, (_, f) => (f === 0 || f % 2 === 1 || f === 12) && <text key={f} x={fx(f)} y={H - 8} className="fb-num">{f === 0 ? 'open' : f}</text>)}
        {onTap && [0, 1, 2, 3, 4, 5].map((s) => Array.from({ length: frets + 1 }, (_, f) => (
          <rect key={s + '-' + f} x={fx(f) - FW / 2} y={y(s) - SPY / 2} width={FW} height={SPY} className="fb-hit" role="button" tabIndex={-1} aria-label={`String ${6 - s}, fret ${f}`}
            onClick={() => { A.note(tu[s] + f, 0, 1.2, { inst: 'guitar' }); onTap(s, f); }} />
        )))}
        {marks.filter((m) => m.f <= frets).map((m, i) => (
          <g key={i} className={cx('fb-mark', 'k-' + (m.k || 'tone'))} transform={`translate(${fx(m.f)},${y(m.s)})`} style={{ pointerEvents: 'none' }}>
            <circle r="12.5" />
            {m.t && <text y="4.5">{m.t}</text>}
          </g>
        ))}
      </svg>
    </div>
  );
}
export function Piano({ lo = 48, hi = 72, marks = {}, onTap, inst = 'piano' }: { lo?: number; hi?: number; marks?: Record<number, string>; onTap?: (m: number) => void; inst?: A.Inst }) {
  const whites: number[] = [], blacks: number[] = [];
  for (let m = lo; m <= hi; m++) ([1, 3, 6, 8, 10].includes(m % 12) ? blacks : whites).push(m);
  const ww = 30, H = 104, W = whites.length * ww;
  const xOf = (m: number) => whites.indexOf(m) * ww;
  const tap = (m: number) => { A.note(m, 0, 1.1, { inst }); onTap && onTap(m); };
  const lab = (m: number) => marks[m] ?? marks[m % 12];
  return (
    <div className="fb-scroll">
      <svg className="piano" viewBox={`0 0 ${W} ${H}`} width={W} height={H} role="group" aria-label="Piano keyboard">
        {whites.map((m) => <g key={m} onClick={() => tap(m)} role="button" aria-label={T.midiName(m)}><rect x={xOf(m) + 1} y="1" width={ww - 2} height={H - 2} rx="4" className={cx('pk-w', lab(m) != null && 'on')} />{lab(m) != null ? <text x={xOf(m) + ww / 2} y={H - 12} className="pk-t on">{lab(m)}</text> : m % 12 === 0 && <text x={xOf(m) + ww / 2} y={H - 10} className="pk-t">{T.midiName(m)}</text>}</g>)}
        {blacks.map((m) => { const x = xOf(m - 1) + ww - 9; return <g key={m} onClick={() => tap(m)} role="button" aria-label={T.midiName(m)}><rect x={x} y="1" width="18" height={H * 0.6} rx="3" className={cx('pk-b', lab(m) != null && 'on')} />{lab(m) != null && <text x={x + 9} y={H * 0.6 - 8} className="pk-t onb">{lab(m)}</text>}</g>; })}
      </svg>
    </div>
  );
}

// ---------- metronome
export function useMetronome(bpm: number, sig = 4, sub = 1) {
  const [on, setOn] = useState(false); const [beat, setBeat] = useState(-1);
  const ref = useRef<any>({ bpm, sig, sub }); ref.current = { bpm, sig, sub };
  const tr = useRef<A.Transport | null>(null);
  const stop = useCallback(() => { tr.current?.stop(); tr.current = null; setOn(false); setBeat(-1); }, []);
  const start = useCallback((countIn = 0, onBar?: (bar: number) => void) => {
    tr.current?.stop();
    const t = new A.Transport(() => 60 / ref.current.bpm / ref.current.sub, (step, time) => {
      const { sig, sub } = ref.current; const per = sig * sub; const b = step % per;
      if (b % sub === 0) A.click(time, b === 0); else A.click(time, false, true);
      if (b === 0 && onBar) { const bar = Math.floor(step / per) - countIn; setTimeout(() => onBar(bar), Math.max(0, (time - A.ac().currentTime) * 1000)); }
    }, (step) => setBeat(Math.floor((step % (ref.current.sig * ref.current.sub)) / ref.current.sub)));
    tr.current = t; t.start(); setOn(true);
  }, []);
  useEffect(() => () => { tr.current?.stop(); }, []);
  return { on, beat, start, stop };
}
export function Metronome({ bpm, setBpm, sig = 4, setSig, compact }: { bpm: number; setBpm: (n: number) => void; sig?: number; setSig?: (n: number) => void; compact?: boolean }) {
  const [sub, setSub] = useState(1);
  const m = useMetronome(bpm, sig, sub);
  const taps = useRef<number[]>([]);
  const tapTempo = () => { const n = performance.now(); taps.current = [...taps.current.filter((t) => n - t < 2500), n]; if (taps.current.length >= 3) { const d = (taps.current[taps.current.length - 1] - taps.current[0]) / (taps.current.length - 1); setBpm(Math.max(30, Math.min(240, Math.round(60000 / d)))); } };
  return (
    <div className={cx('metro', compact && 'metro-c')}>
      <div className="metro-row">
        <Btn kind={m.on ? 'solid' : 'accent'} onClick={() => (m.on ? m.stop() : m.start())} aria-label={m.on ? 'Stop metronome' : 'Start metronome'}><Icon n={m.on ? 'stop' : 'play'} /> {m.on ? 'Stop' : 'Metronome'}</Btn>
        <div className="bpm"><button type="button" className="rnd" onClick={() => setBpm(Math.max(30, bpm - 2))} aria-label="Slower">−</button><b>{bpm}</b><span className="muted small">BPM</span><button type="button" className="rnd" onClick={() => setBpm(Math.min(240, bpm + 2))} aria-label="Faster">+</button></div>
        <div className="beats" aria-hidden="true">{Array.from({ length: sig }, (_, i) => <i key={i} className={cx(m.beat === i && 'on', i === 0 && 'acc')} />)}</div>
      </div>
      <input type="range" min="30" max="240" value={bpm} onChange={(e: any) => setBpm(+e.target.value)} aria-label="Tempo" />
      {!compact && <div className="metro-row wrap">
        {setSig && <Seg small label="Beats per bar" value={sig} onChange={setSig} options={[[2, '2/4'], [3, '3/4'], [4, '4/4'], [6, '6/8']]} />}
        <Seg small label="Subdivision" value={sub} onChange={setSub} options={[[1, 'Beats'], [2, 'Eighths'], [3, 'Triplets'], [4, 'Sixteenths']]} />
        <Btn onClick={tapTempo}>Tap tempo</Btn>
      </div>}
    </div>
  );
}

// ---------- tab
export type TabEv = { notes: { s: number; f: number; tech: string }[]; dur: number };
export function parseTab(tab: string): TabEv[] {
  const out: TabEv[] = [];
  for (const tok of tab.trim().split(/\s+/).filter(Boolean)) {
    const m = /^(\(?[^*]+?\)?)(?:\*(\d+(?:\.\d+)?))?$/.exec(tok)!;
    const body = m[1].replace(/[()]/g, '');
    const notes = body.split(',').map((n) => { const mm = /^(\d):(\d+)([hp/b~]?)$/.exec(n)!; return { s: 6 - +mm[1], f: +mm[2], tech: mm[3] }; });
    out.push({ notes, dur: m[2] ? +m[2] : 1 });
  }
  return out;
}
export function tabText(ev: TabEv[]): string {
  const lines = ['e', 'B', 'G', 'D', 'A', 'E'].map((n) => n + '|');
  const TECH_CH: any = { h: 'h', p: 'p', '/': '/', b: 'b', '~': '~' };
  ev.forEach((e) => {
    const cells = Array(6).fill('');
    e.notes.forEach((n) => { cells[5 - n.s] = (n.tech === 'h' || n.tech === 'p' || n.tech === '/' ? TECH_CH[n.tech] : '') + n.f + (n.tech === 'b' || n.tech === '~' ? TECH_CH[n.tech] : ''); });
    const w = Math.max(...cells.map((c) => c.length), 1) + 2;
    for (let i = 0; i < 6; i++) lines[i] += '-' + cells[i].padEnd(w - 1, '-');
  });
  return lines.map((l) => l + '-|').join('\n');
}
export function playTab(ev: TabEv[], bpm: number, unit: number, tuning = T.STD, at?: number) {
  const t0 = at ?? A.now(); const b = 60 / bpm; let t = 0;
  ev.forEach((e) => { const d = e.dur * unit * b; e.notes.forEach((n, i) => A.note(tuning[n.s] + n.f + (n.tech === 'b' ? 2 : 0), t0 + t + i * 0.012, Math.max(0.25, d * 1.05), { inst: 'guitar', vel: n.tech === 'h' || n.tech === 'p' ? 0.6 : 0.82 })); t += d; });
  return t;
}
export function TabView({ id, bpm }: { id: string; bpm: number }) {
  const ex = TECH[id]; const ev = useMemo(() => (ex.tab ? parseTab(ex.tab) : []), [id]);
  if (!ex.tab) return null;
  return (
    <div className="tab-wrap">
      <pre className="tab" aria-label="Tablature">{tabText(ev)}</pre>
      <div className="row"><Btn onClick={() => { A.stopAll(); playTab(ev, bpm, ex.unit); }}><Icon n="play" /> Hear it at {bpm} BPM</Btn><span className="muted small">h hammer-on · p pull-off · / slide · b bend a whole step · ~ vibrato</span></div>
    </div>
  );
}

// ---------- charts (single series, text in text tokens, hover detail)
export function Radar({ axes }: { axes: { label: string; v: number; tip?: string }[] }) {
  const R0 = 92, cx0 = 150, cy0 = 128, n = axes.length; const [h, setH] = useState(-1);
  const pt = (i: number, r: number) => { const a = -Math.PI / 2 + (i / n) * Math.PI * 2; return [cx0 + Math.cos(a) * r, cy0 + Math.sin(a) * r]; };
  const poly = axes.map((a, i) => pt(i, R0 * Math.max(0.03, a.v)).join(',')).join(' ');
  return (
    <div className="chart">
      <svg viewBox="0 0 300 262" role="img" aria-label="Skill profile radar">
        {[0.25, 0.5, 0.75, 1].map((k) => <polygon key={k} points={axes.map((_, i) => pt(i, R0 * k).join(',')).join(' ')} className="grid" />)}
        {axes.map((_, i) => { const [x, y] = pt(i, R0); return <line key={i} x1={cx0} y1={cy0} x2={x} y2={y} className="grid" />; })}
        <polygon points={poly} className="radar-fill" />
        {axes.map((a, i) => { const [x, y] = pt(i, R0 * Math.max(0.03, a.v)); const [lx, ly] = pt(i, R0 + 18); return <g key={i} onMouseEnter={() => setH(i)} onMouseLeave={() => setH(-1)} onClick={() => setH(i)}><circle cx={x} cy={y} r="4" className="dot" /><circle cx={x} cy={y} r="14" fill="transparent" /><text x={lx} y={ly + 3} textAnchor={lx < cx0 - 8 ? 'end' : lx > cx0 + 8 ? 'start' : 'middle'} className={cx('axis-l', h === i && 'on')}>{a.label}</text></g>; })}
      </svg>
      <p className="chart-tip">{h >= 0 ? `${axes[h].label}: ${axes[h].tip || Math.round(axes[h].v * 100) + '%'}` : 'Hover or tap a point for detail'}</p>
    </div>
  );
}
export function Bars({ data, unit = '', max, height = 150 }: { data: { label: string; v: number; tip?: string }[]; unit?: string; max?: number; height?: number }) {
  const [h, setH] = useState(-1); const mx = Math.max(max || 0, ...data.map((d) => d.v), 1); const W = 320, bw = (W - 30) / Math.max(1, data.length);
  const hot = h >= 0 ? data[h] : null;
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-label="Bar chart">
        {[0.5, 1].map((k) => <g key={k}><line x1="26" x2={W} y1={height - 22 - (height - 34) * k} y2={height - 22 - (height - 34) * k} className="grid" /><text x="22" y={height - 19 - (height - 34) * k} textAnchor="end" className="tick">{mx * k < 10 ? Math.round(mx * k * 10) / 10 : Math.round(mx * k)}</text></g>)}
        <line x1="26" x2={W} y1={height - 22} y2={height - 22} className="axis" />
        {data.map((d, i) => { const bh = ((height - 34) * d.v) / mx; const x = 28 + i * bw; const w = Math.max(3, Math.min(22, bw - 4));
          return <g key={i} onMouseEnter={() => setH(i)} onMouseLeave={() => setH(-1)} onClick={() => setH(i)}>
            <rect x={x} y="0" width={bw} height={height} fill="transparent" />
            {d.v > 0 && <path d={`M${x + (bw - w) / 2},${height - 22} v${-Math.max(0, bh - 3)} q0,-3 3,-3 h${w - 6} q3,0 3,3 v${Math.max(0, bh - 3)} z`} className={cx('bar', h === i && 'on')} />}
            {(data.length <= 14 || i % Math.ceil(data.length / 8) === 0) && <text x={x + bw / 2} y={height - 7} textAnchor="middle" className="tick">{d.label}</text>}
          </g>; })}
      </svg>
      <p className="chart-tip">{hot ? `${hot.tip || hot.label}: ${Math.round(hot.v * 10) / 10}${unit}` : 'Hover or tap a bar for detail'}</p>
    </div>
  );
}
export function Line({ pts, max, fmt = (v: number) => String(Math.round(v)), height = 150, label = 'Line chart' }: { pts: { label: string; v: number }[]; max?: number; fmt?: (v: number) => string; height?: number; label?: string }) {
  const [h, setH] = useState(-1);
  if (pts.length < 2) return <Empty>Two or more sessions are needed to draw this.</Empty>;
  const mx = max || Math.max(...pts.map((p) => p.v)) * 1.1 || 1; const W = 320, x = (i: number) => 30 + (i * (W - 40)) / (pts.length - 1), y = (v: number) => height - 22 - ((height - 34) * v) / mx;
  const path = pts.map((p, i) => (i ? 'L' : 'M') + x(i) + ',' + y(p.v)).join(' ');
  return (
    <div className="chart">
      <svg viewBox={`0 0 ${W} ${height}`} role="img" aria-label={label} onMouseLeave={() => setH(-1)}>
        {[0.5, 1].map((k) => <g key={k}><line x1="26" x2={W} y1={y(mx * k)} y2={y(mx * k)} className="grid" /><text x="22" y={y(mx * k) + 3} textAnchor="end" className="tick">{fmt(mx * k)}</text></g>)}
        <line x1="26" x2={W} y1={height - 22} y2={height - 22} className="axis" />
        <path d={path + ` L${x(pts.length - 1)},${height - 22} L${x(0)},${height - 22} Z`} className="area" /><path d={path} className="line" />
        {h >= 0 && <line x1={x(h)} x2={x(h)} y1="8" y2={height - 22} className="cross" />}
        {pts.map((p, i) => <g key={i}><circle cx={x(i)} cy={y(p.v)} r={i === pts.length - 1 || h === i ? 4 : 0} className="dot" /><rect x={x(i) - (W - 40) / pts.length / 2} y="0" width={(W - 40) / pts.length} height={height} fill="transparent" onMouseEnter={() => setH(i)} onClick={() => setH(i)} /></g>)}
        <text x={x(0)} y={height - 7} className="tick">{pts[0].label}</text><text x={x(pts.length - 1)} y={height - 7} textAnchor="end" className="tick">{pts[pts.length - 1].label}</text>
      </svg>
      <p className="chart-tip">{h >= 0 ? `${pts[h].label}: ${fmt(pts[h].v)}` : `Latest: ${fmt(pts[pts.length - 1].v)}`}</p>
    </div>
  );
}

// ---------- drill runner
export type DrillResult = { c: number; n: number; med: number; items: { prompt: string; ok: boolean; your: string; correct: string; explain: string; type?: string; skill?: string }[] };
const median = (a: number[]) => { if (!a.length) return 0; const b = a.slice().sort((x, y) => x - y); return b[Math.floor(b.length / 2)]; };
export function RhythmGrid({ pat }: { pat: number[] }) { return <span className="rgrid" aria-label={pat.map((x) => (x ? 'hit' : 'rest')).join(' ')}>{pat.map((x, i) => <i key={i} className={cx(x && 'on', i % (pat.length / 4) === 0 && 'beat')} />)}</span>; }
export function DrillRunner({ make, count, exam, onDone, onCancel }: { make: (i: number) => Q; count: number; exam?: boolean; onDone: (r: DrillResult) => void; onCancel?: () => void }) {
  const st = useStore();
  const [i, setI] = useState(0);
  const [q, setQ] = useState<Q>(() => make(0));
  const [ans, setAns] = useState<any>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const [seq, setSeq] = useState<number[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [plays, setPlays] = useState(0);
  const [busy, setBusy] = useState(false);
  const res = useRef<DrillResult & { ms: number[] }>({ c: 0, n: 0, med: 0, items: [], ms: [] });
  const t0 = useRef(performance.now());
  useEffect(() => { earCfg.inst = st.core.settings.inst; earCfg.speed = st.core.settings.speed; earCfg.sargam = st.core.settings.sargam; }, [st.core.settings]);
  const play = useCallback(() => {
    if (!q.play || (exam && plays >= 3)) return;
    A.stopAll(); const d = q.play(); setPlays((p) => p + 1); setBusy(true);
    if (!ans) t0.current = performance.now() + d * 1000;
    setTimeout(() => setBusy(false), d * 1000);
  }, [q, plays, exam, ans]);
  useEffect(() => { t0.current = performance.now(); if (q.play && A.audioReady()) { const id = setTimeout(play, 250); return () => clearTimeout(id); } }, [q]);
  useEffect(() => () => A.stopAll(), []);
  const finish = (ok: boolean, your: string, correct: string, sel: any) => {
    const ms = Math.max(300, performance.now() - t0.current);
    const r = res.current; r.n++; if (ok) r.c++; r.ms.push(ms);
    const explain = q.explain(sel);
    r.items.push({ prompt: q.prompt, ok, your, correct, explain, type: q.type, skill: (q as any).skill });
    if (q.pos) logFb(q.pos, ok, ms);
    if (!ok && q.kind !== 'self') logMiss(q.type || 'question', q.prompt, your, correct);
    if (q.ear) logEar(q.type || 'ear', q.tag || '', q.tagOf && typeof sel === 'number' ? q.tagOf(sel) : '', ok);
    setAns({ ok, sel, explain, correct });
    if (exam) setTimeout(next, 650);
  };
  const next = () => {
    A.stopAll();
    if (i + 1 >= count) { const r = res.current; r.med = median(r.ms); onDone({ c: r.c, n: r.n, med: r.med, items: r.items }); return; }
    setAns(null); setPicked([]); setSeq([]); setRevealed(false); setPlays(0); setI(i + 1); setQ(make(i + 1));
  };
  const choose = (k: number) => { if (ans) return; finish(k === q.ans, q.opts![k], q.opts![q.ans!], k); };
  const tap = (s: number, f: number) => {
    if (ans) return;
    if (q.kind === 'tap') { const ok = q.check!(s, f); setPicked([s + '-' + f]); finish(ok, `${T.STRING_NAMES[s]} string, fret ${f}`, 'see the fretboard', [s, f]); }
    else if (q.kind === 'multi') { const k = s + '-' + f; setPicked((p) => (p.includes(k) ? p.filter((x) => x !== k) : [...p, k])); }
  };
  const checkMulti = () => { const t = q.targets!; const ok = picked.length === t.length && picked.every((p) => t.includes(p)); finish(ok, `${picked.filter((p) => t.includes(p)).length} of ${t.length} found, ${picked.filter((p) => !t.includes(p)).length} wrong`, `${t.length} notes`, picked); };
  const addSeq = (d: number) => { if (ans) return; const n = [...seq, d]; setSeq(n); if (n.length === q.seqAns!.length) finish(n.join() === q.seqAns!.join(), n.join(' '), q.seqAns!.join(' '), n); };
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.target as any)?.tagName === 'INPUT' || (e.target as any)?.tagName === 'TEXTAREA') return;
      if (e.key === 'Enter' && ans && !exam) next();
      else if (e.key === ' ' && q.play) { e.preventDefault(); play(); }
      else if (!ans && q.kind === 'mc' && /^[1-9]$/.test(e.key) && +e.key <= q.opts!.length) choose(+e.key - 1);
      else if (!ans && q.kind === 'seq' && /^[1-7]$/.test(e.key)) addSeq(+e.key);
    };
    window.addEventListener('keydown', onKey); return () => window.removeEventListener('keydown', onKey);
  });
  let marks: Mark[] = q.fb ? [...q.fb.marks] : [];
  if (q.fb) {
    if (ans && !exam) {
      const t = q.targets || [];
      marks = [...(q.reveal || marks)];
      if (q.kind === 'multi') marks = [...(q.reveal || []).map((m) => ({ ...m, k: picked.includes(m.s + '-' + m.f) ? 'ok' : 'miss' })), ...picked.filter((p) => !t.includes(p)).map((p) => { const [s, f] = p.split('-').map(Number); return { s, f, t: '×', k: 'bad' }; })];
      if (q.kind === 'tap' && !ans.ok) { const [s, f] = ans.sel; marks.push({ s, f, t: '×', k: 'bad' }); }
    } else if (q.kind === 'multi') marks = [...marks, ...picked.map((p) => { const [s, f] = p.split('-').map(Number); return { s, f, k: 'pick' }; })];
    else if (q.kind === 'self' && revealed) marks = q.reveal || [];
  }
  return (
    <div className="drill">
      <div className="drill-top"><span className="muted small">Question {i + 1} of {count}{exam ? ' · examination mode' : ''}</span><Meter v={i / count} />{onCancel && <button type="button" className="link" onClick={onCancel}>End</button>}</div>
      <h3 className="drill-q">{q.prompt}</h3>
      {q.sub && <p className="muted">{q.sub}</p>}
      {q.play && <div className="row"><Btn kind="accent" onClick={play} disabled={exam && plays >= 3}><Icon n="play" /> {plays ? 'Play again' : 'Play'}</Btn>{busy && <span className="pulse" aria-label="Playing" />}{exam && <span className="muted small">{Math.max(0, 3 - plays)} plays left</span>}<span className="muted small hide-s">Space replays</span></div>}
      {q.fb && <Fretboard marks={marks} onTap={q.kind === 'tap' || q.kind === 'multi' ? tap : undefined} lo={q.fb.lo} hi={q.fb.hi} />}
      {q.piano && <Piano lo={48} hi={72} inst="sine" />}
      {q.kind === 'mc' && (
        <div className={cx('opts', q.grid && 'opts-grid', (q.optGrids || q.optPlay) && 'opts-rows')}>
          {q.opts!.map((o, k) => (
            <div key={k} className="opt-wrap">
              {q.optPlay && <button type="button" className="rnd" onClick={() => q.optPlay!(k)} aria-label={'Hear ' + o}><Icon n="play" size={14} /></button>}
              <button type="button" className={cx('opt', ans && !exam && k === q.ans && 'right', ans && k === ans.sel && (exam ? 'chosen' : k !== q.ans && 'wrong'))} disabled={!!ans} onClick={() => choose(k)}>
                <span>{o}</span>{q.optGrids && <RhythmGrid pat={q.optGrids[k]} />}
              </button>
            </div>
          ))}
        </div>
      )}
      {q.kind === 'multi' && !ans && <div className="row"><Btn kind="accent" onClick={checkMulti} disabled={!picked.length}>Check {picked.length} note{picked.length === 1 ? '' : 's'}</Btn><Btn onClick={() => setPicked([])}>Clear</Btn></div>}
      {q.kind === 'seq' && (
        <div>
          <div className="seq-out" aria-live="polite">{q.seqAns!.map((_, k) => <b key={k} className={cx(ans && !exam && (seq[k] === q.seqAns![k] ? 'right' : 'wrong'))}>{seq[k] != null ? q.seqLabels![seq[k] - 1] : '·'}</b>)}</div>
          {!ans && <div className="opts opts-grid">{q.seqLabels!.map((l, k) => <button type="button" key={k} className="opt" onClick={() => addSeq(k + 1)}>{l}</button>)}<button type="button" className="opt" onClick={() => setSeq(seq.slice(0, -1))} aria-label="Delete last">⌫</button></div>}
        </div>
      )}
      {q.kind === 'self' && !ans && <div className="row">{!revealed ? <Btn kind="accent" onClick={() => setRevealed(true)}>Reveal</Btn> : <><Btn kind="accent" onClick={() => finish(true, 'Matched', 'Matched', 1)}>I matched it</Btn><Btn onClick={() => finish(false, 'Missed', 'Matched', 0)}>I missed it</Btn></>}</div>}
      {q.kind === 'self' && revealed && !ans && <p className="muted">{q.explain(0)}</p>}
      {ans && !exam && (
        <div className={cx('fbk', ans.ok ? 'ok' : 'no')} role="status">
          <b>{ans.ok ? 'Correct' : q.kind === 'mc' ? `Not quite. The answer is ${ans.correct}.` : q.kind === 'seq' ? `Not quite. It was ${ans.correct}.` : 'Not quite.'}</b>
          <p>{ans.explain}</p>
          <div className="row">
            {q.play && <Btn onClick={play}>Hear it again</Btn>}
            {q.playOpt && !ans.ok && typeof ans.sel === 'number' && <Btn onClick={() => { A.stopAll(); q.playOpt!(ans.sel); }}>Hear what I chose</Btn>}
            <Btn kind="accent" onClick={next}>{i + 1 >= count ? 'See results' : 'Next'}</Btn>
          </div>
        </div>
      )}
    </div>
  );
}
export function Review({ r }: { r: DrillResult }) {
  const wrong = r.items.filter((x) => !x.ok);
  return (
    <div className="review">
      {wrong.length === 0 ? <p className="muted">Nothing to review: every answer was correct.</p> : wrong.map((x, i) => (
        <details key={i} open={i < 3}><summary>{x.prompt}</summary><p className="small"><span className="muted">You answered:</span> {x.your} · <span className="muted">Correct:</span> {x.correct}</p><p>{x.explain}</p></details>
      ))}
    </div>
  );
}
export function SkillDrill({ id, count, onFinish, compact }: { id: string; count?: number; onFinish?: (r: KResult) => void; compact?: boolean }) {
  const sk = SKILL[id]; const [phase, setPhase] = useState<'idle' | 'run' | 'done'>(compact ? 'run' : 'idle'); const [out, setOut] = useState<any>(null); const [run, setRun] = useState(0);
  if (!sk.drill) return null;
  const n = count || Math.max(minQ(sk), 10);
  if (phase === 'idle') return <div className="row"><Btn kind="accent" onClick={() => { A.ac(); setPhase('run'); }}>Start: {n} questions</Btn><span className="muted small">{DRILL_NAMES[sk.drill[0]]} · pass mark {Math.round(thrOf(sk) * 100)}%</span></div>;
  if (phase === 'run') return <DrillRunner key={run} make={() => gen(sk.drill![0], sk.drill![1])} count={n} onCancel={compact ? undefined : () => setPhase('idle')} onDone={(r) => { const k = recordK(id, r.c, r.n, r.med); setOut({ r, k }); setPhase('done'); onFinish && onFinish(k); }} />;
  return (
    <div className="result">
      <div className="row"><Stat label="Score" value={`${out.r.c}/${out.r.n}`} /><Stat label="Accuracy" value={Math.round((out.r.c / out.r.n) * 100) + '%'} /><Stat label="Median answer time" value={(out.r.med / 1000).toFixed(1) + ' s'} /></div>
      <p className={cx('verdict', out.k.passed ? 'ok' : 'no')}>{out.k.msg}</p>
      <h4>Review</h4><Review r={out.r} />
      <div className="row"><Btn onClick={() => { setRun(run + 1); setPhase('run'); }}>Practise again</Btn></div>
    </div>
  );
}
export function FreeDrill({ type, cfg, count = 10, label }: { type: string; cfg?: any; count?: number; label?: string }) {
  const [phase, setPhase] = useState<'idle' | 'run' | 'done'>('idle'); const [r, setR] = useState<DrillResult | null>(null); const [run, setRun] = useState(0);
  const cref = useRef(cfg); cref.current = cfg;
  if (phase === 'idle') return <div className="row"><Btn kind="accent" onClick={() => { A.ac(); setRun(run + 1); setPhase('run'); }}>{label || 'Start'}: {count} questions</Btn></div>;
  if (phase === 'run') return <DrillRunner key={run} make={() => gen(type, cref.current)} count={count} onCancel={() => setPhase('idle')} onDone={(x) => { setR(x); setPhase('done'); }} />;
  return <div className="result"><div className="row"><Stat label="Score" value={`${r!.c}/${r!.n}`} /><Stat label="Median answer time" value={(r!.med / 1000).toFixed(1) + ' s'} /></div><p className="muted small">Lab practice is logged in your statistics. Mastery is counted in curriculum assessments.</p><Review r={r!} /><div className="row"><Btn kind="accent" onClick={() => { setRun(run + 1); setPhase('run'); }}>Again</Btn><Btn onClick={() => setPhase('idle')}>Done</Btn></div></div>;
}

// ---------- practical assessment
const RATE = ['Could not do it', 'With many errors', 'Slowly, some errors', 'Clean and in time', 'Easy and repeatable'];
export function PracticePanel({ id, onSaved, minimal }: { id: string; onSaved?: (r: KResult) => void; minimal?: boolean }) {
  const st = useStore(); const sk = SKILL[id]; const p = sk.prac!; const r = recOf(st, id);
  const lastBpm = [...r.p.hist].reverse().find((h: any) => h[2])?.[2];
  const [bpm, setBpm] = useState<number>(lastBpm || p.bpm || 70); const [met, setMet] = useState<boolean[]>(p.c.map(() => false)); const [rating, setRating] = useState(0); const [msg, setMsg] = useState<KResult | null>(null);
  return (
    <div className="prac">
      {p.ex && <><p className="muted small">{TECH[p.ex].n}. {TECH[p.ex].how}</p><TabView id={p.ex} bpm={bpm} /></>}
      {!!p.bpm && <Metronome bpm={bpm} setBpm={setBpm} compact={minimal} />}
      <p className="lbl">Criteria: tick only what you actually did</p>
      <ul className="checks">{p.c.map((c, i) => <li key={i}><label><input type="checkbox" checked={met[i]} onChange={(e: any) => setMet(met.map((m, j) => (j === i ? e.target.checked : m)))} /> <span>{c}</span></label></li>)}</ul>
      <p className="lbl">How did it go?</p>
      <div className="rate" role="group" aria-label="Self rating">{RATE.map((l, i) => <button type="button" key={i} className={cx(rating === i + 1 && 'on')} aria-pressed={rating === i + 1} onClick={() => setRating(i + 1)}><b>{i + 1}</b><span>{l}</span></button>)}</div>
      <div className="row"><Btn kind="accent" disabled={!rating} onClick={() => { const k = recordP(id, rating, met.every(Boolean), p.bpm ? bpm : 0); setMsg(k); onSaved && onSaved(k); }}>Record this attempt</Btn><span className="muted small">Self-assessed. This page cannot hear your guitar.</span></div>
      {msg && <p className={cx('verdict', msg.passed ? 'ok' : 'no')}>{msg.msg}</p>}
    </div>
  );
}

// ---------- lesson (the twelve parts)
export function demoLink(demo?: string): { label: string; route: string; params: any } | null {
  if (!demo) return null; const [a, b, c] = demo.split(':');
  if (a === 'fret') return { label: 'Open in the Fretboard Lab', route: 'fretboard', params: { view: b, scale: c } };
  if (a === 'theory') return { label: 'Open in the Music Theory Lab', route: 'theory', params: { tool: b } };
  if (a === 'ear') return { label: 'Open in Ear Training', route: 'ear', params: { type: b } };
  if (a === 'tech') return { label: 'Open in Technical Exercises', route: 'technique', params: { ex: b } };
  if (a === 'improv') return { label: 'Open in the Improvisation Studio', route: 'improv', params: { lesson: +b } };
  if (a === 'finger') return { label: 'Open in the Fingerstyle Studio', route: 'fingerstyle', params: { pat: +b } };
  if (a === 'worship') return { label: 'Open in the Worship Guitar Studio', route: 'worship', params: { tab: b } };
  if (a === 'tone') return { label: 'Open the Tone Lab', route: 'tone', params: {} };
  if (a === 'songs') return { label: 'Open the Song Library', route: 'songs', params: {} };
  if (a === 'exams') return { label: 'Open Examinations', route: 'exams', params: {} };
  return null;
}
export function bookLines(st: any, id: string) {
  const sk = SKILL[id]; const out: { book: string; text: string; mapped: string[] }[] = [];
  for (const b of sk.bk) { const secs = (st.lib.books[b]?.sections || []).filter((s: any) => (s.skills || []).includes(id)).map((s: any) => s.title); out.push({ book: BOOKS[b].t, text: sk.topic, mapped: secs }); }
  return out;
}
const Part = ({ n, t, children }: any) => <div className="lpart"><div className="lnum" aria-hidden="true">{n}</div><div className="lbody"><h4>{t}</h4>{children}</div></div>;
export function Lesson({ id }: { id: string }) {
  const st = useStore(); const sk = SKILL[id]; const r = recOf(st, id); const lv = level(sk, r); const d = demoLink(sk.demo); const due = dueOf(sk, r); const open = unlocked(st, sk);
  const books = bookLines(st, id);
  return (
    <div className="lesson">
      <div className="row wrap"><Chip>{DOMS[sk.dom].n}</Chip><Chip>Month {sk.mo}</Chip><LevelChip lv={lv} />{r.placed && lv < 3 ? <Chip tone="warn" title="Placed by the assessment. A delayed reassessment will confirm it.">Placed, to be verified</Chip> : null}{!open && <Chip tone="warn">Prerequisites not yet proficient</Chip>}{due && <Chip>{dnum(due) <= dnum(today()) ? 'Assessment open now' : 'Next assessment ' + fmtDay(due)}</Chip>}</div>
      <Part n="1" t="Learning objectives"><ul>{sk.drill && <li>Answer "{DRILL_NAMES[sk.drill[0]]}" questions at {Math.round(thrOf(sk) * 100)}% or better, in random keys, on separate days.</li>}{(sk.prac?.c || []).map((c, i) => <li key={i}>{c}.</li>)}</ul></Part>
      <Part n="2" t="Prerequisite knowledge">{sk.pre.length ? <ul className="plain">{sk.pre.map((p) => <li key={p}><button type="button" className="link" onClick={() => go(skillRoute(p))}>{SKILL[p].n}</button> <LevelChip lv={level(SKILL[p], recOf(st, p))} /></li>)}</ul> : <p className="muted">None. You can start here.</p>}</Part>
      <Part n="3" t="Textbook assignment">{books.length ? <ul className="plain">{books.map((b, i) => <li key={i}><b>{b.book}</b>: {b.mapped.length ? b.mapped.join('; ') : <>the section on <i>{b.text.toLowerCase()}</i> <span className="muted small">(topic-based until you add this book's contents in My Textbooks)</span></>}</li>)}</ul> : <p className="muted">{sk.topic}. Taught with original material in this app.</p>}</Part>
      <Part n="4" t="Explanation"><p className="read">{sk.ex}</p></Part>
      <Part n="5" t="Interactive demonstration">{d ? <Btn onClick={() => go(d.route, d.params)}>{d.label}</Btn> : <p className="muted">Use the labs to explore this idea.</p>}</Part>
      <Part n="6" t="Guided exercise"><p className="read">{sk.g}</p></Part>
      <Part n="7" t="Independent guitar exercise"><p className="read">{sk.s}</p></Part>
      <Part n="8" t="Real musical application"><p className="read">{sk.a}</p></Part>
      <Part n="9" t="Knowledge assessment">{sk.drill ? <SkillDrill id={id} /> : <p className="muted">This skill is assessed by playing.</p>}</Part>
      <Part n="10" t="Practical competency assessment">{sk.prac ? <PracticePanel id={id} /> : <p className="muted">This skill is assessed by questions. Apply it in the linked practical skills.</p>}</Part>
      <Part n="11" t="Revision"><p className="read">{due ? `Scheduled for ${fmtDay(due)}. ` : ''}Each pass pushes the next assessment further away: 1 day, 3 days, 7 days, then 14, 30, 60 and 120. A failed delayed assessment brings the skill back the next day.</p></Part>
      <Part n="12" t="Criteria for completion"><ul>{sk.drill && <li>Questions: stage {Math.min(r.k.step, 4)} of 4. Proficient after two spaced passes, mastered after four (the last ones at least 3 and 7 days apart). At least {minQ(sk)} questions per session.</li>}{sk.prac && <li>Playing: stage {Math.min(r.p.step, 3)} of 3. Every criterion met at a rating of 4 or more, on three spaced occasions.</li>}<li>Reading this lesson or spending time on it does not change your level.</li></ul></Part>
    </div>
  );
}

// ---------- Claude page capabilities (resolve later, may be null)
export function useCapability(name: string): any {
  const [c, setC] = useState<any>(undefined);
  useEffect(() => { let ok = true; const cl = (window as any).claude; if (!cl?.use) { setC(null); return; } cl.use(name).then((x: any) => ok && setC(x || null)).catch(() => ok && setC(null)); return () => { ok = false; }; }, [name]);
  return c;
}
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
