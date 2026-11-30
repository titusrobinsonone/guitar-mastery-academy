// Question generators for theory, fretboard and ear training. Every answer is computed by the theory engine.
import * as T from './theory';
import { N, nm, pc, up, IV, mod } from './theory';
import * as A from './audio';
import { BANKS } from './data';

export type Mark = { s: number; f: number; t?: string; k?: string };
export type Q = {
  kind: 'mc' | 'tap' | 'multi' | 'seq' | 'self';
  prompt: string; sub?: string; opts?: string[]; ans?: number; grid?: boolean;
  explain: (sel: any) => string;
  play?: () => number; playOpt?: (i: number) => void; optPlay?: (i: number) => void; optGrids?: number[][];
  fb?: { marks: Mark[]; lo?: number; hi?: number }; check?: (s: number, f: number) => boolean; targets?: string[]; reveal?: Mark[];
  seqAns?: number[]; seqLabels?: string[];
  tag?: string; tagOf?: (i: number) => string; pos?: [number, number]; piano?: boolean; ear?: boolean; type?: string;
};
export const R = (n: number) => Math.floor(Math.random() * n);
export const pick = <X,>(a: X[]): X => a[R(a.length)];
export function shuffle<X>(a: X[]): X[] { const b = a.slice(); for (let i = b.length - 1; i > 0; i--) { const j = R(i + 1); [b[i], b[j]] = [b[j], b[i]]; } return b; }
const pk = (a: any): any => pick(a);
const uniq = <X,>(a: X[]) => Array.from(new Set(a));
const ord = (n: number) => n + (['th', 'st', 'nd', 'rd'][n % 10 > 3 || (n > 10 && n < 14) ? 0 : n % 10] || 'th');
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);
const ROOTS = ['C', 'D', 'E', 'F', 'G', 'A', 'B', 'F♯', 'C♯', 'B♭', 'E♭', 'A♭'];
const TUNE = T.STD;

function mc(prompt: string, correct: string, wrong: string[], explain: (chosen: string) => string, extra: Partial<Q> = {}, n = 4): Q {
  const w = shuffle(uniq(wrong.filter((x) => x && x !== correct))).slice(0, n - 1);
  const opts = shuffle([correct, ...w]);
  return { kind: 'mc', prompt, opts, ans: opts.indexOf(correct), explain: (i: number) => explain(opts[i]), ...extra };
}
const notes = (a: T.Note[]) => a.map(nm).join(' ');
const badSpell = (a: T.Note[]) => a.some((n) => Math.abs(n.a) > 1);

// ---------------- theory
const G: Record<string, (cfg: any) => Q> = {};
G.steps = () => {
  const root = N(pick(ROOTS)); const dirUp = R(3) > 0; const whole = R(2) === 0;
  const flat = root.a < 0; const d = (whole ? 2 : 1) * (dirUp ? 1 : -1);
  const name = (k: number) => T.pcName(pc(root) + k, flat || (!dirUp && root.a === 0));
  const correct = name(d);
  return mc(`Which note is a ${whole ? 'whole' : 'half'} step ${dirUp ? 'above' : 'below'} ${nm(root)}?`, correct, [name(-d), name(d + (dirUp ? 1 : -1)), name(d - (dirUp ? 1 : -1)), name(d * 2 + 1)],
    (ch) => `A half step is one fret, a whole step is two. From ${nm(root)}, one fret ${dirUp ? 'up' : 'down'} is ${name(dirUp ? 1 : -1)} and two frets is ${name(dirUp ? 2 : -2)}. Remember that B–C and E–F have no note between them.` + (ch !== correct ? ` ${ch} is ${Math.abs(mod(pc(N(ch)) - pc(root) + 6, 12) - 6)} fret(s) away.` : ''));
};
function ivPick(set: string[]) { const k = pick(set); return { k, iv: IV[k === 'TT' ? 'A4' : k] }; }
const letters = (root: T.Note, st: number) => Array.from({ length: st + 1 }, (_, i) => 'CDEFGAB'[(root.l + i) % 7]).join('–');
G.ivNote = (cfg) => {
  for (;;) {
    const root = N(pick(ROOTS)); const { k, iv } = ivPick(cfg.set || Object.keys(IV));
    const target = up(root, iv); if (Math.abs(target.a) > 1) continue;
    const correct = nm(target);
    const wrong = Object.keys(IV).filter((x) => x !== 'P1').map((x) => up(root, IV[x])).filter((n) => Math.abs(n.a) <= 1 && pc(n) !== pc(target)).map(nm);
    return mc(`What note is a ${T.IV_LONG[k]} above ${nm(root)}?`, correct, wrong,
      (ch) => `Count letters first: a ${iv.st + 1}${['', 'st', 'nd', 'rd'][iv.st + 1] || 'th'} covers ${letters(root, iv.st)}, so the answer is some kind of ${'CDEFGAB'[target.l]}. Then count semitones: a ${T.IV_LONG[k]} is ${iv.sm}. That gives ${correct}.` + (ch !== correct ? ` ${ch} is a ${T.IV_LONG[T.ivBetween(root, N(ch)).name] || T.ivBetween(root, N(ch)).name} above ${nm(root)}.` : ''));
  }
};
G.ivName = (cfg) => {
  for (;;) {
    const root = N(pick(ROOTS)); const { k, iv } = ivPick(cfg.set || ['m2', 'M2', 'm3', 'M3', 'P4', 'P5', 'm6', 'M6', 'm7', 'M7']);
    const target = up(root, iv); if (Math.abs(target.a) > 1) continue;
    const pool = ['m2', 'M2', 'm3', 'M3', 'P4', 'A4', 'P5', 'm6', 'M6', 'm7', 'M7'];
    return mc(`What interval is it from ${nm(root)} up to ${nm(target)}?`, cap(T.IV_LONG[k]), pool.filter((x) => Math.abs(IV[x].sm - iv.sm) <= 2).map((x) => cap(T.IV_LONG[x])),
      () => `Letters: ${letters(root, iv.st)} is ${iv.st + 1} letter names, so it is a ${ord(iv.st + 1)} of some kind. Semitones: ${iv.sm}. A ${ord(iv.st + 1)} of ${iv.sm} semitones is a ${T.IV_LONG[k]}.`);
  }
};
G.scaleDeg = (cfg) => {
  const type = pk(cfg.scales || ['major']);
  const minorish = ['minor', 'minPent', 'dorian', 'phrygian', 'harmMinor', 'melMinor'].includes(type);
  const key = N(pick(minorish ? T.MINOR_KEYS : T.MAJOR_KEYS));
  const sc = T.spellScale(key, type); const toks = T.degTokens(type);
  const i = 1 + R(sc.length - 1);
  const label = toks[i].replace('b', '♭').replace('#', '♯');
  const plain = type === 'major' || type === 'minor';
  const correct = nm(sc[i]);
  const wrong = [nm({ l: sc[i].l, a: sc[i].a + 1 }), nm({ l: sc[i].l, a: sc[i].a - 1 }), ...sc.filter((_, j) => j !== i).map(nm)].filter((x) => !/♯♯|♭♭/.test(x));
  return mc(plain ? `What is the ${ord(i + 1)} degree of ${nm(key)} ${T.SCALES[type].n.toLowerCase()}?` : `In ${nm(key)} ${T.SCALES[type].n.toLowerCase()} (${toks.join(' ').replace(/b/g, '♭').replace(/#/g, '♯')}), which note is the ${label}?`, correct, wrong,
    () => `${nm(key)} ${T.SCALES[type].n.toLowerCase()} is ${notes(sc)}.` + (T.SCALES[type].steps ? ` Build it with the step pattern ${T.SCALES[type].steps}, using each letter once.` : ` Formula: ${toks.join(' ').replace(/b/g, '♭').replace(/#/g, '♯')} measured against the major scale of ${nm(key)}.`));
};
G.keysig = () => {
  const i = R(12); const key = N(T.MAJOR_KEYS[i]); const sig = T.keySig(key); const v = R(4);
  const txt = (n: number) => T.sigText(n);
  const orderNote = sig > 0 ? `Sharps arrive in the order ${T.ORDER_SHARPS.slice(0, Math.max(sig, 1)).join(', ')}.` : sig < 0 ? `Flats arrive in the order ${T.ORDER_FLATS.slice(0, -sig).join(', ')}.` : 'C major is the starting point with none.';
  if (v === 0) return mc(`How many sharps or flats are in the key of ${nm(key)} major?`, cap(txt(sig)), [sig + 1, sig - 1, -sig, sig + 2, sig - 2].filter((x) => Math.abs(x) <= 7).map((x) => cap(txt(x))),
    () => `${nm(key)} major is ${notes(T.spellScale(key, 'major'))}: ${txt(sig)}. ${orderNote} Each step clockwise on the circle of fifths adds one sharp; each step the other way adds one flat.`);
  if (v === 1 && sig !== 0) return mc(`Which major key has ${txt(sig)}?`, nm(key), T.MAJOR_KEYS,
    () => `${orderNote} For sharp keys the tonic is a half step above the last sharp. For flat keys the tonic is the second-to-last flat (F has one flat). That gives ${nm(key)}.`);
  if (v === 2) { const rel = T.down(key, IV.m3); return mc(`What is the relative minor of ${nm(key)} major?`, nm(rel) + ' minor', T.spellScale(key, 'major').slice(1).map((n) => nm(n) + ' minor'),
    () => `The relative minor starts on the 6th degree of the major scale, a minor 3rd below the tonic. In ${nm(key)} major the 6th degree is ${nm(rel)}.`); }
  const next = N(T.MAJOR_KEYS[(i + 1) % 12]);
  return mc(`On the circle of fifths, which key is one step clockwise (up a 5th) from ${nm(key)}?`, nm(next), T.MAJOR_KEYS,
    () => `A perfect 5th above ${nm(key)} is ${nm(up(key, IV.P5))}${nm(up(key, IV.P5)) !== nm(next) ? ' (written ' + nm(next) + ')' : ''}. It has one more sharp, or one fewer flat.`);
};
const chordLabel = (root: T.Note, type: string) => `${nm(root)} ${T.CHORDS[type].n}`;
G.chordSpell = (cfg) => {
  for (;;) {
    const root = N(pick(ROOTS)); const type = pk(cfg.types || ['maj', 'min']);
    const sp = T.spellChord(root, type); if (badSpell(sp)) continue;
    const fam = ['maj', 'min', 'dim', 'aug', 'sus2', 'sus4', 'add9', 'maj7', 'dom7', 'min7', 'm7b5'].filter((t) => T.chordTokens(t).length === sp.length || sp.length === 3);
    const wrong = fam.filter((t) => t !== type).map((t) => T.spellChord(root, t)).filter((x) => !badSpell(x)).map(notes);
    return mc(`Which notes make ${T.chordName(root, type)} (${chordLabel(root, type)})?`, notes(sp), wrong,
      (ch) => { const hit = fam.find((t) => notes(T.spellChord(root, t)) === ch); return `Formula ${T.chordTokens(type).join(' ').replace(/b/g, '♭').replace(/#/g, '♯')} against the ${nm(root)} major scale (${notes(T.spellScale(root, 'major'))}): ${notes(sp)}.` + (hit && hit !== type ? ` ${ch} is ${T.chordName(root, hit)}.` : ''); });
  }
};
G.chordId = (cfg) => {
  for (;;) {
    const root = N(pick(ROOTS)); const type = pk(cfg.types || ['maj', 'min']);
    const sp = T.spellChord(root, type); if (badSpell(sp)) continue;
    const others = ['maj', 'min', 'dim', 'aug'].filter((t) => t !== type).map((t) => T.chordName(root, t));
    const rel = T.chordName(up(root, IV.M3), 'min'); const rel2 = T.chordName(T.down(root, IV.m3), 'min');
    return mc(`Which chord contains exactly the notes ${notes(shuffle(sp))}?`, T.chordName(root, type), [...others, rel, rel2],
      () => `Stack the notes in 3rds: ${notes(sp)}. The bottom note ${nm(root)} is the root. ${nm(root)} to ${nm(sp[1])} is a ${T.IV_LONG[T.ivBetween(root, sp[1]).name]}, and ${nm(root)} to ${nm(sp[2])} is a ${T.IV_LONG[T.ivBetween(root, sp[2]).name]}: ${chordLabel(root, type)}.`);
  }
};
G.diatonic = () => {
  const key = N(pick(T.MAJOR_KEYS)); const di = T.diatonic(key); const v = R(3); const i = R(7);
  const pattern = 'The pattern in every major key is I ii iii IV V vi vii°.';
  if (v === 0) return mc(`In the key of ${nm(key)} major, which chord is built on the ${ord(i + 1)} degree?`, di[i].name, [T.chordName(di[i].root, di[i].type === 'maj' ? 'min' : 'maj'), ...di.filter((_, j) => j !== i).map((d) => d.name)],
    () => `${nm(key)} major: ${di.map((d) => d.name).join(', ')}. ${pattern} Degree ${i + 1} is ${di[i].numeral}, so ${di[i].name}.`);
  if (v === 1) return mc(`In the key of ${nm(key)} major, ${di[i].name} is which numeral?`, di[i].numeral, ['I', 'ii', 'iii', 'IV', 'V', 'vi', 'vii°'],
    () => `Count up the ${nm(key)} major scale to ${nm(di[i].root)}: it is degree ${i + 1}. ${pattern}`);
  const good = shuffle(di).slice(0, 3).map((d) => d.name);
  const j = pick([0, 1, 3, 4, 5]); const bad = T.chordName(di[j].root, di[j].type === 'maj' ? 'min' : 'maj');
  return mc(`Which of these chords does not belong to the key of ${nm(key)} major?`, bad, good,
    () => `${nm(key)} major contains ${di.map((d) => d.name).join(', ')}. The ${ord(j + 1)} degree is ${di[j].name}, so ${bad} uses a note from outside the key.`);
};
const NNS_PROGS = ['1 5 6m 4', '6m 4 1 5', '1 4 6m 5', '4 1 5 6m', '1 4 5 4', '1 6m 4 5', '2m 5 1 6m', '1 3m 4 5'];
const progIn = (key: T.Note, p: string) => p.split(' ').map((t) => { const c = T.nnsToChord(key, t)!; return T.chordName(c.root, c.type, c.bass); }).join(' – ');
G.nns = (cfg) => {
  const key = N(pick(T.MAJOR_KEYS));
  if (cfg.prog) {
    const p = pick(NNS_PROGS);
    return mc(`Play ${p.split(' ').join(' – ')} in the key of ${nm(key)}. Which chords are they?`, progIn(key, p), [...NNS_PROGS.filter((x) => x !== p).map((x) => progIn(key, x)), progIn(up(key, IV.P4), p)],
      () => `${nm(key)} major scale: ${notes(T.spellScale(key, 'major'))}. Number each note 1 to 7, add "m" where the number says so: ${progIn(key, p)}.`);
  }
  const di = T.diatonic(key); const i = R(6); const v = R(3);
  const num = ['1', '2m', '3m', '4', '5', '6m'][i];
  if (v === 0) return mc(`In the key of ${nm(key)}, what chord is ${num}?`, di[i].name, [...di.slice(0, 6).map((d) => d.name), T.chordName(di[i].root, di[i].type === 'maj' ? 'min' : 'maj')],
    () => `Count up the ${nm(key)} major scale (${notes(T.spellScale(key, 'major'))}) to note ${i + 1}: ${nm(di[i].root)}. The chord there is ${di[i].type === 'min' ? 'minor' : 'major'}: ${di[i].name}.`);
  if (v === 1) return mc(`In the key of ${nm(key)}, ${di[i].name} is which number?`, num, ['1', '2m', '3m', '4', '5', '6m'],
    () => `${nm(di[i].root)} is note ${i + 1} of the ${nm(key)} major scale, and the chord is ${di[i].type === 'min' ? 'minor' : 'major'}: ${num}.`);
  const b = pick([[0, 2], [4, 6], [3, 5], [0, 4]]); const tok = `${b[0] + 1}/${b[1] + 1}`; const sc = T.spellScale(key, 'major');
  const corr = `${nm(sc[b[0]])}/${nm(sc[b[1]])}`;
  return mc(`In the key of ${nm(key)}, what is ${tok}?`, corr, [`${nm(sc[b[1]])}/${nm(sc[b[0]])}`, `${nm(sc[b[0]])}/${nm(sc[(b[1] + 1) % 7])}`, `${nm(sc[(b[0] + 3) % 7])}/${nm(sc[b[1]])}`, `${nm(sc[b[0]])}m/${nm(sc[b[1]])}`],
    () => `The first number is the chord, the number after the slash is the bass note. ${b[0] + 1} is ${nm(sc[b[0]])}; scale note ${b[1] + 1} is ${nm(sc[b[1]])}. So ${corr}.`);
};
G.transpose = (cfg) => {
  const from = N(pick(['G', 'C', 'D', 'A', 'E'])); let to = N(pk(cfg.hard ? ['B♭', 'E♭', 'A♭', 'F', 'D♭', 'B'] : T.MAJOR_KEYS));
  if (pc(to) === pc(from)) to = up(from, IV.P4);
  const p = pick(NNS_PROGS); const src = progIn(from, p); const iv = T.ivBetween(from, to);
  if (R(2)) return mc(`A song goes ${src} in the key of ${nm(from)}. What is it in the key of ${nm(to)}?`, progIn(to, p), [progIn(up(to, IV.P4), p), progIn(up(to, IV.P5), p), progIn(up(to, IV.M2), p), ...NNS_PROGS.filter((x) => x !== p).slice(0, 2).map((x) => progIn(to, x))],
    () => `Turn the chords into numbers in ${nm(from)}: ${p.split(' ').join(' – ')}. Read the same numbers in ${nm(to)} (${notes(T.spellScale(to, 'major'))}): ${progIn(to, p)}. Every chord moved up a ${T.IV_LONG[iv.name] || iv.name}.`);
  const toks = p.split(' '); const j = R(toks.length); const a = T.nnsToChord(from, toks[j])!, b = T.nnsToChord(to, toks[j])!;
  const di = T.diatonic(to);
  return mc(`Transposing from ${nm(from)} to ${nm(to)}: what does ${T.chordName(a.root, a.type)} become?`, T.chordName(b.root, b.type), di.slice(0, 6).map((d) => d.name),
    () => `${T.chordName(a.root, a.type)} is the ${toks[j]} chord in ${nm(from)}. The ${toks[j]} chord in ${nm(to)} is ${T.chordName(b.root, b.type)}.`);
};
G.capo = () => {
  const shape = N(pick(['G', 'C', 'D', 'A', 'E'])); const fret = 1 + R(5); const sounding = N(T.keyByPc(pc(shape) + fret));
  if (R(2)) return mc(`You play chord shapes from the key of ${nm(shape)} with a capo on fret ${fret}. Which key sounds?`, nm(sounding), [-1, 1, 2, -2, 5].map((d) => T.keyByPc(pc(sounding) + d)),
    () => `Each capo fret raises everything one semitone. ${nm(shape)} plus ${fret} semitone${fret > 1 ? 's' : ''} is ${nm(sounding)}.`);
  return mc(`The song is in ${nm(sounding)}. You want to use ${nm(shape)} shapes. Where does the capo go?`, 'Fret ' + fret, [1, 2, 3, 4, 5, 7].map((x) => 'Fret ' + x),
    () => `Count semitones from ${nm(shape)} up to ${nm(sounding)}: ${fret}. That is the capo fret.`);
};
G.delay = () => {
  const bpm = 60 + 2 * R(41); const q = 60000 / bpm;
  const subs: [string, number][] = [['quarter-note', 1], ['dotted-eighth', 0.75], ['eighth-note', 0.5]];
  const [name, f] = pick(subs); const ms = (x: number) => Math.round(q * x) + ' ms';
  return mc(`The song is at ${bpm} BPM. How long is a ${name} delay?`, ms(f), [1, 0.75, 0.5, 1.5, 0.667, 0.25].map(ms),
    () => `One beat is 60000 ÷ ${bpm} = ${Math.round(q)} ms. A ${name} is ${f === 1 ? 'one beat' : f === 0.75 ? 'three quarters of a beat' : 'half a beat'}: ${ms(f)}.`);
};
G.modes = () => {
  const v = R(4);
  const ch: [string, string, string][] = [['lydian', 'major', 'a raised 4th (♯4)'], ['mixolydian', 'major', 'a lowered 7th (♭7)'], ['dorian', 'natural minor', 'a raised 6th (natural 6)'], ['phrygian', 'natural minor', 'a lowered 2nd (♭2)']];
  if (v === 0) { const c = pick(ch); return mc(`Which mode is ${c[1]} with ${c[2]}?`, T.SCALES[c[0]].n, ['Lydian', 'Mixolydian', 'Dorian', 'Phrygian', 'Locrian'],
    () => `Compare each mode with major or minor from the same root. ${T.SCALES[c[0]].n}: ${T.SCALES[c[0]].f.replace(/b/g, '♭').replace(/#/g, '♯')}.`); }
  const parent = N(pick(['C', 'G', 'D', 'A', 'F', 'B♭', 'E♭'])); const i = 1 + R(6); const sc = T.spellScale(parent, 'major'); const mode = T.MODES[i];
  if (v === 1) return mc(`${nm(sc[i])} ${T.SCALES[mode].n} uses the same notes as which major scale?`, nm(parent) + ' major', T.MAJOR_KEYS.map((k) => k + ' major'),
    () => `${T.SCALES[mode].n} starts on the ${ord(i + 1)} degree of a major scale. ${nm(sc[i])} is the ${ord(i + 1)} degree of ${nm(parent)} major.`);
  if (v === 2) return mc(`Which mode starts on the ${ord(i + 1)} degree of the major scale?`, T.SCALES[mode].n.replace('Natural minor', 'Aeolian (natural minor)'), ['Dorian', 'Phrygian', 'Lydian', 'Mixolydian', 'Aeolian (natural minor)', 'Locrian'],
    () => 'In order from each degree: Ionian (major), Dorian, Phrygian, Lydian, Mixolydian, Aeolian (natural minor), Locrian.');
  const root = N(pick(['G', 'D', 'A', 'C', 'E'])); const mx = T.spellScale(root, 'mixolydian'); const mj = T.spellScale(root, 'major');
  return mc(`Which note separates ${nm(root)} Mixolydian from ${nm(root)} major?`, nm(mx[6]), [nm(mj[6]), nm(mj[3]), nm(mj[2]), nm(mx[5])],
    () => `Mixolydian lowers the 7th. ${nm(root)} major has ${nm(mj[6])}; ${nm(root)} Mixolydian has ${nm(mx[6])}. It is the scale of the ♭VII chord sound.`);
};
G.secdom = () => {
  const key = N(pick(['C', 'G', 'D', 'A', 'E', 'F', 'B♭'])); const di = T.diatonic(key); const i = pick([1, 2, 3, 4, 5]);
  const v5 = up(di[i].root, IV.P5); const corr = T.chordName(v5, 'maj');
  if (R(2)) return mc(`In the key of ${nm(key)}, what is V/${di[i].numeral} (the dominant of ${di[i].name})?`, corr, [T.chordName(v5, 'min'), ...di.map((d) => d.name), T.chordName(up(di[i].root, IV.P4), 'maj')],
    () => `Treat ${di[i].name} as a temporary home. Its V chord is a perfect 5th above ${nm(di[i].root)}: ${nm(v5)}, and a dominant is always major (often with a 7th). So ${corr}${corr !== T.chordName(v5, 'dom7') ? ' or ' + T.chordName(v5, 'dom7') : ''}.`);
  return mc(`In the key of ${nm(key)}, the chord ${T.chordName(v5, 'dom7')} resolves to ${di[i].name}. What is it doing?`, `V7/${di[i].numeral}`, [1, 2, 3, 4, 5].filter((j) => j !== i).map((j) => `V7/${di[j].numeral}`).concat(['♭VII7']),
    () => `${nm(v5)} is a 5th above ${nm(di[i].root)}, so ${T.chordName(v5, 'dom7')} is the dominant of ${di[i].name}, which is ${di[i].numeral} in ${nm(key)}.`);
};
G.borrowed = () => {
  const key = N(pick(['C', 'G', 'D', 'A', 'E', 'F'])); const which = pick(['♭VII', '♭VI', '♭III', 'iv']);
  const c = T.numeralToChord(key, which)!; const corr = T.chordName(c.root, c.type); const par = T.spellScale(key, 'minor');
  const di = T.diatonic(key);
  return mc(`In the key of ${nm(key)} major, what is the borrowed ${which} chord?`, corr, [...di.map((d) => d.name), T.chordName(c.root, c.type === 'maj' ? 'min' : 'maj'), T.chordName(up(c.root, IV.m2), c.type)],
    () => `Borrowed chords come from the parallel minor, ${nm(key)} minor: ${notes(par)}. ${which} is built on ${nm(c.root)} and is ${c.type === 'min' ? 'minor' : 'major'}: ${corr}.`);
};
G.minors = () => {
  const key = N(pick(['A', 'E', 'B', 'D', 'G', 'C', 'F♯'])); const hm = T.spellScale(key, 'harmMinor'); const nat = T.spellScale(key, 'minor'); const v = R(3);
  if (v === 0) return mc(`What is the raised 7th in ${nm(key)} harmonic minor?`, nm(hm[6]), [nm(nat[6]), nm(nat[5]), nm(hm[4]), nm(up(key, IV.m2))],
    () => `${nm(key)} natural minor: ${notes(nat)}. Harmonic minor raises the 7th by a half step: ${nm(nat[6])} becomes ${nm(hm[6])}, one fret below the tonic.`);
  if (v === 1) return mc(`Using harmonic minor, what is the V chord in ${nm(key)} minor?`, T.chordName(hm[4], 'maj'), [T.chordName(hm[4], 'min'), T.chordName(hm[3], 'min'), T.chordName(nat[6], 'maj'), T.chordName(nat[2], 'maj')],
    () => `The V chord is built on ${nm(hm[4])}. With the raised 7th (${nm(hm[6])}) as its 3rd, it becomes major: ${T.chordName(hm[4], 'maj')}. That major V pulls strongly back to ${nm(key)}m.`);
  return mc('Which degrees does melodic minor raise compared with natural minor?', '6th and 7th', ['7th only', '3rd and 7th', '6th only', '2nd and 6th'],
    () => `Natural minor is 1 2 ♭3 4 5 ♭6 ♭7. Melodic minor is 1 2 ♭3 4 5 6 7. In ${nm(key)}: ${notes(T.spellScale(key, 'melMinor'))}.`);
};
const RC: string[][] = [
  ['How many eighth notes fill one bar of 4/4?', '8', '4', '6', '16', 'Four beats, each split in two: 1 & 2 & 3 & 4 &.'],
  ['How many sixteenth notes fit in one beat of 4/4?', '4', '2', '8', '16', 'Each beat divides into four: 1 e & a.'],
  ['In 6/8, how many main pulses do you feel per bar?', '2', '6', '3', '4', 'Six eighth notes grouped in two sets of three: ONE two three FOUR five six.'],
  ['A dotted quarter note lasts as long as how many eighth notes?', '3', '2', '4', '6', 'A dot adds half the value. A quarter is two eighths, plus one more.'],
  ['In 3/4, how many quarter-note beats are in a bar?', '3', '4', '6', '2', 'The top number counts the beats; the bottom number says each beat is a quarter note.'],
  ['When counting sixteenths "1 e & a", which syllable is the off-beat eighth note?', '&', 'e', 'a', '1', 'The "&" sits exactly halfway between beats.'],
  ['A half note in 4/4 lasts how many beats?', '2', '1', '4', '3', 'A whole note fills the bar (4 beats); a half note is half of that.'],
  ['At 60 BPM, how long is one beat?', '1 second', 'Half a second', '2 seconds', 'A quarter of a second', '60 beats per minute is one beat per second.'],
];
const fromBank = (rows: string[][]) => { const r = pick(rows); return mc(r[0], r[1], r.slice(2, 5), () => r[5]); };
G.rhythmCount = () => fromBank(RC);
G.bank = (cfg) => fromBank(BANKS[cfg.id] || BANKS.tone);
G.subs = () => {
  const key = N(pick(['C', 'G', 'D', 'A', 'F'])); const di = T.diatonic(key); const v = R(3);
  if (v === 0) return mc(`In the key of ${nm(key)}, which chord is the relative minor of ${di[0].name} and can stand in for it?`, di[5].name, [di[1].name, di[3].name, di[4].name, di[6].name],
    () => `${di[0].name} is ${notes(T.spellChord(di[0].root, 'maj'))}. ${di[5].name} is ${notes(T.spellChord(di[5].root, 'min'))}. They share two notes, so vi can replace I for a softer colour.`);
  if (v === 1) return mc(`In the key of ${nm(key)}, which chord is the ii chord, the usual substitute for IV (${di[3].name})?`, di[1].name, [di[2].name, di[4].name, di[6].name, T.chordName(di[1].root, 'maj')],
    () => `ii is built on the 2nd degree: ${di[1].name} (${notes(T.spellChord(di[1].root, 'min'))}). It shares two notes with ${di[3].name} (${notes(T.spellChord(di[3].root, 'maj'))}).`);
  const root = N(pick(ROOTS.slice(0, 9))); const ninth = up(root, IV.M2);
  return mc(`Which note is the 9th of ${nm(root)}?`, nm(ninth), [nm(up(root, IV.M3)), nm(up(root, IV.P4)), nm(up(root, IV.m2)), nm(up(root, IV.M6))],
    () => `The 9th is the 2nd an octave higher: a whole step above the root. From ${nm(root)} that is ${nm(ninth)}.`);
};
G.modulation = (cfg) => {
  const key = N(pick(['C', 'G', 'D', 'A', 'E', 'F'])); const v = R(cfg.adv ? 3 : 2);
  if (v === 0) { const iv = pick(['M2', 'm2', 'P4']); const to = N(T.keyByPc(pc(key) + IV[iv].sm));
    return mc(`A song in ${nm(key)} lifts up a ${T.IV_LONG[iv]}. What is the new key?`, nm(to), T.MAJOR_KEYS, () => `A ${T.IV_LONG[iv]} is ${IV[iv].sm} semitone${IV[iv].sm > 1 ? 's' : ''}. ${nm(key)} plus ${IV[iv].sm} is ${nm(to)}.`); }
  if (v === 1) { const to = N(pick(T.MAJOR_KEYS.filter((k) => pc(N(k)) !== pc(key)))); const v5 = up(to, IV.P5);
    return mc(`You are in ${nm(key)} and want to arrive in ${nm(to)}. Which chord is the V of the new key?`, T.chordName(v5, 'maj'), [T.chordName(up(to, IV.P4), 'maj'), T.chordName(up(key, IV.P5), 'maj'), T.chordName(to, 'maj'), T.chordName(up(to, IV.M2), 'maj'), T.chordName(up(to, IV.M3), 'maj')],
      () => `The V chord sits a perfect 5th above the new tonic. A 5th above ${nm(to)} is ${nm(v5)}. Play ${T.chordName(v5, 'maj')} (or ${T.chordName(v5, 'dom7')}) and ${nm(to)} sounds like home.`); }
  const to = up(key, IV.P5); const a = T.diatonic(key).slice(0, 6), b = T.diatonic(N(T.keyByPc(pc(to)))).slice(0, 6);
  const common = a.filter((x) => b.some((y) => y.name === x.name)); const only = [...a, ...b].filter((x) => !(a.some((y) => y.name === x.name) && b.some((y) => y.name === x.name)));
  const c = pick(common);
  return mc(`Which chord belongs to both ${nm(key)} major and ${nm(to)} major, so it can act as a pivot?`, c.name, only.map((x) => x.name),
    () => `${nm(key)}: ${a.map((x) => x.name).join(', ')}. ${nm(to)}: ${b.map((x) => x.name).join(', ')}. Shared chords: ${common.map((x) => x.name).join(', ')}.`);
};

// ---------------- fretboard
const open = (s: number) => T.pcName(TUNE[s]);
const strName = (s: number) => `${T.STRING_NAMES[s]} string (${open(s)})`;
G.fbName = (cfg) => {
  const s = pk(cfg.strings || [0, 1, 2, 3, 4, 5]) as number; const f = R((cfg.max || 12) + 1); const p = mod(TUNE[s] + f, 12);
  return { kind: 'mc', grid: true, prompt: 'Name this note', opts: T.BOTH, ans: p, pos: [s, f], fb: { marks: [{ s, f, t: '?', k: 'q' }] }, reveal: [{ s, f, t: T.pcName(p), k: 'root' }],
    explain: () => `The ${strName(s)} at fret ${f}: ${f === 0 ? 'the open string itself' : `${f} semitone${f > 1 ? 's' : ''} above ${open(s)}`}, which is ${T.BOTH[p]}. Landmarks on this string: fret 5 is ${T.pcName(TUNE[s] + 5)}, fret 7 is ${T.pcName(TUNE[s] + 7)}, fret 12 is ${open(s)} again.` };
};
G.fbFind = (cfg) => {
  const s = pk(cfg.strings || [0, 1, 2, 3, 4, 5]) as number; const p = R(12); const name = R(2) ? T.SHARP[p] : T.FLAT[p];
  const f0 = mod(p - TUNE[s], 12);
  return { kind: 'tap', prompt: `Find ${name} on the ${strName(s)}`, fb: { marks: [] }, check: (s2, f2) => s2 === s && mod(TUNE[s] + f2, 12) === p, pos: [s, f0],
    reveal: [f0, f0 + 12].filter((f) => f <= 22).map((f) => ({ s, f, t: name, k: 'root' })),
    explain: () => `${name} is at fret ${f0}${f0 + 12 <= 22 ? ' and fret ' + (f0 + 12) : ''} on the ${strName(s)}. Count from the open ${open(s)}, or from the nearest landmark you know.` };
};
G.fbFindAll = () => {
  const p = R(12); const name = pick([T.SHARP[p], T.FLAT[p]]); const targets: string[] = [];
  for (let s = 0; s < 6; s++) for (let f = 0; f <= 12; f++) if (mod(TUNE[s] + f, 12) === p) targets.push(s + '-' + f);
  return { kind: 'multi', prompt: `Tap every ${name} from the open strings to fret 12`, sub: `There are ${targets.length}.`, fb: { marks: [], lo: 0, hi: 12 }, targets,
    reveal: targets.map((k) => { const [s, f] = k.split('-').map(Number); return { s, f, t: name, k: 'root' }; }),
    explain: () => 'Use the octave shapes: from strings 6 and 5, go two strings up and two frets up. From strings 4 and 3, two strings up and three frets up. Strings 6 and 1 match fret for fret.' };
};
G.fbInterval = () => {
  for (;;) {
    const s = R(5), f = 1 + R(9); const sm = 1 + R(12); const cands: [number, number][] = [];
    for (let s2 = s; s2 <= Math.min(5, s + 2); s2++) { const f2 = TUNE[s] + f + sm - TUNE[s2]; if (f2 >= 0 && f2 <= 15 && Math.abs(f2 - f) <= 4 && !(s2 === s && f2 === f)) cands.push([s2, f2]); }
    if (!cands.length) continue;
    const [s2, f2] = pick(cands); const names = T.IV_BY_SM.slice(1);
    return { kind: 'mc', grid: true, prompt: 'What interval is it from R up to the marked note?', opts: names.map((n) => cap(T.IV_LONG[n])), ans: sm - 1, pos: [s2, f2],
      fb: { marks: [{ s, f, t: 'R', k: 'root' }, { s: s2, f: f2, t: '?', k: 'q' }] }, reveal: [{ s, f, t: T.pcName(TUNE[s] + f), k: 'root' }, { s: s2, f: f2, t: T.pcName(TUNE[s2] + f2), k: 'tone' }],
      explain: () => `${T.pcName(TUNE[s] + f)} up to ${T.pcName(TUNE[s2] + f2)} is ${sm} semitone${sm > 1 ? 's' : ''}: a ${T.IV_LONG[names[sm - 1]]}. Shape rule: the same fret on the next string is a 4th (a major 3rd between strings 3 and 2). Each fret adds a semitone.` };
  }
};
function regionTargets(pcs: number[], strings: number[], lo: number, hi: number) { const t: string[] = []; for (const s of strings) for (let f = lo; f <= hi; f++) if (pcs.includes(mod(TUNE[s] + f, 12))) t.push(s + '-' + f); return t; }
const revealOf = (targets: string[], ctx: T.Note[], rootPc: number): Mark[] => targets.map((k) => { const [s, f] = k.split('-').map(Number); const p = mod(TUNE[s] + f, 12); return { s, f, t: T.spellPc(p, ctx), k: p === rootPc ? 'root' : 'tone' }; });
G.fbChordTones = (cfg) => {
  const root = N(pick(ROOTS)); const type = pk(cfg.types || ['maj', 'min']); const sp = T.spellChord(root, type); const pcs = sp.map(pc);
  let strings = cfg.strings || [0, 1, 2, 3, 4, 5]; let lo: number, hi: number, shape = '';
  if (cfg.caged) { const w = pick(T.cagedWindows(pc(root))); lo = Math.max(0, w.lo); hi = w.hi; shape = ` (${w.n} area)`; strings = [0, 1, 2, 3, 4, 5]; }
  else { lo = cfg.hi ? 5 + R(6) : R(8); hi = lo + 4; }
  const targets = regionTargets(pcs, strings, lo, hi);
  const sn = strings.length < 6 ? ` on strings ${6 - strings[strings.length - 1]}–${6 - strings[0]}` : '';
  return { kind: 'multi', prompt: `Tap every note of ${T.chordName(root, type)}${sn} between frets ${lo} and ${hi}${shape}`, sub: `${targets.length} notes.`, fb: { marks: [], lo, hi }, targets, reveal: revealOf(targets, sp, pc(root)),
    explain: () => `${T.chordName(root, type)} is ${notes(sp)} (${T.chordTokens(type).join(' ').replace(/b/g, '♭').replace(/#/g, '♯')}). Find the roots first, then the 3rd and 5th around each one.` };
};
G.fbScale1 = (cfg) => {
  const type = pk(cfg.scales || ['major']); const s = R(6); const r = R(6); const root = N(T.pcName(TUNE[s] + r, [1, 3, 8, 10].includes(mod(TUNE[s] + r, 12))));
  const sp = T.spellScale(root, type); const pcs = sp.map(pc); const targets = regionTargets(pcs, [s], r, r + 12);
  return { kind: 'multi', prompt: `Build ${nm(root)} ${T.SCALES[type].n.toLowerCase()} along the ${strName(s)}, from fret ${r} to fret ${r + 12}`, sub: `${targets.length} notes including both roots.`, fb: { marks: [{ s, f: r, t: nm(root), k: 'root' }], lo: r, hi: r + 12 }, targets, reveal: revealOf(targets, sp, pc(root)),
    explain: () => `${nm(root)} ${T.SCALES[type].n.toLowerCase()}: ${notes(sp)}.` + (T.SCALES[type].steps ? ` Along one string the step pattern ${T.SCALES[type].steps} becomes frets: whole = 2, half = 1.` : '') };
};
G.fbBox = (cfg) => {
  const type = cfg.scale || 'minPent'; const root = N(pk(type === 'majPent' ? T.MAJOR_KEYS : T.MINOR_KEYS)); const sp = T.spellScale(root, type); const pcs = sp.map(pc);
  const minorRootPc = type === 'majPent' ? mod(pc(root) - 3, 12) : pc(root); let lo = mod(minorRootPc - TUNE[0], 12); if (lo === 0 && R(2)) lo = 12;
  const hi = lo + 3; const targets = regionTargets(pcs, [0, 1, 2, 3, 4, 5], lo, hi);
  return { kind: 'multi', prompt: `Tap every note of ${nm(root)} ${T.SCALES[type].n.toLowerCase()} between frets ${lo} and ${hi}`, sub: `${targets.length} notes, two per string.`, fb: { marks: [], lo, hi }, targets, reveal: revealOf(targets, sp, pc(root)),
    explain: () => `${nm(root)} ${T.SCALES[type].n.toLowerCase()}: ${notes(sp)} (${T.SCALES[type].f.replace(/b/g, '♭')}). This box has the ${type === 'majPent' ? 'relative minor root' : 'root'} under your first finger on the 6th string.` };
};
G.fbInversion = () => {
  const root = N(pick(ROOTS)); const type = pick(['maj', 'min']); const vs = T.triadVoicings(TUNE, pc(root), type, 12);
  const v = pick(vs); const sp = T.spellChord(root, type); const names = ['Root position', '1st inversion', '2nd inversion'];
  const marks: Mark[] = v.strings.map((s, i) => ({ s, f: v.frets[i], k: 'tone' }));
  const low = sp[v.inv];
  return { kind: 'mc', prompt: `This is ${T.chordName(root, type)}. Which inversion is it?`, opts: names, ans: v.inv, fb: { marks }, reveal: v.strings.map((s, i) => ({ s, f: v.frets[i], t: nm(sp[(i + v.inv) % 3]), k: (i + v.inv) % 3 === 0 ? 'root' : 'tone' })),
    explain: () => `${T.chordName(root, type)} is ${notes(sp)}. The lowest note here is ${nm(low)}, the ${['root', '3rd', '5th'][v.inv]}, so it is ${names[v.inv].toLowerCase()}. The lowest note names the inversion.` };
};
G.fbTarget = (cfg) => {
  const key = N(pick(['G', 'C', 'D', 'A', 'E', 'F'])); const di = T.diatonic(key); const [ia, ib] = pick([[0, 3], [0, 4], [3, 4], [4, 5], [5, 3], [3, 0], [4, 0], [0, 5], [1, 4]]);
  const a = di[ia], b = di[ib]; const sa = T.spellChord(a.root, a.type), sb = T.spellChord(b.root, b.type); const pb = sb.map(pc);
  for (;;) {
    const s = 2 + R(4), f = 3 + R(9); const p = mod(TUNE[s] + f, 12); const idx = sa.map(pc).indexOf(p); if (idx < 0) continue;
    const ok = (s2: number, f2: number) => pb.includes(mod(TUNE[s2] + f2, 12)) && Math.abs(f2 - f) <= 2 && (cfg.tight ? s2 === s : Math.abs(s2 - s) <= 1);
    const reveal: Mark[] = []; for (let s2 = 0; s2 < 6; s2++) for (let f2 = Math.max(0, f - 2); f2 <= f + 2; f2++) if (ok(s2, f2)) reveal.push({ s: s2, f: f2, t: T.spellPc(mod(TUNE[s2] + f2, 12), sb), k: 'target' });
    return { kind: 'tap', prompt: `You are on ${nm(sa[idx])}, the ${['root', '3rd', '5th'][idx]} of ${a.name}. The chord changes to ${b.name}. Tap the nearest ${b.name} chord tone${cfg.tight ? ' on the same string' : ''}.`, sub: cfg.tight ? 'Within two frets, same string.' : 'Within two frets, same or neighbouring string.',
      fb: { marks: [{ s, f, t: nm(sa[idx]), k: 'root' }], lo: Math.max(0, f - 4), hi: f + 4 }, check: ok, reveal: [{ s, f, t: nm(sa[idx]), k: 'root' }, ...reveal], pos: [s, f],
      explain: () => `${b.name} is ${notes(sb)}. From ${nm(sa[idx])} the closest of those is never more than two frets away${pb.includes(p) ? ', and here your note already belongs to both chords, so staying put is the smoothest choice' : ''}. Small moves at the chord change are what make a line follow the harmony.` };
  }
};

// ---------------- ear
export const earCfg = { inst: 'guitar' as A.Inst, speed: 1, sargam: false };
const sp = () => earCfg.speed || 1;
const tonicFor = (cfg: any, lo: number, span: number) => (cfg && cfg.key && cfg.key !== 'random' ? lo + mod(pc(N(cfg.key)) - lo, 12) : lo + R(span));
const chordMidis = (root: number, type: string, inv = 0) => { const m = T.chordTokens(type).map((t) => root + T.deg(t).sm); for (let i = 0; i < inv; i++) m.push(m.shift()! + 12); return m; };
function cadence(tonic: number, at: number): number { const d = 0.55 / sp(); [[0, 'maj'], [5, 'maj'], [7, 'maj'], [0, 'maj']].forEach(([o, t]: any, i) => A.chord(chordMidis(tonic + o - (o > 4 ? 12 : 0), t, o > 4 ? 1 : 0), at + i * d, d * (i === 3 ? 1.6 : 0.95), { inst: 'piano', vel: 0.55 })); return d * 4.9; }
const SARGAM = ['Sa', 'Ri', 'Ga', 'Ma', 'Pa', 'Dha', 'Ni'];
const IV_TIP: Record<string, string> = { m2: 'the closest possible step, tense', M2: 'scale steps 1 to 2', m3: 'root to 3rd of a minor chord', M3: 'root to 3rd of a major chord', P4: 'scale steps 1 to 4, open and upward-leaning', TT: 'exactly half an octave, restless', P5: 'root to 5th of any major or minor chord, hollow and strong', m6: 'a 5th plus a half step, bittersweet', M6: 'scale steps 1 to 6, warm', m7: 'one whole step short of an octave', M7: 'one half step short of an octave, sharp-edged', P8: 'the same note, higher' };
G.earHL = (cfg) => {
  const lvl = cfg.lvl || 1; const a = 52 + R(20); const gap = lvl === 1 ? 3 + R(9) : lvl === 2 ? 1 + R(4) : 1 + R(2); const same = lvl >= 2 && R(6) === 0;
  const dirUp = R(2) === 0; const b = same ? a : a + (dirUp ? gap : -gap); const opts = lvl >= 2 ? ['Higher', 'Lower', 'Same'] : ['Higher', 'Lower'];
  return { kind: 'mc', ear: true, prompt: 'Is the second note higher or lower than the first?', opts, ans: same ? 2 : dirUp ? 0 : 1, tag: same ? 'same' : dirUp ? 'up' : 'down', tagOf: (i) => ['up', 'down', 'same'][i],
    play: () => { const t = A.now(), d = 0.8 / sp(); A.note(a, t, d, { inst: earCfg.inst }); A.note(b, t + d * 1.1, d, { inst: earCfg.inst }); return d * 2.2; },
    explain: () => same ? 'Both notes were the same pitch.' : `The second note was ${gap} semitone${gap > 1 ? 's' : ''} ${dirUp ? 'higher' : 'lower'} (${T.midiName(a)} then ${T.midiName(b)}). Hum the first note and feel whether your voice has to rise or fall to reach the second.` };
};
G.earPitch = () => {
  const m = 52 + R(22); const pos: Mark[] = []; for (let s = 0; s < 6; s++) { const f = m - TUNE[s]; if (f >= 0 && f <= 15) pos.push({ s, f, t: T.pcName(m), k: 'root' }); }
  return { kind: 'self', ear: true, prompt: 'Sing this note, then find it on your guitar. Reveal to check.', tag: 'pitch', fb: { marks: [] }, reveal: pos,
    play: () => { A.note(m, A.now(), 1.6 / sp(), { inst: earCfg.inst }); return 1.7; }, explain: () => `The note was ${T.midiName(m)}. Every place it lives below fret 15 is shown.` };
};
G.earInterval = (cfg) => {
  const set: string[] = cfg.set || ['M2', 'M3', 'P4', 'P5', 'P8']; const k = pick(set); const sm = T.EAR_SM[k]; const root = 48 + R(20);
  const dir = cfg.dir === 'mix' ? pick(['asc', 'desc', 'harm']) : cfg.dir || 'asc';
  const playIv = (semi: number) => { const t = A.now(), d = 0.75 / sp(); const lo = root, hi = root + semi; if (dir === 'harm') { A.note(lo, t, d * 2, { inst: earCfg.inst }); A.note(hi, t, d * 2, { inst: earCfg.inst }); } else { A.note(dir === 'asc' ? lo : hi, t, d, { inst: earCfg.inst }); A.note(dir === 'asc' ? hi : lo, t + d * 1.05, d * 1.3, { inst: earCfg.inst }); } return d * 2.4; };
  return { kind: 'mc', ear: true, grid: set.length > 6, prompt: `Name the interval (${dir === 'asc' ? 'ascending' : dir === 'desc' ? 'descending' : 'played together'})`, opts: set.map((s) => cap(T.IV_LONG[s])), ans: set.indexOf(k), tag: k, tagOf: (i) => set[i],
    play: () => playIv(sm), playOpt: (i) => { playIv(T.EAR_SM[set[i]]); },
    explain: (i: number) => `That was a ${T.IV_LONG[k]}: ${sm} semitone${sm > 1 ? 's' : ''}, ${IV_TIP[k]}.` + (i !== set.indexOf(k) && i >= 0 ? ` You chose a ${T.IV_LONG[set[i]]} (${T.EAR_SM[set[i]]} semitones, ${IV_TIP[set[i]]}). Use the buttons to hear both from the same starting note, then sing each one.` : '') };
};
const TEND = ['home, completely at rest', 'leans down to 1', 'stable and sweet, part of the home chord', 'leans down to 3', 'stable and strong, part of the home chord', 'leans down to 5', 'pulls up to 1'];
G.earDegree = (cfg) => {
  const degs: number[] = cfg.degs || [1, 3, 5]; const d = pick(degs); const tonic = tonicFor(cfg, 55, 12); const m = tonic + T.MAJ[d - 1] + (R(3) === 0 ? 12 : 0) - (R(4) === 0 ? 12 : 0);
  const label = (x: number) => (earCfg.sargam || cfg.sargam ? `${SARGAM[x - 1]} (${x})` : String(x));
  return { kind: 'mc', ear: true, grid: degs.length > 4, prompt: 'After the cadence, which scale degree is the single note?', opts: degs.map(label), ans: degs.indexOf(d), tag: 'd' + d, tagOf: (i) => 'd' + degs[i],
    play: () => { const t = A.now(); const c = cadence(tonic, t); A.note(m, t + c + 0.25, 1.3 / sp(), { inst: earCfg.inst }); return c + 1.7; },
    playOpt: (i) => { A.note(tonic + T.MAJ[degs[i] - 1], A.now(), 0.9, { inst: earCfg.inst }); },
    explain: (i: number) => `It was degree ${d}: ${TEND[d - 1]}.` + (i !== degs.indexOf(d) && i >= 0 ? ` You chose ${degs[i]}: ${TEND[degs[i] - 1]}. Sing the note, then walk it down the scale to 1 and count the steps.` : ' Sing it and let it resolve to check.') };
};
G.earTonic = (cfg) => {
  const tonic = tonicFor(cfg, 55, 10); const sc = [-5, -3, -1, 0, 2, 4, 5, 7, 9, 11, 12];
  let idx = pick([5, 7, 4]); const mel = [idx];
  for (let i = 0; i < 6; i++) { idx = Math.max(1, Math.min(9, idx + pick([-2, -1, -1, 1, 1, 2]))); mel.push(idx); }
  if (sc[mel[mel.length - 1]] % 12 === 0) mel[mel.length - 1] = 4;
  const cands = shuffle([0, 7, pick([2, 5]), pick([4, 9])]); const ans = cands.indexOf(0);
  return { kind: 'mc', ear: true, prompt: 'Listen to the melody. Which of these tones is home (the tonic)?', sub: 'Tap a tone to hear it.', opts: ['Tone A', 'Tone B', 'Tone C', 'Tone D'], ans, tag: 'tonic',
    optPlay: (i) => { A.note(tonic + cands[i], A.now(), 0.9, { inst: 'sine' }); },
    play: () => { const t = A.now(), d = 0.42 / sp(); mel.forEach((x, i) => A.note(tonic + sc[x], t + i * d, d * (i === mel.length - 1 ? 2 : 1), { inst: earCfg.inst })); A.chord(chordMidis(tonic - 12, 'maj'), t, d * 3, { inst: 'pad', vel: 0.35 }); A.chord(chordMidis(tonic - 5, 'maj'), t + d * 4, d * 4, { inst: 'pad', vel: 0.35 }); return d * 8.5; },
    explain: () => `Home was ${T.pcName(tonic)}. The melody stopped away from it on purpose: the note you want to hear next, the one that would let the phrase end, is the tonic. The other tones were the ${cands.filter((c) => c).map((c) => ord(T.MAJ.indexOf(c) + 1)).join(', ')} degrees.` };
};
const QDESC: Record<string, string> = { maj: 'bright and settled', min: 'darker, the 3rd sits a half step lower', dim: 'tight and unstable, two minor 3rds stacked', aug: 'wide and unresolved, two major 3rds stacked', sus2: 'open, no 3rd, the 2nd wants to rise', sus4: 'open, no 3rd, the 4th wants to fall', maj7: 'dreamy and still', dom7: 'restless, wants to resolve', min7: 'soft and mellow', m7b5: 'dark and unresolved', dim7: 'tense and symmetrical' };
G.earQuality = (cfg) => {
  const types: string[] = cfg.types || ['maj', 'min']; const type = pick(types); const root = 48 + R(12); const inv = cfg.inv ? R(3) : 0;
  const pl = (t: string) => { A.chord(chordMidis(root, t, inv), A.now(), 1.8 / sp(), { inst: earCfg.inst, strum: 0.03 }); return 2; };
  return { kind: 'mc', ear: true, prompt: 'What kind of chord is this?', opts: types.map((t) => cap(T.CHORDS[t].n)), ans: types.indexOf(type), tag: type, tagOf: (i) => types[i], play: () => pl(type), playOpt: (i) => { pl(types[i]); },
    explain: (i: number) => `${cap(T.CHORDS[type].n)}: ${QDESC[type]}.` + (i !== types.indexOf(type) && i >= 0 ? ` You chose ${T.CHORDS[types[i]].n}: ${QDESC[types[i]]}. Hear both on the same root and sing the note that changes.` : '') };
};
G.earSeventh = (cfg) => G.earQuality({ types: cfg.types || ['maj7', 'dom7', 'min7', 'm7b5'], inv: false });
G.earBass = () => {
  const type = pick(['maj', 'min']); const root = 55 + R(8); const b = R(3); const tones = chordMidis(root, type); const bass = tones[b] - 24 + (tones[b] - 24 < 36 ? 12 : 0);
  const pl = (bi: number) => { const t = A.now(); const bb = tones[bi] - 24 + (tones[bi] - 24 < 36 ? 12 : 0); A.chord(tones, t, 2 / sp(), { inst: 'piano', vel: 0.45 }); A.note(bb, t, 2 / sp(), { inst: 'piano', vel: 0.95 }); return 2.2; };
  void bass;
  return { kind: 'mc', ear: true, prompt: 'Which chord tone is in the bass?', opts: ['Root', '3rd', '5th'], ans: b, tag: 'b' + b, tagOf: (i) => 'b' + i, play: () => pl(b), playOpt: (i) => { pl(i); },
    explain: () => `The bass played the ${['root', '3rd', '5th'][b]}. Root in the bass sounds planted. The 3rd in the bass leans forward and wants to step up. The 5th in the bass sounds suspended. Sing the lowest note alone, then compare it with the chord's root.` };
};
const PROGS1 = ['I IV V I', 'I V vi IV', 'I vi IV V', 'vi IV I V', 'I IV vi V', 'IV I V vi', 'I IV I V', 'I V IV I', 'vi V IV V'];
const PROGS2 = ['I iii IV V', 'ii V I vi', 'I ♭VII IV I', 'I V/7 vi IV', 'I ii IV V', 'vi ii V I', 'I IV ii V', 'I I/3 IV V', 'IV V iii vi'];
function playProg(key: T.Note, tonicMidi: number, prog: string, at: number, bar = 1.15): number {
  const d = bar / sp(); let prev = 60;
  prog.split(' ').forEach((num, i) => {
    const c = T.numeralToChord(key, num)!; const rootM = tonicMidi + mod(pc(c.root) - pc(key), 12);
    let best = chordMidis(rootM, c.type), bd = 99;
    for (let inv = 0; inv < 3; inv++) for (const o of [-12, 0]) { const m = chordMidis(rootM + o, c.type, inv); const avg = m.reduce((s, x) => s + x, 0) / m.length; if (Math.abs(avg - prev) < bd) { bd = Math.abs(avg - prev); best = m; } }
    prev = best.reduce((s, x) => s + x, 0) / best.length;
    const bassPc = c.bass ? pc(c.bass) : pc(c.root); const bass = 36 + mod(bassPc - 0, 12) + (mod(bassPc, 12) < 4 ? 12 : 0);
    A.chord(best, at + i * d, d * 0.96, { inst: earCfg.inst === 'sine' ? 'piano' : earCfg.inst, vel: 0.55, strum: 0.02 });
    A.note(bass, at + i * d, d * 0.96, { inst: 'piano', vel: 0.8 });
  });
  return d * prog.split(' ').length;
}
const progLabel = (p: string) => p.split(' ').join(' – ');
G.earProg = (cfg) => {
  const pool = cfg.lvl >= 2 ? [...PROGS1, ...PROGS2] : PROGS1; const p = pick(pool); const key = N(cfg.key && cfg.key !== 'random' ? cfg.key : pick(T.MAJOR_KEYS)); const tonic = 55 + mod(pc(key) - 7, 12);
  const wrong = shuffle(pool.filter((x) => x !== p)).slice(0, 3);
  const q = mc('The key is set by a short cadence. Then which progression do you hear?', progLabel(p), wrong.map(progLabel),
    () => `It was ${progLabel(p)}${' '}(in ${nm(key)}: ${p.split(' ').map((n) => { const c = T.numeralToChord(key, n)!; return T.chordName(c.root, c.type, c.bass); }).join(' – ')}). Follow the bass: I is home, IV lifts, V pulls back, vi is the shadowed home.`);
  return { ...q, ear: true, tag: p, tagOf: (i) => q.opts![i], play: () => { const t = A.now(); const c = cadence(tonic, t); return c + 0.5 + playProg(key, tonic, p, t + c + 0.5); } };
};
G.earMelody = (cfg) => {
  const len = Math.max(3, (cfg.len || 4) - R(2)); const tonic = tonicFor(cfg, 57, 8); const sc = [-5, -3, -1, 0, 2, 4, 5, 7, 9, 11, 12, 14];
  let idx = pick([3, 5, 7]); const mel = [idx]; const steps = cfg.leap ? [-3, -2, -1, -1, 1, 1, 2, 3, 4] : [-1, -1, 1, 1, 0];
  while (mel.length < len) { const n = Math.max(0, Math.min(11, idx + pick(steps))); if (n === idx && R(2)) continue; idx = n; mel.push(idx); }
  const degOf = (i: number) => ((i - 3 + 7) % 7) + 1; const ans = mel.map(degOf);
  const arrow = mel.map((x, i) => (i === 0 ? '' : x > mel[i - 1] ? '↑' : x < mel[i - 1] ? '↓' : '→')).join(' ');
  return { kind: 'seq', ear: true, prompt: `Enter the ${len} notes of the melody as scale degrees`, sub: cfg.cad === false ? 'From memory.' : 'A cadence sets the key first.', seqAns: ans, seqLabels: [1, 2, 3, 4, 5, 6, 7].map((x) => (earCfg.sargam ? SARGAM[x - 1] : String(x))), tag: 'mel' + len,
    play: () => { const t = A.now(); const c = cfg.cad === false ? 0 : cadence(tonic, t) + 0.3; const d = 0.55 / sp(); mel.forEach((x, i) => A.note(tonic + sc[x], t + c + i * d, d * (i === len - 1 ? 1.8 : 0.95), { inst: earCfg.inst })); return c + d * (len + 1); },
    explain: () => `The melody was ${ans.join(' ')} (contour ${arrow}). Sing it back before naming anything. Fix the first note against the tonic, then decide for each next note: step, leap or repeat, up or down.` };
};
const countStr = (pat: number[], steps: number) => { const lab = steps === 8 ? ['1', '&', '2', '&', '3', '&', '4', '&'] : ['1', 'e', '&', 'a', '2', 'e', '&', 'a', '3', 'e', '&', 'a', '4', 'e', '&', 'a']; return lab.map((l, i) => (pat[i] ? l : '·')).join(' '); };
G.earRhythm = (cfg) => {
  const steps = cfg.lvl >= 2 ? 16 : 8; const mk = () => { const p = Array(steps).fill(0); p[0] = 1; const n = steps === 8 ? 3 + R(3) : 5 + R(4); while (p.reduce((s, x) => s + x, 0) < n) p[R(steps)] = 1; return p; };
  const correct = mk(); const set = [correct]; let guard = 0;
  while (set.length < 4 && guard++ < 200) { const m = correct.slice(); const on = m.map((x, i) => (x && i ? i : -1)).filter((i) => i > 0); const off = m.map((x, i) => (!x ? i : -1)).filter((i) => i > 0); if (!on.length || !off.length) break; m[pick(on)] = 0; m[pick(off)] = 1; if (!set.some((s) => s.join('') === m.join(''))) set.push(m); }
  const opts = shuffle(set); const ans = opts.indexOf(correct); const bpm = (steps === 8 ? 84 : 66) * sp(); const sd = 60 / bpm / (steps / 4);
  return { kind: 'mc', ear: true, prompt: 'Four clicks count you in. Which rhythm is played?', sub: steps === 8 ? 'Grid of eighth notes: 1 & 2 & 3 & 4 &' : 'Grid of sixteenth notes: 1 e & a …', opts: opts.map((_, i) => 'Rhythm ' + 'ABCD'[i]), optGrids: opts, ans, tag: 'rhy' + steps,
    play: () => { const t = A.now(); const beat = 60 / bpm; for (let i = 0; i < 4; i++) A.click(t + i * beat, i === 0); for (let r = 0; r < 2; r++) { const t0 = t + (4 + r * 4) * beat; for (let i = 0; i < 4; i++) A.click(t0 + i * beat, false, true); correct.forEach((x, i) => { if (x) A.note(64, t0 + i * sd, 0.09, { inst: 'guitar', vel: 0.9, wet: 0 }); }); } return beat * 12.5; },
    explain: () => `Count it: ${countStr(correct, steps)}. It was played twice. Tap the beat with your foot and say the count aloud while you clap the rhythm back.` };
};
G.earKey = () => {
  const i = R(12); const key = N(T.MAJOR_KEYS[i]); const tonic = 50 + mod(pc(key) - 2, 12); const p = pick(PROGS1);
  const order = [...T.MAJOR_KEYS].sort((a, b) => pc(N(a)) - pc(N(b)));
  return { kind: 'mc', ear: true, grid: true, piano: true, prompt: 'Which major key is this progression in?', sub: 'Hum the home note, then find it on the keyboard below or on your guitar.', opts: order, ans: order.indexOf(T.MAJOR_KEYS[i]), tag: 'key', tagOf: (j) => order[j],
    play: () => { const t = A.now(); const d = playProg(key, tonic, p, t, 1.0); return d + playProg(key, tonic, p, t + d, 1.0); },
    explain: (j: number) => `The key was ${nm(key)} major. The progression was ${progLabel(p)}: ${p.split(' ').map((n) => { const c = T.numeralToChord(key, n)!; return T.chordName(c.root, c.type); }).join(' – ')}.` + (j >= 0 && j !== order.indexOf(T.MAJOR_KEYS[i]) ? ` You chose ${order[j]}, which is ${mod(pc(N(order[j])) - pc(key), 12)} semitones above the real tonic. If you landed a 5th or a 4th away, you probably heard the V or IV chord as home.` : '') };
};
G.earMod = () => {
  const key = N(pick(['C', 'G', 'D', 'A', 'F', 'E'])); const tonic = 52 + mod(pc(key) - 4, 12); const p = pick(['I V vi IV', 'I IV V I', 'I vi IV V']);
  const shifts = [0, 1, 2, 5]; const si = R(4); const sh = shifts[si]; const to = N(T.keyByPc(pc(key) + sh));
  return { kind: 'mc', ear: true, prompt: 'The progression plays twice. What happens the second time?', opts: ['Stays in the same key', 'Up a half step', 'Up a whole step', 'Up a 4th'], ans: si, tag: 'mod' + sh, tagOf: (i) => 'mod' + shifts[i],
    play: () => { const t = A.now(); const d = playProg(key, tonic, p, t, 1.0); return d + 0.2 + playProg(to, tonic + sh, p, t + d + 0.2, 1.0); },
    explain: () => sh === 0 ? `It stayed in ${nm(key)}. Keep humming the tonic: if it still fits at the end, the key has not moved.` : `It moved from ${nm(key)} to ${nm(to)}: ${['', 'up a half step', 'up a whole step', '', '', 'up a 4th'][sh]}. Hum the first tonic through the change and notice when it stops fitting, then hum the new home and measure the gap.` };
};

export const DRILL_NAMES: Record<string, string> = {
  steps: 'Half and whole steps', ivNote: 'Build an interval', ivName: 'Name an interval', scaleDeg: 'Scale degrees', keysig: 'Key signatures', chordSpell: 'Spell a chord', chordId: 'Identify a chord from its notes',
  diatonic: 'Chords in a key', nns: 'Nashville numbers', transpose: 'Transposition', capo: 'Capo logic', delay: 'Delay time from tempo', modes: 'Modes', secdom: 'Secondary dominants', borrowed: 'Borrowed chords',
  minors: 'Harmonic and melodic minor', rhythmCount: 'Counting rhythm', subs: 'Substitutions and extensions', modulation: 'Modulation', bank: 'Concept check',
  fbName: 'Identify the displayed note', fbFind: 'Find the requested note', fbFindAll: 'Find all occurrences of a note', fbInterval: 'Identify intervals', fbChordTones: 'Find chord tones', fbScale1: 'Build a scale from its formula',
  fbBox: 'Pentatonic positions', fbInversion: 'Identify triad inversions', fbTarget: 'Locate the next target note',
  earHL: 'Higher or lower', earPitch: 'Pitch matching', earInterval: 'Interval recognition', earDegree: 'Scale-degree recognition', earTonic: 'Tonic recognition', earQuality: 'Chord quality', earSeventh: 'Seventh chords',
  earBass: 'Bass-note identification', earProg: 'Chord progression recognition', earMelody: 'Melodic dictation', earRhythm: 'Rhythmic dictation', earKey: 'Key recognition', earMod: 'Modulation recognition',
};
export function gen(type: string, cfg: any = {}): Q { const q = (G[type] || G.steps)(cfg || {}); q.type = type; return q; }
