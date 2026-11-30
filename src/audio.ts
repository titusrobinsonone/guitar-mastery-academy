// Web Audio engine: synthesized instruments, drums, transport. No samples, works offline.
import { freq } from './theory';

let ctx: AudioContext | null = null;
let master: GainNode, bus: GainNode, wetIn: GainNode, noiseBuf: AudioBuffer;
let volume = 0.8;
let a4 = 440;
const ks = new Map<number, { buf: AudioBuffer; f: number }>();

export function ac(): AudioContext {
  if (!ctx) {
    const AC = (window as any).AudioContext || (window as any).webkitAudioContext;
    ctx = new AC();
    const c = ctx!;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4; comp.attack.value = 0.005; comp.release.value = 0.2;
    master = c.createGain(); master.gain.value = volume;
    master.connect(comp); comp.connect(c.destination);
    const conv = c.createConvolver(); conv.buffer = impulse(c, 2.6);
    wetIn = c.createGain(); wetIn.gain.value = 1; wetIn.connect(conv); conv.connect(master);
    bus = newBus();
    noiseBuf = c.createBuffer(1, c.sampleRate, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ctx!.state === 'suspended') ctx!.resume().catch(() => {});
  return ctx!;
}
function newBus() { const g = ctx!.createGain(); g.connect(master); return g; }
function impulse(c: AudioContext, secs: number) {
  const len = Math.floor(c.sampleRate * secs);
  const b = c.createBuffer(2, len, c.sampleRate);
  for (let ch = 0; ch < 2; ch++) {
    const d = b.getChannelData(ch);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2.6);
  }
  return b;
}
export const audioReady = () => !!ctx && ctx.state === 'running';
export const now = () => ac().currentTime + 0.06;
export function setVolume(v: number) { volume = v; if (ctx) master.gain.setTargetAtTime(v, ctx.currentTime, 0.02); }
export function setA4(v: number) { a4 = v; }
export function stopAll() {
  if (!ctx) return;
  const old = bus;
  old.gain.setTargetAtTime(0, ctx.currentTime, 0.03);
  setTimeout(() => { try { old.disconnect(); } catch {} }, 300);
  bus = newBus();
}

function pluckBuf(midi: number) {
  const hit = ks.get(midi);
  if (hit) return hit;
  const c = ctx!, sr = c.sampleRate, f = freq(midi, 440);
  const Np = Math.max(2, Math.round(sr / f));
  const secs = Math.max(1.2, Math.min(3.4, 3.6 - (midi - 40) * 0.045));
  const len = Math.floor(sr * secs);
  const buf = c.createBuffer(1, len, sr);
  const d = buf.getChannelData(0);
  const ring = new Float32Array(Np);
  for (let i = 0; i < Np; i++) ring[i] = Math.random() * 2 - 1;
  for (let p = 0; p < 3; p++) for (let i = 0; i < Np; i++) ring[i] = (ring[i] + ring[(i + 1) % Np]) * 0.5;
  let mx = 0;
  for (let i = 0; i < Np; i++) mx = Math.max(mx, Math.abs(ring[i]));
  for (let i = 0; i < Np; i++) ring[i] /= mx || 1;
  const decay = 0.9972 - Math.max(0, midi - 52) * 0.00004;
  let idx = 0;
  for (let i = 0; i < len; i++) {
    const nx = idx + 1 === Np ? 0 : idx + 1;
    d[i] = ring[idx];
    ring[idx] = (ring[idx] + ring[nx]) * 0.5 * decay;
    idx = nx;
  }
  const fade = Math.floor(sr * 0.08);
  for (let i = 0; i < fade; i++) d[len - 1 - i] *= i / fade;
  const out = { buf, f: sr / Np };
  ks.set(midi, out);
  return out;
}

export type Inst = 'guitar' | 'piano' | 'pad' | 'sine' | 'voice';
export type NoteOpts = { inst?: Inst; vel?: number; wet?: number };
export function note(midi: number, when = 0, dur = 1, o: NoteOpts = {}) {
  const c = ac();
  const t = Math.max(c.currentTime + 0.01, when || 0);
  const inst = o.inst || 'guitar';
  const vel = o.vel ?? 0.8;
  const f = freq(midi, a4);
  const g = c.createGain();
  g.connect(bus);
  const wet = o.wet ?? (inst === 'pad' ? 0.5 : inst === 'voice' ? 0.35 : 0.14);
  if (wet > 0) { const s = c.createGain(); s.gain.value = wet; g.connect(s); s.connect(wetIn); }
  const end = t + dur;
  if (inst === 'guitar') {
    const p = pluckBuf(midi);
    const src = c.createBufferSource();
    src.buffer = p.buf; src.playbackRate.value = f / p.f;
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 3200 + vel * 2600;
    src.connect(lp); lp.connect(g);
    g.gain.setValueAtTime(vel * 0.75, t);
    g.gain.setValueAtTime(vel * 0.75, end);
    g.gain.exponentialRampToValueAtTime(0.0008, end + 0.25);
    src.start(t); src.stop(end + 0.3);
  } else if (inst === 'piano') {
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(9000, f * 6);
    lp.connect(g);
    [['triangle', 1, 0.6], ['sine', 2, 0.22], ['sine', 3, 0.08]].forEach(([type, mult, lvl]: any) => {
      const os = c.createOscillator(); os.type = type; os.frequency.value = f * mult;
      const og = c.createGain(); og.gain.value = lvl; os.connect(og); og.connect(lp);
      os.start(t); os.stop(end + 0.5);
    });
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vel * 0.55, t + 0.008);
    g.gain.exponentialRampToValueAtTime(vel * 0.16, t + Math.min(dur, 1.4));
    g.gain.setValueAtTime(vel * 0.16, Math.max(end, t + 0.02));
    g.gain.exponentialRampToValueAtTime(0.0006, end + 0.4);
  } else if (inst === 'pad') {
    const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 1100; lp.Q.value = 0.4;
    lp.connect(g);
    [-7, 7, 0].forEach((cents, i) => {
      const os = c.createOscillator(); os.type = i === 2 ? 'triangle' : 'sawtooth'; os.frequency.value = f; os.detune.value = cents;
      const og = c.createGain(); og.gain.value = i === 2 ? 0.5 : 0.22; os.connect(og); og.connect(lp);
      os.start(t); os.stop(end + 0.9);
    });
    const a = Math.min(0.35, dur / 3);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel * 0.3, t + a);
    g.gain.setValueAtTime(vel * 0.3, Math.max(end - 0.05, t + a));
    g.gain.linearRampToValueAtTime(0.0001, end + 0.8);
  } else {
    const os = c.createOscillator(); os.type = 'sine'; os.frequency.value = f;
    const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f;
    const g2 = c.createGain(); g2.gain.value = inst === 'voice' ? 0.35 : 0.08;
    os.connect(g); o2.connect(g2); g2.connect(g);
    if (inst === 'voice') {
      const lfo = c.createOscillator(); lfo.frequency.value = 5.2;
      const lg = c.createGain(); lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * 0.006, t + 0.35);
      lfo.connect(lg); lg.connect(os.frequency); lg.connect(o2.frequency); lfo.start(t); lfo.stop(end + 0.2);
    }
    const a = inst === 'voice' ? 0.05 : 0.015;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vel * 0.5, t + a);
    g.gain.setValueAtTime(vel * 0.5, Math.max(end - 0.04, t + a));
    g.gain.linearRampToValueAtTime(0.0001, end + 0.12);
    os.start(t); o2.start(t); os.stop(end + 0.2); o2.stop(end + 0.2);
  }
}
export function chord(midis: number[], when = 0, dur = 1.5, o: NoteOpts & { strum?: number } = {}) {
  const t0 = Math.max(ac().currentTime + 0.01, when || 0);
  const st = o.strum ?? (o.inst === 'guitar' || !o.inst ? 0.022 : 0);
  midis.forEach((m, i) => note(m, t0 + i * st, dur, { ...o, vel: (o.vel ?? 0.7) * (midis.length > 3 ? 0.8 : 1) }));
}
// events: [midi|midi[], startBeat, durBeats]; returns seconds until the end
export function playSeq(ev: [number | number[], number, number][], bpm: number, o: NoteOpts = {}, at?: number) {
  const t0 = at ?? now();
  const b = 60 / bpm;
  let end = 0;
  for (const [m, s, d] of ev) {
    if (Array.isArray(m)) chord(m, t0 + s * b, d * b, o);
    else note(m, t0 + s * b, d * b, o);
    end = Math.max(end, (s + d) * b);
  }
  return end + (t0 - ac().currentTime);
}
export function click(when: number, accent = false, soft = false) {
  const c = ac();
  const os = c.createOscillator(), g = c.createGain();
  os.type = 'square'; os.frequency.value = accent ? 1760 : 1175;
  g.gain.setValueAtTime(0.0001, when);
  g.gain.exponentialRampToValueAtTime(soft ? 0.09 : accent ? 0.34 : 0.22, when + 0.001);
  g.gain.exponentialRampToValueAtTime(0.0001, when + 0.045);
  os.connect(g); g.connect(bus); os.start(when); os.stop(when + 0.06);
}
export function kick(when: number, vel = 0.9) {
  const c = ac(); const os = c.createOscillator(), g = c.createGain();
  os.frequency.setValueAtTime(130, when); os.frequency.exponentialRampToValueAtTime(42, when + 0.12);
  g.gain.setValueAtTime(vel, when); g.gain.exponentialRampToValueAtTime(0.001, when + 0.28);
  os.connect(g); g.connect(bus); os.start(when); os.stop(when + 0.3);
}
function noiseHit(when: number, type: BiquadFilterType, fq: number, dur: number, vel: number) {
  const c = ac(); const s = c.createBufferSource(); s.buffer = noiseBuf;
  const f = c.createBiquadFilter(); f.type = type; f.frequency.value = fq; f.Q.value = 0.8;
  const g = c.createGain(); g.gain.setValueAtTime(vel, when); g.gain.exponentialRampToValueAtTime(0.001, when + dur);
  s.connect(f); f.connect(g); g.connect(bus); s.start(when, Math.random() * 0.5); s.stop(when + dur + 0.02);
}
export const snare = (when: number, vel = 0.35) => noiseHit(when, 'bandpass', 1900, 0.16, vel);
export const hat = (when: number, vel = 0.12) => noiseHit(when, 'highpass', 7500, 0.04, vel);
export const shaker = (when: number, vel = 0.1) => noiseHit(when, 'bandpass', 5200, 0.07, vel);

// Lookahead scheduler. onStep(step, audioTime) schedules sound; onUi(step) fires in sync for the display.
export class Transport {
  running = false;
  step = 0;
  private next = 0;
  private timer: any = null;
  constructor(public stepDur: () => number, public onStep: (step: number, t: number) => void, public onUi?: (step: number) => void) {}
  start() {
    if (this.running) return;
    const c = ac();
    this.running = true; this.step = 0; this.next = c.currentTime + 0.12;
    const tick = () => {
      if (!this.running) return;
      while (this.next < c.currentTime + 0.14) {
        const s = this.step, t = this.next;
        try { this.onStep(s, t); } catch (e) { console.error(e); }
        if (this.onUi) { const fn = this.onUi; setTimeout(() => this.running && fn(s), Math.max(0, (t - c.currentTime) * 1000)); }
        this.next += this.stepDur();
        this.step++;
      }
    };
    tick();
    this.timer = setInterval(tick, 25);
  }
  stop() { this.running = false; clearInterval(this.timer); this.timer = null; stopAll(); }
}
