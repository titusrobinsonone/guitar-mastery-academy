// Technical Exercises, Improvisation Studio, Fingerstyle Studio, Worship Guitar Studio.
import * as React from 'react';
import * as T from './theory';
import { N, nm, pc, mod } from './theory';
import * as A from './audio';
import { SKILLS, SKILL, TECH, AEROBICS_DAYS, FINGER, SHAPES, IMPROV_LESSONS, PROG_PRESETS, WORSHIP_LESSONS, MAL_LESSONS, BANKS } from './data';
import { useStore, mut, today, levelOf, nextAerobics, recordP, fmtDay } from './store';
import { Card, Btn, Seg, Sel, Field, Chip, LevelChip, Fretboard, Piano, FreeDrill, PracticePanel, Metronome, TabView, parseTab, playTab, tabText, Stat, Line, Empty, cx, takeParams, go, skillRoute, Icon, Meter } from './ui';
import { Mark, pick, shuffle, R } from './drills';
import { ROOTS17, toneMarks, stack } from './pages2';
const { useState, useMemo, useEffect, useRef, useCallback } = React;

const bassOf = (n: T.Note) => 36 + mod(pc(n), 12) + (pc(n) < 4 ? 12 : 0);
const fmtF = (f: string) => f.replace(/b/g, '♭').replace(/#/g, '♯');

// ================= Technical Exercises
export function Technique() {
  const st = useStore(); const p0 = useMemo(takeParams, []);
  const [id, setId] = useState<string>(TECH[p0.ex] ? p0.ex : 'alt1'); const ex = TECH[id]; const rec = st.log.tech[id] || { bpm: ex.bpm, pb: 0, clean: 0, fails: 0, hist: [] };
  const [countIn, setCountIn] = useState(true); const [loop, setLoop] = useState(false); const tr = useRef<A.Transport | null>(null);
  const setBpm = (b: number) => mut('log', (l) => { l.tech[id] = { ...rec, bpm: b, clean: 0, fails: 0 }; });
  const ev = useMemo(() => (ex.tab ? parseTab(ex.tab) : []), [id]);
  const stop = useCallback(() => { tr.current?.stop(); tr.current = null; setLoop(false); }, []);
  useEffect(() => stop, [id]);
  const start = () => {
    stop(); const beats = Math.max(4, Math.ceil(ev.reduce((s, e) => s + e.dur * ex.unit, 0) / 4) * 4); const ci = countIn ? 4 : 0; const bpm = rec.bpm;
    const t = new A.Transport(() => 60 / bpm, (step, time) => { A.click(time, step % 4 === 0, step >= ci); if (step >= ci && (step - ci) % beats === 0 && ev.length) playTab(ev, bpm, ex.unit, T.STD, time); });
    tr.current = t; t.start(); setLoop(true);
  };
  const mark = (clean: boolean) => mut('log', (l) => {
    const r = { ...rec, hist: [...(rec.hist || [])] };
    if (clean) { r.clean++; r.fails = 0; if (r.clean >= 3) { r.pb = Math.max(r.pb || 0, r.bpm); r.hist.push([today(), r.bpm]); if (r.hist.length > 60) r.hist.shift(); r.bpm = Math.min(220, r.bpm + 4); r.clean = 0; } }
    else { r.clean = 0; r.fails = (r.fails || 0) + 1; if (r.fails >= 2) { r.bpm = Math.max(40, r.bpm - 4); r.fails = 0; } }
    l.tech[id] = r;
  });
  const nx = nextAerobics(st); const aeroDone = Object.keys(st.log.aero).length;
  const cats = Array.from(new Set(Object.values(TECH).map((t) => t.cat)));
  return (
    <div className="grid">
      <Card className="span2" title="Exercise" sub="Original exercises. Tempo rises only after clean, controlled repetitions">
        <div className="row wrap"><Sel label="Exercise" id="te-ex" value={id} onChange={setId} options={Object.entries(TECH).map(([k, v]) => [k, `${v.cat}: ${v.n}`])} /><Chip>{ex.cat}</Chip>{SKILL[ex.skill] && <button type="button" className="link" onClick={() => go(skillRoute(ex.skill))}>Lesson: {SKILL[ex.skill].n}</button>}</div>
        <p className="read">{ex.how}</p>
        <TabView id={id} bpm={rec.bpm} />
        <Metronome bpm={rec.bpm} setBpm={setBpm} />
        {ex.tab && <div className="row wrap"><Btn kind={loop ? 'solid' : 'ghost'} onClick={() => (loop ? stop() : start())}><Icon n={loop ? 'stop' : 'play'} /> {loop ? 'Stop loop' : 'Play along on a loop'}</Btn><label className="check"><input type="checkbox" checked={countIn} onChange={(e: any) => setCountIn(e.target.checked)} /> <span>One-bar count-in</span></label></div>}
      </Card>
      <Card title="Speed trainer" sub="Three clean repetitions in a row raise the tempo by 4 BPM. Two misses in a row lower it">
        <div className="row"><Stat label="Current tempo" value={rec.bpm + ' BPM'} /><Stat label="Personal best, clean" value={rec.pb ? rec.pb + ' BPM' : '—'} /></div>
        <p className="lbl">Clean repetitions at this tempo</p>
        <div className="reps" aria-label={`${rec.clean} of 3 clean`}>{[0, 1, 2].map((i) => <i key={i} className={cx(i < rec.clean && 'on')} />)}</div>
        <div className="row"><Btn kind="accent" onClick={() => mark(true)}>That one was clean</Btn><Btn onClick={() => mark(false)}>Not clean</Btn></div>
        <p className="muted small">Clean means every note sounded, in time, relaxed, with no restarts. Finishing the exercise is not enough to move up.</p>
      </Card>
      <Card title="Exercise history">{(rec.hist || []).length >= 2 ? <Line pts={rec.hist.map((h: any) => ({ label: fmtDay(h[0]), v: h[1] }))} fmt={(v) => Math.round(v) + ' BPM'} label="Clean tempo history" /> : <Empty>Each tempo you clear is logged here. Clear two tempos to see the line.</Empty>}</Card>
      <Card className="span2" title="Guitar Aerobics tracker" sub="Your daily textbook assignment: 52 weeks, one exercise per day">
        <p className="read">Next: <b>week {nx.w}, day {nx.d}</b> ({nx.tech.toLowerCase()}). The book rotates {AEROBICS_DAYS.map((d, i) => `${['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'][i]} ${d.toLowerCase()}`).join(', ')}. {aeroDone} of 364 logged.</p>
        <div className="aero" role="group" aria-label="Guitar Aerobics weeks">{Array.from({ length: 52 }, (_, w) => <div key={w} className="aw"><span>{w + 1}</span>{[1, 2, 3, 4, 5, 6, 7].map((d) => { const v = st.log.aero[w + 1 + '-' + d]; return <button type="button" key={d} className={cx(v && 'on', v && v[0] && 'clean')} aria-label={`Week ${w + 1} day ${d}${v ? ', logged' : ''}`} title={`Week ${w + 1}, day ${d}: ${AEROBICS_DAYS[d - 1]}${v ? (v[0] ? ' · clean at ' + v[0] + ' BPM' : ' · played') : ''}`} onClick={() => mut('log', (l) => { const k = w + 1 + '-' + d; if (l.aero[k]) delete l.aero[k]; else l.aero[k] = [0, today()]; })} />; })}</div>)}</div>
        <p className="muted small">Tap a square to log or clear a day. Filled squares were played; bright squares were recorded clean with a tempo in Today's Practice. The exercises themselves are in your book and are not reproduced here.</p>
      </Card>
      <Card className="span2" title="Technique map"><div className="row wrap">{cats.map((c) => <Chip key={c}>{c}</Chip>)}<Chip>Fingerstyle patterns: Fingerstyle Studio</Chip></div><ul className="plain two-col">{SKILLS.filter((s) => s.dom === 'tech').map((s) => <li key={s.id}><button type="button" className="link" onClick={() => go(skillRoute(s.id))}>{s.n}</button> <LevelChip lv={levelOf(st, s.id)} /></li>)}</ul></Card>
    </div>
  );
}

// ================= Improvisation Studio
const STYLES: [string, string][] = [['worship', 'Worship pad and band'], ['folk', 'Indie folk strum'], ['ambient', 'Ambient'], ['ballad', 'Arpeggio ballad']];
const IMP_SCALES: [string, string][] = [['majPent', 'Major pentatonic'], ['major', 'Major scale'], ['relMinPent', 'Relative minor pentatonic'], ['mixolydian', 'Mixolydian']];
export function BackingStudio({ compact, preset }: { compact?: boolean; preset?: any }) {
  const st = useStore(); const tu = T.STD;
  const [key, setKey] = useState(preset?.key || 'G'); const [prog, setProg] = useState(preset?.prog || 'I V vi IV'); const [bpm, setBpm] = useState(preset?.bpm || 72); const [sig, setSig] = useState('4/4'); const [style, setStyle] = useState(preset?.style || 'worship');
  const [scale, setScale] = useState('majPent'); const [mode, setMode] = useState<string>(preset?.mode || 'guided'); const [pos, setPos] = useState(-1); const [hideNames, setHideNames] = useState(false);
  const [bar, setBar] = useState(-1); const [on, setOn] = useState(false); const tr = useRef<A.Transport | null>(null);
  useEffect(() => { if (preset) { preset.prog && setProg(preset.prog); preset.bpm && setBpm(preset.bpm); preset.mode && setMode(preset.mode); setStyle(preset.style || 'worship'); } }, [preset]);
  const k = N(key); const nums = T.parseProg(prog); const parsed = nums.map((n) => T.numeralToChord(k, n)); const bad = nums.filter((_, i) => !parsed[i]); const chords = parsed.filter(Boolean) as T.Chord[];
  const live = useRef<any>({}); live.current = { chords, bpm, sig, style };
  const stop = useCallback(() => { tr.current?.stop(); tr.current = null; setOn(false); setBar(-1); }, []);
  useEffect(() => stop, []);
  const start = () => {
    if (!chords.length) return; stop();
    const spb = () => (live.current.sig === '4/4' ? 16 : 12); const sd = () => (live.current.sig === '6/8' ? 60 / live.current.bpm / 6 : 60 / live.current.bpm / 4);
    const t = new A.Transport(sd, (step, time) => {
      const { chords, sig, style } = live.current; const n = spb(); const b = Math.floor(step / n) % chords.length; const p = step % n; const c: T.Chord = chords[b]; const d = sd();
      const v = stack(T.spellChord(c.root, c.type), 52); const bass = bassOf(c.bass || c.root); const barLen = d * n; const four = sig === '4/4';
      const half = four ? 8 : 6;
      if (style === 'worship') {
        if (p === 0) { A.chord(v, time, barLen * 0.98, { inst: 'pad', vel: 0.5 }); A.note(bass, time, d * half * 0.95, { inst: 'piano', vel: 0.75 }); A.kick(time, 0.6); }
        if (p === half) { A.note(bass, time, d * half * 0.9, { inst: 'piano', vel: 0.55 }); if (four) A.kick(time, 0.45); else A.snare(time, 0.16); }
        if (four && (p === 4 || p === 12)) A.snare(time, 0.14);
        if (p % (four ? 2 : sig === '6/8' ? 2 : 2) === 0) A.hat(time, p % 4 === 0 ? 0.07 : 0.04);
      } else if (style === 'folk') {
        const e = p / 2; const pat = four ? ['D', '', 'D', 'U', '', 'U', 'D', 'U'] : ['D', '', 'D', 'U', 'D', 'U'];
        if (p % 2 === 0) { const s = pat[e]; if (s === 'D') A.chord([bass + 12, ...v], time, d * 3, { inst: 'guitar', vel: e === 0 ? 0.7 : 0.5, strum: 0.012 }); else if (s === 'U') A.chord(v.slice().reverse().slice(0, 3), time, d * 2.5, { inst: 'guitar', vel: 0.36, strum: 0.01 }); A.shaker(time, 0.05); }
        if (p === 0) { A.note(bass, time, barLen * 0.5, { inst: 'piano', vel: 0.6 }); A.kick(time, 0.7); }
        if (p === half) A.kick(time, 0.5);
      } else if (style === 'ambient') {
        if (p === 0) { A.chord([...v, v[0] + 12], time, barLen * 1.05, { inst: 'pad', vel: 0.55, wet: 0.8 }); A.note(bass, time, barLen * 0.9, { inst: 'sine', vel: 0.5 }); }
      } else {
        if (p % 2 === 0) { const seq = [0, 1, 2, 3, 2, 1, 2, 1]; const notes = [v[0], v[1], v[2], v[0] + 12]; A.note(notes[seq[(p / 2) % seq.length]], time, d * 4, { inst: 'guitar', vel: p === 0 ? 0.7 : 0.5 }); }
        if (p === 0) { A.note(bass, time, barLen * 0.9, { inst: 'piano', vel: 0.6 }); A.kick(time, 0.4); }
        if (p === half) A.snare(time, 0.1);
      }
    }, (step) => { const n = spb(); if (step % n === 0) setBar(Math.floor(step / n) % live.current.chords.length); });
    tr.current = t; t.start(); setOn(true);
  };
  const ci = bar >= 0 ? bar % chords.length : 0; const cur = chords[ci]; const nxt = chords[(ci + 1) % Math.max(1, chords.length)];
  const scaleNotes = scale === 'relMinPent' ? T.spellScale(T.down(k, T.IV.m3), 'minPent') : T.spellScale(k, scale);
  const wins = T.cagedWindows(pc(k)); const win = pos >= 0 ? wins[pos] : null; const lo = win ? Math.max(0, win.lo) : 0, hi = win ? win.hi : 15;
  let marks: Mark[] = []; let panel: any = null;
  if (cur) {
    const tones = T.spellChord(cur.root, cur.type); const toks = T.chordTokens(cur.type); const tpcs = tones.map(pc);
    const ntones = nxt ? T.spellChord(nxt.root, nxt.type) : []; const third = tones[1];
    const common = nxt ? tones.filter((n) => ntones.some((m) => pc(m) === pc(n))) : [];
    const tension = scaleNotes.filter((n) => !tpcs.includes(pc(n)));
    const strong = tension.filter((n) => tpcs.includes(mod(pc(n) - 1, 12)));
    if (mode !== 'exam') {
      if (mode === 'guided') marks = toneMarks(tu, scaleNotes, scaleNotes.map(() => ''), -1, 'names', lo, hi, [0, 1, 2, 3, 4, 5], true).filter((m) => !tpcs.includes(mod(tu[m.s] + m.f, 12))).map((m) => ({ ...m, k: 'scale' }));
      marks = [...marks, ...toneMarks(tu, tones, toks, pc(cur.root), 'names', lo, hi)];
      if (mode === 'guided' && nxt) { const n3 = ntones[1]; marks = marks.map((m) => (mod(tu[m.s] + m.f, 12) === pc(n3) && !tpcs.includes(pc(n3)) ? { ...m, k: 'target' } : m)); }
    }
    panel = (
      <div className="now">
        <div className="now-c"><span className="muted small">Now{bar >= 0 ? ` · bar ${ci + 1}` : ''}</span><b>{hideNames && mode === 'exam' ? '?' : T.chordName(cur.root, cur.type, cur.bass)}</b><span className="muted small">{hideNames && mode === 'exam' ? '' : nums[ci]}</span></div>
        <div className="now-c next"><span className="muted small">Next</span><b>{nxt ? (hideNames && mode === 'exam' ? '?' : T.chordName(nxt.root, nxt.type, nxt.bass)) : '—'}</b></div>
        {mode !== 'exam' && <dl className="now-d">
          <div><dt>Root</dt><dd>{nm(cur.root)}</dd></div>
          <div><dt>Chord tones</dt><dd>{tones.map((n, i) => `${nm(n)} (${fmtF(toks[i])})`).join(' · ')}</dd></div>
          <div><dt>Scale notes</dt><dd>{scaleNotes.map(nm).join(' ')}</dd></div>
          <div><dt>Strong targets</dt><dd>{nm(third)} (the {fmtF(toks[1])}){common.length ? ` · ${common.map(nm).join(', ')} stay${common.length === 1 ? 's' : ''} through the next chord` : ''}{nxt ? ` · next landing: ${nm(ntones[1])}` : ''}</dd></div>
          <div><dt>Tension</dt><dd>{tension.length ? tension.map(nm).join(' ') : 'None in this scale'}{strong.length ? ` · ${strong.map(nm).join(', ')} sit${strong.length === 1 ? 's' : ''} a half step above a chord tone: pass through, do not rest` : ''}</dd></div>
        </dl>}
      </div>
    );
  }
  return (
    <div className="backing">
      <div className="row wrap">
        <Sel label="Key" id={'bs-key' + (compact ? 'c' : '')} value={key} onChange={setKey} options={ROOTS17} />
        <Sel label="Backing style" id={'bs-style' + (compact ? 'c' : '')} value={style} onChange={setStyle} options={STYLES} />
        {!compact && <><Sel label="Time" id="bs-sig" value={sig} onChange={setSig} options={['4/4', '3/4', '6/8']} /><Sel label="Scale shown" id="bs-scale" value={scale} onChange={setScale} options={IMP_SCALES} /><Sel label="Fretboard position" id="bs-pos" value={pos} onChange={(v: string) => setPos(+v)} options={[[-1, 'Frets 0–15'], ...wins.map((w, i) => [i, `${w.n} · frets ${Math.max(0, w.lo)}–${w.hi}`])]} /></>}
      </div>
      {!compact && <><Field label="Progression in Roman numerals" id="bs-prog" value={prog} onChange={setProg} /><div className="row wrap">{PROG_PRESETS.map((p) => <button type="button" key={p} className={cx('chip-btn', p === prog && 'on')} onClick={() => setProg(p)}>{p}</button>)}</div></>}
      {bad.length > 0 && <p className="verdict no">Could not read: {bad.join(', ')}.</p>}
      <div className="row wrap">
        <Btn kind={on ? 'solid' : 'accent'} className="big" onClick={() => (on ? stop() : start())} disabled={!chords.length}><Icon n={on ? 'stop' : 'play'} /> {on ? 'Stop' : 'Play backing track'}</Btn>
        <div className="bpm"><button type="button" className="rnd" onClick={() => setBpm(Math.max(40, bpm - 4))} aria-label="Slower">−</button><b>{bpm}</b><span className="muted small">BPM</span><button type="button" className="rnd" onClick={() => setBpm(Math.min(180, bpm + 4))} aria-label="Faster">+</button></div>
        <Seg small label="Guidance" value={mode} onChange={setMode} options={[['guided', 'Guided'], ['tones', 'Chord tones only'], ['exam', 'Examination']]} />
        {mode === 'exam' && <label className="check"><input type="checkbox" checked={hideNames} onChange={(e: any) => setHideNames(e.target.checked)} /> <span>Hide chord names too</span></label>}
      </div>
      <div className="barline" aria-hidden="true">{chords.map((c, i) => <span key={i} className={cx(i === ci && bar >= 0 && 'on')}>{hideNames && mode === 'exam' ? '•' : T.chordName(c.root, c.type, c.bass)}</span>)}</div>
      {panel}
      <Fretboard tuning={tu} marks={marks} frets={15} lo={win ? lo : undefined} hi={win ? hi : undefined} onTap={() => {}} />
      {mode === 'guided' && <p className="muted small">Filled dots are chord tones, the brightest is the root. Outlined dots are other scale notes. A ringed dot is the 3rd of the next chord: aim to arrive there as the chord changes.</p>}
      {mode === 'exam' && <p className="muted small">Examination mode: no note guidance. The fretboard still sounds when tapped.</p>}
    </div>
  );
}
export function Improv() {
  const st = useStore(); const p0 = useMemo(takeParams, []); const [li, setLi] = useState<number>(p0.lesson ?? 0); const les = IMPROV_LESSONS[li] || IMPROV_LESSONS[0];
  return (
    <div className="grid">
      <Card title="Lessons" sub="Each one sets up the studio for a single idea">
        <ol className="lessons">{IMPROV_LESSONS.map((l, i) => <li key={i}><button type="button" className={cx('lesson-b', i === li && 'on')} onClick={() => setLi(i)}><span>{i + 1}</span>{l.n}{SKILL[l.skill] && <LevelChip lv={levelOf(st, l.skill)} />}</button></li>)}</ol>
      </Card>
      <Card title={les.n}>
        <p className="read">{les.t}</p>
        <p className="muted small">Original exercise. The backing tracks are generated on the spot and copy no existing song.</p>
        {SKILL[les.skill]?.prac ? <details><summary>Record a self-assessment for "{SKILL[les.skill].n}"</summary><PracticePanel key={les.skill} id={les.skill} minimal /></details> : null}
      </Card>
      <Card className="span2" title="Studio"><BackingStudio preset={les.set} /></Card>
    </div>
  );
}

// ================= Fingerstyle Studio
const ROLE: Record<string, (sh: any) => number> = { p: (sh) => sh.b, P: (sh) => sh.alt, i: () => 3, m: () => 4, a: () => 5 };
const FPROGS = ['G C Em D', 'G D/F♯ Em7 Cadd9', 'C Am G D', 'Em C G D', 'D A Em G', 'Am C G Em'];
export function FingerPlayer({ compact, initial = 0 }: { compact?: boolean; initial?: number }) {
  const [pi, setPi] = useState(initial); const [prog, setProg] = useState(FPROGS[0]); const [bpm, setBpm] = useState(FINGER[initial]?.bpm || 66); const [on, setOn] = useState(false); const [stepUi, setStepUi] = useState(-1); const [clickOn, setClickOn] = useState(true);
  const tr = useRef<A.Transport | null>(null); const pat = FINGER[pi]; const names = prog.split(' ').filter((n) => SHAPES[n]);
  const live = useRef<any>({}); live.current = { pat, names, bpm, clickOn };
  const evFor = (name: string, step: string) => step.split('').map((ch) => { const s = ROLE[ch](SHAPES[name]); return { s, f: SHAPES[name].f[s] }; }).filter((n) => n.f >= 0);
  const stop = useCallback(() => { tr.current?.stop(); tr.current = null; setOn(false); setStepUi(-1); }, []);
  useEffect(() => stop, []);
  useEffect(() => { setBpm(FINGER[pi].bpm); }, [pi]);
  const start = () => {
    stop();
    const t = new A.Transport(() => (live.current.pat.sig === 6 ? 60 / live.current.bpm / 3 : 60 / live.current.bpm / 2), (step, time) => {
      const { pat, names, clickOn } = live.current; const n = pat.steps.length; const bar = Math.floor(step / n) % names.length; const p = step % n;
      for (const nt of evFor(names[bar], pat.steps[p])) A.note(T.STD[nt.s] + nt.f, time, 1.4, { inst: 'guitar', vel: nt.s <= 2 ? 0.8 : 0.6 });
      if (clickOn && p % (pat.sig === 6 ? 3 : 2) === 0) A.click(time, p === 0, true);
    }, (step) => setStepUi(step % (live.current.pat.steps.length * live.current.names.length)));
    tr.current = t; t.start(); setOn(true);
  };
  const tabs = names.map((n) => tabText(pat.steps.map((s) => ({ notes: evFor(n, s).map((x) => ({ ...x, tech: '' })), dur: 1 }))));
  const curBar = stepUi >= 0 ? Math.floor(stepUi / pat.steps.length) : -1;
  return (
    <div className="finger">
      <div className="row wrap"><Sel label="Pattern" id={'fp-pat' + (compact ? 'c' : '')} value={pi} onChange={(v: string) => setPi(+v)} options={FINGER.map((f, i) => [i, f.n])} /><Sel label="Chords" id={'fp-prog' + (compact ? 'c' : '')} value={prog} onChange={setProg} options={FPROGS} /></div>
      <p className="read">{pat.how}</p>
      <div className="pima" aria-label="Right-hand pattern">{pat.steps.map((s, i) => <span key={i} className={cx(stepUi >= 0 && stepUi % pat.steps.length === i && 'on')}>{s.replace('P', 'p')}</span>)}</div>
      <p className="muted small">p thumb on the bass strings · i index on string 3 · m middle on string 2 · a ring on string 1. Two letters together are plucked at once.</p>
      <div className="tabs-row">{names.map((n, i) => <div key={i} className={cx('tab-wrap', i === curBar && 'on')}><b>{n}</b><pre className="tab">{tabs[i]}</pre></div>)}</div>
      <div className="row wrap"><Btn kind={on ? 'solid' : 'accent'} onClick={() => (on ? stop() : start())}><Icon n={on ? 'stop' : 'play'} /> {on ? 'Stop' : 'Hear and play along'}</Btn>
        <div className="bpm"><button type="button" className="rnd" onClick={() => setBpm(Math.max(40, bpm - 3))} aria-label="Slower">−</button><b>{bpm}</b><span className="muted small">BPM{pat.sig === 6 ? ' (dotted quarter)' : ''}</span><button type="button" className="rnd" onClick={() => setBpm(Math.min(160, bpm + 3))} aria-label="Faster">+</button></div>
        <label className="check"><input type="checkbox" checked={clickOn} onChange={(e: any) => setClickOn(e.target.checked)} /> <span>Click on the beat</span></label></div>
      {!compact && SKILL[pat.skill]?.prac && <details><summary>Record a self-assessment for "{SKILL[pat.skill].n}"</summary><PracticePanel key={pat.skill} id={pat.skill} minimal /></details>}
    </div>
  );
}
export function Fingerstyle() {
  const st = useStore(); const p0 = useMemo(takeParams, []);
  return (
    <div className="grid">
      <Card className="span2" title="Pattern trainer" sub="Original patterns over open chords, with tab and audio"><FingerPlayer initial={Math.min(FINGER.length - 1, p0.pat ?? 0)} /></Card>
      <Card title="Foundations">
        <ul className="read-list"><li><b>Hand position.</b> Wrist relaxed and slightly arched, thumb ahead of the fingers so they never collide.</li><li><b>Planting.</b> Rest each finger lightly on its string before playing it. Planting builds accuracy and an even tone.</li><li><b>Stroke.</b> Move from the large knuckle, following through toward the palm. The thumb moves from its base and passes outside the index finger.</li><li><b>Tone.</b> Flesh gives a warm sound, a little nail adds clarity. On electric guitar a light touch and the neck pickup work well.</li><li><b>Balance.</b> Bass steady and slightly softer, melody on top clearly louder, inner notes quietest.</li></ul>
      </Card>
      <Card title="Fingerstyle skills" sub="Linked to the Fingerstyle Guitar Method by topic">
        <ul className="plain">{SKILLS.filter((s) => s.dom === 'finger').map((s) => <li key={s.id}><button type="button" className="link" onClick={() => go(skillRoute(s.id))}>{s.n}</button> <LevelChip lv={levelOf(st, s.id)} /></li>)}</ul>
        <p className="muted small">Indie folk techniques studied here are general ones: open-string voicings, hammer-on embellishments, capo keys, driving thumb patterns. No songs are reproduced.</p>
      </Card>
    </div>
  );
}

// ================= Worship Guitar Studio
const W_KEYS = ['E', 'G', 'A', 'D', 'C', 'B♭', 'E♭', 'F', 'B'];
const W_PROGS = ['I V vi IV', 'vi IV I V', 'I IV vi V', 'IV I V vi', 'I IV I V'];
function melodyFor(chords: T.Chord[], key: T.Note, tonic: number, gaps: boolean) {
  // returns [midi, startEighth, durEighths][] over the bars; sung bars only when gaps
  const pent = [0, 2, 4, 7, 9, 12, 14, 16]; const out: [number, number, number][] = []; let idx = pick([2, 3, 4]);
  chords.forEach((c, b) => {
    if (gaps && b % 2 === 1) return;
    const tones = T.spellChord(c.root, c.type).map((n) => mod(pc(n) - pc(key), 12));
    const starts = pick([[0, 2, 3, 4, 6], [0, 1, 2, 4, 5], [1, 2, 4, 5, 6], [0, 2, 4, 5]]);
    starts.forEach((s, i) => {
      idx = Math.max(0, Math.min(7, idx + pick([-1, -1, 0, 1, 1, 2, -2])));
      if (i === starts.length - 1) { let best = idx, bd = 99; pent.forEach((p, j) => { if (tones.includes(p % 12) && Math.abs(j - idx) < bd) { bd = Math.abs(j - idx); best = j; } }); idx = best; }
      const next = starts[i + 1] ?? 8; out.push([tonic + pent[idx], b * 8 + s, Math.min(next - s, i === starts.length - 1 ? 3 : 2)]);
    });
  });
  return out;
}
function playSong(key: T.Note, prog: string, bpm: number, at: number, opts: { melody?: [number, number, number][]; loops?: number; tonicMidi?: number } = {}) {
  const chords = T.parseProg(prog).map((n) => T.numeralToChord(key, n)!).filter(Boolean); const e = 60 / bpm / 2; const bar = e * 8; const loops = opts.loops || 1;
  for (let l = 0; l < loops; l++) chords.forEach((c, i) => { const t = at + (l * chords.length + i) * bar; A.chord(stack(T.spellChord(c.root, c.type), 52), t, bar * 0.98, { inst: 'pad', vel: 0.45 }); A.note(bassOf(c.bass || c.root), t, bar * 0.9, { inst: 'piano', vel: 0.7 }); A.kick(t, 0.4); A.kick(t + e * 4, 0.3); });
  if (opts.melody) for (let l = 0; l < loops; l++) for (const [m, s, d] of opts.melody) A.note(m, at + l * chords.length * bar + s * e, d * e * 0.95, { inst: 'voice', vel: 0.75 });
  return chords.length * bar * loops;
}
function VoicingExplorer() {
  const [key, setKey] = useState('E'); const [prog, setProg] = useState(W_PROGS[0]); const [set3, setSet3] = useState(3); const [region, setRegion] = useState(7); const [sus, setSus] = useState(false); const [sel, setSel] = useState(0);
  const k = N(key); const chords = T.parseProg(prog).map((n) => T.numeralToChord(k, n)!).filter(Boolean);
  const voiced = useMemo(() => { let prev = region; return chords.map((c) => { const type = sus && c.type === 'maj' ? 'sus2' : c.type; const vs = T.triadVoicings(T.STD, pc(c.root), type, 15).filter((v) => v.strings[0] === set3); let best = vs[0], bd = 99; for (const v of vs) { const avg = v.frets.reduce((s, x) => s + x, 0) / 3; if (Math.abs(avg - prev) < bd) { bd = Math.abs(avg - prev); best = v; } } if (best) prev = best.frets.reduce((s, x) => s + x, 0) / 3; return { c, type, v: best, ns: T.spellChord(c.root, type) }; }); }, [key, prog, set3, region, sus]);
  const cur = voiced[sel % Math.max(1, voiced.length)];
  const play = (i: number) => { const x = voiced[i]; if (!x?.v) return; A.stopAll(); A.chord(x.v.strings.map((s, j) => T.STD[s] + x.v.frets[j]), A.now(), 1.8, { inst: 'guitar' }); };
  return (
    <div>
      <div className="row wrap"><Sel label="Key" id="wv-key" value={key} onChange={setKey} options={ROOTS17} /><Sel label="Progression" id="wv-prog" value={prog} onChange={setProg} options={W_PROGS} /><Sel label="Strings" id="wv-set" value={set3} onChange={(v: string) => setSet3(+v)} options={[[3, '3-2-1'], [2, '4-3-2'], [1, '5-4-3']]} /><label className="check"><input type="checkbox" checked={sus} onChange={(e: any) => setSus(e.target.checked)} /> <span>Sus2 on major chords</span></label></div>
      <label className="field"><span>Area of the neck: around fret {region}</span><input type="range" min="2" max="13" value={region} onChange={(e: any) => setRegion(+e.target.value)} /></label>
      <div className="row wrap">{voiced.map((x, i) => <button type="button" key={i} className={cx('chordbtn', i === sel % voiced.length && 'on')} onClick={() => { setSel(i); play(i); }}><small>{x.v ? `frets ${x.v.frets.join('-')} · ${['root pos.', '1st inv.', '2nd inv.'][x.v.inv]}` : 'no shape here'}</small>{T.chordName(x.c.root, x.type)}</button>)}</div>
      {cur?.v && <Fretboard frets={17} compact marks={cur.v.strings.map((s, j) => ({ s, f: cur.v.frets[j], t: nm(cur.ns[(j + cur.v.inv) % 3]), k: (j + cur.v.inv) % 3 === 0 ? 'root' : 'tone' }))} />}
      <div className="row"><Btn onClick={() => { A.stopAll(); const t = A.now(); voiced.forEach((x, i) => x.v && A.chord(x.v.strings.map((s, j) => T.STD[s] + x.v.frets[j]), t + i * 1.5, 1.45, { inst: 'guitar' })); }}><Icon n="play" /> Hear the progression with these shapes</Btn></div>
      <p className="muted small">Each chord uses the inversion closest to the one before it, so your hand barely moves and the top note stays smooth.</p>
    </div>
  );
}
function FillTrainer() {
  const [key, setKey] = useState('G'); const [bpm, setBpm] = useState(72); const [seed, setSeed] = useState(0); const [bar, setBar] = useState(-1); const [on, setOn] = useState(false); const tr = useRef<A.Transport | null>(null);
  const k = N(key); const prog = 'I V vi IV'; const chords = T.parseProg(prog).map((n) => T.numeralToChord(k, n)!); const tonic = 60 + mod(pc(k) - 60 + 4, 12) - 4;
  const mel = useMemo(() => melodyFor(chords, k, tonic, true), [key, seed]);
  const live = useRef<any>({}); live.current = { mel, chords, bpm };
  const stop = useCallback(() => { tr.current?.stop(); tr.current = null; setOn(false); setBar(-1); }, []);
  useEffect(() => stop, []);
  const start = () => { stop(); const t = new A.Transport(() => 60 / live.current.bpm / 2, (step, time) => {
    const { mel, chords, bpm } = live.current; const e = 60 / bpm / 2; const p = step % 32; const b = Math.floor(p / 8); const c = chords[b];
    if (p % 8 === 0) { A.chord(stack(T.spellChord(c.root, c.type), 52), time, e * 8, { inst: 'pad', vel: 0.42 }); A.note(bassOf(c.root), time, e * 7, { inst: 'piano', vel: 0.65 }); A.kick(time, 0.4); }
    if (p % 8 === 4) A.snare(time, 0.1);
    for (const [m, s, d] of mel) if (s === p) A.note(m, time, d * e * 0.95, { inst: 'voice', vel: 0.75 });
  }, (step) => { if (step % 8 === 0) setBar(Math.floor((step % 32) / 8)); }); tr.current = t; t.start(); setOn(true); };
  const gap = bar === 1 || bar === 3; const landing = bar >= 0 ? chords[(bar + 1) % 4] : chords[0]; const lt = T.spellChord(landing.root, landing.type);
  return (
    <div>
      <p className="read">A sung line fills bars 1 and 3. Bars 2 and 4 are the gaps. Play a short fill in a gap, land on a chord tone, and be silent before the voice returns. Leave some gaps empty.</p>
      <div className="row wrap"><Sel label="Key" id="ft-key" value={key} onChange={setKey} options={ROOTS17} /><div className="bpm"><button type="button" className="rnd" onClick={() => setBpm(Math.max(50, bpm - 4))} aria-label="Slower">−</button><b>{bpm}</b><span className="muted small">BPM</span><button type="button" className="rnd" onClick={() => setBpm(Math.min(120, bpm + 4))} aria-label="Faster">+</button></div><Btn kind={on ? 'solid' : 'accent'} onClick={() => (on ? stop() : start())}><Icon n={on ? 'stop' : 'play'} /> {on ? 'Stop' : 'Start'}</Btn><Btn onClick={() => setSeed(seed + 1)}>New melody</Btn></div>
      <div className="barline">{chords.map((c, i) => <span key={i} className={cx(i === bar && 'on', (i === 1 || i === 3) && 'gap')}>{T.chordName(c.root, c.type)}<small>{i % 2 ? 'your space' : 'voice'}</small></span>)}</div>
      <p className={cx('verdict', gap ? 'ok' : '')}>{bar < 0 ? 'Press start. Listen to one full pass before you play.' : gap ? `Your space. Land on ${lt.map(nm).join(', ')} as ${T.chordName(landing.root, landing.type)} arrives.` : 'The voice is singing. Stay out of the way or hold one soft note.'}</p>
      <Fretboard frets={15} compact marks={toneMarks(T.STD, T.spellScale(k, 'majPent'), ['', '', '', '', ''], pc(k), 'names', 0, 15, [2, 3, 4, 5], true)} onTap={() => {}} />
      <details><summary>Record a self-assessment for "{SKILL['w.fills'].n}"</summary><PracticePanel id="w.fills" minimal /></details>
    </div>
  );
}
function Scenario() {
  const mk = () => { const key = N(pick(W_KEYS)); const prog = pick(W_PROGS); const bpm = 66 + 4 * R(5); const tonic = 55 + mod(pc(key) - 55, 12); const chords = T.parseProg(prog).map((n) => T.numeralToChord(key, n)!); const shift = pick([0, 1, 2, 2, 5]); const j = pick(BANKS.wjudge); const jo = shuffle(j.slice(1, 5));
    return { key, prog, bpm, tonic, mel: melodyFor(chords, key, tonic + (tonic < 60 ? 12 : 0), false), shift, j, jo, progOpts: shuffle([prog, ...shuffle(W_PROGS.filter((p) => p !== prog)).slice(0, 3)]), setting: pick(['The leader begins a song you have never heard, with voice and keys only.', 'During a prayer the leader starts singing a chorus you do not know.', 'A guest leader changes the set and starts an unfamiliar song.']) }; };
  const [sc, setSc] = useState(mk); const [step, setStep] = useState(0); const [score, setScore] = useState<boolean[]>([]); const [fb, setFb] = useState(''); const [saved, setSaved] = useState('');
  const order = useMemo(() => [...T.MAJOR_KEYS].sort((a, b) => pc(N(a)) - pc(N(b))), []);
  const playOpen = () => { A.stopAll(); playSong(sc.key, sc.prog, sc.bpm, A.now(), { melody: sc.mel, loops: 2 }); };
  const playChange = () => { A.stopAll(); const t = A.now(); const d = playSong(sc.key, sc.prog, sc.bpm, t); const to = N(T.keyByPc(pc(sc.key) + sc.shift)); playSong(to, sc.prog, sc.bpm, t + d); };
  const answer = (ok: boolean, why: string) => { setScore([...score, ok]); setFb((ok ? 'Correct. ' : 'Not this time. ') + why); };
  const next = () => { setFb(''); if (step === 4) { const n = score.filter(Boolean).length; const r = recordP('l.follow', n === 4 ? 5 : n === 3 ? 4 : 2, n >= 3); setSaved(r.msg); } setStep(step + 1); };
  const shifts = [0, 1, 2, 5];
  return (
    <div>
      <p className="eyebrow">Simulated band situation · step {Math.min(step + 1, 5)} of 5</p>
      <p className="read">{sc.setting} Tempo about {sc.bpm} BPM. You have no chart.</p>
      {step === 0 && <><div className="row"><Btn kind="accent" onClick={playOpen}><Icon n="play" /> Hear the opening</Btn><Btn onClick={() => setStep(1)}>I have listened</Btn></div><p className="muted">Hum the note that feels like home while it plays. Find it on your guitar before you continue.</p></>}
      {step === 1 && <><h4>What key is the song in?</h4><div className="row"><Btn onClick={playOpen}>Hear it again</Btn></div><Piano lo={48} hi={72} inst="sine" />{!fb && <div className="opts opts-grid">{order.map((o) => <button type="button" key={o} className="opt" onClick={() => answer(pc(N(o)) === pc(sc.key), `The key is ${nm(sc.key)} major.`)}>{o}</button>)}</div>}</>}
      {step === 2 && <><h4>The key is {nm(sc.key)}. Which progression is the band playing?</h4><div className="row"><Btn onClick={playOpen}>Hear it again</Btn></div>{!fb && <div className="opts">{sc.progOpts.map((o) => <button type="button" key={o} className="opt" onClick={() => answer(o === sc.prog, `It is ${sc.prog.split(' ').join(' – ')}: ${T.parseProg(sc.prog).map((n) => { const c = T.numeralToChord(sc.key, n)!; return T.chordName(c.root, c.type); }).join(' – ')}. Follow the bass.`)}>{o.split(' ').join(' – ')}</button>)}</div>}</>}
      {step === 3 && <><h4>{sc.j[0]}</h4>{!fb && <div className="opts">{sc.jo.map((o) => <button type="button" key={o} className="opt" onClick={() => answer(o === sc.j[1], `${sc.j[1]}. ${sc.j[5]}`)}>{o}</button>)}</div>}</>}
      {step === 4 && <><h4>The band repeats the section. What happens the second time?</h4><div className="row"><Btn kind="accent" onClick={playChange}><Icon n="play" /> Hear both passes</Btn></div>{!fb && <div className="opts">{['Stays in the same key', 'Up a half step', 'Up a whole step', 'Up a 4th'].map((o, i) => <button type="button" key={o} className="opt" onClick={() => answer(shifts[i] === sc.shift, sc.shift ? `It moved to ${T.keyByPc(pc(sc.key) + sc.shift)}. Your shapes all shift ${sc.shift} fret${sc.shift > 1 ? 's' : ''} up, or you re-read the numbers in the new key.` : 'It stayed put. Not every repeat lifts.')}>{o}</button>)}</div>}</>}
      {fb && <div className={cx('fbk', score[score.length - 1] ? 'ok' : 'no')}><p>{fb}</p><div className="row"><Btn kind="accent" onClick={next}>Continue</Btn></div></div>}
      {step === 5 && <div className="result"><div className="row"><Stat label="Decisions correct" value={`${score.filter(Boolean).length}/4`} /></div><p className="verdict">{saved}</p><p className="read">Now play it: press play, enter with small voicings on strings 1–3, and add one fill in a gap.</p><div className="row"><Btn onClick={playOpen}><Icon n="play" /> Play the song again</Btn><Btn kind="accent" onClick={() => { setSc(mk()); setStep(0); setScore([]); setSaved(''); }}>New scenario</Btn></div></div>}
    </div>
  );
}
function MetreFeel() {
  const [feel, setFeel] = useState('6/8'); const [bpm, setBpm] = useState(72); const [on, setOn] = useState(false); const tr = useRef<A.Transport | null>(null); const live = useRef<any>({}); live.current = { feel, bpm };
  const stop = useCallback(() => { tr.current?.stop(); tr.current = null; setOn(false); }, []); useEffect(() => stop, []);
  const start = () => { stop(); const t = new A.Transport(() => (live.current.feel === '6/8' ? 60 / live.current.bpm / 3 : 60 / live.current.bpm / 2), (step, time) => {
    const f = live.current.feel; const n = f === '6/8' ? 6 : f === '3/4' ? 6 : 8; const p = step % n;
    if (f === '6/8') { if (p === 0) A.kick(time, 0.7); if (p === 3) A.snare(time, 0.2); A.shaker(time, p % 3 === 0 ? 0.12 : 0.06); }
    else if (f === '3/4') { if (p === 0) A.kick(time, 0.7); if (p === 2 || p === 4) A.snare(time, 0.14); if (p % 2 === 0) A.shaker(time, 0.08); }
    else { if (p === 0 || p === 3 || p === 4) A.kick(time, p === 0 ? 0.7 : 0.45); if (p === 2 || p === 6) A.snare(time, 0.2); A.shaker(time, p % 2 === 0 ? 0.1 : 0.06); }
  }); tr.current = t; t.start(); setOn(true); };
  return <div className="row wrap"><Seg label="Feel" value={feel} onChange={setFeel} options={[['6/8', 'Lilting six-eight'], ['3/4', 'Three-four'], ['4/4', 'Brisk four']]} /><div className="bpm"><button type="button" className="rnd" onClick={() => setBpm(Math.max(50, bpm - 4))} aria-label="Slower">−</button><b>{bpm}</b><span className="muted small">BPM</span><button type="button" className="rnd" onClick={() => setBpm(Math.min(140, bpm + 4))} aria-label="Faster">+</button></div><Btn kind={on ? 'solid' : 'accent'} onClick={() => (on ? stop() : start())}><Icon n={on ? 'stop' : 'play'} /> {on ? 'Stop' : 'Hear the feel'}</Btn></div>;
}
function Malayalam() {
  const [raga, setRaga] = useState('mohanam'); const [root, setRoot] = useState('D'); const r = N(root); const ns = T.spellScale(r, raga);
  const drone = () => { A.stopAll(); const t = A.now(); const b = 45 + mod(pc(r) - 45, 12); A.chord([b, b + 7, b + 12], t, 14, { inst: 'pad', vel: 0.5, wet: 0.6 }); };
  return (
    <div>
      <ol className="mal">{MAL_LESSONS.map(([t, x], i) => <li key={i}><h4>{t}</h4><p className="read">{x}</p></li>)}</ol>
      <h4>Scale degrees in sargam</h4><p className="muted">The same degree-hearing drill as the ear trainer, labelled Sa Ri Ga Ma Pa Dha Ni.</p>
      <FreeDrill type="earDegree" cfg={{ degs: [1, 2, 3, 4, 5, 6, 7], sargam: true }} count={10} label="Sargam degree drill" />
      <h4>Pitch sets over a drone</h4>
      <div className="row wrap"><Sel label="Tonic (Sa)" id="ml-root" value={root} onChange={setRoot} options={ROOTS17} /><Sel label="Pitch set" id="ml-raga" value={raga} onChange={setRaga} options={['mohanam', 'madhyamavati', 'hindolam', 'sudhaSaveri', 'mayamalava'].map((x) => [x, T.SCALES[x].n])} /><Btn onClick={drone}><Icon n="play" /> Play a tonic drone</Btn></div>
      <p className="read small">{ns.map(nm).join(' ')} · degrees {fmtF(T.SCALES[raga].f)}. These are the notes only. The character comes from the phrases and ornaments you hear singers use, so copy recordings, not this diagram.</p>
      <Fretboard frets={15} compact marks={toneMarks(T.STD, ns, T.degTokens(raga), pc(r), 'degrees', 0, 15)} onTap={() => {}} />
      <h4>Ornament practice</h4>
      <p className="read">Play these on one string over the drone: slide into each note from two frets below, add a quick hammer-on grace note from the scale note beneath, then hold a note and sway it with a slow, shallow bend and release.</p>
      <TabView id="slide1" bpm={56} />
      <h4>Metre and feel</h4><MetreFeel />
      <details><summary>Record a self-assessment for "{SKILL['w.mal'].n}"</summary><PracticePanel id="w.mal" minimal /></details>
    </div>
  );
}
export function Worship() {
  const st = useStore(); const p0 = useMemo(takeParams, []); const map: any = { voic: 'voicings', fills: 'fills', scen: 'scenarios', mal: 'malayalam', dyn: 'lessons' };
  const [tab, setTab] = useState<string>(map[p0.tab] || 'lessons');
  return (
    <div className="grid">
      <Card className="span2"><Seg label="Section" value={tab} onChange={(v) => { A.stopAll(); setTab(v); }} options={[['lessons', 'Lessons'], ['voicings', 'Voicings'], ['fills', 'Fill trainer'], ['scenarios', 'Band scenarios'], ['malayalam', 'Malayalam pathway']]} /></Card>
      {tab === 'lessons' && WORSHIP_LESSONS.map((l, i) => <Card key={i} title={l.n} right={SKILL[l.skill] && <LevelChip lv={levelOf(st, l.skill)} />}><p className="read">{l.t}</p><p className="muted"><b>Try it:</b> {l.ex}</p>{SKILL[l.skill] && <button type="button" className="link" onClick={() => go(skillRoute(l.skill))}>Lesson and assessment: {SKILL[l.skill].n}</button>}</Card>)}
      {tab === 'voicings' && <Card className="span2" title="Voicing explorer" sub="Small triads that stay close together"><VoicingExplorer /></Card>}
      {tab === 'fills' && <Card className="span2" title="Fill trainer"><FillTrainer /></Card>}
      {tab === 'scenarios' && <Card className="span2" title="Follow the leader"><Scenario /></Card>}
      {tab === 'malayalam' && <Card className="span2" title="Malayalam worship pathway" sub="Melody transcription, glides, ornaments and feel"><Malayalam /></Card>}
    </div>
  );
}
