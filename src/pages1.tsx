// Dashboard, Today's Practice (guided session), Curriculum, skill pages, My Textbooks, placement assessment.
import * as React from 'react';
import * as A from './audio';
import { SKILLS, SKILL, DOMS, DOM_KEYS, BOOKS, MONTHS, PHASES, OBJECTIVES, PLACEMENT, AEROBICS_DAYS, SONG_STEPS, EXAM_KINDS, TECH } from './data';
import { S, useStore, mut, today, dnum, addDays, fmtDay, domainStats, currentMonth, paceMonth, dueList, retention, streak, examDue, recommend, ensurePlan, levelOf, level, recOf, accOf, unlocked, logMinutes, nextAerobics, placeOut, Block, minQ, uid, LEVELS } from './store';
import { Card, Btn, Seg, Chip, LevelChip, Stat, Meter, Radar, Bars, Line, go, skillRoute, Lesson, SkillDrill, PracticePanel, DrillRunner, DrillResult, Review, Metronome, Icon, Empty, cx, toast, useCapability, Sel, Field, mmss, bookLines } from './ui';
import { gen, DRILL_NAMES } from './drills';
import { BackingStudio, FingerPlayer } from './pages3';
const { useState, useEffect, useRef, useMemo } = React;

const lastDays = (n: number) => Array.from({ length: n }, (_, i) => addDays(today(), i - n + 1));
const blockTitle = (b: Block) => b.skill ? SKILL[b.skill].n : b.mode === 'aerobics' ? 'Guitar Aerobics daily exercise' : b.mode === 'song' ? 'Song work: transcription and application' : b.mode === 'explore-improv' ? 'Free improvisation with a backing track' : 'Fingerstyle exploration';
const modeLabel: Record<string, string> = { drill: 'Knowledge assessment', practice: 'Playing', aerobics: 'Textbook technique', song: 'Song', 'explore-improv': 'Exploration', 'explore-finger': 'Exploration' };

export function Dashboard() {
  const st = useStore();
  useEffect(() => { if (st.core.placement) ensurePlan(); }, [!!st.core.placement]);
  const ds = useMemo(() => domainStats(st), [st.skills]);
  const rec = recommend(st); const plan = st.core.plan?.date === today() ? st.core.plan : null;
  const week = lastDays(7); const wk = week.map((d) => ({ label: new Date(d + 'T12:00').toLocaleDateString(undefined, { weekday: 'short' }).slice(0, 2), v: st.log.days[d]?.min || 0, tip: fmtDay(d) }));
  const weekMin = wk.reduce((s, x) => s + x.v, 0); const mo = currentMonth(st), pace = paceMonth(st);
  const attempted = SKILLS.map((s) => ({ s, a: accOf(recOf(st, s.id)) })).filter((x) => x.a != null).sort((x, y) => x.a! - y.a!);
  const due = dueList(st); const ret = retention(st); const exams = examDue(st);
  const earPts = lastDays(30).filter((d) => st.log.days[d]?.k?.ear?.[1]).map((d) => ({ label: fmtDay(d), v: (st.log.days[d].k.ear[0] / st.log.days[d].k.ear[1]) * 100 }));
  const fbPts = lastDays(30).filter((d) => st.log.days[d]?.fb?.[1]).map((d) => ({ label: fmtDay(d), v: st.log.days[d].fb[0] / st.log.days[d].fb[1] / 1000 }));
  const techPB = Object.entries(st.log.tech as Record<string, any>).filter(([, v]) => v.pb).sort((a, b) => b[1].pb - a[1].pb).slice(0, 4);
  const songsDone = st.lib.songs.filter((s: any) => s.status === 'Performance ready').length;
  const bookProg = Object.keys(BOOKS).map((b) => { const secs = st.lib.books[b]?.sections || []; const topics = SKILLS.filter((s) => s.bk.includes(b)); return { b, secs: secs.length, done: secs.filter((s: any) => s.status !== 'Not started' && s.status !== 'Needs revision').length, topics: topics.length, tdone: topics.filter((s) => levelOf(st, s.id) >= 2).length }; });
  const phase = PHASES.filter((p) => mo >= p.months[0] && mo <= p.months[1]).map((p) => p.n);
  return (
    <div className="grid dash">
      <Card className="span2 hero">
        <p className="eyebrow">Month {mo} of 24 · {MONTHS[mo - 1].t}</p>
        <h2 className="display">{rec.t}</h2>
        <p className="muted">{phase.join(' · ')}. Your position comes from demonstrated skill; the calendar pace guide is at month {pace}.</p>
        <div className="row"><Btn kind="accent" onClick={() => go(rec.route)}><Icon n="today" /> {rec.route === 'today' ? 'Start practice' : 'Open'}</Btn>{plan && <span className="muted small">{plan.blocks.filter((b: Block) => b.done).length} of {plan.blocks.length} blocks done today · {plan.minutes} minute plan</span>}</div>
      </Card>
      <Card title="This week" sub="Minutes practised, from the session timer">
        <Bars data={wk} unit=" min" max={30} />
        <div className="row"><Stat label="This week" value={Math.round(weekMin) + ' min'} /><Stat label="Day streak" value={streak(st)} /><Stat label="Days this week" value={wk.filter((x) => x.v > 0).length + '/7'} /></div>
      </Card>
      <Card title="Today's study plan" right={<Btn onClick={() => go('today')}>Open</Btn>}>
        {plan ? <ul className="plan-mini">{plan.blocks.map((b: Block) => <li key={b.id} className={cx(b.done && 'done')}><span className="tick-box" aria-hidden="true">{b.done ? '✓' : ''}</span><span>{blockTitle(b)}</span><span className="muted small">{b.mins} min</span></li>)}</ul> : <Empty>{st.core.placement ? 'Your plan is being prepared.' : 'Take the placement assessment and the first plan appears here.'}</Empty>}
      </Card>
      <Card title="Skill profile" sub="Each axis is a share of that area's skills at proficient or mastered level">
        <Radar axes={DOM_KEYS.map((d) => ({ label: DOMS[d].short, v: ds[d].n ? ds[d].pts / ds[d].n : 0, tip: `${ds[d].mastered} mastered, ${ds[d].prof} proficient, ${ds[d].learning} learning, of ${ds[d].n}` }))} />
      </Card>
      <Card title="Weakest and strongest" sub="By recent accuracy on assessed skills">
        {attempted.length ? <div className="two"><div><p className="lbl">Needs work</p><ul className="plain">{attempted.slice(0, 4).map((x) => <li key={x.s.id}><button type="button" className="link" onClick={() => go(skillRoute(x.s.id))}>{x.s.n}</button> <span className="muted small">{Math.round(x.a! * 100)}%</span></li>)}</ul></div><div><p className="lbl">Strongest</p><ul className="plain">{attempted.slice(-4).reverse().map((x) => <li key={x.s.id}><button type="button" className="link" onClick={() => go(skillRoute(x.s.id))}>{x.s.n}</button> <span className="muted small">{Math.round(x.a! * 100)}%</span></li>)}</ul></div></div> : <Empty>No assessed skills yet. Results appear after your first session.</Empty>}
      </Card>
      <Card title="Ear-training accuracy" sub="Per day, last 30 days">{earPts.length ? <Line pts={earPts} max={100} fmt={(v) => Math.round(v) + '%'} label="Ear accuracy" /> : <Empty>No ear-training sessions yet.</Empty>}</Card>
      <Card title="Fretboard recognition speed" sub="Average seconds per correct answer">{fbPts.length ? <Line pts={fbPts} fmt={(v) => v.toFixed(1) + ' s'} label="Fretboard speed" /> : <Empty>No fretboard sessions yet.</Empty>}</Card>
      <Card title="Assessments">
        <ul className="plain">{exams.slice(0, 4).map((e) => <li key={e.kind}>{e.n} <Chip tone={e.inDays <= 0 ? 'warn' : ''}>{e.inDays <= 0 ? 'due now' : 'in ' + e.inDays + ' days'}</Chip></li>)}</ul>
        <p className="muted small">{due.length} skill{due.length === 1 ? '' : 's'} waiting for a spaced reassessment.</p>
        <p className="lbl">Delayed reassessment performance</p>
        {ret.n ? <><Meter v={ret.ok / ret.n} tone="good" /><p className="muted small">{ret.ok} of {ret.n} delayed reassessments passed. This is the best single measure of what has stuck.</p></> : <p className="muted small">None taken yet. The first opens one day after your first pass.</p>}
      </Card>
      <Card title="Technique, improvisation, songs">
        <p className="lbl">Personal best clean tempos</p>
        {techPB.length ? <ul className="plain">{techPB.map(([k, v]) => <li key={k}>{TECH[k]?.n || k} <b>{v.pb} BPM</b></li>)}</ul> : <p className="muted small">No tempos recorded yet.</p>}
        <p className="lbl">Improvisation</p><Meter v={ds.improv.n ? ds.improv.pts / ds.improv.n : 0} /><p className="muted small">{ds.improv.mastered + ds.improv.prof} of {ds.improv.n} improvisation skills at proficient or above.</p>
        <p className="lbl">Songs</p><p>{songsDone} of {st.lib.songs.length} performance ready.</p>
      </Card>
      <Card title="Textbook progress" right={<Btn onClick={() => go('textbooks')}>Open</Btn>}>
        <ul className="plain">{bookProg.map((b) => <li key={b.b}><div className="row between"><span>{BOOKS[b.b].t}</span><span className="muted small">{b.secs ? `${b.done}/${b.secs} sections` : `${b.tdone}/${b.topics} topics`}</span></div><Meter v={b.secs ? b.done / b.secs : b.topics ? b.tdone / b.topics : 0} /></li>)}</ul>
      </Card>
      <Card className="span2" title="Long-term goals" sub="Each goal is measured by the skills that prove it">
        <ul className="goals">{OBJECTIVES.map(([t, ids], i) => { const v = ids.reduce((s, id) => s + [0, 0.25, 0.6, 1][levelOf(st, id)], 0) / ids.length; return <li key={i}><span>{t}</span><Meter v={v} tone={v >= 1 ? 'good' : ''} /></li>; })}</ul>
      </Card>
    </div>
  );
}

// ---------------- Today's Practice
function AerobicsBlock({ onDone }: { onDone: (res: string) => void }) {
  const st = useStore(); const nx = nextAerobics(st); const [bpm, setBpm] = useState(72); const [clean, setClean] = useState(false);
  return (
    <div>
      <p className="read"><b>Guitar Aerobics, week {nx.w}, day {nx.d}: {nx.tech.toLowerCase()}.</b> Open the book at this week's {['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][nx.d - 1]} exercise. The book cycles one technique per weekday: {AEROBICS_DAYS.join(', ').toLowerCase()}.</p>
      {nx.d === 5 && <p className="muted">Sweep picking is not one of your priorities. Play today's lick slowly as a study in economy of motion and clean string muting, or repeat Thursday's arpeggio with alternate picking.</p>}
      <p className="muted">Find a tempo where three repetitions in a row are clean. Only then move up one notch. Record the fastest clean tempo, not the fastest attempt.</p>
      <Metronome bpm={bpm} setBpm={setBpm} />
      <label className="check"><input type="checkbox" checked={clean} onChange={(e: any) => setClean(e.target.checked)} /> <span>I played three clean repetitions in a row at {bpm} BPM</span></label>
      <div className="row"><Btn kind="accent" onClick={() => { mut('log', (l) => { l.aero[nx.w + '-' + nx.d] = [clean ? bpm : 0, today()]; }); onDone(clean ? `Week ${nx.w} day ${nx.d} clean at ${bpm} BPM` : `Week ${nx.w} day ${nx.d} played, not yet clean`); }}>Record exercise</Btn></div>
    </div>
  );
}
function SongBlock({ onDone }: { onDone: (res: string) => void }) {
  const st = useStore(); const songs = st.lib.songs; const [id, setId] = useState(() => (songs.find((s: any) => s.status === 'Learning') || songs[0])?.id);
  const song = songs.find((s: any) => s.id === id); if (!song) return <Empty>Add a song in the Song Library first.</Empty>;
  const nextStep = SONG_STEPS.findIndex((_, i) => !song.steps.includes(i));
  return (
    <div>
      <Sel label="Song" id="sb-song" value={id} onChange={setId} options={songs.map((s: any) => [s.id, s.t + (s.a ? ' · ' + s.a : '')])} />
      {nextStep < 0 ? <p className="read">All twelve steps are complete for this song. Play it through in a new key.</p> : <><p className="lbl">Step {nextStep + 1} of 12</p><p className="read">{SONG_STEPS[nextStep]}.</p><p className="muted">Use your own recording or streaming app for the audio. Work by ear first; check a chart only after you have committed to an answer.</p></>}
      <div className="row">{nextStep >= 0 && <Btn kind="accent" onClick={() => { mut('lib', (l) => { const s = l.songs.find((x: any) => x.id === id); s.steps.push(nextStep); if (s.status === 'Not started') s.status = 'Learning'; }); onDone(`${song.t}: step ${nextStep + 1} done`); }}>I completed this step</Btn>}<Btn onClick={() => go('songs', { id })}>Open in Song Library</Btn></div>
    </div>
  );
}
function Session({ onExit }: { onExit: () => void }) {
  const st = useStore(); const plan = st.core.plan; const blocks: Block[] = plan.blocks;
  const first = blocks.findIndex((b) => !b.done);
  const [idx, setIdx] = useState(first < 0 ? blocks.length : first); const [secs, setSecs] = useState(0); const [paused, setPaused] = useState(false); const [res, setRes] = useState(''); const [showLesson, setShowLesson] = useState(false);
  const b = blocks[idx];
  useEffect(() => { if (paused || !b) return; const t = setInterval(() => setSecs((s) => s + 1), 1000); return () => clearInterval(t); }, [paused, idx, !!b]);
  const complete = (skip = false) => {
    A.stopAll();
    if (!skip) logMinutes(Math.round((secs / 60) * 10) / 10, b.dom);
    mut('core', (c) => { const x = c.plan.blocks[idx]; x.done = !skip; x.res = skip ? 'Skipped' : res || 'Completed'; if (skip) x.skipped = true; });
    setSecs(0); setRes(''); setShowLesson(false);
    const n = blocks.findIndex((x, i) => i > idx && !x.done); setIdx(n < 0 ? blocks.length : n);
  };
  if (!b) {
    const total = lastDays(1).map((d) => st.log.days[d]?.min || 0)[0];
    return (
      <Card title="Session complete" className="session">
        <p className="read">{Math.round(total)} minutes logged today. Mastery only moves when an assessment is passed, so check what changed on the dashboard.</p>
        <ul className="plan-mini">{blocks.map((x) => <li key={x.id} className={cx(x.done && 'done')}><span className="tick-box">{x.done ? '✓' : ''}</span><span>{blockTitle(x)}</span><span className="muted small">{x.res || ''}</span></li>)}</ul>
        <div className="row"><Btn kind="accent" onClick={() => go('journal', { fresh: true, minutes: Math.round(total) })}>Write today's journal entry</Btn><Btn onClick={onExit}>Back to plan</Btn></div>
      </Card>
    );
  }
  const sk = b.skill ? SKILL[b.skill] : null; const target = b.mins * 60;
  return (
    <div className="session">
      <Card>
        <div className="sess-h">
          <div><p className="eyebrow">Block {idx + 1} of {blocks.length} · {DOMS[b.dom].n} · {modeLabel[b.mode]}{b.review ? ' · delayed reassessment' : ''}</p><h2 className="display">{blockTitle(b)}</h2></div>
          <div className="timer" aria-label="Block timer"><b className={cx(secs >= target && 'over')}>{mmss(secs)}</b><span className="muted small">of {b.mins}:00</span><button type="button" className="rnd" onClick={() => setPaused(!paused)} aria-label={paused ? 'Resume timer' : 'Pause timer'}>{paused ? '▶' : 'Ⅱ'}</button></div>
        </div>
        <Meter v={secs / target} />
        <div className="dots" aria-hidden="true">{blocks.map((x, i) => <i key={x.id} className={cx(x.done && 'done', i === idx && 'cur')} />)}</div>
      </Card>
      <Card>
        {sk && <><p className="read">{sk.ex}</p><button type="button" className="link" onClick={() => setShowLesson(!showLesson)}>{showLesson ? 'Hide' : 'Show'} the guided steps and textbook assignment</button>
          {showLesson && <div className="soft"><p><b>Textbook:</b> {bookLines(st, sk.id).map((x) => `${x.book}: ${x.mapped.length ? x.mapped.join('; ') : x.text}`).join(' · ') || sk.topic}</p><p><b>Guided:</b> {sk.g}</p><p><b>On your own:</b> {sk.s}</p><p><b>In real music:</b> {sk.a}</p></div>}</>}
        {b.mode === 'drill' && sk && <SkillDrill key={b.id} id={sk.id} compact count={Math.max(minQ(sk), Math.min(20, Math.round(b.mins * 1.5)))} onFinish={(k) => setRes(k.passed ? 'Passed' : 'Not yet passed')} />}
        {b.mode === 'practice' && sk && <PracticePanel key={b.id} id={sk.id} onSaved={(k) => setRes(k.passed ? 'Criteria met' : 'Criteria not yet met')} />}
        {b.mode === 'aerobics' && <AerobicsBlock key={b.id} onDone={(r) => setRes(r)} />}
        {b.mode === 'song' && <SongBlock key={b.id} onDone={(r) => setRes(r)} />}
        {b.mode === 'explore-improv' && <><p className="read">Music-making starts on day one. Press play and explore the highlighted major pentatonic notes. Try to stop each phrase on a note that sounds finished. This block is exploration and is not assessed.</p><BackingStudio compact /></>}
        {b.mode === 'explore-finger' && <><p className="read">Rest your thumb on the lowest string of the chord and let it own the bass. This block is exploration and is not assessed.</p><FingerPlayer compact /></>}
        {res && <p className="verdict ok">Recorded: {res}</p>}
        <div className="row sess-f"><Btn kind="accent" onClick={() => complete(false)}>{idx + 1 >= blocks.length ? 'Finish session' : 'Complete and continue'}</Btn><Btn onClick={() => complete(true)}>Skip this block</Btn><Btn onClick={() => { A.stopAll(); onExit(); }}>Leave session</Btn></div>
      </Card>
    </div>
  );
}
export function Today() {
  const st = useStore(); const [live, setLive] = useState(false);
  useEffect(() => { if (st.core.placement) ensurePlan(); }, []);
  if (!st.core.placement) return <Card title="Start with the placement assessment"><p className="read">The planner needs to know what you already know so it does not make you repeat it. The assessment takes about fifteen minutes and separates what you can explain from what you can play.</p><div className="row"><Btn kind="accent" onClick={() => go('placement')}>Begin placement</Btn></div></Card>;
  const plan = st.core.plan; if (!plan || plan.date !== today()) return <Card><Empty>Preparing today's plan.</Empty></Card>;
  if (live) return <Session onExit={() => setLive(false)} />;
  const due = dueList(st); const inPlan = plan.blocks.filter((b: Block) => b.review).length; const done = plan.blocks.filter((b: Block) => b.done).length;
  const yesterday = st.log.days[addDays(today(), -1)]?.min > 0; const everPractised = Object.keys(st.log.days).length > 0;
  return (
    <div className="grid">
      <Card className="span2">
        <p className="eyebrow">{new Date().toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</p>
        <h2 className="display">{done === plan.blocks.length ? 'Today\'s plan is complete' : done ? 'Pick up where you stopped' : 'Today\'s practice'}</h2>
        <div className="row wrap"><span className="lbl nomar">Time available</span><Seg label="Practice duration" value={plan.minutes} onChange={(m) => { ensurePlan(m, true); mut('core', (c) => { c.settings.minutes = m; }); }} options={[15, 30, 45, 60, 90, 120].map((m) => [m, m + ' min'])} /></div>
        {everPractised && !yesterday && <p className="muted">You missed a day or more. Nothing has piled up: the plan was rebuilt from what is most overdue, and the rest waits its turn.</p>}
        {due.length > inPlan && <p className="muted">{due.length} skills are open for delayed reassessment. Today takes the {inPlan} most overdue; the others carry forward without penalty.</p>}
        <div className="row"><Btn kind="accent" className="big" onClick={() => { A.ac(); setLive(true); }}><Icon n="today" /> {done ? 'Resume practice' : 'Start practice'}</Btn><Btn onClick={() => ensurePlan(plan.minutes, true)}>Rebuild plan</Btn></div>
      </Card>
      <Card className="span2" title="Session outline" sub="One exercise at a time, each with a timer">
        <ol className="plan">{plan.blocks.map((b: Block, i: number) => (
          <li key={b.id} className={cx(b.done && 'done')}>
            <span className="pn">{b.done ? '✓' : i + 1}</span>
            <div><b>{blockTitle(b)}</b><div className="row wrap"><Chip>{DOMS[b.dom].short}</Chip><Chip>{modeLabel[b.mode]}</Chip>{b.review && <Chip tone="cool">Delayed reassessment</Chip>}{b.skill && <button type="button" className="link small" onClick={() => go(skillRoute(b.skill!))}>Full lesson</button>}{b.res && <span className="muted small">{b.res}</span>}</div></div>
            <span className="muted">{b.mins} min</span>
          </li>
        ))}</ol>
      </Card>
    </div>
  );
}

// ---------------- Curriculum and skill page
export function Curriculum() {
  const st = useStore(); const mo = currentMonth(st), pace = paceMonth(st); const [open, setOpen] = useState<number>(mo);
  const sems = [{ y: 1, s: 1, m: [1, 6] }, { y: 1, s: 2, m: [7, 12] }, { y: 2, s: 3, m: [13, 18] }, { y: 2, s: 4, m: [19, 24] }];
  const milestone = (m: number) => m === 12 || m === 24 ? 'Annual performance assessment' : m % 6 === 0 ? 'Semester examination' : m % 3 === 0 ? 'Quarterly competency assessment' : 'Monthly examination';
  return (
    <div className="grid">
      <Card className="span2" title="How the curriculum moves">
        <p className="read">Twenty-four months, two academic years, four semesters. The months are a pace guide. You advance when a skill's assessments are passed on separate days, so strong areas move quickly and weak areas get more time. Ear training, rhythm and playing run through every month from the first day.</p>
        <div className="row wrap"><Stat label="Your position by mastery" value={'Month ' + mo} /><Stat label="Calendar pace guide" value={'Month ' + pace} /><Stat label="Skills proficient or mastered" value={SKILLS.filter((s) => levelOf(st, s.id) >= 2).length + '/' + SKILLS.length} /></div>
        <div className="phases">{PHASES.map((p, i) => <div key={i} className={cx('phase', mo >= p.months[0] && mo <= p.months[1] && 'on')}><b>Phase {i + 1}</b><span>{p.n}</span><span className="muted small">Months {p.months[0]}–{p.months[1]}</span></div>)}</div>
      </Card>
      {sems.map((sem) => (
        <Card key={sem.s} className="span2" title={`Year ${sem.y} · Semester ${sem.s}`} sub={`Months ${sem.m[0]}–${sem.m[1]}`}>
          <div className="months">{Array.from({ length: 6 }, (_, k) => sem.m[0] + k).map((m) => {
            const sks = SKILLS.filter((s) => s.mo === m); const done = sks.filter((s) => levelOf(st, s.id) >= 2).length; const per = Math.ceil(sks.length / 4) || 1;
            return (
              <div key={m} className={cx('month', open === m && 'open', m === mo && 'here')}>
                <button type="button" className="month-h" aria-expanded={open === m} onClick={() => setOpen(open === m ? 0 : m)}><span className="mn">{m}</span><span><b>{MONTHS[m - 1].t}</b><span className="muted small">{MONTHS[m - 1].focus}</span></span><span className="muted small">{done}/{sks.length}</span></button>
                {open === m && <div className="weeks">{[0, 1, 2, 3].map((w) => { const list = sks.slice(w * per, (w + 1) * per); return (
                  <div key={w} className="week"><p className="lbl">Week {w + 1}</p>
                    {list.length ? <ul className="plain">{list.map((s) => <li key={s.id}><button type="button" className="link" onClick={() => go(skillRoute(s.id))}>{s.n}</button> <LevelChip lv={levelOf(st, s.id)} />{!unlocked(st, s) && <span className="muted small"> needs prerequisites</span>}</li>)}</ul> : <p className="muted small">Consolidation: spaced reassessments and song work.</p>}
                    {w === 3 && <p className="small"><Chip>{milestone(m)}</Chip></p>}
                  </div>); })}</div>}
              </div>
            );
          })}</div>
        </Card>
      ))}
    </div>
  );
}
export function SkillPage({ id }: { id: string }) {
  const sk = SKILL[id]; if (!sk) return <Card><Empty>That lesson was not found.</Empty></Card>;
  return <Card><button type="button" className="link" onClick={() => go('curriculum')}>← Curriculum</button><h2 className="display">{sk.n}</h2><Lesson id={id} /></Card>;
}

// ---------------- My Textbooks
const SEC_STATUS = ['Not started', 'Completed', 'Understood', 'Mastered', 'Needs revision'];
function BookCard({ b }: { b: string }) {
  const st = useStore(); const book = BOOKS[b]; const data = st.lib.books[b] || { sections: [], notes: '' }; const [text, setText] = useState(''); const [busy, setBusy] = useState(''); const sample = useCapability('sample'); const fileRef = useRef<any>(null);
  const topics = SKILLS.filter((s) => s.bk.includes(b));
  const upd = (fn: (d: any) => void) => mut('lib', (l) => { l.books[b] = l.books[b] || { sections: [], notes: '' }; fn(l.books[b]); });
  const add = () => { const lines = text.split('\n').map((x) => x.trim()).filter(Boolean).slice(0, 200); if (!lines.length) return; upd((d) => { for (const t of lines) d.sections.push({ id: uid(), title: t.slice(0, 160), status: 'Not started', skills: [] }); }); setText(''); };
  const readPhoto = async (file: File) => {
    if (!sample) return; setBusy('Reading the photo');
    try {
      const lim = await sample.limits?.(); if (lim && !lim.images) { toast('Photo reading is not available in this view. Type the contents instead.'); setBusy(''); return; }
      const out = await sample('This photo shows the table of contents of a guitar instruction book. List only the chapter and section titles exactly as printed, one per line, with their printed chapter or page numbers if visible. Do not add anything that is not printed. If the image is not a table of contents, reply with the single word NONE.', { images: [file], modelTier: 'default' });
      if (/^\s*NONE\s*$/i.test(out.text)) toast('That photo does not look like a contents page.'); else setText((t) => (t ? t + '\n' : '') + out.text.trim());
    } catch (e: any) { toast(e?.code === 'rate_limited' ? 'Too many requests. Try again in a moment.' : 'The photo could not be read. Type the contents instead.'); }
    setBusy('');
  };
  const suggest = async () => {
    if (!sample || !data.sections.length) return; setBusy('Matching sections to the curriculum');
    try {
      const out = await sample.json(`Match each textbook section title to the curriculum skills it most likely teaches. Use only the titles; do not guess book contents. Return JSON: an array of {"i": sectionIndex, "skills": [skillId,...]} with at most 3 skills each, and an empty array when unsure.\nSections:\n${data.sections.map((s: any, i: number) => i + ': ' + s.title).join('\n')}\nSkills:\n${topics.map((s) => s.id + ': ' + s.n).join('\n')}`);
      const ids = new Set(topics.map((t) => t.id));
      upd((d) => { for (const row of Array.isArray(out) ? out : []) { const s = d.sections[row?.i]; if (s && Array.isArray(row.skills)) s.skills = row.skills.filter((x: any) => ids.has(x)).slice(0, 3); } });
      toast('Links suggested from the titles. Check each one.');
    } catch { toast('Suggestions are not available right now. Link sections by hand.'); }
    setBusy('');
  };
  return (
    <Card title={book.t} sub={`${book.au} · ${book.role}`}>
      <details><summary>Topic-based assignments ({topics.filter((s) => levelOf(st, s.id) >= 2).length}/{topics.length} proficient)</summary>
        <ul className="plain">{topics.map((s) => <li key={s.id}><span className="muted small">Month {s.mo}</span> {s.topic} → <button type="button" className="link" onClick={() => go(skillRoute(s.id))}>{s.n}</button> <LevelChip lv={levelOf(st, s.id)} /></li>)}</ul>
      </details>
      <p className="lbl">Your copy: chapters and sections</p>
      {data.sections.length === 0 && <p className="muted small">No contents entered yet, so lessons point to topics instead of chapter numbers. Nothing here is invented: add the titles from your own copy.</p>}
      <ul className="secs">{data.sections.map((s: any, i: number) => (
        <li key={s.id}>
          <div className="row between"><b>{s.title}</b><button type="button" className="link small" onClick={() => upd((d) => { d.sections.splice(i, 1); })} aria-label={'Remove ' + s.title}>Remove</button></div>
          <div className="row wrap">
            <select aria-label="Status" value={s.status} onChange={(e: any) => upd((d) => { d.sections[i].status = e.target.value; })}>{SEC_STATUS.map((x) => <option key={x}>{x}</option>)}</select>
            {(s.skills || []).map((id: string) => <Chip key={id}>{SKILL[id]?.n || id} <button type="button" className="x" aria-label="Unlink" onClick={() => upd((d) => { d.sections[i].skills = d.sections[i].skills.filter((x: string) => x !== id); })}>×</button></Chip>)}
            <select aria-label="Link to a skill" value="" onChange={(e: any) => { const v = e.target.value; if (v) upd((d) => { const a = (d.sections[i].skills = d.sections[i].skills || []); if (!a.includes(v)) a.push(v); }); }}><option value="">Link to a skill…</option>{topics.map((t) => <option key={t.id} value={t.id}>{t.n}</option>)}</select>
          </div>
        </li>
      ))}</ul>
      <Field label="Add chapter or section titles, one per line" id={'toc-' + b} area value={text} onChange={setText} placeholder="For example: 3. Intervals" />
      <div className="row wrap">
        <Btn kind="accent" onClick={add} disabled={!text.trim()}>Add sections</Btn>
        {sample && <><input ref={fileRef} type="file" accept="image/*" hidden onChange={(e: any) => { const f = e.target.files?.[0]; if (f) readPhoto(f); e.target.value = ''; }} /><Btn onClick={() => fileRef.current?.click()} disabled={!!busy}>Read a photo of the contents page</Btn>{data.sections.length > 0 && <Btn onClick={suggest} disabled={!!busy}>Suggest skill links</Btn>}</>}
        {busy && <span className="muted small">{busy}…</span>}
      </div>
      <p className="muted small">Enter titles only. The app teaches each topic with its own original explanations and exercises and never reproduces the book.{sample ? ' Photo reading and link suggestions are done by Claude and should be checked.' : ' Photo reading needs Claude and is unavailable in this view; typing works everywhere.'}</p>
    </Card>
  );
}
export function Textbooks() { return <div className="grid">{Object.keys(BOOKS).map((b) => <BookCard key={b} b={b} />)}</div>; }

// ---------------- Placement
export function Placement() {
  const st = useStore(); const [i, setI] = useState(-1); const [phase, setPhase] = useState<'drill' | 'self'>('drill'); const [out, setOut] = useState<Record<string, any>>({}); const [self, setSelf] = useState<number[]>([]);
  const sec = PLACEMENT[i];
  const flat = useMemo(() => (sec?.drills ? sec.drills.flatMap(([t, c, n]) => Array.from({ length: n }, () => [t, c] as [string, any])) : []), [i]);
  const startSec = (k: number) => { setI(k); const s = PLACEMENT[k]; if (s) { setPhase(s.drills ? 'drill' : 'self'); setSelf((s.self || []).map(() => 0)); } };
  const finishSec = (extra: any) => { const o = { ...out, [sec.id]: { ...(out[sec.id] || {}), ...extra } }; setOut(o); if (i + 1 < PLACEMENT.length) startSec(i + 1); else finalize(o); };
  const finalize = (o: Record<string, any>) => {
    const placedK: string[] = [], placedP: string[] = [];
    for (const s of PLACEMENT) { const r = o[s.id] || {}; let neg = 0;
      for (const [id, thr] of s.place) {
        if (thr > 0) { const acc = r.n ? r.c / r.n : 0; const fast = s.id !== 'fret' || (r.med || 9e9) <= 5000; if (acc >= thr && fast) placedK.push(id); }
        else { const ratings: number[] = r.self || []; const v = ratings[neg] ?? (ratings.length ? ratings.reduce((a, b) => a + b, 0) / ratings.length : 0); neg++; if (v >= -thr) placedP.push(id); }
      } }
    if (placedK.length) placeOut(placedK, false); if (placedP.length) placeOut(placedP, true);
    mut('core', (c) => { c.placement = { date: today(), res: o, placed: [...placedK, ...placedP] }; });
    ensurePlan(undefined, true); setI(PLACEMENT.length);
  };
  if (i < 0) return (
    <Card title="Placement assessment" className="narrow">
      <p className="read">Twelve short sections. Question sections measure what you know; rating sections ask what you can play, and are marked as self-reported. Skills you place out of are treated as proficient and checked again in three days, so a lucky run or a generous rating corrects itself.</p>
      <ul className="plain two-col">{PLACEMENT.map((s) => <li key={s.id}>{s.n} <span className="muted small">{s.drills ? 'questions' : ''}{s.drills && s.self ? ' + ' : ''}{s.self ? 'self-rating' : ''}</span></li>)}</ul>
      <p className="muted">Answer honestly and do not guess wildly: a wrong placement costs you time later. Use headphones or a quiet room for the listening sections.</p>
      <div className="row"><Btn kind="accent" onClick={() => { A.ac(); startSec(0); }}>Begin</Btn>{st.core.placement && <Btn onClick={() => go('dashboard')}>Cancel</Btn>}</div>
    </Card>
  );
  if (i >= PLACEMENT.length) {
    const p = S.state.core.placement;
    return (
      <Card title="Your starting profile" className="narrow">
        <p className="read">Knowledge and playing are shown separately. Placed skills are provisional until their first delayed reassessment.</p>
        <table className="tbl"><thead><tr><th>Area</th><th>Questions</th><th>Playing (self-reported)</th></tr></thead><tbody>{PLACEMENT.map((s) => { const r = p.res[s.id] || {}; return <tr key={s.id}><td>{s.n}</td><td>{r.n ? `${r.c}/${r.n}` : '—'}</td><td>{r.self?.length ? (r.self.reduce((a: number, b: number) => a + b, 0) / r.self.length).toFixed(1) + ' / 5' : '—'}</td></tr>; })}</tbody></table>
        <p className="lbl">Placed out, to be verified</p>
        {p.placed.length ? <div className="row wrap">{p.placed.map((id: string) => <Chip key={id} tone="cool">{SKILL[id].n}</Chip>)}</div> : <p className="muted">None. You start from the first foundations, which is a fine place to build from.</p>}
        <p className="lbl">Where your plan begins</p>
        <ul className="plain">{SKILLS.filter((s) => unlocked(S.state, s) && levelOf(S.state, s.id) < 2).slice(0, 8).map((s) => <li key={s.id}>{s.n} <span className="muted small">{DOMS[s.dom].short}</span></li>)}</ul>
        <div className="row"><Btn kind="accent" onClick={() => go('today')}>See today's plan</Btn></div>
      </Card>
    );
  }
  return (
    <Card className="narrow">
      <p className="eyebrow">Placement · section {i + 1} of {PLACEMENT.length}</p><h2 className="display">{sec.n}</h2><Meter v={i / PLACEMENT.length} />
      {phase === 'drill' && <DrillRunner key={sec.id} exam make={(k) => gen(flat[k][0], flat[k][1])} count={flat.length} onDone={(r: DrillResult) => { if (sec.self) { setOut({ ...out, [sec.id]: { c: r.c, n: r.n, med: r.med } }); setPhase('self'); } else finishSec({ c: r.c, n: r.n, med: r.med }); }} />}
      {phase === 'self' && <div>
        <p className="muted">Rate each statement for how you play today, from 1 (not at all) to 5 (easily, every time).</p>
        {(sec.self || []).map((t, k) => <div key={k} className="self-row"><span>{t}</span><Seg small label={t} value={self[k]} onChange={(v) => setSelf(self.map((x, j) => (j === k ? v : x)))} options={[1, 2, 3, 4, 5]} /></div>)}
        <div className="row"><Btn kind="accent" disabled={self.some((x) => !x)} onClick={() => finishSec({ self })}>Continue</Btn></div>
      </div>}
    </Card>
  );
}
