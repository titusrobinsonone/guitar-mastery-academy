// Song Library, Tone Lab, Examinations, Progress Analytics, Practice Journal, AI Tutor, Settings.
import * as React from 'react';
import * as T from './theory';
import { N, nm, pc } from './theory';
import * as A from './audio';
import { SKILLS, SKILL, DOMS, DOM_KEYS, SONG_STEPS, SONG_MASTERY, GEAR, TONES, TONE_EXPLAIN, Tone, EXAM_KINDS, BOOKS } from './data';
import { S, useStore, mut, today, dnum, addDays, fmtDay, uid, levelOf, level, recOf, accOf, dueOf, unlocked, domainStats, examDue, recordP, retention, exportJSON, importJSON, resetAll, setSetting, LEVELS, currentMonth, thrOf, ensurePlan, inClaude, ghInfo, connectGitHub, disconnectGitHub, syncNow } from './store';
import { Card, Btn, Seg, Sel, Field, Chip, LevelChip, Stat, Meter, Bars, Line, Radar, Empty, cx, go, skillRoute, takeParams, DrillRunner, DrillResult, Review, Fretboard, FreeDrill, useCapability, toast, Icon } from './ui';
import { gen, DRILL_NAMES, shuffle, pick } from './drills';
import { toneMarks, ROOTS17 } from './pages2';
const { useState, useMemo, useEffect, useRef } = React;

// ================= Song Library
const STATUSES = ['Not started', 'Learning', 'Transcribed', 'Arranged', 'Performance ready'];
function AudioPractice() {
  const [url, setUrl] = useState(''); const [name, setName] = useState(''); const [rate, setRate] = useState(1); const [a, setA] = useState<number | null>(null); const [b, setB] = useState<number | null>(null); const ref = useRef<any>(null);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  useEffect(() => { if (ref.current) ref.current.playbackRate = rate; }, [rate, url]);
  const onTime = () => { const el = ref.current; if (el && a != null && b != null && b > a && el.currentTime >= b) el.currentTime = a; };
  return (
    <div className="soft">
      <p className="lbl nomar">Practise with your own audio</p>
      <input type="file" accept="audio/*" aria-label="Choose an audio file" onChange={(e: any) => { const f = e.target.files?.[0]; if (f) { if (url) URL.revokeObjectURL(url); setUrl(URL.createObjectURL(f)); setName(f.name); setA(null); setB(null); } }} />
      {url && <>
        <audio ref={ref} src={url} controls onTimeUpdate={onTime} style={{ width: '100%' }} />
        <div className="row wrap"><Seg small label="Playback speed" value={rate} onChange={setRate} options={[[0.5, '50%'], [0.65, '65%'], [0.8, '80%'], [1, '100%']]} />
          <Btn onClick={() => setA(ref.current?.currentTime ?? 0)}>Set loop start{a != null ? ` (${a.toFixed(1)} s)` : ''}</Btn><Btn onClick={() => setB(ref.current?.currentTime ?? 0)}>Set loop end{b != null ? ` (${b.toFixed(1)} s)` : ''}</Btn><Btn onClick={() => { setA(null); setB(null); }}>Clear loop</Btn></div>
        <p className="muted small">{name}. Slowing down keeps the pitch in most browsers.</p>
      </>}
      <p className="muted small">Use only audio you are entitled to use. The file stays in this browser tab for this visit: it is not uploaded, stored or synced, so choose it again next time.</p>
    </div>
  );
}
export function Songs() {
  const st = useStore(); const p0 = useMemo(takeParams, []); const songs = st.lib.songs; const [id, setId] = useState<string>(p0.id || ''); const [q, setQ] = useState(''); const [nt, setNt] = useState(''); const [na, setNa] = useState(''); const [nl, setNl] = useState('English'); const [del, setDel] = useState(false);
  const song = songs.find((s: any) => s.id === id);
  const upd = (fn: (s: any) => void) => mut('lib', (l) => { const s = l.songs.find((x: any) => x.id === id); if (s) fn(s); });
  const list = songs.filter((s: any) => (s.t + ' ' + s.a + ' ' + s.lang).toLowerCase().includes(q.toLowerCase()));
  const autoNns = () => { const k = T.parseNote(song.key); if (!k) return toast('Enter the key first, for example G or B♭.'); const toks = song.prog.split(/[\s,|–-]+/).filter(Boolean); const out = toks.map((t: string) => { const c = T.parseChord(t); return c ? T.chordToNNS(k, c) : '?'; }); upd((s) => { s.nns = out.join(' '); }); };
  if (!song) return (
    <div className="grid">
      <Card className="span2" title="Your songs" sub="Seeded with the songs you named. Keys and chords are left blank on purpose: finding them is the training" right={<Field label="Search" id="sg-q" value={q} onChange={setQ} />}>
        <table className="tbl click"><thead><tr><th>Song</th><th>Artist</th><th>Language</th><th>Status</th><th>Steps</th></tr></thead><tbody>{list.map((s: any) => <tr key={s.id} onClick={() => setId(s.id)} tabIndex={0} onKeyDown={(e: any) => e.key === 'Enter' && setId(s.id)}><td><b>{s.t}</b></td><td>{s.a || '—'}</td><td>{s.lang}</td><td><Chip tone={s.status === 'Performance ready' ? 'good' : s.status === 'Not started' ? '' : 'cool'}>{s.status}</Chip></td><td>{s.steps.length}/12</td></tr>)}</tbody></table>
      </Card>
      <Card className="span2" title="Add a song">
        <div className="row wrap"><Field label="Title" id="sg-nt" value={nt} onChange={setNt} /><Field label="Artist" id="sg-na" value={na} onChange={setNa} /><Sel label="Language" id="sg-nl" value={nl} onChange={setNl} options={['English', 'Malayalam', 'Other']} /><Btn kind="accent" disabled={!nt.trim()} onClick={() => { const nid = uid(); mut('lib', (l) => { l.songs.push({ id: nid, t: nt.trim().slice(0, 120), a: na.trim().slice(0, 80), lang: nl, key: '', sig: '', bpm: '', prog: '', nns: '', tech: '', diff: 0, status: 'Not started', steps: [], m: [0, 0, 0, 0, 0, 0], notes: '', trans: '' }); }); setNt(''); setNa(''); setId(nid); }}>Add</Btn></div>
        <p className="muted small">This library stores your own notes and transcriptions. It does not provide lyrics, commercial tablature or recordings.</p>
      </Card>
    </div>
  );
  return (
    <div className="grid">
      <Card className="span2">
        <button type="button" className="link" onClick={() => setId('')}>← All songs</button>
        <h2 className="display">{song.t}</h2>
        <div className="row wrap"><Field label="Artist" id="sg-a" value={song.a} onChange={(v: string) => upd((s) => { s.a = v; })} /><Sel label="Language" id="sg-l" value={song.lang} onChange={(v: string) => upd((s) => { s.lang = v; })} options={['English', 'Malayalam', 'Other']} /><Sel label="Learning status" id="sg-s" value={song.status} onChange={(v: string) => upd((s) => { s.status = v; })} options={STATUSES} /><Sel label="Difficulty" id="sg-d" value={song.diff} onChange={(v: string) => upd((s) => { s.diff = +v; })} options={[[0, 'Not rated'], [1, '1 easy'], [2, '2'], [3, '3'], [4, '4'], [5, '5 hard']]} /></div>
      </Card>
      <Card title="Twelve-step method" sub="Work by ear first, in this order">
        <ol className="steps">{SONG_STEPS.map((t, i) => <li key={i}><label><input type="checkbox" checked={song.steps.includes(i)} onChange={(e: any) => upd((s) => { s.steps = e.target.checked ? [...s.steps, i] : s.steps.filter((x: number) => x !== i); if (s.status === 'Not started' && e.target.checked) s.status = 'Learning'; })} /> <span>{t}</span></label></li>)}</ol>
      </Card>
      <Card title="What you found" sub="Fill these in from your own listening">
        <div className="row wrap"><Field label="Key" id="sg-key" value={song.key} onChange={(v: string) => upd((s) => { s.key = v; })} placeholder="e.g. G" /><Field label="Time signature" id="sg-sig" value={song.sig} onChange={(v: string) => upd((s) => { s.sig = v; })} placeholder="4/4" /><Field label="Tempo (BPM)" id="sg-bpm" value={song.bpm} onChange={(v: string) => upd((s) => { s.bpm = v.replace(/[^\d]/g, '').slice(0, 3); })} /></div>
        <Field label="Chord progression (your transcription)" id="sg-prog" area value={song.prog} onChange={(v: string) => upd((s) => { s.prog = v; })} placeholder="G D Em C" />
        <div className="row wrap"><Field label="Nashville numbers" id="sg-nns" value={song.nns} onChange={(v: string) => upd((s) => { s.nns = v; })} /><Btn onClick={autoNns}>Work out from key and chords</Btn></div>
        <Field label="Guitar techniques used" id="sg-tech" value={song.tech} onChange={(v: string) => upd((s) => { s.tech = v; })} placeholder="capo 2, fingerpicking, hammer-ons" />
        <Field label="Melody, riffs and solo: your own transcription" id="sg-trans" area value={song.trans} onChange={(v: string) => upd((s) => { s.trans = v; })} placeholder="Scale degrees, your own tab, notes on phrasing" />
        <Field label="Personal notes" id="sg-notes" area value={song.notes} onChange={(v: string) => upd((s) => { s.notes = v; })} />
      </Card>
      <Card title="Mastery" sub="Rate each from 0 to 5 after playing, not before">
        {SONG_MASTERY.map((m, i) => <div key={i} className="self-row"><span>{m}</span><Seg small label={m} value={song.m[i]} onChange={(v) => upd((s) => { s.m[i] = v; })} options={[0, 1, 2, 3, 4, 5]} /></div>)}
      </Card>
      <Card title="Audio"><AudioPractice /></Card>
      <Card className="span2"><div className="row">{del ? <><span>Remove this song and its notes?</span><Btn kind="solid" onClick={() => { mut('lib', (l) => { l.songs = l.songs.filter((x: any) => x.id !== id); }); setId(''); setDel(false); }}>Yes, remove</Btn><Btn onClick={() => setDel(false)}>Keep</Btn></> : <Btn onClick={() => setDel(true)}>Remove song</Btn>}</div></Card>
    </div>
  );
}

// ================= Tone Lab
const TONE_FIELDS: [keyof Tone, string][] = [['pickup', 'Pickup'], ['gtr', 'Guitar controls'], ['amp', 'Amp model'], ['gain', 'Gain'], ['eq', 'EQ'], ['comp', 'Compressor'], ['drive', 'Drive'], ['mod', 'Modulation'], ['delay', 'Delay'], ['reverb', 'Reverb']];
export function ToneLab() {
  const st = useStore(); const mine: Tone[] = st.lib.tones; const [bpm, setBpm] = useState(72); const [open, setOpen] = useState('t1'); const [edit, setEdit] = useState('');
  const q = 60000 / bpm; const all = [...TONES, ...mine]; const cur = all.find((t) => t.id === open) || TONES[0];
  const save = (t: Tone) => { const id = uid(); mut('lib', (l) => { l.tones.push({ ...t, id, n: t.mine ? t.n : 'My ' + t.n.toLowerCase(), mine: true, rating: 0, notes: '' }); }); setOpen(id); setEdit(id); };
  const updT = (fn: (t: any) => void) => mut('lib', (l) => { const t = l.tones.find((x: any) => x.id === open); if (t) fn(t); });
  return (
    <div className="grid">
      <Card title="Your rig" sub="From the manufacturers' published specifications">
        <p className="lbl nomar">Donner DST-550</p><ul className="plain small">{GEAR.guitar.map((g, i) => <li key={i}>{g}</li>)}</ul>
        <p className="lbl">Positive Grid Spark GO</p><ul className="plain small">{GEAR.amp.map((g, i) => <li key={i}>{g}</li>)}</ul>
        <p className="muted small">The recipes name amp and effect categories instead of specific model names, because the app's lineup changes and nothing here should be invented. Choose the closest model in the Spark app, then save it to one of the four slots.</p>
      </Card>
      <Card title="Delay time from tempo">
        <label className="field"><span>Song tempo: {bpm} BPM</span><input type="range" min="50" max="160" value={bpm} onChange={(e: any) => setBpm(+e.target.value)} /></label>
        <div className="row"><Stat label="Quarter note" value={Math.round(q) + ' ms'} /><Stat label="Dotted eighth" value={Math.round(q * 0.75) + ' ms'} /><Stat label="Eighth note" value={Math.round(q / 2) + ' ms'} /></div>
        <p className="muted small">60000 ÷ BPM gives one beat in milliseconds. The dotted eighth is three quarters of that.</p>
      </Card>
      <Card className="span2" title="Tone recipes" sub="Starting points. Your guitar, headphones, room and hands decide the final settings">
        <div className="row wrap">{all.map((t) => <button type="button" key={t.id} className={cx('chip-btn', open === t.id && 'on')} onClick={() => { setOpen(t.id); setEdit(''); }}>{t.n}{t.mine ? ' ★' : ''}</button>)}</div>
        <h4>{cur.n}</h4>
        {edit === cur.id ? <div>
          <Field label="Name" id="tn-n" value={cur.n} onChange={(v: string) => updT((t) => { t.n = v.slice(0, 80); })} />
          <div className="form2">{TONE_FIELDS.map(([k, l]) => <Field key={k} label={l} id={'tn-' + k} value={(cur as any)[k]} onChange={(v: string) => updT((t) => { t[k] = v.slice(0, 200); })} />)}</div>
          <Field label="Notes: what worked, what you changed" id="tn-notes" area value={cur.notes || ''} onChange={(v: string) => updT((t) => { t.notes = v; })} />
          <div className="self-row"><span>Your rating</span><Seg small label="Rating" value={cur.rating || 0} onChange={(v) => updT((t) => { t.rating = v; })} options={[0, 1, 2, 3, 4, 5]} /></div>
          <div className="row"><Btn kind="accent" onClick={() => setEdit('')}>Done</Btn><Btn onClick={() => { mut('lib', (l) => { l.tones = l.tones.filter((x: any) => x.id !== cur.id); }); setOpen('t1'); setEdit(''); }}>Delete recipe</Btn></div>
        </div> : <>
          <table className="tbl"><tbody>{TONE_FIELDS.map(([k, l]) => <tr key={k}><th>{l}</th><td>{(cur as any)[k]}</td></tr>)}</tbody></table>
          {cur.tip && <p className="read small">{cur.tip}</p>}
          {cur.mine && <p className="small">{cur.rating ? `Your rating: ${cur.rating}/5. ` : ''}{cur.notes}</p>}
          <div className="row">{cur.mine ? <Btn kind="accent" onClick={() => setEdit(cur.id)}>Edit and rate</Btn> : <Btn kind="accent" onClick={() => save(cur)}>Save as my recipe</Btn>}</div>
        </>}
      </Card>
      <Card title="How to adjust a starting point">
        <ul className="read-list"><li><b>Your guitar.</b> Ceramic pickups are bright and strong. If cleans are harsh, lower the guitar tone to 6 or 7 before touching the amp.</li><li><b>Headphones.</b> They hide room sound and exaggerate reverb and bass. Use less reverb and less bass than sounds impressive, then check on the speaker.</li><li><b>The small speaker.</b> It cannot reproduce deep bass. Do not raise bass to compensate: add mids for body.</li><li><b>Your room.</b> Hard rooms add their own reverb. Reduce the mix until single notes stay clear.</li><li><b>Your technique.</b> A lighter pick attack is warmer and cleaner. Picking near the neck softens the tone, near the bridge sharpens it. Set gain so soft playing is clean and hard playing just begins to break up.</li><li><b>One change at a time.</b> Alter one control, play the same phrase, decide, and write it in the recipe notes.</li></ul>
      </Card>
      <Card title="What each control does"><dl className="defs">{TONE_EXPLAIN.map(([t, x]) => <div key={t}><dt>{t}</dt><dd>{x}</dd></div>)}</dl></Card>
    </div>
  );
}

// ================= Examinations
function buildExam(st: any, kind: string) {
  const e = EXAM_KINDS[kind]; const cut = dnum(today()) - 3;
  let scope = SKILLS.filter((s) => s.drill && (unlocked(st, s) || recOf(st, s.id).k.hist.length));
  if (kind === 'daily') { const recent = scope.filter((s) => recOf(st, s.id).k.hist.some((h: any) => dnum(h[0]) >= cut)); if (recent.length >= 2) scope = recent; }
  const byDom: Record<string, typeof scope> = {}; for (const s of scope) (byDom[s.dom] = byDom[s.dom] || []).push(s);
  const doms = Object.keys(byDom); const qs: string[] = [];
  for (let i = 0; i < e.q; i++) qs.push(pick(byDom[doms[i % doms.length]]).id);
  const prac = shuffle(SKILLS.filter((s) => s.prac && (unlocked(st, s) || recOf(st, s.id).p.hist.length))).slice(0, e.prac).map((s) => s.id);
  return { qs: shuffle(qs), prac };
}
function ReportCard({ h }: { h: any }) {
  const sk = Object.entries(h.bySkill as Record<string, number[]>); const mastered = sk.filter(([, v]) => v[0] / v[1] >= 0.9), partial = sk.filter(([, v]) => v[0] / v[1] >= 0.6 && v[0] / v[1] < 0.9), weak = sk.filter(([, v]) => v[0] / v[1] < 0.6);
  const doms = Object.entries(h.byDom as Record<string, number[]>).sort((a, b) => a[1][0] / a[1][1] - b[1][0] / b[1][1]);
  const L = ({ t, rows, tone }: any) => rows.length ? <div><p className="lbl">{t}</p><ul className="plain">{rows.map(([id, v]: any) => <li key={id}><button type="button" className="link" onClick={() => go(skillRoute(id))}>{SKILL[id]?.n || id}</button> <Chip tone={tone}>{v[0]}/{v[1]}</Chip></li>)}</ul></div> : null;
  return (
    <div className="report">
      <div className="row wrap"><Stat label="Questions" value={`${h.c}/${h.n}`} /><Stat label="Accuracy" value={h.n ? Math.round((h.c / h.n) * 100) + '%' : '—'} />{h.prac?.length > 0 && <Stat label="Played tasks, self-rated" value={(h.prac.reduce((s: number, p: any) => s + p.rating, 0) / h.prac.length).toFixed(1) + '/5'} />}</div>
      <Bars data={doms.map(([d, v]) => ({ label: DOMS[d].short.slice(0, 5), v: Math.round((v[0] / v[1]) * 100), tip: `${DOMS[d].n} (${v[0]}/${v[1]})` }))} unit="%" max={100} />
      <div className="three"><L t="What you have mastered here" rows={mastered} tone="good" /><L t="What you partly understand" rows={partial} tone="cool" /><L t="Where you are struggling" rows={weak} tone="warn" /></div>
      {weak.length > 0 && <><p className="lbl">Why, and what to repeat</p><ul className="plain">{weak.map(([id]) => { const w = (h.items || []).find((x: any) => x.skill === id); return <li key={id}><b>{SKILL[id]?.n}.</b> {w ? w.explain : SKILL[id]?.ex} <span className="muted">Repeat: {SKILL[id]?.g}</span></li>; })}</ul></>}
      <p className="lbl">Prioritize next</p><p className="read">{doms.length ? `${DOMS[doms[0][0]].n} scored lowest (${Math.round((doms[0][1][0] / doms[0][1][1]) * 100)}%). ` : ''}{weak.length ? 'The struggling skills above have been reopened for assessment today, so tomorrow\'s plan will bring them back.' : 'No skill fell below 60%. Keep to the spaced reassessments.'}</p>
      {h.prac?.length > 0 && <><p className="lbl">Played tasks</p><ul className="plain">{h.prac.map((p: any) => <li key={p.id}>{SKILL[p.id]?.n} <Chip tone={p.rating >= 4 && p.met ? 'good' : 'warn'}>{p.rating}/5{p.met ? '' : ', criteria not all met'}</Chip></li>)}</ul></>}
      <details><summary>Review every incorrect answer</summary><Review r={{ c: h.c, n: h.n, med: 0, items: h.items || [] }} /></details>
    </div>
  );
}
export function Exams() {
  const st = useStore(); const [run, setRun] = useState<any>(null); const [phase, setPhase] = useState<'list' | 'q' | 'prac' | 'done'>('list'); const [res, setRes] = useState<DrillResult | null>(null); const [pi, setPi] = useState(0); const [prac, setPrac] = useState<any[]>([]); const [rating, setRating] = useState(0); const [met, setMet] = useState(false); const [view, setView] = useState<any>(null);
  const due = examDue(st);
  const begin = (kind: string) => { A.ac(); const x = buildExam(st, kind); if (!x.qs.length) return toast('Unlock at least one assessed skill first.'); setRun({ kind, ...x }); setPhase('q'); setPrac([]); setPi(0); };
  const finish = (r: DrillResult, pr: any[]) => {
    const bySkill: Record<string, number[]> = {}, byDom: Record<string, number[]> = {};
    r.items.forEach((it) => { const id = it.skill!; const a = (bySkill[id] = bySkill[id] || [0, 0]); a[1]++; if (it.ok) a[0]++; const d = SKILL[id].dom; const b = (byDom[d] = byDom[d] || [0, 0]); b[1]++; if (it.ok) b[0]++; });
    const h = { id: uid(), kind: run.kind, date: today(), c: r.c, n: r.n, bySkill, byDom, prac: pr, items: r.items.filter((x) => !x.ok).slice(0, 40) };
    mut('exams', (e) => { e.hist.push(h); if (e.hist.length > 40) e.hist.shift(); });
    const weak = Object.entries(bySkill).filter(([, v]) => v[0] / v[1] < 0.6).map(([id]) => id);
    if (weak.length) mut('skills', (d) => { for (const id of weak) if (d[id] && d[id].k.step > 0) d[id].k.due = today(); });
    for (const p of pr) recordP(p.id, p.rating, p.met);
    setView(h); setPhase('done');
  };
  if (phase === 'q' && run) return <Card title={EXAM_KINDS[run.kind].n} sub="Examination mode: no hints, no explanations until the end, three plays per listening question" className="narrow"><DrillRunner exam count={run.qs.length} make={(i) => { const id = run.qs[i]; const q = gen(SKILL[id].drill![0], SKILL[id].drill![1]); (q as any).skill = id; return q; }} onDone={(r) => { setRes(r); if (run.prac.length) { setPhase('prac'); setRating(0); setMet(false); } else finish(r, []); }} /></Card>;
  if (phase === 'prac' && run) { const id = run.prac[pi]; const sk = SKILL[id];
    return <Card title={`Played task ${pi + 1} of ${run.prac.length}`} sub={sk.n} className="narrow">
      <p className="read">{sk.s}</p><p className="lbl">Criteria</p><ul>{sk.prac!.c.map((c, i) => <li key={i}>{c}</li>)}</ul>
      {sk.prac!.bpm ? <p className="muted">Reference tempo: {sk.prac!.bpm} BPM. Use the metronome on the Technical Exercises page or your own.</p> : null}
      <label className="check"><input type="checkbox" checked={met} onChange={(e: any) => setMet(e.target.checked)} /> <span>I met every criterion on this attempt</span></label>
      <div className="self-row"><span>Rate the attempt</span><Seg small label="Rating" value={rating} onChange={setRating} options={[1, 2, 3, 4, 5]} /></div>
      <div className="row"><Btn kind="accent" disabled={!rating} onClick={() => { const pr = [...prac, { id, rating, met }]; setPrac(pr); if (pi + 1 < run.prac.length) { setPi(pi + 1); setRating(0); setMet(false); } else finish(res!, pr); }}>Record and continue</Btn></div>
      <p className="muted small">Self-assessed and reported separately from the question score.</p>
    </Card>; }
  if (phase === 'done' && view) return <Card title={`Report card: ${EXAM_KINDS[view.kind].n}`} sub={fmtDay(view.date)}><ReportCard h={view} /><div className="row"><Btn kind="accent" onClick={() => { setPhase('list'); setView(null); }}>Back to examinations</Btn></div></Card>;
  return (
    <div className="grid">
      {Object.entries(EXAM_KINDS).map(([k, e]) => { const d = due.find((x) => x.kind === k); const last = [...st.exams.hist].reverse().find((h: any) => h.kind === k);
        return <Card key={k} title={e.n} right={d ? <Chip tone={d.inDays <= 0 ? 'warn' : ''}>{d.inDays <= 0 ? 'Due now' : 'In ' + d.inDays + ' days'}</Chip> : <Chip>Any day</Chip>}>
          <p className="read">{e.note}</p><p className="muted small">{last ? `Last taken ${fmtDay(last.date)}: ${last.c}/${last.n}.` : 'Not taken yet.'}</p>
          <div className="row"><Btn kind="accent" onClick={() => begin(k)}>Begin</Btn></div>
        </Card>; })}
      <Card className="span2" title="Past report cards">
        {st.exams.hist.length ? <table className="tbl click"><thead><tr><th>Date</th><th>Examination</th><th>Score</th><th>Played tasks</th></tr></thead><tbody>{[...st.exams.hist].reverse().map((h: any) => <tr key={h.id} tabIndex={0} onClick={() => { setView(h); setPhase('done'); }} onKeyDown={(e: any) => e.key === 'Enter' && (setView(h), setPhase('done'))}><td>{fmtDay(h.date)}</td><td>{EXAM_KINDS[h.kind]?.n}</td><td>{h.c}/{h.n}</td><td>{h.prac?.length || 0}</td></tr>)}</tbody></table> : <Empty>No examinations taken yet.</Empty>}
      </Card>
    </div>
  );
}

// ================= Progress Analytics
export function Analytics() {
  const st = useStore(); const [range, setRange] = useState('days'); const ds = useMemo(() => domainStats(st), [st.skills]); const days = st.log.days as Record<string, any>;
  const buckets = useMemo(() => {
    const out: { label: string; v: number; tip: string; ear: number[]; fb: number[] }[] = []; const t = today();
    const add = (label: string, tip: string, keys: string[]) => { let v = 0; const ear = [0, 0], fb = [0, 0]; for (const k of keys) { const d = days[k]; if (!d) continue; v += d.min || 0; if (d.k?.ear) { ear[0] += d.k.ear[0]; ear[1] += d.k.ear[1]; } if (d.fb) { fb[0] += d.fb[0]; fb[1] += d.fb[1]; } } out.push({ label, v, tip, ear, fb }); };
    if (range === 'days') for (let i = 13; i >= 0; i--) { const d = addDays(t, -i); add(d.slice(8), fmtDay(d), [d]); }
    else if (range === 'weeks') for (let w = 11; w >= 0; w--) { const ks = Array.from({ length: 7 }, (_, i) => addDays(t, -(w * 7 + i))); add(ks[6].slice(5).replace('-', '/'), 'Week ending ' + fmtDay(ks[0]), ks); }
    else if (range === 'months') { const now = new Date(); for (let m = 11; m >= 0; m--) { const dt = new Date(now.getFullYear(), now.getMonth() - m, 1); const pre = `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}`; add(dt.toLocaleDateString(undefined, { month: 'short' }), dt.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }), Object.keys(days).filter((k) => k.startsWith(pre))); } }
    else { const ys = Array.from(new Set([...Object.keys(days).map((k) => k.slice(0, 4)), t.slice(0, 4)])).sort(); for (const y of ys) add(y, y, Object.keys(days).filter((k) => k.startsWith(y))); }
    return out;
  }, [range, st.log.days]);
  const total = Object.values(days).reduce((s: number, d: any) => s + (d.min || 0), 0); const ret = retention(st);
  const byDomMin: Record<string, number> = {}; for (const d of Object.values(days)) for (const [k, v] of Object.entries((d as any).t || {})) byDomMin[k] = (byDomMin[k] || 0) + (v as number);
  const earPts = buckets.filter((b) => b.ear[1]).map((b) => ({ label: b.tip, v: (b.ear[0] / b.ear[1]) * 100 })); const fbPts = buckets.filter((b) => b.fb[1]).map((b) => ({ label: b.tip, v: b.fb[0] / b.fb[1] / 1000 }));
  return (
    <div className="grid">
      <Card className="span2"><div className="row wrap between"><Seg label="Time range" value={range} onChange={setRange} options={[['days', 'Days'], ['weeks', 'Weeks'], ['months', 'Months'], ['years', 'Years']]} /><div className="row"><Stat label="Total practice" value={(total / 60).toFixed(1) + ' h'} /><Stat label="Practice days" value={Object.values(days).filter((d: any) => d.min > 0).length} /><Stat label="Delayed reassessments passed" value={ret.n ? `${ret.ok}/${ret.n}` : '—'} /></div></div>
        <p className="muted small">Hours and streaks are shown for context only. Progress is the skill table below.</p></Card>
      <Card title="Practice time" sub="Minutes from the session timer"><Bars data={buckets} unit=" min" /></Card>
      <Card title="Skill profile"><Radar axes={DOM_KEYS.map((d) => ({ label: DOMS[d].short, v: ds[d].n ? ds[d].pts / ds[d].n : 0, tip: `${ds[d].mastered} mastered, ${ds[d].prof} proficient of ${ds[d].n}` }))} /></Card>
      <Card title="Ear-training accuracy">{earPts.length ? <Line pts={earPts} max={100} fmt={(v) => Math.round(v) + '%'} /> : <Empty>No listening answers in this range.</Empty>}</Card>
      <Card title="Fretboard answer time">{fbPts.length ? <Line pts={fbPts} fmt={(v) => v.toFixed(1) + ' s'} /> : <Empty>No fretboard answers in this range.</Empty>}</Card>
      <Card className="span2" title="By area">
        <table className="tbl"><thead><tr><th>Area</th><th>Mastered</th><th>Proficient</th><th>Learning</th><th>Not started</th><th>Recent accuracy</th><th>Minutes</th></tr></thead><tbody>{DOM_KEYS.map((d) => <tr key={d}><td>{DOMS[d].n}</td><td>{ds[d].mastered}</td><td>{ds[d].prof}</td><td>{ds[d].learning}</td><td>{ds[d].n - ds[d].mastered - ds[d].prof - ds[d].learning}</td><td>{ds[d].acc != null ? Math.round(ds[d].acc! * 100) + '%' : '—'}</td><td>{Math.round(byDomMin[d] || 0)}</td></tr>)}</tbody></table>
      </Card>
      <Card className="span2" title="Every skill" sub="Level comes only from assessments passed on separate days">
        <div className="tbl-scroll"><table className="tbl click"><thead><tr><th>Skill</th><th>Area</th><th>Level</th><th>Questions</th><th>Playing</th><th>Accuracy</th><th>Confidence</th><th>Next assessment</th></tr></thead><tbody>{SKILLS.map((s) => { const r = recOf(st, s.id); const a = accOf(r); const due = dueOf(s, r); return <tr key={s.id} tabIndex={0} onClick={() => go(skillRoute(s.id))} onKeyDown={(e: any) => e.key === 'Enter' && go(skillRoute(s.id))}><td>{s.n}</td><td>{DOMS[s.dom].short}</td><td><LevelChip lv={level(s, r)} /></td><td>{s.drill ? `${Math.min(r.k.step, 4)}/4` : '—'}</td><td>{s.prac ? `${Math.min(r.p.step, 3)}/3` : '—'}</td><td>{a != null ? Math.round(a * 100) + '%' : '—'}</td><td>{r.conf ? r.conf + '/5' : '—'}</td><td>{due ? fmtDay(due) : '—'}</td></tr>; })}</tbody></table></div>
      </Card>
    </div>
  );
}

// ================= Practice Journal
const J_FIELDS: [string, string][] = [['learned', 'What I learned'], ['struggled', 'What I struggled with'], ['tech', 'Technical difficulties'], ['questions', 'Questions'], ['songs', 'Songs practised'], ['discoveries', 'Musical discoveries'], ['recording', 'Recording (file name or link to your own recording)'], ['goals', 'Goals for tomorrow']];
const blank = (min = 0) => ({ id: '', date: today(), minutes: min, conf: 0, tags: [] as string[], learned: '', struggled: '', tech: '', questions: '', songs: '', discoveries: '', recording: '', goals: '' });
export function Journal() {
  const st = useStore(); const p0 = useMemo(takeParams, []); const [e, setE] = useState<any>(() => blank(p0.minutes || Math.round(st.log.days[today()]?.min || 0))); const [tab, setTab] = useState('entry'); const [rk, setRk] = useState('week'); const [rt, setRt] = useState({ good: '', stalled: '', focus: '' });
  const entries = st.journal.entries as any[];
  const save = () => { mut('journal', (j) => { if (e.id) { const i = j.entries.findIndex((x: any) => x.id === e.id); if (i >= 0) j.entries[i] = e; } else j.entries.push({ ...e, id: uid() }); if (j.entries.length > 400) j.entries.shift(); }); ensurePlan(undefined, false); toast(e.tags.length ? 'Saved. Tomorrow\'s plan will give extra weight to: ' + e.tags.map((t: string) => DOMS[t].short).join(', ') + '.' : 'Journal entry saved.'); setE(blank()); };
  const span = rk === 'week' ? 7 : 30; const cut = dnum(today()) - span; const inSpan = Object.entries(st.log.days as Record<string, any>).filter(([k]) => dnum(k) > cut);
  const mins = inSpan.reduce((s, [, d]) => s + (d.min || 0), 0); const advanced = SKILLS.filter((s) => { const r = recOf(st, s.id); return [...r.k.hist, ...r.p.hist].some((h: any) => dnum(h[0]) > cut); });
  return (
    <div className="grid">
      <Card className="span2"><Seg label="Section" value={tab} onChange={setTab} options={[['entry', 'Write'], ['past', `Entries (${entries.length})`], ['reflect', 'Weekly and monthly reflection']]} /></Card>
      {tab === 'entry' && <Card className="span2" title={e.id ? 'Edit entry' : 'After practice'} sub="Two minutes of honest notes make tomorrow's plan better">
        <div className="row wrap"><Field label="Date" id="jr-date" type="date" value={e.date} onChange={(v: string) => setE({ ...e, date: v || today() })} /><Field label="Practice duration (minutes)" id="jr-min" type="number" min="0" max="600" value={e.minutes} onChange={(v: string) => setE({ ...e, minutes: Math.max(0, Math.min(600, +v || 0)) })} /><div className="field"><span>Confidence today</span><Seg small label="Confidence" value={e.conf} onChange={(v) => setE({ ...e, conf: v })} options={[1, 2, 3, 4, 5]} /></div></div>
        <div className="form2">{J_FIELDS.map(([k, l]) => <Field key={k} label={l} id={'jr-' + k} area value={e[k]} onChange={(v: string) => setE({ ...e, [k]: v.slice(0, 2000) })} />)}</div>
        <p className="lbl">Which areas felt hardest? The planner gives these more time this week</p>
        <div className="row wrap">{DOM_KEYS.map((d) => <button type="button" key={d} className={cx('chip-btn', e.tags.includes(d) && 'on')} aria-pressed={e.tags.includes(d)} onClick={() => setE({ ...e, tags: e.tags.includes(d) ? e.tags.filter((x: string) => x !== d) : [...e.tags, d] })}>{DOMS[d].short}</button>)}</div>
        <div className="row"><Btn kind="accent" onClick={save}>Save entry</Btn>{e.id && <Btn onClick={() => setE(blank())}>Cancel</Btn>}</div>
        <p className="muted small">Recording inside this page is not possible (pages in Claude cannot use the microphone). Record on your phone or in the Spark app and note the file name here.</p>
      </Card>}
      {tab === 'past' && <Card className="span2" title="Entries">
        {entries.length ? [...entries].reverse().map((x) => <details key={x.id} className="jentry"><summary><b>{fmtDay(x.date)}</b> <span className="muted small">{x.minutes} min{x.conf ? ' · confidence ' + x.conf + '/5' : ''}{x.tags?.length ? ' · hard: ' + x.tags.map((t: string) => DOMS[t]?.short).join(', ') : ''}</span></summary>
          {J_FIELDS.filter(([k]) => x[k]).map(([k, l]) => <p key={k}><span className="muted small">{l}</span><br />{x[k]}</p>)}
          <div className="row"><Btn onClick={() => { setE(x); setTab('entry'); }}>Edit</Btn><Btn onClick={() => mut('journal', (j) => { j.entries = j.entries.filter((y: any) => y.id !== x.id); })}>Delete</Btn></div></details>) : <Empty>No entries yet. Write one after your next session.</Empty>}
      </Card>}
      {tab === 'reflect' && <>
        <Card title="Period summary" right={<Seg small label="Period" value={rk} onChange={setRk} options={[['week', 'Week'], ['month', 'Month']]} />}>
          <div className="row"><Stat label="Minutes" value={Math.round(mins)} /><Stat label="Practice days" value={inSpan.filter(([, d]) => d.min > 0).length + '/' + span} /><Stat label="Skills assessed" value={advanced.length} /></div>
          <p className="lbl">Struggles you noted</p><ul className="plain small">{entries.filter((x) => dnum(x.date) > cut && x.struggled).slice(-6).map((x) => <li key={x.id}><span className="muted">{fmtDay(x.date)}</span> {x.struggled}</li>)}</ul>
        </Card>
        <Card title={rk === 'week' ? 'Weekly reflection' : 'Monthly reflection'}>
          <Field label="What clearly improved?" id="rf-good" area value={rt.good} onChange={(v: string) => setRt({ ...rt, good: v })} /><Field label="What stalled, and why?" id="rf-st" area value={rt.stalled} onChange={(v: string) => setRt({ ...rt, stalled: v })} /><Field label="One focus for the next period" id="rf-fo" area value={rt.focus} onChange={(v: string) => setRt({ ...rt, focus: v })} />
          <div className="row"><Btn kind="accent" disabled={!rt.good && !rt.stalled && !rt.focus} onClick={() => { mut('journal', (j) => { j.reflections.push({ id: uid(), kind: rk, date: today(), ...rt, mins: Math.round(mins) }); if (j.reflections.length > 120) j.reflections.shift(); }); setRt({ good: '', stalled: '', focus: '' }); toast('Reflection saved.'); }}>Save reflection</Btn></div>
        </Card>
        <Card className="span2" title="Past reflections">{st.journal.reflections.length ? [...st.journal.reflections].reverse().map((r: any) => <details key={r.id} className="jentry"><summary><b>{r.kind === 'week' ? 'Week' : 'Month'} to {fmtDay(r.date)}</b> <span className="muted small">{r.mins} min</span></summary><p><span className="muted small">Improved</span><br />{r.good}</p><p><span className="muted small">Stalled</span><br />{r.stalled}</p><p><span className="muted small">Next focus</span><br />{r.focus}</p></details>) : <Empty>No reflections saved yet.</Empty>}</Card>
      </>}
    </div>
  );
}

// ================= AI Tutor
function Attachment({ a }: { a: any }) {
  if (a.t === 'fb') { const r = T.parseNote(a.root); if (!r) return null; const isScale = a.kind === 'scale'; const type = isScale ? (T.SCALES[a.type] ? a.type : 'major') : T.CHORDS[a.type] ? a.type : 'maj'; const ns = isScale ? T.spellScale(r, type) : T.spellChord(r, type); const toks = isScale ? T.degTokens(type) : T.chordTokens(type);
    return <div className="att"><p className="small"><b>{nm(r)} {isScale ? T.SCALES[type].n : T.CHORDS[type].n}</b>: {ns.map(nm).join(' ')}</p><Fretboard frets={15} compact marks={toneMarks(T.STD, ns, toks, pc(r), 'names', 0, 15)} onTap={() => {}} /><Btn onClick={() => { A.stopAll(); const t = A.now(); const b = 52 + ((pc(r) - 52) % 12 + 12) % 12; let prev = b - 1; ns.forEach((n, i) => { let m = b + ((pc(n) - pc(r)) % 12 + 12) % 12; while (m <= prev) m += 12; prev = m; if (isScale) A.note(m, t + i * 0.3, 0.5); else A.note(m, t + i * 0.02, 2); }); }}><Icon n="play" /> Hear it</Btn></div>; }
  if (a.t === 'quiz' && DRILL_NAMES[a.type]) return <div className="att"><p className="small"><b>Show me: {DRILL_NAMES[a.type]}</b></p><FreeDrill type={a.type} count={5} label="Start" /></div>;
  return null;
}
function profileText(st: any) {
  const ds = domainStats(st); const weak = SKILLS.map((s) => ({ s, a: accOf(recOf(st, s.id)) })).filter((x) => x.a != null && x.a! < 0.8).slice(0, 6).map((x) => `${x.s.n} (${Math.round(x.a! * 100)}%)`);
  return `Curriculum month ${currentMonth(st)} of 24. Levels by area: ${DOM_KEYS.map((d) => `${DOMS[d].short} ${ds[d].mastered + ds[d].prof}/${ds[d].n} proficient`).join(', ')}. Weak skills: ${weak.join('; ') || 'none recorded yet'}. Gear: Donner DST-550 HSS electric, Positive Grid Spark GO. Interests: indie folk, melodic and ambient worship guitar, English and Malayalam worship, fingerstyle, expressive solos; not metal or speed.`;
}
const TUTOR_RULES = `You are a guitar and music professor tutoring one student inside their practice app. Teach at the level shown in the student profile. Rules: explain simply with practical guitar examples and a musical analogy when useful; do not just hand over answers to theory questions: show how to derive them, and end most replies with one short question or a task that makes the student demonstrate understanding; if the student states something wrong, say so directly and correct it; if they are stuck after an explanation, switch approach (shape on the neck, sound, numbers, or a smaller step). Use the tools: show_fretboard to display a scale or chord on the neck with audio, start_quiz to give five questions on a topic. Keep replies under 180 words unless asked for more. Plain text only, no markdown tables. Never reproduce song lyrics, commercial tablature or text from published method books; you may name the student's six textbooks by title and suggest topics to read. If asked about something outside music, steer back.`;
const QUIZ_TYPES = ['steps', 'ivNote', 'scaleDeg', 'keysig', 'chordSpell', 'diatonic', 'nns', 'transpose', 'capo', 'modes', 'secdom', 'borrowed', 'fbName', 'fbInterval', 'fbTarget', 'earInterval', 'earQuality', 'earDegree', 'earProg'];
export function Tutor() {
  const st = useStore(); const sample = useCapability('sample'); const msgs: any[] = st.core.tutor || []; const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [stream, setStream] = useState(''); const [err, setErr] = useState(''); const [q, setQ] = useState(''); const ab = useRef<any>(null); const end = useRef<any>(null);
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [msgs.length, stream]);
  const send = async (content: string) => {
    if (!content.trim() || busy || !sample) return; setErr(''); setText('');
    const hist = [...msgs, { role: 'user', content: content.trim().slice(0, 2000) }];
    mut('core', (c) => { c.tutor = hist.slice(-30); }); setBusy(true); setStream('');
    const atts: any[] = [];
    const tools = [
      { name: 'show_fretboard', description: 'Show a scale or chord on the fretboard under your reply, with a play button.', inputSchema: { type: 'object', properties: { root: { type: 'string', description: 'Note name such as G, Bb, F#' }, kind: { type: 'string', enum: ['scale', 'chord'] }, type: { type: 'string', description: 'Scale: ' + Object.keys(T.SCALES).join(', ') + '. Chord: ' + Object.keys(T.CHORDS).join(', ') } }, required: ['root', 'kind', 'type'] }, execute: async (i: any) => { if (!T.parseNote(String(i.root))) throw new Error('Unknown root'); atts.push({ t: 'fb', root: String(i.root), kind: i.kind === 'scale' ? 'scale' : 'chord', type: String(i.type) }); return { shown: true }; } },
      { name: 'start_quiz', description: 'Give the student a five-question interactive quiz under your reply.', inputSchema: { type: 'object', properties: { topic: { type: 'string', enum: QUIZ_TYPES } }, required: ['topic'] }, execute: async (i: any) => { if (!QUIZ_TYPES.includes(i.topic)) throw new Error('Unknown topic'); atts.push({ t: 'quiz', type: i.topic }); return { started: true }; } },
    ];
    const recent = hist.slice(-12); while (recent.length && recent[0].role !== 'user') recent.shift();
    const input = recent.map((m, i) => ({ role: m.role, content: i === 0 ? `${TUTOR_RULES}\n\nStudent profile: ${profileText(st)}\n\nStudent: ${m.content}` : m.content }));
    try {
      ab.current = new AbortController();
      const out = await sample(input, { onText: ({ text }: any) => setStream(text), tools, cache: false, signal: ab.current.signal });
      mut('core', (c) => { c.tutor = [...hist, { role: 'assistant', content: (out.text || '').slice(0, 6000), att: atts }].slice(-30); });
    } catch (e: any) {
      setErr(e?.code === 'rate_limited' ? 'Too many requests for now. Wait a minute and try again.' : e?.code === 'not_granted' ? 'Claude was not allowed for this page. The built-in reference below still works.' : 'The tutor could not answer. Check your connection and try again.');
    }
    setBusy(false); setStream('');
  };
  const found = q.trim().length > 1 ? SKILLS.filter((s) => (s.n + ' ' + s.ex).toLowerCase().includes(q.toLowerCase())).slice(0, 6) : [];
  return (
    <div className="grid">
      <Card className="span2" title="Your guitar professor" sub={sample ? 'Answers come from Claude, using your skill profile. It can be wrong: test what it says on the instrument' : sample === null ? 'Claude is not available in this view' : 'Checking whether Claude is available'}>
        {sample ? <>
          <div className="chat" aria-live="polite">
            {msgs.length === 0 && <div className="row wrap">{['Why is the vi chord minor?', 'How do I find the key of a song by ear?', 'Show me where the 3rd of each chord is in G – C – D', 'Test me on intervals'].map((s) => <button type="button" key={s} className="chip-btn" onClick={() => send(s)}>{s}</button>)}</div>}
            {msgs.map((m, i) => <div key={i} className={cx('msg', m.role)}><p>{m.content}</p>{(m.att || []).map((a: any, j: number) => <Attachment key={j} a={a} />)}</div>)}
            {busy && <div className="msg assistant"><p>{stream || 'Thinking…'}</p></div>}
            <div ref={end} />
          </div>
          {err && <p className="verdict no">{err}</p>}
          <form className="row" onSubmit={(e: any) => { e.preventDefault(); send(text); }}><input id="tutor-in" className="grow" aria-label="Your question" placeholder="Ask about anything you are practising" value={text} onChange={(e: any) => setText(e.target.value)} /><Btn kind="accent" type="submit" disabled={busy || !text.trim()}>Ask</Btn>{busy && <Btn onClick={() => ab.current?.abort()}>Stop</Btn>}{msgs.length > 0 && !busy && <Btn onClick={() => mut('core', (c) => { c.tutor = []; })}>Clear</Btn>}</form>
          <p className="muted small">The first question asks your permission to use Claude from this page. The conversation is saved with your progress.</p>
        </> : <p className="read">{sample === null ? 'This page can only reach Claude when it is opened inside Claude with permission granted. Nothing here pretends to be an AI: use the built-in reference below, which is written material from the curriculum.' : 'One moment.'}</p>}
      </Card>
      <Card className="span2" title="Built-in reference" sub="Written explanations from the curriculum. This is not AI">
        <Field label="Search a concept" id="tutor-q" value={q} onChange={setQ} placeholder="e.g. triad, capo, tonic, delay" />
        {found.map((s) => <details key={s.id} open={found.length === 1}><summary>{s.n}</summary><p className="read">{s.ex}</p><p><b>Work it out yourself:</b> {s.g}</p><button type="button" className="link" onClick={() => go(skillRoute(s.id))}>Open the lesson and its quiz</button></details>)}
        {q.trim().length > 1 && !found.length && <Empty>No lesson matches that. Try a simpler word.</Empty>}
      </Card>
    </div>
  );
}

// ================= Settings
function saveFile(name: string, data: string) { const a = document.createElement('a'); const url = URL.createObjectURL(new Blob([data], { type: 'application/json' })); a.href = url; a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 4000); }
function GitHubSync() {
  useStore(); const info = ghInfo(); const [token, setToken] = useState(''); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState(''); const [conflict, setConflict] = useState(false);
  const connect = async (choice?: 'merge' | 'remote' | 'local') => { setBusy(true); setMsg(''); const r = await connectGitHub(token, choice); setBusy(false); if (r.conflict) { setConflict(true); return; } setConflict(false); if (r.error) setMsg(r.error); else { setToken(''); setMsg('Connected. This device now syncs through your private gist.'); } };
  if (info) return (
    <div className="soft">
      <p><b>Connected to GitHub{info.login ? ' as ' + info.login : ''}.</b> Your progress is kept in a private gist, one file per section. GitHub keeps every revision, so you also have a history.</p>
      <div className="row wrap"><Btn kind="accent" onClick={() => syncNow()}>Sync now</Btn><a className="btn btn-ghost" href={'https://gist.github.com/' + info.gist} target="_blank" rel="noopener">Open the gist</a><Btn onClick={() => { disconnectGitHub(); setMsg('Disconnected. Progress stays on this device.'); }}>Disconnect this device</Btn></div>
      <p className="muted small">The app syncs when it opens, when you return to it, a few seconds after each change, and every two minutes. The newest edit of each section wins, so let one device finish syncing before practising on another.</p>
      {msg && <p className="verdict">{msg}</p>}
    </div>
  );
  return (
    <div className="soft">
      <p className="lbl nomar">Sync between devices with GitHub</p>
      <ol className="read"><li>Open <a className="link" href="https://github.com/settings/tokens/new?scopes=gist&description=Guitar%20Mastery%20Academy%20sync" target="_blank" rel="noopener">GitHub: new personal access token</a>. Leave only the <b>gist</b> box ticked, pick an expiry, and generate it.</li><li>Paste the token below. Save it in your password manager: you paste the same token on each device.</li></ol>
      <div className="row wrap"><input id="gh-token" className="grow" type="password" autoComplete="off" aria-label="GitHub token" placeholder="ghp_…" value={token} onChange={(e: any) => { setToken(e.target.value); setConflict(false); }} /><Btn kind="accent" disabled={busy || !token.trim()} onClick={() => connect()}>{busy ? 'Connecting' : 'Connect'}</Btn></div>
      {conflict && <div className="fbk no"><b>Both this device and GitHub already have progress.</b><p>Choose which to keep. This cannot be undone on this device, so export a backup first if you are unsure.</p><div className="row wrap"><Btn kind="accent" disabled={busy} onClick={() => connect('remote')}>Use the GitHub copy here</Btn><Btn disabled={busy} onClick={() => connect('local')}>Replace GitHub with this device</Btn><Btn disabled={busy} onClick={() => connect('merge')}>Keep the newest of each section</Btn></div></div>}
      {msg && <p className="verdict no">{msg}</p>}
      <p className="muted small">The token is stored only in this browser on this device and is sent only to api.github.com. A gist-only token cannot touch your repositories. A fine-grained token also works if it has the account permission "Gists: read and write".</p>
    </div>
  );
}
function InstallCard() {
  const [evt, setEvt] = useState<any>((window as any).__gmaInstall || null); const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
  useEffect(() => { const on = () => setEvt((window as any).__gmaInstall || null); window.addEventListener('gma-install', on); return () => window.removeEventListener('gma-install', on); }, []);
  return (
    <Card className="span2" title="Install on this device" right={standalone ? <Chip tone="good">Installed</Chip> : null}>
      {standalone ? <p className="read">You are running the installed app. It opens without the browser bars and keeps working without a connection once it has loaded.</p> : <>
        {evt && <div className="row"><Btn kind="accent" onClick={async () => { try { evt.prompt(); await evt.userChoice; } catch {} (window as any).__gmaInstall = null; setEvt(null); }}>Install the app</Btn></div>}
        <ul className="read-list"><li><b>iPhone and iPad.</b> Open this page in Safari, tap Share, then Add to Home Screen.</li><li><b>Android.</b> In Chrome, open the menu and choose Install app or Add to Home screen.</li><li><b>Mac and Windows.</b> In Chrome or Edge, use the install icon at the right of the address bar. In Safari on a Mac, choose File, then Add to Dock.</li></ul>
      </>}
      <p className="muted small">After the first visit the app is stored on the device, so lessons, drills, audio and the metronome work offline. Sync resumes when you are back online. A new version is picked up the second time you open the app after it changes.</p>
    </Card>
  );
}
export function Settings() {
  const st = useStore(); const set = st.core.settings; const dl = useCapability('downloads'); const [imp, setImp] = useState(''); const [msg, setMsg] = useState(''); const [confirm, setConfirm] = useState(false); const [show, setShow] = useState(false); const sync = S.sync; const claude = inClaude();
  const doExport = async () => {
    const data = exportJSON(); const name = `guitar-mastery-backup-${today()}.json`;
    if (dl) { try { await dl.save({ filename: name, data }); setMsg('Backup saved.'); return; } catch (e: any) { if (e?.code === 'declined') { setMsg('Save cancelled.'); return; } } }
    else if (!claude) { try { saveFile(name, data); setMsg('Backup downloaded.'); return; } catch {} }
    setShow(true); try { await navigator.clipboard.writeText(data); setMsg('Backup copied to the clipboard. Paste it into a file to keep it.'); } catch { setMsg('Copy the text below and keep it in a file.'); }
  };
  const doImport = (text: string) => { const err = importJSON(text); setMsg(err || 'Backup restored.'); if (!err) setImp(''); };
  const syncText: Record<string, string> = { starting: 'Connecting', synced: claude ? 'Synced to your Claude account' : 'Synced with GitHub', syncing: 'Saving', local: 'Saved on this device only', offline: 'Offline: saved on this device', error: 'Sync problem', readonly: 'Saved on this device only' };
  return (
    <div className="grid">
      <Card title="Practice">
        <div className="field"><span>Default daily practice</span><Seg label="Default practice duration" value={set.minutes} onChange={(v) => setSetting('minutes', v)} options={[15, 30, 45, 60, 90, 120].map((m) => [m, m + ' min'])} /></div>
        <label className="check"><input type="checkbox" checked={set.lefty} onChange={(e: any) => setSetting('lefty', e.target.checked)} /> <span>Left-handed fretboard</span></label>
        <Sel label="Tuning shown in the labs" id="st-tuning" value={set.tuning} onChange={(v: string) => setSetting('tuning', v)} options={Object.entries(T.TUNINGS).map(([k, v]) => [k, v.n])} />
        <div className="row"><Btn onClick={() => go('placement')}>Retake the placement assessment</Btn></div>
      </Card>
      <Card title="Appearance and sound">
        <div className="field"><span>Theme</span><Seg label="Theme" value={set.theme} onChange={(v) => setSetting('theme', v)} options={[['dark', 'Dark glass'], ['light', 'Light glass']]} /></div>
        <label className="field"><span>Volume: {Math.round(set.volume * 100)}%</span><input type="range" min="0" max="1" step="0.05" value={set.volume} onChange={(e: any) => setSetting('volume', +e.target.value)} /></label>
        <div className="row"><Btn onClick={() => { A.stopAll(); A.chord([52, 59, 64, 68], A.now(), 2); }}><Icon n="play" /> Test sound</Btn></div>
        <p className="muted small">On iPhone and iPad, sound follows the ring/silent switch and starts only after you tap a play button.</p>
      </Card>
      <Card className="span2" title="Saving and sync" right={<Chip tone={sync.status === 'synced' ? 'good' : sync.status === 'syncing' || sync.status === 'starting' ? '' : 'warn'}>{syncText[sync.status] || sync.status}</Chip>}>
        {claude ? <>
          <p className="read">Every change is saved in this browser at once and, when you are signed in to Claude, to private cloud storage attached to this page. Each section (skills, log, journal, library, examinations, settings) syncs separately and the most recent edit wins.</p>
          <p className="muted small">Inside Claude, pages cannot contact GitHub. The standalone version of this app, hosted on your own GitHub Pages site, syncs through a private GitHub gist instead. To move between the two, export a backup here and restore it there.</p>
        </> : <>
          <p className="read">Every change is saved in this browser at once. Connect GitHub and the same progress follows you to every device that opens this app.</p>
          <GitHubSync />
        </>}
        {sync.msg && ['error', 'offline', 'readonly'].includes(sync.status) && <p className="verdict no">{sync.msg}</p>}
        <div className="row wrap"><Btn kind={claude ? 'accent' : 'ghost'} onClick={doExport}>Export a backup</Btn><label className="btn btn-ghost">Restore from a file<input type="file" accept=".json,application/json" hidden onChange={(e: any) => { const f = e.target.files?.[0]; if (f) f.text().then(doImport); e.target.value = ''; }} /></label><Btn onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'} backup text</Btn></div>
        {show && <textarea className="mono" aria-label="Backup text" readOnly rows={6} value={exportJSON()} onFocus={(e: any) => e.target.select()} />}
        <Field label="Or paste backup text here to restore" id="st-imp" area value={imp} onChange={setImp} /><div className="row"><Btn disabled={!imp.trim()} onClick={() => doImport(imp)}>Restore pasted backup</Btn></div>
        {msg && <p className="verdict">{msg}</p>}
      </Card>
      {!claude && <InstallCard />}
      <Card className="span2" title="What works today, and what does not">
        <div className="two"><div><p className="lbl nomar">Working</p><ul className="plain small"><li>Placement assessment, adaptive daily planner, guided timed sessions</li><li>Theory engine for all 12 keys with correct note spelling</li><li>Interactive fretboard (22 frets, alternate tunings, left-handed), nine games, weak-spot map</li><li>Twelve theory tools and nineteen quiz types with derivations</li><li>Fourteen synthesized ear-training exercises with error analysis</li><li>Backing-track generator, improvisation guidance and examination mode</li><li>Metronome, speed trainer, tab with playback, Guitar Aerobics tracker</li><li>Mastery engine with spaced, delayed reassessment</li><li>Examinations with report cards, journal, analytics, song library, tone recipes</li><li>{claude ? 'Cloud sync through Claude, export and restore' : 'Install to the home screen, offline use, GitHub sync, export and restore'}</li></ul></div>
          <div><p className="lbl nomar">Not implemented, and why</p><ul className="plain small"><li><b>Microphone pitch detection and recording.</b> {claude ? 'Pages in Claude cannot access the microphone.' : 'Not built yet.'} Playing and singing are self-assessed.</li><li><b>Chord or performance analysis by listening.</b> Not attempted.</li>{claude ? <li><b>GitHub storage.</b> Blocked inside Claude; the standalone version has it.</li> : <li><b>AI tutor and photo reading of contents pages.</b> These need Claude and work only in the copy inside Claude. The written reference works everywhere.</li>}<li><b>Standard notation.</b> Exercises use tablature and rhythm grids only.</li><li><b>Textbook chapter numbers.</b> Shown only after you enter your books' contents.</li><li><b>Saved audio files.</b> Song audio is used for the current visit only.</li>{claude && <li><b>Offline use and installing.</b> Available in the standalone version.</li>}</ul></div></div>
        <p className="muted small">No learning system can guarantee mastery. This one tries to raise your odds with honest assessment, immediate correction and spaced review. Built with React (open source, MIT licence). Fonts: Atkinson Hyperlegible Next and Instrument Serif (SIL Open Font Licence).</p>
      </Card>
      <Card className="span2" title="Start over"><div className="row">{confirm ? <><span>This erases all progress on every synced device.</span><Btn kind="solid" onClick={() => { resetAll(); setConfirm(false); setMsg('All progress erased.'); }}>Erase everything</Btn><Btn onClick={() => setConfirm(false)}>Cancel</Btn></> : <Btn onClick={() => setConfirm(true)}>Erase all progress</Btn>}</div></Card>
    </div>
  );
}
