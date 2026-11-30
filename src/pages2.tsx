// Fretboard Lab, Music Theory Lab, Ear Training.
import * as React from 'react';
import * as T from './theory';
import { N, nm, pc, mod } from './theory';
import * as A from './audio';
import { SKILLS, SKILL } from './data';
import { useStore, setSetting, levelOf, recOf, dueOf, fmtDay } from './store';
import { Card, Btn, Seg, Sel, Field, Chip, LevelChip, Fretboard, Piano, FreeDrill, SkillDrill, Stat, Empty, cx, takeParams, go, skillRoute, Icon } from './ui';
import { Mark, DRILL_NAMES } from './drills';
const { useState, useMemo, useEffect } = React;

export const ROOTS17 = ['C', 'C♯', 'D♭', 'D', 'D♯', 'E♭', 'E', 'F', 'F♯', 'G♭', 'G', 'G♯', 'A♭', 'A', 'A♯', 'B♭', 'B'];
const SCALE_OPTS = Object.entries(T.SCALES).map(([k, v]) => [k, v.n]);
const CHORD_OPTS = Object.entries(T.CHORDS).map(([k, v]) => [k, v.n[0].toUpperCase() + v.n.slice(1)]);
const fmtF = (f: string) => f.replace(/b/g, '♭').replace(/#/g, '♯');
const IVN = ['R', 'm2', 'M2', 'm3', 'M3', 'P4', 'TT', 'P5', 'm6', 'M6', 'm7', 'M7'];
export function toneMarks(tu: number[], notes: T.Note[], toks: string[], rootPc: number, label: string, lo = 0, hi = 22, strings = [0, 1, 2, 3, 4, 5], dim = false): Mark[] {
  const out: Mark[] = [];
  for (const s of strings) for (let f = lo; f <= hi; f++) {
    const p = mod(tu[s] + f, 12); const i = notes.findIndex((n) => pc(n) === p); if (i < 0) continue;
    out.push({ s, f, t: label === 'names' ? nm(notes[i]) : label === 'degrees' ? fmtF(toks[i]) : IVN[mod(p - rootPc, 12)], k: p === rootPc ? 'root' : dim ? 'scale' : 'tone' });
  }
  return out;
}
const playNotes = (ns: T.Note[], base = 48, together = false) => { A.stopAll(); const r = base + mod(pc(ns[0]) - base, 12); let prev = r - 1; const ms = ns.map((n) => { let m = r + mod(pc(n) - pc(ns[0]), 12); while (m <= prev) m += 12; prev = m; return m; }); const t = A.now(); if (together) A.chord(ms, t, 2, { inst: 'guitar', strum: 0.03 }); else [...ms, ms[0] + 12].forEach((m, i) => A.note(m, t + i * 0.32, 0.5, { inst: 'guitar' })); };

// ================= Fretboard Lab
const GAMES: [string, string, any][] = [
  ['fbFind', 'Find the requested note', {}], ['fbName', 'Identify the displayed note', {}], ['fbFindAll', 'Find all occurrences of a note', {}], ['fbInterval', 'Identify intervals', {}],
  ['fbChordTones', 'Construct a major or minor chord', { types: ['maj', 'min'], strings: [3, 4, 5] }], ['fbScale1', 'Build a scale from its interval formula', { scales: ['major', 'minor', 'majPent', 'minPent'] }],
  ['fbChordTones', 'Find chord tones in a CAGED area', { types: ['maj', 'min'], caged: true }], ['fbInversion', 'Identify triad inversions', {}], ['fbTarget', 'Locate the next target note', {}], ['fbBox', 'Pentatonic positions', { scale: 'minPent' }],
];
export function FretLab() {
  const st = useStore(); const set = st.core.settings; const tu = T.TUNINGS[set.tuning]?.m || T.STD;
  const p0 = useMemo(takeParams, []);
  const [tab, setTab] = useState('explore'); const [view, setView] = useState<string>(p0.view === 'scale' || p0.view === 'triads' || p0.view === 'caged' || p0.view === 'arp' || p0.view === 'intervals' ? (p0.view === 'arp' ? 'chord' : p0.view === 'intervals' ? 'scale' : p0.view) : p0.view === 'notes' ? 'notes' : 'scale');
  const [root, setRoot] = useState('G'); const [scale, setScale] = useState(p0.scale || 'major'); const [chord, setChord] = useState('maj'); const [label, setLabel] = useState(p0.view === 'intervals' ? 'intervals' : 'names');
  const [pos, setPos] = useState(-1); const [set3, setSet3] = useState(3); const [inv, setInv] = useState(-1); const [nat, setNat] = useState(true); const [last, setLast] = useState(''); const [game, setGame] = useState(0); const [strs, setStrs] = useState('all');
  const r = N(root); const wins = T.cagedWindows(pc(r), T.STD); const win = pos >= 0 ? wins[pos] : null;
  let marks: Mark[] = []; let info = '';
  if (view === 'notes') { for (let s = 0; s < 6; s++) for (let f = 0; f <= 22; f++) { const p = mod(tu[s] + f, 12); const isNat = ![1, 3, 6, 8, 10].includes(p); if (nat ? isNat : true) marks.push({ s, f, t: T.pcName(p, false), k: isNat ? 'tone' : 'scale' }); } info = nat ? 'Natural notes. Sharps and flats sit in the gaps.' : 'All twelve notes, written with sharps.'; }
  else if (view === 'scale') { const ns = T.spellScale(r, scale); marks = toneMarks(tu, ns, T.degTokens(scale), pc(r), label, win ? Math.max(0, win.lo) : 0, win ? win.hi : 22); info = `${root} ${T.SCALES[scale].n}: ${ns.map(nm).join(' ')} · formula ${fmtF(T.SCALES[scale].f)}${T.SCALES[scale].steps ? ' · steps ' + T.SCALES[scale].steps : ''}`; }
  else if (view === 'chord') { const ns = T.spellChord(r, chord); marks = toneMarks(tu, ns, T.chordTokens(chord), pc(r), label, win ? Math.max(0, win.lo) : 0, win ? win.hi : 22); info = `${T.chordName(r, chord)} arpeggio: ${ns.map(nm).join(' ')} · formula ${fmtF(T.CHORDS[chord].f)}`; }
  else if (view === 'triads') { const type = ['maj', 'min', 'dim', 'aug', 'sus2', 'sus4'].includes(chord) ? chord : 'maj'; const ns = T.spellChord(r, type); const vs = T.triadVoicings(tu, pc(r), type, 17).filter((v) => v.strings[0] === set3 && (inv < 0 || v.inv === inv)); for (const v of vs) v.strings.forEach((s, i) => { const k = (i + v.inv) % 3; marks.push({ s, f: v.frets[i], t: label === 'names' ? nm(ns[k]) : fmtF(T.chordTokens(type)[k]), k: k === 0 ? 'root' : 'tone' }); }); info = `${T.chordName(r, type)} triads on strings ${6 - set3 - 2}–${6 - set3}: ${ns.map(nm).join(' ')}. ${vs.length} shapes shown${inv >= 0 ? ' (' + ['root position', '1st inversion', '2nd inversion'][inv] + ')' : ''}.`; }
  else if (view === 'caged') { const ns = T.spellChord(r, 'maj'); const w = wins[Math.max(0, pos)]; marks = [...toneMarks(tu, T.spellScale(r, 'major'), T.degTokens('major'), pc(r), label, Math.max(0, w.lo), w.hi, [0, 1, 2, 3, 4, 5], true).filter((m) => !ns.some((n) => pc(n) === mod(tu[m.s] + m.f, 12))), ...toneMarks(tu, ns, ['1', '3', '5'], pc(r), label, Math.max(0, w.lo), w.hi)]; info = `${root} major, ${w.n} (frets ${Math.max(0, w.lo)}–${w.hi}). Solid dots are the chord, outlined dots the rest of the major scale. Shapes assume standard tuning.`; }
  const strCfg = strs === 'low' ? [0, 1, 2] : strs === 'high' ? [3, 4, 5] : [0, 1, 2, 3, 4, 5];
  const heat = useMemo(() => { const m: Mark[] = []; const per: [number, number, number][] = [0, 1, 2, 3, 4, 5].map(() => [0, 0, 0]); for (const [k, v] of Object.entries(st.log.fb as Record<string, number[]>)) { const [s, f] = k.split('-').map(Number); const n = v[0] + v[1]; if (!n) continue; const acc = v[0] / n; per[s][0] += v[0]; per[s][1] += n; per[s][2] += v[2]; m.push({ s, f, t: Math.round(acc * 100) + '', k: acc >= 0.9 ? 'ok' : acc >= 0.6 ? 'miss' : 'bad' }); } return { m, per }; }, [st.log.fb]);
  return (
    <div className="grid">
      <Card className="span2">
        <div className="row wrap between"><Seg label="Section" value={tab} onChange={setTab} options={[['explore', 'Explore'], ['games', 'Games'], ['stats', 'Weak spots']]} />
          <div className="row wrap"><Sel label="Tuning" id="fl-tuning" value={set.tuning} onChange={(v: string) => setSetting('tuning', v)} options={Object.entries(T.TUNINGS).map(([k, v]) => [k, v.n])} /><label className="check"><input type="checkbox" checked={set.lefty} onChange={(e: any) => setSetting('lefty', e.target.checked)} /> <span>Left-handed</span></label></div></div>
      </Card>
      {tab === 'explore' && <Card className="span2">
        <div className="row wrap">
          <Seg label="View" value={view} onChange={(v) => { setView(v); if (v === 'caged' && pos < 0) setPos(0); }} options={[['notes', 'Notes'], ['scale', 'Scales and modes'], ['chord', 'Chords and arpeggios'], ['triads', 'Triad shapes'], ['caged', 'CAGED']]} />
        </div>
        <div className="row wrap">
          {view !== 'notes' && <Sel label="Root" id="fl-root" value={root} onChange={setRoot} options={ROOTS17} />}
          {view === 'scale' && <Sel label="Scale" id="fl-scale" value={scale} onChange={setScale} options={SCALE_OPTS} />}
          {(view === 'chord' || view === 'triads') && <Sel label="Chord" id="fl-chord" value={chord} onChange={setChord} options={view === 'triads' ? CHORD_OPTS.slice(0, 6) : CHORD_OPTS} />}
          {view === 'triads' && <><Sel label="String set" id="fl-set" value={set3} onChange={(v: string) => setSet3(+v)} options={[[3, 'Strings 3-2-1'], [2, 'Strings 4-3-2'], [1, 'Strings 5-4-3'], [0, 'Strings 6-5-4']]} /><Sel label="Inversion" id="fl-inv" value={inv} onChange={(v: string) => setInv(+v)} options={[[-1, 'All'], [0, 'Root position'], [1, '1st inversion'], [2, '2nd inversion']]} /></>}
          {(view === 'scale' || view === 'chord' || view === 'caged') && <Sel label="Position" id="fl-pos" value={pos} onChange={(v: string) => setPos(+v)} options={[...(view === 'caged' ? [] : [[-1, 'Whole neck']]), ...wins.map((w, i) => [i, `${w.n} · frets ${Math.max(0, w.lo)}–${w.hi}`])]} />}
          {view === 'notes' && <label className="check"><input type="checkbox" checked={!nat} onChange={(e: any) => setNat(!e.target.checked)} /> <span>Show sharps and flats</span></label>}
          {view !== 'notes' && <Seg small label="Labels" value={label} onChange={setLabel} options={[['names', 'Note names'], ['degrees', 'Degrees'], ['intervals', 'Intervals']]} />}
        </div>
        <Fretboard tuning={tu} marks={marks} lo={win && view !== 'triads' ? Math.max(0, win.lo) : undefined} hi={win && view !== 'triads' ? win.hi : undefined} onTap={(s, f) => setLast(`${T.STRING_NAMES[s]} string, fret ${f}: ${T.BOTH[mod(tu[s] + f, 12)]}`)} />
        <p className="read small">{info}</p>
        <div className="row wrap">{view === 'scale' && <Btn onClick={() => playNotes(T.spellScale(r, scale))}><Icon n="play" /> Hear the scale</Btn>}{(view === 'chord' || view === 'triads' || view === 'caged') && <><Btn onClick={() => playNotes(T.spellChord(r, view === 'caged' ? 'maj' : chord), 48, true)}><Icon n="play" /> Hear the chord</Btn><Btn onClick={() => playNotes(T.spellChord(r, view === 'caged' ? 'maj' : chord))}>Hear the arpeggio</Btn></>}<span className="muted small">{last || 'Tap any fret to hear it and see its name.'}</span></div>
      </Card>}
      {tab === 'games' && <Card className="span2" title="Fretboard games" sub="Accuracy, answer time and weak positions are tracked">
        <div className="row wrap"><Sel label="Game" id="fl-game" value={game} onChange={(v: string) => setGame(+v)} options={GAMES.map((g, i) => [i, g[1]])} />{(GAMES[game][0] === 'fbName' || GAMES[game][0] === 'fbFind') && <Seg small label="Strings" value={strs} onChange={setStrs} options={[['all', 'All strings'], ['low', 'Strings 6–4'], ['high', 'Strings 3–1']]} />}</div>
        <FreeDrill key={game + strs} type={GAMES[game][0]} cfg={{ ...GAMES[game][2], ...(GAMES[game][0] === 'fbName' || GAMES[game][0] === 'fbFind' ? { strings: strCfg, max: 12 } : {}) }} count={10} label={GAMES[game][1]} />
        <p className="muted small">Games use standard tuning so shapes stay consistent. Curriculum assessments for these skills are on each skill's lesson page.</p>
      </Card>}
      {tab === 'stats' && <Card className="span2" title="Where the neck is weak" sub="Each dot shows your accuracy at that position, from every fretboard question you have answered">
        {heat.m.length ? <><Fretboard tuning={T.STD} lefty={set.lefty} marks={heat.m} frets={15} />
          <table className="tbl"><thead><tr><th>String</th><th>Accuracy</th><th>Average time</th><th>Answers</th></tr></thead><tbody>{heat.per.map((p, s) => p[1] ? <tr key={s}><td>{T.STRING_NAMES[s]} ({T.pcName(T.STD[s])})</td><td>{Math.round((p[0] / p[1]) * 100)}%</td><td>{(p[2] / p[1] / 1000).toFixed(1)} s</td><td>{p[1]}</td></tr> : null)}</tbody></table>
          <p className="muted small">Green is 90% or better, amber 60–89%, red below 60%.</p></> : <Empty>Play a fretboard game or assessment and your weak positions appear here.</Empty>}
      </Card>}
    </div>
  );
}

// ================= Music Theory Lab
const TOOLS: [string, string][] = [['piano', 'Keyboard'], ['interval', 'Interval calculator'], ['chord', 'Chord construction'], ['scale', 'Scale construction'], ['circle', 'Circle of fifths'], ['prog', 'Progression builder'], ['keysig', 'Key signature trainer'], ['nns', 'Nashville number converter'], ['transpose', 'Transposition calculator'], ['inversion', 'Inversion explorer'], ['harmony', 'Harmony visualizer'], ['roman', 'Roman numeral analysis'], ['quiz', 'Theory quizzes']];
const midiOf = (n: T.Note, base = 60) => base + mod(pc(n) - base, 12);
export const stack = (ns: T.Note[], base = 55) => { let prev = -1; return ns.map((n, i) => { const m = i === 0 ? base + mod(pc(n) - base, 12) : prev + (mod(pc(n) - prev, 12) || 12); prev = m; return m; }); };
const pMarks = (ns: T.Note[], base = 55) => Object.fromEntries(stack(ns, base).map((m, i) => [m, nm(ns[i])]));
function identify(pcs: number[]): string {
  const set = Array.from(new Set(pcs)).sort((a, b) => a - b); if (set.length < 2) return '';
  if (set.length === 2) { const d = mod(set[1] - set[0], 12); return `${T.IV_LONG[T.IV_BY_SM[d]]} (or ${T.IV_LONG[T.IV_BY_SM[12 - d]]} inverted)`; }
  for (const root of set) for (const type of Object.keys(T.CHORDS)) { const cp = Array.from(new Set(T.chordTokens(type).map((t) => mod(root + T.deg(t).sm, 12)))).sort((a, b) => a - b); if (cp.join() === set.join()) return T.chordName(N(T.pcName(root, [1, 3, 8, 10].includes(root))), type); }
  return 'No common chord name';
}
function chordsFromText(text: string) { const toks = text.split(/[\s,|]+/).filter(Boolean); return toks.map((t) => ({ t, c: T.parseChord(t) })); }
function ProgPlay({ chords, bpm = 80 }: { chords: T.Chord[]; bpm?: number }) {
  return <Btn onClick={() => { A.stopAll(); const t = A.now(); const d = (60 / bpm) * 2; chords.forEach((c, i) => { const ms = stack(T.spellChord(c.root, c.type), 55); A.chord(ms, t + i * d, d * 0.95, { inst: 'guitar', strum: 0.03 }); A.note(36 + mod(pc(c.bass || c.root), 12) + (pc(c.bass || c.root) < 4 ? 12 : 0), t + i * d, d * 0.95, { inst: 'piano', vel: 0.7 }); }); }} disabled={!chords.length}><Icon n="play" /> Hear it</Btn>;
}
function Circle({ sel, onSel }: { sel: number; onSel: (i: number) => void }) {
  const R1 = 118, R2 = 84, R3 = 57, c = 150;
  return (
    <svg viewBox="0 0 300 300" className="circle" role="group" aria-label="Circle of fifths">
      <circle cx={c} cy={c} r={R1 + 24} className="cf-ring" /><circle cx={c} cy={c} r={R2 + 16} className="cf-ring2" />
      {T.MAJOR_KEYS.map((k, i) => { const a = -Math.PI / 2 + (i / 12) * Math.PI * 2; const near = Math.min(mod(i - sel, 12), mod(sel - i, 12)); const sig = T.keySig(N(k));
        return <g key={k} onClick={() => onSel(i)} role="button" aria-label={k + ' major'} className={cx('cf-k', i === sel && 'on', near === 1 && 'near')}>
          <circle cx={c + Math.cos(a) * R1} cy={c + Math.sin(a) * R1} r="19" /><text x={c + Math.cos(a) * R1} y={c + Math.sin(a) * R1 + 5}>{k}</text>
          <text x={c + Math.cos(a) * R2} y={c + Math.sin(a) * R2 + 4} className="cf-m">{T.MINOR_KEYS[i]}m</text>
          <text x={c + Math.cos(a) * R3} y={c + Math.sin(a) * R3 + 3} className="cf-s">{sig === 0 ? '0' : Math.abs(sig) + (sig > 0 ? '♯' : '♭')}</text>
        </g>; })}
      <text x={c} y={c - 4} className="cf-c">{T.MAJOR_KEYS[sel]}</text><text x={c} y={c + 14} className="cf-cs">{T.sigText(T.keySig(N(T.MAJOR_KEYS[sel])))}</text>
    </svg>
  );
}
export function TheoryLab() {
  const st = useStore(); const p0 = useMemo(takeParams, []);
  const [tool, setTool] = useState<string>(TOOLS.some((t) => t[0] === p0.tool) ? p0.tool : 'chord');
  const [root, setRoot] = useState('C'); const [iv, setIv] = useState('M3'); const [dir, setDir] = useState('up'); const [ctype, setCtype] = useState('maj'); const [stype, setStype] = useState('major');
  const [ksel, setKsel] = useState(0); const [key, setKey] = useState('G'); const [mode, setMode] = useState<'major' | 'minor'>('major'); const [prog, setProg] = useState('I V vi IV'); const [toKey, setToKey] = useState('B♭');
  const [text, setText] = useState('G D Em C'); const [nnsText, setNnsText] = useState('1 5 6m 4'); const [sev, setSev] = useState(false); const [hsel, setHsel] = useState(0); const [held, setHeld] = useState<number[]>([]); const [quiz, setQuiz] = useState('ivNote'); const [shape, setShape] = useState('G');
  const r = N(root); const k = N(key); const tu = T.TUNINGS[st.core.settings.tuning]?.m || T.STD;
  let body: any = null;
  if (tool === 'piano') body = <>
    <p className="read">Tap keys to hear them. Tapped notes collect below so you can name the interval or chord they make.</p>
    <Piano lo={48} hi={84} marks={Object.fromEntries(held.map((m) => [m, T.pcName(m)]))} onTap={(m) => setHeld((h) => (h.includes(m) ? h.filter((x) => x !== m) : [...h, m].slice(-6)))} />
    <div className="row wrap"><Chip>{held.length ? held.slice().sort((a, b) => a - b).map((m) => T.midiName(m)).join(' ') : 'No notes selected'}</Chip>{held.length > 1 && <Chip tone="cool">{identify(held.map((m) => m % 12))}</Chip>}<Btn onClick={() => { A.stopAll(); A.chord(held.slice().sort((a, b) => a - b), A.now(), 2, { inst: 'piano' }); }} disabled={!held.length}>Hear together</Btn><Btn onClick={() => setHeld([])}>Clear</Btn></div>
  </>;
  else if (tool === 'interval') { const I = T.IV[iv]; const target = dir === 'up' ? T.up(r, I) : T.down(r, I); const a = midiOf(r, 57), b = dir === 'up' ? a + I.sm : a - I.sm;
    body = <>
      <div className="row wrap"><Sel label="From" id="tl-root" value={root} onChange={setRoot} options={ROOTS17} /><Sel label="Interval" id="tl-iv" value={iv} onChange={setIv} options={Object.keys(T.IV).filter((x) => x !== 'P1').map((x) => [x, T.IV_LONG[x]])} /><Seg label="Direction" value={dir} onChange={setDir} options={[['up', 'Above'], ['down', 'Below']]} /></div>
      <p className="answer">{nm(target)}</p>
      <p className="read">A {T.IV_LONG[iv]} {dir === 'up' ? 'above' : 'below'} {root} is <b>{nm(target)}</b>. Count {I.st + 1} letter names ({Array.from({ length: I.st + 1 }, (_, i) => 'CDEFGAB'[mod(r.l + (dir === 'up' ? i : -i), 7)]).join('–')}) to get the letter, then {I.sm} semitones to get the accidental.</p>
      <div className="row"><Btn onClick={() => { A.stopAll(); const t = A.now(); A.note(a, t, 0.7); A.note(b, t + 0.75, 1); }}><Icon n="play" /> One after the other</Btn><Btn onClick={() => { A.stopAll(); A.chord([a, b], A.now(), 1.6, { strum: 0 }); }}>Together</Btn></div>
      <Piano lo={45} hi={76} marks={{ [a]: root, [b]: nm(target) }} />
    </>; }
  else if (tool === 'chord') { const ns = T.spellChord(r, ctype);
    body = <>
      <div className="row wrap"><Sel label="Root" id="tl-croot" value={root} onChange={setRoot} options={ROOTS17} /><Sel label="Chord type" id="tl-ctype" value={ctype} onChange={setCtype} options={CHORD_OPTS} /></div>
      <p className="answer">{T.chordName(r, ctype)} <span>{ns.map(nm).join('  ')}</span></p>
      <p className="read">Formula {fmtF(T.CHORDS[ctype].f)}, measured against the {root} major scale ({T.spellScale(r, 'major').map(nm).join(' ')}). {ns.slice(1).map((n, i) => `${nm(n)} is the ${fmtF(T.chordTokens(ctype)[i + 1])}`).join(', ')}.</p>
      <div className="row"><Btn onClick={() => { A.stopAll(); A.chord(stack(ns), A.now(), 2); }}><Icon n="play" /> Hear the chord</Btn><Btn onClick={() => { A.stopAll(); const t = A.now(); stack(ns).forEach((m, i) => A.note(m, t + i * 0.3, 0.6)); }}>One note at a time</Btn></div>
      <Piano lo={48} hi={84} marks={pMarks(ns)} /><Fretboard tuning={tu} marks={toneMarks(tu, ns, T.chordTokens(ctype), pc(r), 'names', 0, 15)} frets={15} compact />
    </>; }
  else if (tool === 'scale') { const ns = T.spellScale(r, stype);
    body = <>
      <div className="row wrap"><Sel label="Root" id="tl-sroot" value={root} onChange={setRoot} options={ROOTS17} /><Sel label="Scale" id="tl-stype" value={stype} onChange={setStype} options={SCALE_OPTS} /></div>
      <p className="answer">{root} {T.SCALES[stype].n} <span>{ns.map(nm).join('  ')}</span></p>
      <p className="read">Formula {fmtF(T.SCALES[stype].f)}.{T.SCALES[stype].steps ? ` Step pattern ${T.SCALES[stype].steps} (W = two frets, H = one fret).` : ''} Each note is found by taking that degree of the {root} major scale and applying the flat or sharp in the formula.</p>
      <div className="row"><Btn onClick={() => playNotes(ns, 55)}><Icon n="play" /> Hear the scale</Btn></div>
      <Piano lo={48} hi={84} marks={pMarks(ns)} /><Fretboard tuning={tu} marks={toneMarks(tu, ns, T.degTokens(stype), pc(r), 'degrees', 0, 15)} frets={15} compact />
    </>; }
  else if (tool === 'circle') { const kk = N(T.MAJOR_KEYS[ksel]); const di = T.diatonic(kk); const sig = T.keySig(kk); const cw = N(T.MAJOR_KEYS[(ksel + 1) % 12]); const shared = di.slice(0, 6).filter((d) => T.diatonic(cw).slice(0, 6).some((x) => x.name === d.name));
    body = <div className="two">
      <Circle sel={ksel} onSel={setKsel} />
      <div>
        <p className="answer">{nm(kk)} major <span>{T.sigText(sig)}</span></p>
        <p className="read">{sig > 0 ? 'Sharps: ' + T.ORDER_SHARPS.slice(0, sig).join(' ') : sig < 0 ? 'Flats: ' + T.ORDER_FLATS.slice(0, -sig).join(' ') : 'No accidentals'}. Scale: {T.spellScale(kk, 'major').map(nm).join(' ')}. Relative minor: {T.MINOR_KEYS[ksel]} minor.</p>
        <p className="lbl">Chords in this key (tap to hear)</p>
        <div className="row wrap">{di.map((d) => <button type="button" key={d.deg} className="chordbtn" onClick={() => { A.stopAll(); A.chord(stack(T.spellChord(d.root, d.type)), A.now(), 1.6); }}><small>{d.numeral}</small>{d.name}</button>)}</div>
        <p className="read small">One step clockwise is {nm(cw)} major. The two keys share {shared.map((s) => s.name).join(', ')}: any of these can act as a pivot between them.</p>
      </div>
    </div>; }
  else if (tool === 'prog') { const nums = T.parseProg(prog); const chords = nums.map((n) => T.numeralToChord(k, n, mode)); const good = chords.filter(Boolean) as T.Chord[]; const bad = nums.filter((_, i) => !chords[i]);
    body = <>
      <div className="row wrap"><Sel label="Key" id="tl-pkey" value={key} onChange={setKey} options={ROOTS17} /><Seg label="Mode" value={mode} onChange={setMode} options={[['major', 'Major'], ['minor', 'Minor']]} /><Sel label="Also show in" id="tl-pto" value={toKey} onChange={setToKey} options={ROOTS17} /></div>
      <Field label="Roman numerals, separated by spaces" id="tl-prog" value={prog} onChange={setProg} placeholder="I V vi IV" />
      <div className="row wrap">{['I V vi IV', 'vi IV I V', 'I IV vi V', 'ii V I', 'I ♭VII IV I', 'I V/vi vi IV', 'I I/3 IV V', 'i VI III VII'].map((p) => <button type="button" key={p} className="chip-btn" onClick={() => { setProg(p); if (p[0] === 'i') setMode('minor'); }}>{p}</button>)}</div>
      {bad.length > 0 && <p className="verdict no">Could not read: {bad.join(', ')}. Use numerals such as I, ii, IV, V7, vi, vii°, ♭VII, V/vi or I/3.</p>}
      <table className="tbl"><thead><tr><th>Numeral</th><th>In {key}</th><th>Notes</th><th>Number</th><th>In {toKey}</th></tr></thead><tbody>{nums.map((n, i) => { const c = chords[i]; if (!c) return null; const c2 = T.numeralToChord(N(toKey), n, mode); return <tr key={i}><td>{n}</td><td><b>{T.chordName(c.root, c.type, c.bass)}</b></td><td>{T.spellChord(c.root, c.type).map(nm).join(' ')}</td><td>{mode === 'major' ? T.chordToNNS(k, c) : '—'}</td><td>{c2 ? T.chordName(c2.root, c2.type, c2.bass) : ''}</td></tr>; })}</tbody></table>
      <div className="row"><ProgPlay chords={good} /></div>
    </>; }
  else if (tool === 'keysig') body = <><p className="read">Signatures, relative minors and neighbours on the circle. Wrong answers show the derivation.</p><FreeDrill type="keysig" count={10} label="Key signature trainer" /></>;
  else if (tool === 'nns') { const toks = nnsText.split(/[\s,|–-]+/).filter(Boolean); const isNum = toks.length > 0 && /^[b#♭♯]?[1-7]/.test(toks[0]); const rows = toks.map((t) => { if (isNum) { const c = T.nnsToChord(k, t); return { t, out: c ? T.chordName(c.root, c.type, c.bass) : null, c }; } const c = T.parseChord(t); return { t, out: c ? T.chordToNNS(k, c) : null, c }; });
    body = <>
      <div className="row wrap"><Sel label="Key" id="tl-nkey" value={key} onChange={setKey} options={ROOTS17} /></div>
      <Field label="Type numbers (1 5 6m 4) or chords (G D Em C)" id="tl-nns" value={nnsText} onChange={setNnsText} />
      <p className="answer small-a">{rows.map((r2) => r2.out || '?').join('   ')}</p>
      {rows.some((r2) => !r2.out) && <p className="verdict no">Could not read: {rows.filter((r2) => !r2.out).map((r2) => r2.t).join(', ')}.</p>}
      <p className="read">{isNum ? `Numbers read in the key of ${key}: count up the ${key} major scale (${T.spellScale(k, 'major').map(nm).join(' ')}).` : `Each chord's root is counted from ${key}. "m" marks minor; a number after a slash is the bass note.`}</p>
      <div className="row"><ProgPlay chords={rows.map((r2) => r2.c).filter(Boolean) as T.Chord[]} /></div>
    </>; }
  else if (tool === 'transpose') { const rows = chordsFromText(text); const out = rows.map((x) => (x.c ? T.transposeChord(x.c, k, N(toKey)) : null)); const semis = mod(pc(N(toKey)) - pc(k), 12); const capo = mod(pc(N(toKey)) - pc(N(shape)), 12);
    body = <>
      <div className="row wrap"><Sel label="From key" id="tl-tfrom" value={key} onChange={setKey} options={ROOTS17} /><Sel label="To key" id="tl-tto" value={toKey} onChange={setToKey} options={ROOTS17} /></div>
      <Field label="Chords" id="tl-tchords" value={text} onChange={setText} placeholder="G D/F♯ Em7 Cadd9" />
      <p className="answer small-a">{out.map((c) => (c ? T.chordName(c.root, c.type, c.bass) : '?')).join('   ')}</p>
      {rows.some((x) => !x.c) && <p className="verdict no">Could not read: {rows.filter((x) => !x.c).map((x) => x.t).join(', ')}. Write chords like G, Em7, D/F♯, Bbmaj7, Csus4.</p>}
      <p className="read">{key} to {toKey} is {semis} semitone{semis === 1 ? '' : 's'} up (or {12 - semis} down). In numbers: {rows.filter((x) => x.c).map((x) => T.chordToNNS(k, x.c!)).join(' ')}. The numbers stay the same in every key.</p>
      <div className="row wrap"><Sel label="Capo helper: shapes from the key of" id="tl-shape" value={shape} onChange={setShape} options={['G', 'C', 'D', 'A', 'E']} /><Chip tone="cool">{capo === 0 ? `No capo needed for ${toKey}` : capo <= 7 ? `Capo fret ${capo} to sound in ${toKey}` : `Capo ${capo} is impractical: choose other shapes`}</Chip></div>
    </>; }
  else if (tool === 'inversion') { const type = ['maj', 'min', 'dim', 'aug', 'sus2', 'sus4'].includes(ctype) ? ctype : 'maj'; const ns = T.spellChord(r, type); const invs = [0, 1, 2].map((i) => [...ns.slice(i), ...ns.slice(0, i)]); const vs = T.triadVoicings(tu, pc(r), type, 14).filter((v) => v.strings[0] === 3 && v.inv === hsel % 3);
    body = <>
      <div className="row wrap"><Sel label="Root" id="tl-iroot" value={root} onChange={setRoot} options={ROOTS17} /><Sel label="Triad" id="tl-itype" value={type} onChange={setCtype} options={CHORD_OPTS.slice(0, 6)} /></div>
      <div className="row wrap">{invs.map((x, i) => <button type="button" key={i} className={cx('chordbtn', hsel % 3 === i && 'on')} onClick={() => { setHsel(i); A.stopAll(); A.chord(stack(x, 52), A.now(), 1.8); }}><small>{['Root position', '1st inversion', '2nd inversion'][i]}</small>{x.map(nm).join(' ')}</button>)}</div>
      <p className="read">The lowest note names the inversion: {nm(invs[hsel % 3][0])} is the {['root', '3rd', '5th'][hsel % 3]} of {T.chordName(r, type)}. The same three notes, reordered.</p>
      <Piano lo={48} hi={84} marks={pMarks(invs[hsel % 3], 52)} />
      <Fretboard tuning={tu} frets={15} compact marks={vs.flatMap((v) => v.strings.map((s, i) => ({ s, f: v.frets[i], t: nm(ns[(i + v.inv) % 3]), k: (i + v.inv) % 3 === 0 ? 'root' : 'tone' })))} />
      <p className="muted small">Shapes shown on strings 3-2-1. The Fretboard Lab shows every string set.</p>
    </>; }
  else if (tool === 'harmony') { const di = T.diatonic(k, mode, sev); const cur = di[hsel % 7]; const curPcs = T.spellChord(cur.root, cur.type).map(pc);
    body = <>
      <div className="row wrap"><Sel label="Key" id="tl-hkey" value={key} onChange={setKey} options={ROOTS17} /><Seg label="Mode" value={mode} onChange={setMode} options={[['major', 'Major'], ['minor', 'Minor']]} /><label className="check"><input type="checkbox" checked={sev} onChange={(e: any) => setSev(e.target.checked)} /> <span>Seventh chords</span></label></div>
      <div className="harm">{di.map((d, i) => { const shared = T.spellChord(d.root, d.type).filter((n) => curPcs.includes(pc(n))).length; return (
        <button type="button" key={i} className={cx('hcard', i === hsel % 7 && 'on', 'fn-' + d.fn[0])} onClick={() => { setHsel(i); A.stopAll(); A.chord(stack(T.spellChord(d.root, d.type)), A.now(), 1.6); }}>
          <small>{d.numeral}</small><b>{d.name}</b><span>{T.spellChord(d.root, d.type).map(nm).join(' ')}</span><em>{d.fn}</em>{i !== hsel % 7 && <i>{shared} shared</i>}
        </button>); })}</div>
      <p className="read">Tonic chords feel at rest, subdominant chords move away, dominant chords pull back. Chords that share two or more notes with {cur.name} can often substitute for it or follow it smoothly.</p>
    </>; }
  else if (tool === 'roman') { const rows = chordsFromText(text);
    body = <>
      <div className="row wrap"><Sel label="Key" id="tl-rkey" value={key} onChange={setKey} options={ROOTS17} /><Seg label="Mode" value={mode} onChange={setMode} options={[['major', 'Major'], ['minor', 'Minor']]} /></div>
      <Field label="Chords to analyze" id="tl-rchords" value={text} onChange={setText} placeholder="G B7 Em C Cm G" />
      <table className="tbl"><thead><tr><th>Chord</th><th>Numeral</th><th>Type</th><th>What it is doing</th></tr></thead><tbody>{rows.map((x, i) => { if (!x.c) return <tr key={i}><td>{x.t}</td><td colSpan={3} className="muted">Could not read this chord</td></tr>; const a = T.analyze(k, mode, x.c); return <tr key={i}><td><b>{T.chordName(x.c.root, x.c.type, x.c.bass)}</b></td><td>{a.numeral}</td><td><Chip tone={a.kind === 'diatonic' ? '' : a.kind === 'chromatic' ? 'warn' : 'cool'}>{a.kind}</Chip></td><td>{a.note}</td></tr>; })}</tbody></table>
      <div className="row"><ProgPlay chords={rows.map((x) => x.c).filter(Boolean) as T.Chord[]} /></div>
    </>; }
  else body = <>
    <div className="row wrap"><Sel label="Quiz" id="tl-quiz" value={quiz} onChange={setQuiz} options={['steps', 'ivNote', 'ivName', 'scaleDeg', 'keysig', 'chordSpell', 'chordId', 'diatonic', 'nns', 'transpose', 'capo', 'delay', 'modes', 'secdom', 'borrowed', 'minors', 'subs', 'modulation', 'rhythmCount'].map((q) => [q, DRILL_NAMES[q]])} /></div>
    <FreeDrill key={quiz} type={quiz} cfg={quiz === 'scaleDeg' ? { scales: ['major', 'minor', 'majPent', 'minPent', 'dorian', 'mixolydian'] } : quiz === 'chordSpell' || quiz === 'chordId' ? { types: ['maj', 'min', 'dim', 'aug', 'sus2', 'sus4', 'maj7', 'dom7', 'min7'] } : {}} count={10} label={DRILL_NAMES[quiz]} />
    <p className="muted small">Every wrong answer explains how to derive the right one.</p>
  </>;
  return (
    <div className="grid">
      <Card className="span2"><div className="tools" role="tablist">{TOOLS.map(([id, n]) => <button type="button" key={id} role="tab" aria-selected={tool === id} className={cx('tool', tool === id && 'on')} onClick={() => setTool(id)}>{n}</button>)}</div></Card>
      <Card className="span2" title={TOOLS.find((t) => t[0] === tool)![1]}>{body}</Card>
    </div>
  );
}

// ================= Ear Training
const EAR_TYPES: [string, string][] = [['earHL', 'Higher or lower'], ['earPitch', 'Pitch matching (self-checked)'], ['earInterval', 'Interval recognition'], ['earDegree', 'Scale-degree recognition'], ['earTonic', 'Tonic recognition'], ['earQuality', 'Major, minor and other triads'], ['earSeventh', 'Seventh chords'], ['earBass', 'Bass-note identification'], ['earProg', 'Chord progression recognition'], ['earMelody', 'Melodic dictation'], ['earMemory', 'Musical memory'], ['earRhythm', 'Rhythmic dictation'], ['earKey', 'Key recognition'], ['earMod', 'Modulation recognition']];
const OPT_SETS: Record<string, [string, string][]> = {
  earInterval: T.EAR_IV.map((x) => [x, x]), earQuality: [['maj', 'Major'], ['min', 'Minor'], ['dim', 'Diminished'], ['aug', 'Augmented'], ['sus2', 'Sus2'], ['sus4', 'Sus4']],
  earSeventh: [['maj7', 'Maj7'], ['dom7', 'Dom7'], ['min7', 'Min7'], ['m7b5', 'm7♭5'], ['dim7', 'Dim7']], earDegree: [1, 2, 3, 4, 5, 6, 7].map((x) => [String(x), String(x)]),
};
const LEVEL_DEFAULTS: Record<string, string[][]> = {
  earInterval: [['M2', 'M3', 'P4', 'P5', 'P8'], ['m2', 'M2', 'm3', 'M3', 'P4', 'P5', 'M6', 'P8'], T.EAR_IV], earQuality: [['maj', 'min'], ['maj', 'min', 'dim', 'aug'], ['maj', 'min', 'dim', 'aug', 'sus2', 'sus4']],
  earSeventh: [['maj7', 'dom7', 'min7'], ['maj7', 'dom7', 'min7', 'm7b5'], ['maj7', 'dom7', 'min7', 'm7b5', 'dim7']], earDegree: [['1', '3', '5'], ['1', '2', '3', '4', '5'], ['1', '2', '3', '4', '5', '6', '7']],
};
export function EarLab() {
  const st = useStore(); const set = st.core.settings; const p0 = useMemo(takeParams, []);
  const [type, setType] = useState<string>(EAR_TYPES.some((e) => e[0] === p0.type) ? p0.type : 'earInterval'); const [lvl, setLvl] = useState(1); const [key, setKey] = useState('random'); const [count, setCount] = useState(10); const [dir, setDir] = useState('asc');
  const [opts, setOpts] = useState<string[] | null>(null); const [assess, setAssess] = useState<string>('');
  useEffect(() => setOpts(null), [type, lvl]);
  const cur = opts || LEVEL_DEFAULTS[type]?.[lvl - 1] || [];
  const cfg: any = { lvl, key };
  if (type === 'earInterval') { cfg.set = T.EAR_IV.filter((x) => cur.includes(x)); cfg.dir = dir; }
  if (type === 'earQuality') { cfg.types = cur; cfg.inv = lvl >= 3; }
  if (type === 'earSeventh') cfg.types = cur;
  if (type === 'earDegree') cfg.degs = cur.map(Number).sort();
  if (type === 'earMelody') { cfg.len = [3, 4, 6][lvl - 1]; cfg.leap = lvl >= 3; }
  if (type === 'earMemory') { cfg.len = [4, 5, 7][lvl - 1]; cfg.leap = lvl >= 2; cfg.cad = false; }
  const drillType = type === 'earMemory' ? 'earMelody' : type;
  const earSkills = SKILLS.filter((s) => (s.dom === 'ear' || s.dom === 'rhythm') && s.drill);
  const stats = Object.entries(st.log.ear as Record<string, any>).filter(([, v]) => v.n);
  const keyable = ['earDegree', 'earTonic', 'earProg', 'earMelody', 'earMemory'].includes(type);
  return (
    <div className="grid">
      <Card title="Sound" sub="Applies to every listening exercise in the app">
        <div className="row wrap"><Seg label="Instrument sound" value={set.inst} onChange={(v) => setSetting('inst', v)} options={[['guitar', 'Guitar'], ['piano', 'Piano'], ['sine', 'Pure tone']]} /></div>
        <label className="field"><span>Playback speed: {Math.round(set.speed * 100)}%</span><input type="range" min="0.6" max="1.4" step="0.1" value={set.speed} onChange={(e: any) => setSetting('speed', +e.target.value)} /></label>
        <label className="check"><input type="checkbox" checked={set.sargam} onChange={(e: any) => setSetting('sargam', e.target.checked)} /> <span>Label scale degrees in sargam (Sa Ri Ga Ma Pa Dha Ni)</span></label>
        <p className="muted small">All sounds are synthesized in your browser, in random keys, octaves and voicings, so you learn the relationship and not a recording. Microphone pitch detection is not available: pages inside Claude cannot use the microphone, so singing and playing checks are self-assessed.</p>
      </Card>
      <Card title="Curriculum assessments" sub="These count toward mastery">
        <ul className="plain">{earSkills.map((s) => { const r = recOf(st, s.id); const due = dueOf(s, r); return <li key={s.id} className="row between"><span><button type="button" className="link" onClick={() => go(skillRoute(s.id))}>{s.n}</button> <LevelChip lv={levelOf(st, s.id)} /></span><span className="row">{due && <span className="muted small">{fmtDay(due)}</span>}<Btn onClick={() => { A.ac(); setAssess(s.id); }}>Assess</Btn></span></li>; })}</ul>
      </Card>
      {assess && <Card className="span2" title={SKILL[assess].n} right={<Btn onClick={() => setAssess('')}>Close</Btn>}><SkillDrill key={assess} id={assess} compact /></Card>}
      <Card className="span2" title="Custom practice" sub="Choose the exercise, difficulty, key, number of questions and which answers are in play">
        <div className="row wrap">
          <Sel label="Exercise" id="el-type" value={type} onChange={setType} options={EAR_TYPES} />
          <Seg label="Difficulty" value={lvl} onChange={setLvl} options={[[1, 'Level 1'], [2, 'Level 2'], [3, 'Level 3']]} />
          <Sel label="Questions" id="el-count" value={count} onChange={(v: string) => setCount(+v)} options={[5, 10, 15, 20]} />
          {keyable && <Sel label="Key" id="el-key" value={key} onChange={setKey} options={[['random', 'Random each time'], ...T.MAJOR_KEYS.map((k) => [k, k + ' major'])]} />}
          {type === 'earInterval' && <Seg small label="Direction" value={dir} onChange={setDir} options={[['asc', 'Ascending'], ['desc', 'Descending'], ['harm', 'Together'], ['mix', 'Mixed']]} />}
        </div>
        {OPT_SETS[type] && <div><p className="lbl">Answers in play</p><div className="row wrap">{OPT_SETS[type].map(([v, l]) => <button type="button" key={v} className={cx('chip-btn', cur.includes(v) && 'on')} aria-pressed={cur.includes(v)} onClick={() => { const n = cur.includes(v) ? cur.filter((x) => x !== v) : [...cur, v]; if (n.length >= 2) setOpts(n); }}>{l}</button>)}</div></div>}
        <FreeDrill key={type + lvl + key + count + dir + cur.join()} type={drillType} cfg={cfg} count={count} label={EAR_TYPES.find((e) => e[0] === type)![1]} />
      </Card>
      <Card className="span2" title="Accuracy and error analysis" sub="From every listening question you have answered">
        {stats.length ? <table className="tbl"><thead><tr><th>Exercise</th><th>Accuracy</th><th>Answers</th><th>Most frequent confusions (heard → chosen)</th></tr></thead><tbody>{stats.map(([k, v]) => { const top = Object.entries(v.x as Record<string, number>).sort((a, b) => b[1] - a[1]).slice(0, 3); return <tr key={k}><td>{DRILL_NAMES[k] || k}</td><td>{Math.round((v.c / v.n) * 100)}%</td><td>{v.n}</td><td>{top.length ? top.map(([p, n]) => `${p.replace('>', ' → ')} ×${n}`).join(' · ') : <span className="muted">None yet</span>}</td></tr>; })}</tbody></table> : <Empty>Answer some listening questions and your accuracy and confusions appear here.</Empty>}
      </Card>
    </div>
  );
}
