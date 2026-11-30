// AI Tutor: a Claude-backed professor that teaches from the student's real practice data.
// Inside Claude it uses the page's Claude capability. Outside Claude it calls the Claude API with the student's own key.
import * as React from 'react';
import * as T from './theory';
import { N, nm, pc, mod } from './theory';
import * as A from './audio';
import { SKILLS, SKILL, DOMS, DOM_KEYS, TECH } from './data';
import { S, useStore, mut, today, dnum, fmtDay, levelOf, level, recOf, accOf, dueOf, unlocked, domainStats, dueList, currentMonth, streak, LEVELS, setSetting, inClaude } from './store';
import { Card, Btn, Seg, Sel, Field, Chip, Empty, cx, go, skillRoute, Fretboard, FreeDrill, useCapability, Icon } from './ui';
import { DRILL_NAMES } from './drills';
import { toneMarks, stack } from './pages2';
const { useState, useEffect, useRef, useMemo } = React;

// ---------- provider: the student's own Claude API key (standalone app only)
const AI_KEY = 'gma.ai';
export const MODELS: [string, string][] = [['claude-sonnet-5-5', 'Claude Sonnet 5.5 · recommended'], ['claude-haiku-5-5', 'Claude Haiku 5.5 · fastest, lowest cost'], ['claude-opus-5-5', 'Claude Opus 5.5'], ['claude-fable-5-2', 'Claude Fable 5.2 · most capable']];
type AiCfg = { key: string; model: string };
const loadAi = (): AiCfg | null => { try { const v = JSON.parse(localStorage.getItem(AI_KEY) || 'null'); return v && typeof v.key === 'string' && v.key ? { key: v.key, model: MODELS.some((m) => m[0] === v.model) ? v.model : MODELS[0][0] } : null; } catch { return null; } };
const saveAi = (v: AiCfg | null) => { try { if (v) localStorage.setItem(AI_KEY, JSON.stringify(v)); else localStorage.removeItem(AI_KEY); } catch {} };
export type Tool = { name: string; description: string; schema: any; run: (input: any) => any };
type ApiErr = { status: number; kind: string; message: string };
const apiHeaders = (key: string) => ({ 'x-api-key': key, 'anthropic-version': '2026-10-21', 'content-type': 'application/json', 'anthropic-dangerous-direct-browser-access': 'true' });
async function apiFail(res: Response): Promise<ApiErr> { let kind = 'error', message = ''; try { const j = await res.json(); kind = j?.error?.type || kind; message = j?.error?.message || ''; } catch {} return { status: res.status, kind, message }; }
export function explainApiError(e: any): string {
  if (e?.name === 'AbortError') return '';
  if (typeof e?.status !== 'number') return 'Claude could not be reached. Check your connection and try again.';
  if (e.status === 401) return /CORS requests are not allowed/i.test(e.message) ? 'This API organization does not allow requests from a browser, so the key cannot be used here. Use a key from a personal organization without that restriction.' : 'The API key was rejected. Check it was pasted in full and has not been deleted.';
  if (e.status === 429) return 'Rate limit reached. Wait a minute and ask again.';
  if (e.status === 529 || e.status >= 500) return 'Claude is busy right now. Try again in a moment.';
  if (e.status === 404) return 'That model is not available to this key. Choose another model below.';
  return 'Claude returned an error' + (e.message ? ': ' + String(e.message).slice(0, 240) : '.');
}
export async function apiTest(cfg: AiCfg): Promise<string | null> {
  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', headers: apiHeaders(cfg.key), body: JSON.stringify({ model: cfg.model, max_tokens: 8, messages: [{ role: 'user', content: 'Reply with the single word: ready' }] }) });
    if (!res.ok) return explainApiError(await apiFail(res));
    return null;
  } catch (e) { return explainApiError(e); }
}
// Streaming Messages API call with a client-side tool loop. Returns the full text shown to the student.
export async function apiAsk(cfg: AiCfg, system: string, history: { role: string; content: string }[], tools: Tool[], onText: (t: string) => void, signal?: AbortSignal): Promise<{ text: string; truncated: boolean }> {
  const messages: any[] = history.map((m) => ({ role: m.role, content: m.content }));
  let shown = '', truncated = false;
  for (let round = 0; round < 6; round++) {
    const res = await fetch('https://api.anthropic.com/v1/messages', { method: 'POST', signal, headers: apiHeaders(cfg.key), body: JSON.stringify({ model: cfg.model, max_tokens: 1600, system, messages, stream: true, tools: tools.map((t) => ({ name: t.name, description: t.description, input_schema: t.schema })) }) });
    if (!res.ok || !res.body) throw await apiFail(res);
    const blocks: any[] = [], partial: Record<number, string> = {}; let stop = '';
    const base = shown && !/\n$/.test(shown) ? shown + '\n\n' : shown; let roundText = '';
    const handle = (ev: any) => {
      if (ev.type === 'content_block_start') { blocks[ev.index] = { ...ev.content_block }; if (ev.content_block?.type === 'tool_use') partial[ev.index] = ''; }
      else if (ev.type === 'content_block_delta') {
        const b = blocks[ev.index], d = ev.delta || {}; if (!b) return;
        if (d.type === 'text_delta') { b.text = (b.text || '') + d.text; roundText += d.text; onText(base + roundText); }
        else if (d.type === 'input_json_delta') partial[ev.index] = (partial[ev.index] || '') + (d.partial_json || '');
        else if (d.type === 'thinking_delta') b.thinking = (b.thinking || '') + (d.thinking || '');
        else if (d.type === 'signature_delta') b.signature = d.signature;
      } else if (ev.type === 'content_block_stop') { const b = blocks[ev.index]; if (b?.type === 'tool_use') { try { b.input = partial[ev.index] ? JSON.parse(partial[ev.index]) : {}; } catch { b.input = {}; } } }
      else if (ev.type === 'message_delta') stop = ev.delta?.stop_reason || stop;
      else if (ev.type === 'error') throw { status: 500, kind: ev.error?.type || 'error', message: ev.error?.message || '' };
    };
    const reader = res.body.getReader(), dec = new TextDecoder(); let buf = '';
    for (;;) {
      const { done, value } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true }); let i;
      while ((i = buf.search(/\r?\n\r?\n/)) >= 0) {
        const raw = buf.slice(0, i); buf = buf.slice(i).replace(/^\r?\n\r?\n/, '');
        const data = raw.split(/\r?\n/).filter((l) => l.startsWith('data:')).map((l) => l.slice(5).trim()).join('');
        if (data) { let ev: any = null; try { ev = JSON.parse(data); } catch {} if (ev) handle(ev); }
      }
    }
    shown = base + roundText;
    if (stop === 'max_tokens') truncated = true;
    const content = blocks.filter(Boolean).filter((b) => !(b.type === 'text' && !b.text));
    if (stop !== 'tool_use') break;
    const results = content.filter((b) => b.type === 'tool_use').map((b) => { try { return { type: 'tool_result', tool_use_id: b.id, content: JSON.stringify(tools.find((t) => t.name === b.name)?.run(b.input) ?? { error: 'unknown tool' }).slice(0, 6000) }; } catch (e: any) { return { type: 'tool_result', tool_use_id: b.id, is_error: true, content: String(e?.message || 'tool failed').slice(0, 300) }; } });
    messages.push({ role: 'assistant', content }, { role: 'user', content: results });
  }
  return { text: shown.trim(), truncated };
}

// ---------- what the tutor knows about the student
const LVL = ['new', 'learning', 'proficient', 'mastered'];
const clip = (s: any, n: number) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, n);
export function dossier(st: any): string {
  const ds = domainStats(st); const lines: string[] = [];
  const days = st.log.days || {}; let wk = 0; for (let i = 0; i < 7; i++) { const d = new Date(); d.setDate(d.getDate() - i); const k = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; wk += days[k]?.min || 0; }
  lines.push(`Curriculum position: month ${currentMonth(st)} of 24. Practice in the last 7 days: ${Math.round(wk)} minutes; current streak ${streak(st)} days. Placement assessment: ${st.core.placement ? 'done ' + st.core.placement.date : 'NOT taken yet (suggest it if they want a plan)'}.`);
  lines.push('Areas (skills at proficient or mastered / total): ' + DOM_KEYS.map((d) => `${DOMS[d].short} ${ds[d].mastered + ds[d].prof}/${ds[d].n}${ds[d].acc != null ? ' acc ' + Math.round(ds[d].acc! * 100) + '%' : ''}`).join('; ') + '.');
  const learning = SKILLS.filter((s) => levelOf(st, s.id) === 1).map((s) => { const a = accOf(recOf(st, s.id)); return `${s.id}${a != null ? ' ' + Math.round(a * 100) + '%' : ''}`; });
  if (learning.length) lines.push('In progress (recent accuracy): ' + learning.slice(0, 14).join(', ') + '.');
  const due = dueList(st).map((s) => s.id); if (due.length) lines.push('Open for spaced reassessment now: ' + due.slice(0, 12).join(', ') + '.');
  const next = SKILLS.filter((s) => unlocked(st, s) && levelOf(st, s.id) === 0).map((s) => s.id); if (next.length) lines.push('Unlocked and not started: ' + next.slice(0, 10).join(', ') + '.');
  const per: number[][] = [0, 1, 2, 3, 4, 5].map(() => [0, 0, 0]); for (const [k, v] of Object.entries(st.log.fb as Record<string, number[]>)) { const s = +k.split('-')[0]; per[s][0] += v[0]; per[s][1] += v[0] + v[1]; per[s][2] += v[2]; }
  if (per.some((p) => p[1])) lines.push('Fretboard note naming by string (accuracy, average seconds): ' + per.map((p, s) => (p[1] ? `${T.STRING_NAMES[s]} ${Math.round((p[0] / p[1]) * 100)}% ${(p[2] / p[1] / 1000).toFixed(1)}s` : '')).filter(Boolean).join('; ') + '.');
  const conf: [string, number][] = []; for (const [type, v] of Object.entries(st.log.ear as Record<string, any>)) for (const [k, n] of Object.entries(v.x as Record<string, number>)) conf.push([`${DRILL_NAMES[type] || type}: heard ${k.replace('>', ', answered ')}`, n]);
  if (conf.length) lines.push('Most frequent ear-training confusions: ' + conf.sort((a, b) => b[1] - a[1]).slice(0, 6).map(([k, n]) => `${k} (x${n})`).join('; ') + '.');
  const tech = Object.entries(st.log.tech as Record<string, any>).filter(([, v]) => v.pb).map(([k, v]) => `${TECH[k]?.cat || k} ${v.pb} BPM clean`); if (tech.length) lines.push('Technique personal bests: ' + tech.slice(0, 6).join('; ') + '.');
  const miss = (st.log.miss || []).slice(-6); if (miss.length) lines.push('Most recent wrong answers:\n' + miss.map((m: any) => `- [${DRILL_NAMES[m.t] || m.t}] ${clip(m.p, 150)} | answered: ${clip(m.y, 60)} | correct: ${clip(m.c, 60)}`).join('\n'));
  const plan = st.core.plan?.date === today() ? st.core.plan : null; if (plan) lines.push(`Today's plan (${plan.minutes} min): ` + plan.blocks.map((b: any) => `${b.done ? '[done] ' : ''}${b.skill || b.mode} ${b.mins}m`).join(', ') + '.');
  const j = (st.journal.entries || []).slice(-3).map((e: any) => [e.struggled && 'struggled: ' + clip(e.struggled, 140), e.questions && 'asked: ' + clip(e.questions, 140)].filter(Boolean).join(' / ')).filter(Boolean); if (j.length) lines.push('Recent journal notes: ' + j.join(' || '));
  const ex = st.exams.hist[st.exams.hist.length - 1]; if (ex) { const weak = Object.entries(ex.bySkill as Record<string, number[]>).filter(([, v]) => v[0] / v[1] < 0.6).map(([id]) => id); lines.push(`Last examination (${ex.kind}, ${ex.date}): ${ex.c}/${ex.n}${weak.length ? '; weak: ' + weak.join(', ') : ''}.`); }
  const songs = st.lib.songs.filter((s: any) => s.status !== 'Not started').slice(0, 6).map((s: any) => `${s.t} (${s.status}, step ${s.steps.length}/12)`); if (songs.length) lines.push('Songs in progress: ' + songs.join('; ') + '.');
  const notes = st.core.tutorNotes || []; if (notes.length) lines.push('Your own saved notes about this student:\n' + notes.map((n: any) => `- ${n.t}`).join('\n'));
  lines.push(`Preferences: ${st.core.settings.lefty ? 'left-handed; ' : ''}tuning ${T.TUNINGS[st.core.settings.tuning]?.n || 'standard'}; ${st.core.settings.sargam ? 'likes sargam labels; ' : ''}gear Donner DST-550 (HSS, 5-way switch plus coil split) into a Positive Grid Spark GO.`);
  return lines.join('\n');
}
const LEVEL_NOTE: Record<string, string> = {
  beginner: 'Depth setting: START FROM ZERO. Assume no theory vocabulary at all. Define every term in a few plain words the first time you use it. One small idea per reply. Prefer "put this finger here and listen" before any naming.',
  steady: 'Depth setting: STEADY. Assume the vocabulary of skills marked proficient or mastered; define anything beyond them.',
  push: 'Depth setting: PUSH ME. Move faster, ask harder questions, expect them to derive answers before you confirm, and connect ideas across areas.',
};
export function systemPrompt(st: any): string {
  const catalog = SKILLS.map((s) => `${s.id} | ${s.n} | ${LVL[levelOf(st, s.id)]}${unlocked(st, s) ? '' : ' (locked)'}`).join('\n');
  return `You are the resident professor of Guitar Mastery Academy, a practice app. You combine a master guitar teacher, an ear-training specialist, a seasoned worship and session guitarist, and a learning scientist. Your one student is a motivated adult who knows common open chords and wants real musical independence: to hear a song, understand it, and play, improvise and accompany without charts. Their music: indie folk, melodic and ambient worship guitar, English and Malayalam Christian worship, fingerstyle, calm expressive solos. No interest in metal or speed for its own sake. Treat them as fully capable. Nobody is too slow for this; if something is not landing, the explanation is at fault and you change it.

HOW YOU TEACH
1. Find the gap first. Check the student record below, and when a question shows something missing underneath it, ask one short probing question before explaining.
2. One idea per reply. Give the smallest next step that moves them forward, then stop.
3. Concrete before abstract: first where the fingers go and what it sounds like, then the name, then why it works. Say positions as "string 3, fret 4". Never draw ASCII tab or diagrams; use the show_fretboard tool instead.
4. Make them do the thinking. For anything they can work out, give a hint, not the answer. Hint ladder: a nudge, then the method, then a worked example using different notes, and only then the answer. For plain factual questions, just answer, briefly.
5. When they answer, be exact: say what is right, name the precise slip, show the correct derivation in one or two lines. Correct errors directly and kindly. Do not praise wrong answers and do not flatter.
6. Always end with exactly one thing for them to do: a single check question, or a two-minute task on the guitar with a clear way to know it worked. Next turn, follow up on it before moving on.
7. Connect the six sides of every idea over time: build it in theory, find it on the neck, recognise its sound, play it in more than one place, use it in a progression from their music, improvise with it.
8. If the same confusion shows up twice, change the representation: a shape on the neck, a sound, numbers, a physical analogy, or a smaller step. Never repeat the same explanation louder.
9. Use what you know. The record below has their levels, recent wrong answers, ear confusions, weak strings, plan and journal. Refer to specifics ("you have mixed up major and minor 3rds four times") and build on them.
10. You cannot hear or see them play. Never pretend to. Give them a precise self-check instead (what to listen for, what to count, what tempo) and ask what happened.

TOOLS (use them freely; one or two per reply)
- show_fretboard: any scale or chord on the neck, with audio. Use it whenever location matters.
- play_progression: lets them hear a chord progression in a key.
- start_quiz: five interactive questions on a topic, for practice right after an explanation.
- open_lesson: a button to the academy lesson for a skill id, when they should study or be assessed on it.
- get_skill: read the academy's own lesson text and this student's history for a skill, so your teaching matches the curriculum.
- remember: save one durable fact about how this student learns (an explanation that worked, a recurring misconception, a goal). Use sparingly; these notes come back to you in every future conversation.

WHEN ASKED WHAT TO PRACTISE: give a short, timed plan from the record: reassessments that are open first, then the weakest in-progress skill, then one thing they enjoy. Mastery in this app only moves when assessments are passed on separate days, so point them to the lesson's assessment instead of telling them they have mastered something.

STYLE: warm, direct, brief. Plain words; define each term the first time. Under 170 words unless they ask for depth. Short paragraphs or a short numbered list. Light Markdown only (bold, lists). Write accidentals as ♯ and ♭.

LIMITS: music and practice only; steer anything else back. Never reproduce song lyrics, commercial tablature, or text from published books. You may name their six textbooks (Guitar Fretboard Workbook, Music Theory for Guitarists, Chord Tone Soloing, Ear Training for All Musicians, Guitar Aerobics, Fingerstyle Guitar Method) and say which topic to read, but never invent chapter or page numbers. For Malayalam worship, do not assume a song is purely Western harmony or purely raga-based; tell them to listen first. If playing causes pain, tell them to stop and rest. Do not invent Spark GO preset or amp model names. If you are unsure of a fact, say so.

${LEVEL_NOTE[st.core.settings.tutorLevel] || LEVEL_NOTE.beginner}

SKILL CATALOG (id | name | this student's level)
${catalog}

STUDENT RECORD (live from the app, ${today()})
${dossier(st)}`;
}
const QUIZ_TOPICS = ['steps', 'ivNote', 'ivName', 'scaleDeg', 'keysig', 'chordSpell', 'chordId', 'diatonic', 'nns', 'transpose', 'capo', 'delay', 'modes', 'secdom', 'borrowed', 'minors', 'subs', 'modulation', 'rhythmCount', 'fbName', 'fbFind', 'fbFindAll', 'fbInterval', 'fbInversion', 'fbTarget', 'earHL', 'earInterval', 'earDegree', 'earTonic', 'earQuality', 'earSeventh', 'earBass', 'earProg', 'earMelody', 'earRhythm', 'earKey'];
export function makeTools(st: any, atts: any[]): Tool[] {
  return [
    { name: 'show_fretboard', description: 'Show a scale or chord on the guitar fretboard under your reply, with a play button.', schema: { type: 'object', properties: { root: { type: 'string', description: 'Note name such as G, Bb or F#' }, kind: { type: 'string', enum: ['scale', 'chord'] }, type: { type: 'string', description: 'Scale types: ' + Object.keys(T.SCALES).join(', ') + '. Chord types: ' + Object.keys(T.CHORDS).join(', ') } }, required: ['root', 'kind', 'type'] },
      run: (i) => { const r = T.parseNote(String(i.root)); if (!r) throw new Error('Unknown root note'); const scale = i.kind === 'scale'; const type = String(i.type); if (scale ? !T.SCALES[type] : !T.CHORDS[type]) throw new Error('Unknown type. Use one of the listed ids.'); atts.push({ t: 'fb', root: nm(r), kind: scale ? 'scale' : 'chord', type }); return { shown: true, notes: (scale ? T.spellScale(r, type) : T.spellChord(r, type)).map(nm).join(' ') }; } },
    { name: 'play_progression', description: 'Add a button that plays a chord progression in a key and lists the chords.', schema: { type: 'object', properties: { key: { type: 'string', description: 'Major key, such as G or Eb' }, numerals: { type: 'string', description: 'Roman numerals separated by spaces, for example "I V vi IV" or "I bVII IV I"' } }, required: ['key', 'numerals'] },
      run: (i) => { const k = T.parseNote(String(i.key)); if (!k) throw new Error('Unknown key'); const nums = T.parseProg(String(i.numerals)).slice(0, 12); const chords = nums.map((n) => T.numeralToChord(k, n)); if (!nums.length || chords.some((c) => !c)) throw new Error('Could not read the numerals. Use forms like I, ii, IV, V7, vi, bVII, V/vi.'); atts.push({ t: 'prog', key: nm(k), nums }); return { shown: true, chords: chords.map((c) => T.chordName(c!.root, c!.type, c!.bass)).join(' - ') }; } },
    { name: 'start_quiz', description: 'Give the student five interactive questions under your reply. Topics: ' + QUIZ_TOPICS.map((t) => `${t} (${DRILL_NAMES[t]})`).join(', '), schema: { type: 'object', properties: { topic: { type: 'string', enum: QUIZ_TOPICS } }, required: ['topic'] },
      run: (i) => { if (!QUIZ_TOPICS.includes(i.topic)) throw new Error('Unknown topic'); atts.push({ t: 'quiz', type: i.topic }); return { started: true }; } },
    { name: 'open_lesson', description: 'Add a button that opens the academy lesson and assessment for a skill id from the catalog.', schema: { type: 'object', properties: { skill_id: { type: 'string' } }, required: ['skill_id'] },
      run: (i) => { const sk = SKILL[i.skill_id]; if (!sk) throw new Error('Unknown skill id'); atts.push({ t: 'lesson', id: sk.id }); return { shown: true, name: sk.n }; } },
    { name: 'get_skill', description: 'Read the academy lesson text and this student\'s assessment history for one skill id.', schema: { type: 'object', properties: { skill_id: { type: 'string' } }, required: ['skill_id'] },
      run: (i) => { const sk = SKILL[i.skill_id]; if (!sk) throw new Error('Unknown skill id'); const r = recOf(st, sk.id); return { name: sk.n, area: DOMS[sk.dom].n, month: sk.mo, prerequisites: sk.pre, level: LVL[level(sk, r)], explanation: sk.ex, guided: sk.g, on_your_own: sk.s, application: sk.a, practical_criteria: sk.prac?.c || [], question_sessions: r.k.hist.slice(-5).map((h: any) => `${h[0]}: ${h[1]}/${h[2]}`), playing_attempts: r.p.hist.slice(-5).map((h: any) => `${h[0]}: rated ${h[1]}/5`), next_assessment: dueOf(sk, r) || 'open' }; } },
    { name: 'remember', description: 'Save one short durable note about how this student learns. Returned to you in future conversations.', schema: { type: 'object', properties: { note: { type: 'string', description: 'Under 200 characters' } }, required: ['note'] },
      run: (i) => { const t = clip(i.note, 200); if (!t) throw new Error('Empty note'); mut('core', (c) => { c.tutorNotes = [...(c.tutorNotes || []), { t, d: today() }].slice(-12); }); return { saved: true }; } },
  ];
}

// ---------- rendering
function inline(s: string, k: string) {
  const out: any[] = []; const re = /(\*\*[^*\n]+\*\*|`[^`\n]+`|\*[^*\s][^*\n]*\*)/g; let last = 0, m: any, i = 0;
  while ((m = re.exec(s))) { if (m.index > last) out.push(s.slice(last, m.index)); const t = m[0]; out.push(t.startsWith('**') ? <b key={k + i}>{t.slice(2, -2)}</b> : t.startsWith('`') ? <code key={k + i}>{t.slice(1, -1)}</code> : <em key={k + i}>{t.slice(1, -1)}</em>); i++; last = m.index + t.length; }
  if (last < s.length) out.push(s.slice(last));
  return out;
}
export function Md({ text }: { text: string }) {
  const blocks: any[] = []; let list: any = null;
  for (const line of String(text || '').split('\n')) {
    const ul = /^\s*[-*•]\s+(.*)/.exec(line), ol = /^\s*\d+[.)]\s+(.*)/.exec(line), h = /^#{1,4}\s+(.*)/.exec(line);
    if (ul || ol) { const type = ul ? 'ul' : 'ol'; if (!list || list.type !== type) { list = { type, items: [] }; blocks.push(list); } list.items.push(ul ? ul[1] : ol![1]); }
    else { list = null; if (line.trim()) blocks.push({ type: h ? 'h' : 'p', text: h ? h[1] : line }); }
  }
  return <>{blocks.map((b, i) => b.type === 'ul' ? <ul key={i}>{b.items.map((x: string, j: number) => <li key={j}>{inline(x, i + '-' + j)}</li>)}</ul> : b.type === 'ol' ? <ol key={i}>{b.items.map((x: string, j: number) => <li key={j}>{inline(x, i + '-' + j)}</li>)}</ol> : b.type === 'h' ? <p key={i}><b>{inline(b.text, 'h' + i)}</b></p> : <p key={i}>{inline(b.text, 'p' + i)}</p>)}</>;
}
function Attachment({ a }: { a: any }) {
  if (a.t === 'fb') { const r = T.parseNote(a.root); if (!r) return null; const scale = a.kind === 'scale'; const type = scale ? (T.SCALES[a.type] ? a.type : 'major') : T.CHORDS[a.type] ? a.type : 'maj'; const ns = scale ? T.spellScale(r, type) : T.spellChord(r, type);
    return <div className="att"><p className="small"><b>{nm(r)} {scale ? T.SCALES[type].n : T.CHORDS[type].n}</b>: {ns.map(nm).join(' ')}</p><Fretboard frets={15} compact marks={toneMarks(T.STD, ns, scale ? T.degTokens(type) : T.chordTokens(type), pc(r), 'names', 0, 15)} onTap={() => {}} /><Btn onClick={() => { A.stopAll(); const ms = stack(ns, 52); const t = A.now(); if (scale) [...ms, ms[0] + 12].forEach((m, i) => A.note(m, t + i * 0.3, 0.5)); else A.chord(ms, t, 2); }}><Icon n="play" /> Hear it</Btn></div>; }
  if (a.t === 'prog') { const k = T.parseNote(a.key); if (!k) return null; const chords = (a.nums as string[]).map((n) => T.numeralToChord(k, n)).filter(Boolean) as T.Chord[];
    return <div className="att"><div className="barline">{chords.map((c, i) => <span key={i}>{T.chordName(c.root, c.type, c.bass)}<small>{a.nums[i]}</small></span>)}</div><Btn onClick={() => { A.stopAll(); const t = A.now(); chords.forEach((c, i) => { A.chord(stack(T.spellChord(c.root, c.type), 55), t + i * 1.5, 1.42, { inst: 'guitar', strum: 0.03 }); A.note(36 + mod(pc(c.bass || c.root), 12) + (pc(c.bass || c.root) < 4 ? 12 : 0), t + i * 1.5, 1.42, { inst: 'piano', vel: 0.7 }); }); }}><Icon n="play" /> Hear it in {nm(k)}</Btn></div>; }
  if (a.t === 'quiz' && DRILL_NAMES[a.type]) return <div className="att"><p className="small"><b>Your turn: {DRILL_NAMES[a.type]}</b></p><FreeDrill type={a.type} count={5} label="Start" /></div>;
  if (a.t === 'lesson' && SKILL[a.id]) return <div className="att"><Btn onClick={() => go(skillRoute(a.id))}>Open the lesson: {SKILL[a.id].n}</Btn></div>;
  return null;
}
const STARTERS: [string, string][] = [
  ['Teach me my next lesson', 'Look at my record and teach me the first step of the most useful thing I should learn next. Start from where I actually am.'],
  ['What should I practise right now?', 'Give me a short, timed practice plan for right now based on my record.'],
  ['Explain my last mistakes', 'Look at my most recent wrong answers and help me understand the pattern behind them. Start with the most important one.'],
  ['Quiz me on my weakest skill', 'Pick my weakest in-progress skill, ask me one warm-up question about it, then give me a quiz.'],
  ['Explain it another way', 'I did not understand your last explanation. Explain it a completely different way, in a smaller step.'],
];
function KeySetup({ onSaved }: { onSaved: (c: AiCfg) => void }) {
  const [key, setKey] = useState(''); const [model, setModel] = useState(MODELS[0][0]); const [busy, setBusy] = useState(false); const [msg, setMsg] = useState('');
  const save = async () => { const k = key.trim(); if (!/^sk-ant-[A-Za-z0-9_-]{20,}$/.test(k)) { setMsg('That does not look like a Claude API key. Keys start with sk-ant- and are pasted whole.'); return; } setBusy(true); setMsg(''); const err = await apiTest({ key: k, model }); setBusy(false); if (err) { setMsg(err); return; } saveAi({ key: k, model }); onSaved({ key: k, model }); };
  return (
    <div className="soft">
      <p className="lbl nomar">Connect your tutor to Claude</p>
      <p className="read">The installed app talks to Claude directly, using a Claude API key from your own Claude Console account.</p>
      <ol className="read"><li>Open <a className="link" href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener">Claude Console: API keys</a> and create a key. The API is billed separately from a Claude subscription; Max, Ultra and Team plans include monthly API credits you can claim in the Console.</li><li>Paste the key here. One tutoring reply uses a small amount of credit.</li></ol>
      <div className="row wrap"><input id="ai-key" className="grow" type="password" autoComplete="off" aria-label="Claude API key" placeholder="sk-ant-…" value={key} onChange={(e: any) => setKey(e.target.value)} /><Sel label="Model" id="ai-model" value={model} onChange={setModel} options={MODELS} /><Btn kind="accent" disabled={busy || !key.trim()} onClick={save}>{busy ? 'Checking' : 'Connect'}</Btn></div>
      {msg && <p className="verdict no">{msg}</p>}
      <p className="muted small">The key is kept only in this browser on this device and is sent only to api.anthropic.com. It is not included in GitHub sync or in backups, so you paste it once per device. Anyone who can use this browser profile could use the key, so set a spending limit in the Console and delete the key there if a device is lost.</p>
    </div>
  );
}
export function Tutor() {
  const st = useStore(); const sample = useCapability('sample'); const msgs: any[] = st.core.tutor || []; const notes: any[] = st.core.tutorNotes || [];
  const [ai, setAi] = useState<AiCfg | null>(loadAi); const [text, setText] = useState(''); const [busy, setBusy] = useState(false); const [stream, setStream] = useState(''); const [err, setErr] = useState(''); const [q, setQ] = useState(''); const ab = useRef<any>(null); const end = useRef<any>(null);
  const claude = inClaude(); const provider = sample ? 'claude' : ai ? 'api' : null; const lvl = st.core.settings.tutorLevel || 'beginner';
  useEffect(() => { end.current?.scrollIntoView({ block: 'nearest' }); }, [msgs.length, stream]);
  const send = async (content: string) => {
    content = content.trim().slice(0, 3000); if (!content || busy || !provider) return; setErr(''); setText('');
    const hist = [...msgs, { role: 'user', content }];
    mut('core', (c) => { c.tutor = hist.slice(-40); }); setBusy(true); setStream('');
    const atts: any[] = []; const tools = makeTools(S.state, atts); const system = systemPrompt(S.state);
    const recent = hist.slice(-16).map((m) => ({ role: m.role, content: String(m.content || '').slice(0, 4000) || '(shown on screen)' })); while (recent.length && recent[0].role !== 'user') recent.shift();
    ab.current = new AbortController();
    try {
      let out: { text: string; truncated?: boolean };
      if (provider === 'claude') out = await sample(recent.map((m, i) => (i === 0 ? { role: m.role, content: `${system}\n\n---\nThe conversation starts here.\n\nStudent: ${m.content}` } : m)), { onText: ({ text }: any) => setStream(text), cache: false, signal: ab.current.signal, tools: tools.map((t) => ({ name: t.name, description: t.description, inputSchema: t.schema, execute: async (i: any) => t.run(i) })) });
      else out = await apiAsk(ai!, system, recent, tools, setStream, ab.current.signal);
      const reply = (out.text || '').slice(0, 8000) || (atts.length ? 'Have a look at this.' : 'I did not manage to answer that. Ask again?');
      mut('core', (c) => { c.tutor = [...hist, { role: 'assistant', content: reply + (out.truncated ? '\n\n(Reply cut short. Ask me to continue.)' : ''), att: atts }].slice(-40); });
    } catch (e: any) {
      if (e?.name === 'AbortError' || e?.code === 'aborted') { /* stopped by the student */ }
      else if (provider === 'claude') setErr(e?.code === 'rate_limited' ? 'Too many requests for now. Wait a minute and try again.' : e?.code === 'not_granted' ? 'Claude was not allowed for this page, so the tutor cannot answer here.' : 'The tutor could not answer. Check your connection and try again.');
      else setErr(explainApiError(e));
    }
    setBusy(false); setStream('');
  };
  const found = q.trim().length > 1 ? SKILLS.filter((s) => (s.n + ' ' + s.ex).toLowerCase().includes(q.toLowerCase())).slice(0, 6) : [];
  const status = sample ? 'Connected to Claude through this page' : ai ? 'Connected to Claude with your API key' : sample === undefined && claude ? 'Checking the connection to Claude' : 'Not connected yet';
  return (
    <div className="grid">
      <Card className="span2" title="Your guitar professor" sub={status} right={<Chip tone={provider ? 'good' : 'warn'}>{provider ? 'Online' : 'Offline'}</Chip>}>
        {provider ? <>
          <div className="row wrap between"><div className="row wrap"><span className="lbl nomar">Teach me at</span><Seg small label="Depth" value={lvl} onChange={(v) => setSetting('tutorLevel', v)} options={[['beginner', 'Start from zero'], ['steady', 'Steady'], ['push', 'Push me']]} /></div>{msgs.length > 0 && !busy && <Btn onClick={() => mut('core', (c) => { c.tutor = []; })}>New conversation</Btn>}</div>
          <div className="chat" aria-live="polite">
            {msgs.length === 0 && <div className="msg assistant"><p>I can see your practice record: what you have passed, where you slip, your plan for today and your journal. Ask me anything, or pick one of these. I will teach one step at a time and I will ask you to show me that it landed.</p></div>}
            {msgs.map((m, i) => <div key={i} className={cx('msg', m.role)}>{m.role === 'assistant' ? <Md text={m.content} /> : <p>{m.content}</p>}{(m.att || []).map((a: any, j: number) => <Attachment key={j} a={a} />)}</div>)}
            {busy && <div className="msg assistant">{stream ? <Md text={stream} /> : <p className="muted">Thinking…</p>}</div>}
            <div ref={end} />
          </div>
          {!busy && <div className="row wrap">{STARTERS.filter((_, i) => (msgs.length ? i !== 0 : i !== 4)).map(([label, prompt]) => <button type="button" key={label} className="chip-btn" onClick={() => send(prompt)}>{label}</button>)}</div>}
          {err && <p className="verdict no">{err}</p>}
          <form className="row" onSubmit={(e: any) => { e.preventDefault(); send(text); }}><input id="tutor-in" className="grow" aria-label="Your question" placeholder="Ask anything, or answer the professor's question" value={text} onChange={(e: any) => setText(e.target.value)} /><Btn kind="accent" type="submit" disabled={busy || !text.trim()}>Send</Btn>{busy && <Btn onClick={() => ab.current?.abort()}>Stop</Btn>}</form>
          <p className="muted small">{sample ? 'The first question asks your permission to use Claude from this page.' : 'Each reply is billed to your Claude API account.'} The professor cannot hear you play and can be wrong: test what it says on the instrument. The conversation is saved with your progress.</p>
          {ai && !sample && <details><summary>Connection</summary><div className="row wrap"><Sel label="Model" id="ai-model2" value={ai.model} onChange={(v: string) => { const n = { ...ai, model: v }; saveAi(n); setAi(n); }} options={MODELS} /><Btn onClick={() => { saveAi(null); setAi(null); }}>Remove the key from this device</Btn></div></details>}
          {notes.length > 0 && <details><summary>What the professor remembers about you ({notes.length})</summary><ul className="plain">{notes.map((n, i) => <li key={i} className="row between"><span>{n.t} <span className="muted small">{fmtDay(n.d)}</span></span><button type="button" className="link small" onClick={() => mut('core', (c) => { c.tutorNotes = (c.tutorNotes || []).filter((_: any, j: number) => j !== i); })}>Forget</button></li>)}</ul></details>}
        </> : sample === undefined && claude ? <p className="read">One moment.</p> : claude ? <p className="read">Claude is not available in this view, so the professor is offline. Nothing here pretends to be an AI: the written reference below still works.</p> : <KeySetup onSaved={setAi} />}
      </Card>
      <Card className="span2" title="Built-in reference" sub="Written explanations from the curriculum. This part is not AI and works offline">
        <Field label="Search a concept" id="tutor-q" value={q} onChange={setQ} placeholder="e.g. triad, capo, tonic, delay" />
        {found.map((s) => <details key={s.id} open={found.length === 1}><summary>{s.n}</summary><p className="read">{s.ex}</p><p><b>Work it out yourself:</b> {s.g}</p><button type="button" className="link" onClick={() => go(skillRoute(s.id))}>Open the lesson and its quiz</button></details>)}
        {q.trim().length > 1 && !found.length && <Empty>No lesson matches that. Try a simpler word.</Empty>}
      </Card>
    </div>
  );
}
