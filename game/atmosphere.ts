import { chapters, GROUND } from './levels';
import { BLAST_WAVE_TICKS, type BlastWave } from './physics';

const TAU = Math.PI * 2;
const weather = [
  { kind: 'pollen', colors: ['#fff6bc', '#cee999'], count: 38, speed: .032, fall: -.007 },
  { kind: 'spray', colors: ['#ebfff7', '#a0eedc'], count: 35, speed: .060, fall: -.004 },
  { kind: 'dust', colors: ['#ffda91', '#ffbb77'], count: 42, speed: .075, fall: -.006 },
  { kind: 'leaf', colors: ['#f9cc8d', '#d7efa3'], count: 27, speed: .040, fall: .022 },
  { kind: 'snow', colors: ['#ffffff', '#c7edff'], count: 62, speed: .038, fall: .060 },
  { kind: 'star', colors: ['#c5ffeb', '#c3ccff'], count: 35, speed: .010, fall: -.008 },
] as const;

function seededRandom(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function wrap(value: number) {
  return value - Math.floor(value);
}

export function createAtmosphere(chapter: number) {
  const { kind, colors, count, speed, fall } = weather[chapter];
  const random = seededRandom(2357 + chapter);
  const motes = Array.from({ length: count }, () => ({
    x: random(), y: random(), depth: .35 + random() * .65, phase: random() * TAU,
  }));
  const grass = Array.from({ length: 188 }, (_, i) => ({
    x: (i + random() * .85) / 188, height: .30 + random() * .70, lean: random() * 2 - 1,
  }));

  return (ctx: CanvasRenderingContext2D, layout: {
    width: number; ground: number; originX: number; scale: number;
  }, seconds: number, reducedMotion: boolean, blasts: readonly BlastWave[]) => {
    const { width, ground, originX, scale } = layout;
    const time = reducedMotion ? 0 : seconds;
    ctx.save();
    if (!reducedMotion) {
      if (kind === 'star') aurora(ctx, time, width, ground);
      for (const [i, mote] of motes.entries()) {
        const { depth, phase } = mote;
        const drift = Math.sin(time * .9 + phase);
        const x = wrap(mote.x + time * speed * depth * 800 / width + drift * .015) * (width + 28) - 14;
        const y = (.12 + .84 * wrap(mote.y + time * fall * depth)) * ground + drift * 6;
        const size = (.65 + depth * 1.65) * Math.min(1.3, Math.max(.8, scale));
        ctx.fillStyle = colors[i % 2];
        ctx.globalAlpha = (.27 + .47 * depth) * (.76 + .24 * Math.sin(time * 2 + phase));
        ctx.beginPath();
        if (kind === 'leaf' && i % 3 === 0) {
          ctx.ellipse(x, y, size * 2.2, size * (.44 + Math.abs(drift) * .53), drift, 0, TAU);
        } else if (kind === 'spray' || kind === 'dust') {
          ctx.ellipse(x, y, size * (1.4 + depth * 2), size * .42, -.18, 0, TAU);
        } else {
          ctx.ellipse(x, y, size, size, 0, 0, TAU);
        }
        ctx.fill();
        if ((kind === 'pollen' || kind === 'star' || kind === 'snow') && i % 5 === 0) {
          ctx.globalAlpha *= .19;
          ctx.beginPath();
          ctx.arc(x, y, size * 2.9, 0, TAU);
          ctx.fill();
        }
      }
      windThreads(ctx, time, width, ground, colors[0], kind === 'spray' || kind === 'dust' ? 9 : 5);
    }

    const bladeScale = Math.max(.64, Math.min(1.65, scale));
    const grassColor = chapters[chapter].grass;
    const waves = reducedMotion ? [] : blasts.filter(blast => blast.life > BLAST_WAVE_TICKS - 18).map(blast => ({
      x: originX + blast.x * scale, reach: blast.radius * scale,
      strength: 1 - (BLAST_WAVE_TICKS - blast.life) / 18,
      groundStrength: Math.max(0, 1 - Math.abs(blast.y - GROUND) / blast.radius),
    }));
    ctx.globalAlpha = 1;
    ctx.lineWidth = Math.max(.85, bladeScale * 1.45);
    ctx.lineCap = 'round';
    for (let stripe = 0; stripe < 3; stripe++) {
      ctx.beginPath();
      ctx.strokeStyle = [grassColor + 'a8', grassColor + 'ed', colors[1] + 'c9'][stripe];
      for (let i = stripe; i < grass.length; i += 3) {
        const blade = grass[i];
        const x = blade.x * width;
        const height = blade.height * bladeScale * (stripe === 2 ? 13 : 18);
        const gust = Math.sin(time * 3.4 - x * .017) * .46 + Math.sin(time * 1.5 - x * .006) * .52;
        let bend = (blade.lean * .35 + .18 + gust * .57) * height;
        for (const wave of waves) {
          const distance = x - wave.x;
          bend += Math.sign(distance) * Math.max(0, 1 - Math.abs(distance) / wave.reach) * wave.strength * wave.groundStrength * height * 1.4;
        }
        ctx.moveTo(x, ground + 1);
        ctx.quadraticCurveTo(x + bend * .07, ground - height * .48, x + bend, ground - height);
      }
      ctx.stroke();
    }
    ctx.restore();
  };
}

function windThreads(ctx: CanvasRenderingContext2D, time: number, width: number, ground: number, color: string, count: number) {
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.25;
  ctx.lineCap = 'round';
  for (let i = 0; i < count; i++) {
    const phase = wrap(time * (.14 + i % 3 * .035) + i * .618);
    const x = wrap(i * .347 + time * .065) * (width + 240) - 120;
    const y = ground * (.36 + wrap(i * .613) * .58) + Math.sin(time + i) * 8;
    const length = (45 + i % 4 * 22) * Math.sin(Math.PI * phase);
    ctx.globalAlpha = Math.sin(Math.PI * phase) ** 2 * .26;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + length * .24, y - 11, x + length * .7, y - 12, x + length, y - 7);
    ctx.stroke();
  }
}

function aurora(ctx: CanvasRenderingContext2D, time: number, width: number, ground: number) {
  const glow = ctx.createLinearGradient(0, ground * .08, 0, ground * .53);
  glow.addColorStop(0, '#a2a8fa00');
  glow.addColorStop(.45, '#91ffce32');
  glow.addColorStop(.73, '#8df5db42');
  glow.addColorStop(1, '#7decdf00');
  ctx.fillStyle = glow;
  for (let ribbon = 0; ribbon < 2; ribbon++) {
    const edge = (x: number) => (.25 + ribbon * .10 + Math.sin(x / width * 5 + time * .38 + ribbon) * .075) * ground;
    const spacing = width / 22;
    ctx.beginPath();
    ctx.moveTo(0, edge(0));
    for (let i = 1; i <= 22; i++) ctx.lineTo(i * spacing, edge(i * spacing));
    for (let i = 22; i >= 0; i--) ctx.lineTo(i * spacing, edge(i * spacing) + ground * .095);
    ctx.closePath();
    ctx.fill();
  }
}
