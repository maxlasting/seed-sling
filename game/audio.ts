import { makeMusic } from './music';
import { blastTypes, type BlastKind } from './explosions';

export type GameCue = 'launch' | 'break' | 'glass' | 'impact' | 'hit' | 'critical' | 'down' | 'boost' | 'bounce' | 'blast' | 'combo' | 'rampage' | 'win' | 'celebrate';

const MUSIC_VOLUME = .24;

const notes: Record<Exclude<GameCue, 'blast'>, number[][]> = {
  launch: [[235, 95, .16, 0]],
  break: [[145, 52, .12, 0], [425, 180, .08, .014]],
  glass: [[1510, 960, .085, 0], [2210, 1440, .11, .024], [3030, 1700, .056, .041]],
  impact: [[280, 110, .065, 0]],
  hit: [[220, 68, .135, 0], [910, 460, .07, .018]],
  critical: [[165, 42, .20, 0], [1080, 515, .12, .008], [310, 120, .095, .025]],
  down: [[590, 300, .12, 0], [365, 110, .17, .06]],
  boost: [[225, 720, .21, 0]],
  bounce: [[270, 650, .13, 0], [620, 480, .11, .06]],
  combo: [[659, 659, .085, 0], [784, 1046, .16, .065]],
  rampage: [[392, 262, .15, 0], [784, 1046, .15, .035], [1318, 1568, .20, .095]],
  celebrate: [[392, 392, .24, 0], [523, 523, .22, .14], [659, 659, .24, .28], [784, 784, .6, .42], [1046, 1046, .66, .51], [1318, 1318, .56, .61]],
  win: [[392, 392, .17, 0], [494, 494, .18, .1], [587, 587, .25, .2]],
};

const cueVolume: Partial<Record<GameCue, number>> = { impact: .07, glass: .07, hit: .19, critical: .20, rampage: .13 };

export class GameAudio {
  enabled = false;
  private foreground = true;
  private blastBuffer: AudioBuffer | null = null;
  private context: AudioContext | null = null;
  private output: GainNode | null = null;
  private music: { source: AudioBufferSourceNode; gain: AudioParam } | null = null;
  private tracks = new Map<number, AudioBuffer>();
  private chapter = 0;
  private lastCue = new Map<GameCue, number>();

  constructor(private readonly standalone: boolean) {}

  setForeground(foreground: boolean) {
    if (foreground === this.foreground) return;
    this.foreground = foreground;
    if (foreground) {
      this.resume();
    } else if (this.context) {
      const time = this.context.currentTime;
      this.output?.gain.cancelScheduledValues(time);
      this.output?.gain.setValueAtTime(0, time);
      void this.context.suspend().catch(() => {});
    }
  }

  resume() {
    if (!this.enabled || !this.foreground) return;
    const Audio = window.AudioContext ?? (window as Window & { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
    if (!Audio) return;
    if (!this.context) {
      if (this.standalone) {
        const { audioSession } = navigator as Navigator & { audioSession?: { type: string } };
        if (audioSession) audioSession.type = 'playback';
      }
      this.context = new Audio();
      this.output = this.context.createGain();
      this.output.connect(this.context.destination);
    }
    const resumed = this.context.resume().catch(() => {});
    this.output?.gain.setTargetAtTime(1, this.context.currentTime, .015);
    if (!this.music) this.startMusic();
    return resumed;
  }

  setEnabled(enabled: boolean) {
    this.enabled = enabled;
    if (enabled) this.resume();
    else if (this.context) this.output?.gain.setTargetAtTime(0, this.context.currentTime, .015);
  }

  setChapter(chapter: number) {
    if (this.chapter === chapter) return;
    this.chapter = chapter;
    this.music?.source.stop();
    this.music = null;
    if (this.enabled && this.foreground) this.startMusic();
  }

  private startMusic() {
    const { context, output, chapter } = this;
    if (!context || !output) return;
    let buffer = this.tracks.get(chapter);
    if (!buffer) {
      buffer = makeMusic(context, chapter);
      this.tracks.set(chapter, buffer);
    }
    const music = context.createBufferSource();
    const gain = context.createGain();
    gain.gain.value = MUSIC_VOLUME;
    music.buffer = buffer;
    music.loop = true;
    music.connect(gain).connect(output);
    music.start();
    this.music = { source: music, gain: gain.gain };
  }

  private playBlast(context: AudioContext, output: GainNode, kind: BlastKind) {
    if (!this.blastBuffer) {
      const rate = context.sampleRate;
      this.blastBuffer = context.createBuffer(1, Math.ceil(rate * .50), rate);
      const samples = this.blastBuffer.getChannelData(0);
      const smoothing = 1 - Math.exp(-2 * Math.PI * 430 / rate);
      let rumble = 0;
      let hiss = 0;
      let phase = 0;
      for (let i = 0; i < samples.length; i++) {
        const time = i / rate;
        const noise = Math.random() * 2 - 1;
        rumble += (noise - rumble) * smoothing;
        hiss += (noise - hiss) * .24;
        phase += 2 * Math.PI * (40 + 117 * Math.exp(-time * 25)) / rate;
        const attack = Math.min(time / .002, 1);
        const tail = Math.min(1, Math.max(0, (.5 - time) / .06));
        const grit = (1 + Math.cos(time * 163) * Math.sin(time * 397)) * Math.exp(-time * 11);
        samples[i] = attack * (
          noise * .27 * Math.exp(-time * 51) +
          rumble * .54 * Math.exp(-time * 9) +
          Math.sin(phase) * .30 * Math.exp(-time * 11) +
          hiss * .092 * grit
        ) * tail;
      }
    }
    const source = context.createBufferSource();
    source.buffer = this.blastBuffer;
    source.playbackRate.value = blastTypes[kind].pitch;
    source.connect(output);
    source.start();
  }

  play = (cue: GameCue, blast: BlastKind = 'fire') => {
    const context = this.context;
    if (!this.enabled || !this.foreground || !context || !this.output || context.state !== 'running') return;
    const previous = this.lastCue.get(cue) ?? -Infinity;
    if (context.currentTime - previous < (cue === 'combo' || cue === 'blast' ? .10 : .055)) return;
    this.lastCue.set(cue, context.currentTime);
    if ((cue === 'hit' || cue === 'critical' || cue === 'blast') && this.music) {
      const { gain } = this.music;
      gain.cancelScheduledValues(context.currentTime);
      gain.setTargetAtTime(.09, context.currentTime, .012);
      gain.setTargetAtTime(MUSIC_VOLUME, context.currentTime + .15, .08);
    }
    if (cue === 'blast') {
      this.playBlast(context, this.output, blast);
      return;
    }
    for (const [start, end, duration, delay] of notes[cue]) {
      const time = context.currentTime + delay;
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = cue === 'break' || cue === 'hit' || cue === 'critical' ? 'triangle' : 'sine';
      oscillator.frequency.setValueAtTime(start, time);
      oscillator.frequency.exponentialRampToValueAtTime(end, time + duration);
      gain.gain.setValueAtTime(.001, time);
      const volume = cueVolume[cue] ?? .105;
      gain.gain.exponentialRampToValueAtTime(volume, time + .012);
      gain.gain.exponentialRampToValueAtTime(.001, time + duration);
      oscillator.connect(gain).connect(this.output);
      oscillator.start(time);
      oscillator.stop(time + duration + .01);
    }
  };

  dispose() {
    this.music?.source.stop();
    this.music = null;
    this.output = null;
    this.blastBuffer = null;
    this.tracks.clear();
    this.lastCue.clear();
    if (this.context) void this.context.close().catch(() => {});
    this.context = null;
  }
}
