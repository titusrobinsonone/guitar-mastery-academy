// Music theory engine: correct enharmonic spelling for all 12 pitch classes.
export type Note = { l: number; a: number };
export type Iv = { st: number; sm: number };
const LET = 'CDEFGAB';
const LPC = [0, 2, 4, 5, 7, 9, 11];
export const MAJ = [0, 2, 4, 5, 7, 9, 11];
const MINS = [0, 2, 3, 5, 7, 8, 10];
export const mod = (n: number, m: number) => ((n % m) + m) % m;
export const pc = (n: Note) => mod(LPC[n.l] + n.a, 12);
export const nm = (n: Note) => LET[n.l] + (n.a > 0 ? '♯'.repeat(n.a) : '♭'.repeat(-n.a));
export function N(s: string): Note {
  const n = parseNote(s);
  if (!n) throw new Error('bad note ' + s);
  return n;
}
export function parseNote(s: string): Note | null {
  const m = /^\s*([A-Ga-g])([#♯b♭x]*)/.exec(s || '');
  if (!m) return null;
  let a = 0;
  for (const ch of m[2]) a += ch === '#' || ch === '♯' ? 1 : ch === 'x' ? 2 : -1;
  return { l: LET.indexOf(m[1].toUpperCase()), a };
}
export const SHARP = ['C', 'C♯', 'D', 'D♯', 'E', 'F', 'F♯', 'G', 'G♯', 'A', 'A♯', 'B'];
export const FLAT = ['C', 'D♭', 'D', 'E♭', 'E', 'F', 'G♭', 'G', 'A♭', 'A', 'B♭', 'B'];
export const BOTH = ['C', 'C♯/D♭', 'D', 'D♯/E♭', 'E', 'F', 'F♯/G♭', 'G', 'G♯/A♭', 'A', 'A♯/B♭', 'B'];
export const pcName = (p: number, flat = false) => (flat ? FLAT : SHARP)[mod(p, 12)];

export function deg(tok: string): Iv {
  const m = /^([b#♭♯]*)(\d+)$/.exec(tok)!;
  let alt = 0;
  for (const c of m[1]) alt += c === '#' || c === '♯' ? 1 : -1;
  const d = +m[2] - 1;
  return { st: d, sm: MAJ[d % 7] + 12 * Math.floor(d / 7) + alt };
}
export function up(n: Note, iv: Iv): Note {
  const l = mod(n.l + iv.st, 7);
  const target = mod(pc(n) + iv.sm, 12);
  const a = mod(target - LPC[l] + 6, 12) - 6;
  return { l, a };
}
export function down(n: Note, iv: Iv): Note {
  const l = mod(n.l - iv.st, 7);
  const target = mod(pc(n) - iv.sm, 12);
  const a = mod(target - LPC[l] + 6, 12) - 6;
  return { l, a };
}
export function ivName(st: number, sm: number): string {
  const d = st % 7;
  const diff = sm - (MAJ[d] + 12 * Math.floor(st / 7));
  const perfect = d === 0 || d === 3 || d === 4;
  const q = perfect ? ({ 0: 'P', 1: 'A', '-1': 'd' } as any)[diff] : ({ 0: 'M', '-1': 'm', 1: 'A', '-2': 'd' } as any)[diff];
  return (q || '?') + (st + 1);
}
export function ivBetween(a: Note, b: Note): { st: number; sm: number; name: string } {
  const st = mod(b.l - a.l, 7);
  let sm = mod(pc(b) - pc(a), 12);
  if (st === 0 && sm > 6) sm -= 12;
  if (st === 6 && sm < 6) sm += 12;
  return { st, sm, name: ivName(st, sm) };
}
export const IV: Record<string, Iv> = {
  P1: { st: 0, sm: 0 }, m2: { st: 1, sm: 1 }, M2: { st: 1, sm: 2 }, m3: { st: 2, sm: 3 }, M3: { st: 2, sm: 4 }, P4: { st: 3, sm: 5 },
  A4: { st: 3, sm: 6 }, d5: { st: 4, sm: 6 }, P5: { st: 4, sm: 7 }, m6: { st: 5, sm: 8 }, M6: { st: 5, sm: 9 }, m7: { st: 6, sm: 10 }, M7: { st: 6, sm: 11 }, P8: { st: 7, sm: 12 },
};
export const IV_LONG: Record<string, string> = {
  P1: 'unison', m2: 'minor 2nd', M2: 'major 2nd', m3: 'minor 3rd', M3: 'major 3rd', P4: 'perfect 4th', A4: 'augmented 4th (tritone)', d5: 'diminished 5th (tritone)',
  TT: 'tritone', P5: 'perfect 5th', m6: 'minor 6th', M6: 'major 6th', m7: 'minor 7th', M7: 'major 7th', P8: 'octave',
};
// Ear-training interval set, by semitone count 1..12
export const EAR_IV = ['m2', 'M2', 'm3', 'M3', 'P4', 'TT', 'P5', 'm6', 'M6', 'm7', 'M7', 'P8'];
export const EAR_SM: Record<string, number> = Object.fromEntries(EAR_IV.map((n, i) => [n, i + 1]));
export const IV_BY_SM = ['P1', 'm2', 'M2', 'm3', 'M3', 'P4', 'TT', 'P5', 'm6', 'M6', 'm7', 'M7', 'P8'];

export const SCALES: Record<string, { n: string; f: string; steps?: string }> = {
  major: { n: 'Major', f: '1 2 3 4 5 6 7', steps: 'W W H W W W H' },
  minor: { n: 'Natural minor', f: '1 2 b3 4 5 b6 b7', steps: 'W H W W H W W' },
  majPent: { n: 'Major pentatonic', f: '1 2 3 5 6' },
  minPent: { n: 'Minor pentatonic', f: '1 b3 4 5 b7' },
  dorian: { n: 'Dorian', f: '1 2 b3 4 5 6 b7' },
  phrygian: { n: 'Phrygian', f: '1 b2 b3 4 5 b6 b7' },
  lydian: { n: 'Lydian', f: '1 2 3 #4 5 6 7' },
  mixolydian: { n: 'Mixolydian', f: '1 2 3 4 5 6 b7' },
  locrian: { n: 'Locrian', f: '1 b2 b3 4 b5 b6 b7' },
  harmMinor: { n: 'Harmonic minor', f: '1 2 b3 4 5 b6 7' },
  melMinor: { n: 'Melodic minor', f: '1 2 b3 4 5 6 7' },
  blues: { n: 'Blues', f: '1 b3 4 b5 5 b7' },
  // Raga pitch sets (the notes only; a raga is also its phrases and ornaments)
  mohanam: { n: 'Mohanam (pitch set)', f: '1 2 3 5 6' },
  madhyamavati: { n: 'Madhyamavati (pitch set)', f: '1 2 4 5 b7' },
  hindolam: { n: 'Hindolam (pitch set)', f: '1 b3 4 b6 b7' },
  sudhaSaveri: { n: 'Shuddha Saveri (pitch set)', f: '1 2 4 5 6' },
  mayamalava: { n: 'Mayamalavagowla (pitch set)', f: '1 b2 3 4 5 b6 7' },
};
export const MODES = ['major', 'dorian', 'phrygian', 'lydian', 'mixolydian', 'minor', 'locrian'];
export const degTokens = (type: string) => SCALES[type].f.split(' ');
export const spellScale = (root: Note, type: string): Note[] => degTokens(type).map((t) => up(root, deg(t)));

export const CHORDS: Record<string, { s: string; n: string; f: string }> = {
  maj: { s: '', n: 'major', f: '1 3 5' },
  min: { s: 'm', n: 'minor', f: '1 b3 5' },
  dim: { s: '°', n: 'diminished', f: '1 b3 b5' },
  aug: { s: '+', n: 'augmented', f: '1 3 #5' },
  sus2: { s: 'sus2', n: 'suspended 2nd', f: '1 2 5' },
  sus4: { s: 'sus4', n: 'suspended 4th', f: '1 4 5' },
  add9: { s: 'add9', n: 'add 9', f: '1 3 5 9' },
  madd9: { s: 'm(add9)', n: 'minor add 9', f: '1 b3 5 9' },
  maj7: { s: 'maj7', n: 'major 7th', f: '1 3 5 7' },
  dom7: { s: '7', n: 'dominant 7th', f: '1 3 5 b7' },
  min7: { s: 'm7', n: 'minor 7th', f: '1 b3 5 b7' },
  m7b5: { s: 'm7♭5', n: 'half-diminished', f: '1 b3 b5 b7' },
  dim7: { s: '°7', n: 'diminished 7th', f: '1 b3 b5 bb7' },
  six: { s: '6', n: 'major 6th', f: '1 3 5 6' },
  m6: { s: 'm6', n: 'minor 6th', f: '1 b3 5 6' },
  maj9: { s: 'maj9', n: 'major 9th', f: '1 3 5 7 9' },
  nine: { s: '9', n: 'dominant 9th', f: '1 3 5 b7 9' },
  m9: { s: 'm9', n: 'minor 9th', f: '1 b3 5 b7 9' },
  sus47: { s: '7sus4', n: 'dominant 7 sus 4', f: '1 4 5 b7' },
  five: { s: '5', n: 'power chord', f: '1 5' },
};
export const MINORISH = ['min', 'dim', 'madd9', 'min7', 'm7b5', 'dim7', 'm6', 'm9'];
export const chordTokens = (type: string) => CHORDS[type].f.split(' ');
export const spellChord = (root: Note, type: string): Note[] => chordTokens(type).map((t) => up(root, deg(t)));
export const chordName = (root: Note, type: string, bass?: Note | null) => nm(root) + CHORDS[type].s + (bass && pc(bass) !== pc(root) ? '/' + nm(bass) : '');
export type Chord = { root: Note; type: string; bass?: Note | null };
const SUF: Record<string, string> = {
  '': 'maj', maj: 'maj', M: 'maj', m: 'min', min: 'min', '-': 'min', dim: 'dim', '°': 'dim', o: 'dim', aug: 'aug', '+': 'aug', sus2: 'sus2', '2': 'sus2', sus: 'sus4', sus4: 'sus4',
  add9: 'add9', add2: 'add9', 'm(add9)': 'madd9', madd9: 'madd9', maj7: 'maj7', M7: 'maj7', 'Δ': 'maj7', '7': 'dom7', m7: 'min7', min7: 'min7', '-7': 'min7', m7b5: 'm7b5', 'ø': 'm7b5', 'ø7': 'm7b5',
  dim7: 'dim7', '°7': 'dim7', o7: 'dim7', '6': 'six', m6: 'm6', maj9: 'maj9', '9': 'nine', m9: 'm9', '7sus4': 'sus47', '7sus': 'sus47', '5': 'five',
};
export function parseChord(str: string): Chord | null {
  const s = (str || '').trim();
  const m = /^([A-Ga-g][#♯b♭]*)([^/]*)(?:\/([A-Ga-g][#♯b♭]*))?$/.exec(s);
  if (!m) return null;
  if (m[1][0] !== m[1][0].toUpperCase()) return null;
  const root = parseNote(m[1])!;
  const suf = m[2].replace(/♭/g, 'b').replace(/♯/g, '#').trim();
  const type = SUF[suf];
  if (!type) return null;
  return { root, type, bass: m[3] ? parseNote(m[3][0].toUpperCase() + m[3].slice(1)) : null };
}

// Keys in circle-of-fifths order
export const MAJOR_KEYS = ['C', 'G', 'D', 'A', 'E', 'B', 'F♯', 'D♭', 'A♭', 'E♭', 'B♭', 'F'];
export const MINOR_KEYS = ['A', 'E', 'B', 'F♯', 'C♯', 'G♯', 'D♯', 'B♭', 'F', 'C', 'G', 'D'];
export const keyByPc = (p: number) => MAJOR_KEYS.find((k) => pc(N(k)) === mod(p, 12))!;
export function keySig(root: Note, mode = 'major'): number {
  const sc = spellScale(root, mode === 'minor' ? 'minor' : 'major');
  return sc.reduce((s, n) => s + n.a, 0);
}
export const sigText = (n: number) => (n === 0 ? 'no sharps or flats' : Math.abs(n) + (n > 0 ? ' sharp' : ' flat') + (Math.abs(n) > 1 ? 's' : ''));
export const ORDER_SHARPS = ['F♯', 'C♯', 'G♯', 'D♯', 'A♯', 'E♯', 'B♯'];
export const ORDER_FLATS = ['B♭', 'E♭', 'A♭', 'D♭', 'G♭', 'C♭', 'F♭'];
export const useFlats = (key: Note, mode = 'major') => keySig(key, mode) < 0;
// Spell a pitch class in the context of a set of spelled notes, falling back to the key's accidental preference
export function spellPc(p: number, ctx: Note[], flat = false): string {
  const hit = ctx.find((n) => pc(n) === mod(p, 12));
  return hit ? nm(hit) : pcName(p, flat);
}

const RN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];
const DQ_MAJ = ['maj', 'min', 'min', 'maj', 'maj', 'min', 'dim'];
const DQ_MIN = ['min', 'dim', 'maj', 'min', 'min', 'maj', 'maj'];
const D7_MAJ = ['maj7', 'min7', 'min7', 'maj7', 'dom7', 'min7', 'm7b5'];
const D7_MIN = ['min7', 'm7b5', 'maj7', 'min7', 'min7', 'maj7', 'dom7'];
const FN_MAJ = ['Tonic', 'Subdominant', 'Tonic', 'Subdominant', 'Dominant', 'Tonic', 'Dominant'];
const FN_MIN = ['Tonic', 'Subdominant', 'Tonic', 'Subdominant', 'Dominant', 'Subdominant', 'Dominant'];
export function rn(i: number, type: string) {
  const base = MINORISH.includes(type) ? RN[i].toLowerCase() : RN[i];
  const suf: any = { dim: '°', aug: '+', maj7: 'maj7', dom7: '7', min7: '7', m7b5: 'ø7', dim7: '°7', sus2: 'sus2', sus4: 'sus4', add9: 'add9', madd9: 'add9', six: '6', m6: '6', maj9: 'maj9', nine: '9', m9: '9', sus47: '7sus4', five: '5' };
  return base + (suf[type] || '');
}
export function diatonic(key: Note, mode: 'major' | 'minor' = 'major', sevenths = false) {
  const sc = spellScale(key, mode);
  const q = sevenths ? (mode === 'major' ? D7_MAJ : D7_MIN) : mode === 'major' ? DQ_MAJ : DQ_MIN;
  return sc.map((root, i) => ({ deg: i + 1, root, type: q[i], numeral: rn(i, q[i]), name: chordName(root, q[i]), fn: (mode === 'major' ? FN_MAJ : FN_MIN)[i] }));
}
const NUM_PC = ['I', '♭II', 'II', '♭III', 'III', 'IV', '♯IV', 'V', '♭VI', 'VI', '♭VII', 'VII'];
const NNS_PC = ['1', '♭2', '2', '♭3', '3', '4', '♯4', '5', '♭6', '6', '♭7', '7'];
// Numeral relative to the major scale of the key (so ♭VII, ♭III etc. read the usual way)
export function chordToNumeral(key: Note, ch: Chord): string {
  const sm = mod(pc(ch.root) - pc(key), 12);
  let base = NUM_PC[sm];
  const acc = base.startsWith('♭') || base.startsWith('♯') ? base[0] : '';
  const r = acc ? base.slice(1) : base;
  const i = RN.indexOf(r);
  return acc + rn(i, ch.type);
}
export function chordToNNS(key: Note, ch: Chord): string {
  const sm = mod(pc(ch.root) - pc(key), 12);
  const suf: any = { maj: '', min: 'm', dim: '°', aug: '+', dom7: '7', min7: 'm7', maj7: 'maj7', m7b5: 'm7♭5', dim7: '°7', sus2: 'sus2', sus4: 'sus4', add9: 'add9', madd9: 'm(add9)', six: '6', m6: 'm6', maj9: 'maj9', nine: '9', m9: 'm9', sus47: '7sus4', five: '5' };
  let out = NNS_PC[sm] + suf[ch.type];
  if (ch.bass && pc(ch.bass) !== pc(ch.root)) out += '/' + NNS_PC[mod(pc(ch.bass) - pc(key), 12)];
  return out;
}
function degRoot(key: Note, acc: string, d: number, mode: 'major' | 'minor' = 'major'): Note {
  const sc = spellScale(key, mode);
  const n = sc[d];
  let a = 0;
  for (const c of acc) a += c === '#' || c === '♯' ? 1 : -1;
  return { l: n.l, a: n.a + a };
}
export function nnsToChord(key: Note, tok: string): Chord | null {
  const m = /^([b#♭♯]?)([1-7])([^/]*)(?:\/([b#♭♯]?)([1-7]))?$/.exec(tok.trim());
  if (!m) return null;
  const type = SUF[m[3].replace(/♭/g, 'b').replace(/♯/g, '#')];
  if (!type) return null;
  return { root: degRoot(key, m[1], +m[2] - 1), type, bass: m[5] ? degRoot(key, m[4], +m[5] - 1) : null };
}
export function numeralToChord(key: Note, num: string, mode: 'major' | 'minor' = 'major'): Chord | null {
  const m = /^([b#♭♯]?)(VII|VI|IV|V|III|II|I|vii|vi|iv|v|iii|ii|i)([^/]*)(?:\/(.+))?$/.exec(num.trim());
  if (!m) return null;
  const upper = m[2] === m[2].toUpperCase();
  const d = RN.indexOf(m[2].toUpperCase());
  const suf = m[3].replace(/♭/g, 'b').replace(/♯/g, '#');
  const map: any = upper
    ? { '': 'maj', '7': 'dom7', maj7: 'maj7', '+': 'aug', sus4: 'sus4', sus: 'sus4', sus2: 'sus2', add9: 'add9', '6': 'six', '9': 'nine', maj9: 'maj9', '7sus4': 'sus47' }
    : { '': 'min', '7': 'min7', '°': 'dim', dim: 'dim', '°7': 'dim7', 'ø7': 'm7b5', 'ø': 'm7b5', m7b5: 'm7b5', add9: 'madd9', '6': 'm6', '9': 'm9' };
  const type = map[suf];
  if (!type) return null;
  if (m[4]) {
    if (/^[b#♭♯]?[1-7]$/.test(m[4])) {
      const mm = /^([b#♭♯]?)([1-7])$/.exec(m[4])!;
      return { root: degRoot(key, m[1], d, mode), type, bass: degRoot(key, mm[1], +mm[2] - 1, mode) };
    }
    const target = numeralToChord(key, m[4], mode);
    if (!target) return null;
    return numeralToChord(target.root, m[1] + m[2] + m[3], 'major');
  }
  return { root: degRoot(key, m[1], d, mode), type };
}
export const chordPcs = (ch: Chord) => spellChord(ch.root, ch.type).map(pc);
export function analyze(key: Note, mode: 'major' | 'minor', ch: Chord) {
  const scalePcs = spellScale(key, mode).map(pc);
  const rel = mode === 'minor' ? up(key, IV.m3) : key; // numerals shown against the relative/major tonic for minor keys stay simple
  const numeral = mode === 'minor' ? minorNumeral(key, ch) : chordToNumeral(key, ch);
  const pcs = chordPcs(ch);
  if (pcs.every((p) => scalePcs.includes(p))) {
    const i = scalePcs.indexOf(pc(ch.root));
    return { numeral, kind: 'diatonic', note: (mode === 'major' ? FN_MAJ : FN_MIN)[i] + ' function. Every note belongs to the key.' };
  }
  const target = mod(pc(ch.root) + 5, 12);
  if ((ch.type === 'maj' || ch.type === 'dom7') && scalePcs.includes(target) && target !== pc(key)) {
    const t = diatonic(key, mode)[scalePcs.indexOf(target)];
    return { numeral: (ch.type === 'dom7' ? 'V7/' : 'V/') + t.numeral, kind: 'secondary dominant', note: `Acts as the V of ${t.name}. Expect it to resolve to ${t.name}.` };
  }
  if (mode === 'major') {
    const par = spellScale(key, 'minor').map(pc);
    if (pcs.every((p) => par.includes(p))) return { numeral, kind: 'borrowed', note: `Borrowed from the parallel minor (${nm(key)} minor).` };
  } else {
    const hm = spellScale(key, 'harmMinor').map(pc);
    if (pcs.every((p) => hm.includes(p))) return { numeral, kind: 'harmonic minor', note: 'Uses the raised 7th of the harmonic minor scale.' };
  }
  void rel;
  return { numeral, kind: 'chromatic', note: 'Outside the key. Listen for where it resolves.' };
}
function minorNumeral(key: Note, ch: Chord) {
  const sm = mod(pc(ch.root) - pc(key), 12);
  const i = MINS.indexOf(sm);
  if (i >= 0) return rn(i, ch.type);
  const j = MINS.indexOf(sm - 1);
  return j >= 0 ? '♯' + rn(j, ch.type) : '♭' + rn(MINS.indexOf(sm + 1), ch.type);
}
export function transposeChord(ch: Chord, from: Note, to: Note): Chord {
  const iv = ivBetween(from, to);
  const mv = (n: Note) => {
    const r = up(n, iv);
    return Math.abs(r.a) > 1 ? N(pcName(pc(r), useFlats(to))) : r;
  };
  return { root: mv(ch.root), type: ch.type, bass: ch.bass ? mv(ch.bass) : null };
}

// ---- Fretboard ----
export const TUNINGS: Record<string, { n: string; m: number[] }> = {
  standard: { n: 'Standard · E A D G B E', m: [40, 45, 50, 55, 59, 64] },
  eflat: { n: 'Half step down · E♭ A♭ D♭ G♭ B♭ E♭', m: [39, 44, 49, 54, 58, 63] },
  dropd: { n: 'Drop D · D A D G B E', m: [38, 45, 50, 55, 59, 64] },
  dadgad: { n: 'DADGAD', m: [38, 45, 50, 55, 57, 62] },
  openg: { n: 'Open G · D G D G B D', m: [38, 43, 50, 55, 59, 62] },
  opend: { n: 'Open D · D A D F♯ A D', m: [38, 45, 50, 54, 57, 62] },
  openc: { n: 'Open C · C G C G C E', m: [36, 43, 48, 55, 60, 64] },
  dstd: { n: 'Whole step down · D G C F A D', m: [38, 43, 48, 53, 57, 62] },
};
export const STD = TUNINGS.standard.m;
export const freq = (m: number, a4 = 440) => a4 * Math.pow(2, (m - 69) / 12);
export const midiName = (m: number, flat = false) => pcName(m, flat) + (Math.floor(m / 12) - 1);
export const STRING_NAMES = ['6th', '5th', '4th', '3rd', '2nd', '1st'];

export type Voicing = { strings: number[]; frets: number[]; inv: number };
export function triadVoicings(tuning: number[], rootPc: number, type: string, maxFret = 15): Voicing[] {
  const sem = chordTokens(type).slice(0, 3).map((t) => deg(t).sm);
  const out: Voicing[] = [];
  for (let s = 0; s <= 3; s++)
    for (let inv = 0; inv < 3; inv++) {
      const order = [0, 1, 2].map((i) => mod(rootPc + sem[(i + inv) % 3], 12));
      for (let f0 = 0; f0 <= maxFret; f0++) {
        if (mod(tuning[s] + f0, 12) !== order[0]) continue;
        const frets = [f0];
        let ok = true;
        for (let k = 1; k < 3; k++) {
          const prevM = tuning[s + k - 1] + frets[k - 1];
          let best = -1;
          for (let f = Math.max(0, f0 - 4); f <= Math.min(maxFret + 3, f0 + 4); f++) {
            const mm = tuning[s + k] + f;
            if (mod(mm, 12) === order[k] && mm > prevM && mm - prevM < 12) { best = f; break; }
          }
          if (best < 0) { ok = false; break; }
          frets.push(best);
        }
        if (!ok) continue;
        const span = Math.max(...frets) - Math.min(...frets);
        if (span <= 3) out.push({ strings: [s, s + 1, s + 2], frets, inv });
      }
    }
  return out;
}
export function cagedWindows(rootPc: number, tuning = STD) {
  const r6 = mod(rootPc - tuning[0], 12);
  const raw = [
    { n: 'E shape', lo: r6 - 1, hi: r6 + 3 },
    { n: 'D shape', lo: r6 + 1, hi: r6 + 5 },
    { n: 'C shape', lo: r6 + 4, hi: r6 + 7 },
    { n: 'A shape', lo: r6 + 6, hi: r6 + 10 },
    { n: 'G shape', lo: r6 + 9, hi: r6 + 12 },
  ];
  return raw
    .map((w) => (w.lo < 0 ? { ...w, lo: w.lo + 12, hi: w.hi + 12 } : w.lo >= 12 ? { ...w, lo: w.lo - 12, hi: w.hi - 12 } : w))
    .sort((a, b) => a.lo - b.lo);
}
export const parseProg = (s: string) => s.split(/[\s,|–—-]+/).map((x) => x.trim()).filter(Boolean);
