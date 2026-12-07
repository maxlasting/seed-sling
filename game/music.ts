type Theme = {
  bpm: number;
  chords: readonly (readonly [number, number, number])[];
  melody: readonly (number | null)[];
  color: number;
};

const themes: readonly Theme[] = [
  { bpm: 108, chords: [[60, 64, 67], [57, 60, 64], [53, 57, 60], [55, 59, 62]], melody: [72, 76, 79, 76, 72, null, 69, 72, 77, 76, 72, 69, 74, 71, 67, null], color: .24 },
  { bpm: 92, chords: [[62, 65, 69], [58, 62, 65], [65, 69, 72], [60, 64, 67]], melody: [77, null, 76, 74, 70, 74, 77, null, 81, 79, 77, 72, 76, 74, 72, null], color: .09 },
  { bpm: 120, chords: [[57, 60, 64], [55, 59, 62], [53, 57, 60], [52, 56, 59]], melody: [69, 72, 76, null, 74, 71, 67, 71, 69, 72, 77, 76, 71, 68, 64, null], color: .42 },
  { bpm: 76, chords: [[59, 62, 66], [55, 59, 62], [50, 54, 57], [57, 61, 64]], melody: [71, null, 74, 78, 79, null, 74, 71, 69, 74, 78, null, 76, 73, 69, null], color: .15 },
  { bpm: 84, chords: [[64, 67, 71], [60, 64, 67], [55, 59, 62], [62, 66, 69]], melody: [83, 79, 76, null, 84, 83, 79, 76, 74, null, 79, 83, 81, 78, 74, null], color: .30 },
  { bpm: 96, chords: [[57, 60, 64], [53, 57, 60], [60, 64, 67], [55, 59, 62]], melody: [81, 84, 88, 84, 77, 81, 84, null, 79, 84, 88, 91, 86, 83, 79, null], color: .20 },
];

export function makeMusic(context: AudioContext, chapter: number) {
  const { bpm, chords, melody, color } = themes[chapter];
  const beat = 60 / bpm;
  const rate = 22050;
  const buffer = context.createBuffer(1, Math.round(32 * beat * rate), rate);
  const samples = buffer.getChannelData(0);

  function note(pitch: number, time: number, duration: number, volume: number, harmonic: number) {
    const start = Math.round(time * rate);
    const length = Math.round(duration * rate);
    const angularStep = 2 * Math.PI * 440 * 2 ** ((pitch - 69) / 12) / rate;
    for (let i = 0; i < length; i++) {
      const envelope = Math.min(1, i / (rate * .025)) * (1 - i / length) ** 2;
      const angle = i * angularStep;
      samples[(start + i) % samples.length] += volume * envelope *
        (Math.sin(angle) + harmonic * Math.sin(2 * angle));
    }
  }

  for (let bar = 0; bar < 8; bar++) {
    const [root, third, fifth] = chords[bar % chords.length];
    const start = bar * 4 * beat;
    note(root - 12, start, 1.8 * beat, .16, .15);
    note(fifth - 12, start + 2 * beat, 1.6 * beat, .11, .10);
    for (const [step, pitch] of [root, fifth, third, fifth, root + 12, third, fifth, third].entries()) {
      note(pitch, start + step * beat / 2, beat * .8, .075, color);
    }
    for (let step = 0; step < 4; step++) {
      const pitch = melody[(bar % 4) * 4 + step];
      if (pitch === null) continue;
      note(pitch + (bar >= 4 && step === 2 ? -12 : 0), start + step * beat, beat * 1.4, .17, color);
      note(pitch, start + (step + .75) * beat, beat, .032, color);
    }
  }

  return buffer;
}
