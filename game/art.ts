import { DRONE_RADIUS, targetTypes, type TargetType } from './targets';
import { chapters, GROUND, HEIGHT, SLING, SUN_X, WIDTH, type Ammo } from './levels';
import { BLAST_WAVE_TICKS, BOOST_WAVE_TICKS, launchVelocity, type GameWorld, type Point } from './physics';

type Ink = CanvasRenderingContext2D;
const blockPalette = {
  wood: ['#75452d', '#cd853d', '#edb463'],
  glass: ['#3c737e', '#78c4d2', '#c0f6f5'],
  rock: ['#465160', '#89959e', '#b8c3c9'],
  pod: ['#75342e', '#ef8449', '#ffe188'],
  bumper: ['#285057', '#55b4bc', '#b2fcf0'],
};

function ellipse(ctx: Ink, x: number, y: number, w: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  ctx.fill();
}

function shape(ctx: Ink, color: string, draw: (path: Ink) => void) {
  ctx.beginPath();
  draw(ctx);
  ctx.closePath();
  ctx.fillStyle = color;
  ctx.fill();
}

function line(ctx: Ink, points: Point[], color: string, width: number) {
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (const p of points.slice(1)) ctx.lineTo(p.x, p.y);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.stroke();
}

function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}

function pine(ctx: Ink, x: number, y: number, h: number, color: string) {
  ctx.fillStyle = color;
  ctx.fillRect(x - h * .032, y - h * .43, h * .064, h * .43);
  for (let i = 0; i < 3; i++) {
    const w = h * (.15 + i * .043);
    const top = y - h + h * .19 * i;
    shape(ctx, color, p => {
      p.moveTo(x, top);
      p.lineTo(x + w, top + h * .45);
      p.quadraticCurveTo(x, top + h * .49, x - w, top + h * .45);
    });
  }
}

export function drawSky(ctx: Ink, chapter: number, extraSky: number, extraGround: number, seconds: number, sunX = SUN_X, sunRadiusScale = 1) {
  const theme = chapters[chapter];
  const sky = ctx.createLinearGradient(0, -extraSky, 0, GROUND);
  sky.addColorStop(0, theme.sky);
  sky.addColorStop(1, theme.horizon);
  ctx.fillStyle = sky;
  ctx.fillRect(0, -extraSky, WIDTH, HEIGHT + extraSky + extraGround);

  const sunY = 116 - extraSky * .44;
  const glow = (1 - Math.cos(seconds * .7)) * .5;
  const outerGlow = 88 + glow * 9;
  const innerGlow = 67 + glow * 4;
  ellipse(ctx, sunX, sunY, outerGlow * sunRadiusScale, outerGlow, '#fff5be30');
  ellipse(ctx, sunX, sunY, innerGlow * sunRadiusScale, innerGlow, '#fff6bd52');
  ellipse(ctx, sunX, sunY, 54 * sunRadiusScale, 54, '#fff3be');
  if (chapter === 5) {
    line(ctx, [{ x: 60, y: 120 }, { x: 270, y: 165 }, { x: 495, y: 90 }, { x: 705, y: 107 }], '#b6fff047', 29);
  }
  ctx.globalAlpha = .64;
  for (const [origin, baseY, size] of [[165, 106, 1.12], [410, 153, .73], [634, 79, .70], [1008, 183, .92]]) {
    const x = (origin + 112 + seconds * (9 + size * 7)) % (WIDTH + 224) - 112;
    const y = baseY - extraSky * (.23 + origin / WIDTH * .4);
    ellipse(ctx, x, y, 83 * size, 12 * size, '#fffbee');
    ellipse(ctx, x - 24 * size, y - 6 * size, 30 * size, 15 * size, '#fffbee');
    ellipse(ctx, x + 6 * size, y - 10 * size, 31 * size, 24 * size, '#fffbee');
    ellipse(ctx, x + 39 * size, y - 4 * size, 24 * size, 16 * size, '#fffbee');
  }
  ctx.globalAlpha = 1;
}

export function drawTerrain(ctx: Ink, chapter: number, extraGround: number) {
  const theme = chapters[chapter];
  const rand = random(147 + chapter * 53);
  const peaks = chapter === 1
    ? [[75, 280, 180], [335, 293, 230], [645, 273, 240], [960, 280, 230]]
    : chapter === 4
      ? [[95, 214, 230], [340, 169, 280], [585, 218, 210], [808, 159, 245], [1060, 202, 210]]
      : [[47, 203, 215], [265, 238, 220], [518, 189, 250], [755, 244, 170], [1030, 203, 205]];
  for (const [x, y, w] of peaks) {
    if (chapter === 2) {
      shape(ctx, '#d1917165', p => {
        p.moveTo(x - w, 455);
        p.lineTo(x - w * .46, y + 100);
        p.lineTo(x - w * .33, y + 38);
        p.lineTo(x + w * .26, y + 38);
        p.lineTo(x + w * .39, y + 124);
        p.lineTo(x + w, 455);
      });
      line(ctx, [{ x: x - w * .41, y: y + 79 }, { x: x + w * .32, y: y + 79 }], '#ffe5aa49', 8);
      continue;
    }
    shape(ctx, '#eef8e966', p => {
      p.moveTo(x - w, 444);
      p.lineTo(x - w * .22, y + 31);
      p.lineTo(x, y);
      p.lineTo(x + w * .31, y + 51);
      p.lineTo(x + w, 444);
    });
    if (chapter === 1) continue;
    shape(ctx, chapter === 4 ? '#f8fbfbd0' : '#ffffeb75', p => {
      p.moveTo(x - w * .29, y + 46);
      p.lineTo(x, y);
      p.lineTo(x + w * .31, y + 51);
      p.lineTo(x + w * .04, y + 34);
      p.lineTo(x - w * .07, y + 48);
      p.lineTo(x - w * .13, y + 35);
    });
  }

  for (let layer = 0; layer < 3; layer++) {
    const mid = 354 + layer * 44;
    ctx.globalAlpha = .32 + layer * .24;
    const wave = (x: number) => mid + Math.sin(x / (115 + layer * 26) + layer * 2) * (24 + layer * 4);
    shape(ctx, theme.hill, p => {
      p.moveTo(0, wave(0));
      for (let x = 12; x <= WIDTH; x += 12) p.lineTo(x, wave(x));
      p.lineTo(WIDTH, GROUND + 4);
      p.lineTo(0, GROUND + 4);
    });
    if (chapter === 1 && layer < 2) {
      for (let i = 0; i < 26; i++) {
        const x = rand() * WIDTH;
        ellipse(ctx, x, wave(x) + 12 + rand() * 28, 4 + rand() * 21, 1, '#f3ffffba');
      }
    }
    for (let i = 0; i < (chapter === 3 ? 44 : chapter === 1 || chapter === 2 ? 11 : 38); i++) {
      const x = i * 31 + rand() * 24;
      const distributed = chapter === 1 || chapter === 2 ? x * 3.35 : x;
      pine(ctx, distributed, wave(distributed) + 15 + rand() * 15, 12 + layer * 10 + rand() * (chapter === 3 ? 41 : 22), theme.hill);
    }
  }
  ctx.globalAlpha = 1;
  const dirt = ctx.createLinearGradient(0, GROUND, 0, HEIGHT + Math.min(100, extraGround));
  dirt.addColorStop(0, '#394e3f');
  dirt.addColorStop(1, '#202e2b');
  ctx.fillStyle = dirt;
  ctx.fillRect(0, GROUND, WIDTH, HEIGHT + extraGround - GROUND);
  ctx.fillStyle = theme.grass;
  ctx.fillRect(0, GROUND, WIDTH, 12);
  for (let i = 0; i < 155; i++) {
    const x = rand() * WIDTH;
    const y = GROUND + 19 + rand() * (64 + extraGround);
    ellipse(ctx, x, y, 1 + rand() * 6, 1 + rand() * 2, i % 3 ? '#c1d4a01b' : '#0e201d60');
    shape(ctx, i % 3 ? theme.grass : '#c7e482', p => {
      p.moveTo(x, GROUND + 4);
      p.quadraticCurveTo(x - 5, GROUND - 5, x - 3, GROUND - 4 - rand() * 8);
      p.quadraticCurveTo(x + 1, GROUND - 6, x + 4, GROUND + 2);
    });
  }
  for (const [x, h] of [[-5, 112], [39, 64], [1101, 80], [1124, 134]]) {
    pine(ctx, x, GROUND + 9, h, '#315e50');
  }
}

function drawAmmo(ctx: Ink, x: number, y: number, ammo: Ammo, size = 1) {
  ctx.save();
  ctx.translate(x, y);
  const colors = { seed: ['#fdd15b', '#ee9839'], wing: ['#87efe3', '#36aeb5'], stone: ['#c7b8f9', '#806abe'], burst: ['#ffbd72', '#de4e40'] }[ammo];
  const scale = ammo === 'stone' ? 1.13 : ammo === 'wing' ? .94 : 1;
  ctx.scale(scale * size, scale * size);
  ellipse(ctx, 0, 1, 19, 19, '#30383a');
  ellipse(ctx, 0, 0, 16, 16, colors[1]);
  ellipse(ctx, -3, -4, 12, 10, colors[0]);
  shape(ctx, colors[0], p => {
    p.moveTo(-7, -13);
    p.quadraticCurveTo(-18, -25, -9, -23);
    p.quadraticCurveTo(0, -24, 2, -15);
    p.quadraticCurveTo(7, -26, 17, -25);
    p.quadraticCurveTo(17, -15, 5, -11);
  });
  ellipse(ctx, 5, -2, 4.5, 5.5, '#fff6dc');
  ellipse(ctx, 6, -1, 2.5, 3.2, '#2e3038');
  ellipse(ctx, -7, 1, 3, 1.8, '#fff6dc81');
  line(ctx, [{ x: 3, y: 8 }, { x: 8, y: 7 }], '#773f36', 2);
  ctx.restore();
}

function drawDrone(ctx: Ink, type: TargetType, health: number, hit: boolean) {
  const paint = targetTypes[type].paint;
  ellipse(ctx, 0, 0, 21, 19, '#273b42');
  ellipse(ctx, 0, -1, 18, 16, hit ? '#ffedc4' : paint);
  ellipse(ctx, 0, -1, 15, 10, '#203442');

  if (type === 'armor') {
    line(ctx, [{ x: -18, y: -4 }, { x: -10, y: -15 }, { x: 10, y: -15 }, { x: 18, y: -4 }], '#bfb4eb', 5);
    ellipse(ctx, -15, 10, 3, 3, '#e2dbff');
    ellipse(ctx, 15, 10, 3, 3, '#e2dbff');
  } else if (type === 'guard') {
    shape(ctx, '#e9c77d', p => {
      p.moveTo(-21, -15); p.lineTo(-8, -12); p.lineTo(-8, 8); p.lineTo(-16, 15);
      p.lineTo(-23, 10); p.lineTo(-23, -9);
    });
    line(ctx, [{ x: -18, y: -9 }, { x: -18, y: 7 }], '#795746', 2.8);
    line(ctx, [{ x: -15, y: -8 }, { x: -15, y: 5 }], '#fff0b7', 1.8);
  } else if (type === 'commander') {
    shape(ctx, '#ffcc7b', p => {
      p.moveTo(-15, -12); p.lineTo(-15, -21); p.lineTo(-8, -17);
      p.lineTo(-3, -24); p.lineTo(3, -17); p.lineTo(10, -21); p.lineTo(13, -11);
    });
    ellipse(ctx, -13, 7, 4, 4, '#eab787');
    ellipse(ctx, 13, 7, 4, 4, '#eab787');
  } else if (type === 'spring') {
    for (const x of [-14, 14]) {
      line(ctx, [{ x, y: 10 }, { x: x + 4, y: 14 }, { x: x - 4, y: 17 }, { x, y: 20 }], '#c1ee9c', 3.2);
      line(ctx, [{ x: x - 4, y: 20 }, { x: x + 4, y: 20 }], '#37614d', 3);
    }
  } else if (type === 'heavy') {
    line(ctx, [{ x: -16, y: 12 }, { x: 16, y: 12 }], '#593e35', 10);
    for (const x of [-16, 16]) ellipse(ctx, x, 1, 5, 10, '#f0b56d');
    line(ctx, [{ x: -8, y: -14 }, { x: 8, y: -14 }], '#edbd86', 3);
  }
  const eye = hit || health < .45 ? '#ffb474' : '#b6fff2';
  ellipse(ctx, -5, -1, 2.5, 4, eye);
  if (health >= .45) {
    ellipse(ctx, 5, -1, 2.5, 4, eye);
  } else {
    line(ctx, [{ x: 3, y: -3 }, { x: 8, y: 2 }], eye, 1.6);
    line(ctx, [{ x: 8, y: -3 }, { x: 3, y: 2 }], eye, 1.6);
  }
  line(ctx, [{ x: 4, y: -17 }, { x: health < .45 ? 14 : 9, y: -23 }], '#273b42', 3);
  ellipse(ctx, health < .45 ? 14 : 9, -23, 3, 3, health < 1 ? '#ffac74' : '#f4df87');

  if (health < 1) {
    line(ctx, [{ x: -18, y: 4 }, { x: -13, y: 7 }, { x: -15, y: 10 }, { x: -10, y: 14 }], '#273b42', 2);
    if (health < .45) line(ctx, [{ x: 17, y: 4 }, { x: 12, y: 7 }, { x: 14, y: 13 }], '#273b42', 2);
  }
}

function effectRing(ctx: Ink, x: number, y: number, radius: number, opacity: number, width: number, color = '#a8fff4') {
  ctx.save();
  ctx.globalAlpha = opacity;
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.stroke();
  ctx.restore();
}

export function drawWorld(ctx: Ink, world: GameWorld, pull: Point | null, shotPosition: Point | null,
    swap: { outgoing: Ammo; progress: number } | null, standalone: boolean, reducedMotion: boolean) {
  const { round } = world;

  const wingTrail = standalone && world.activeAmmo === 'wing';
  const trailColor = wingTrail ? '#96fff2dd' : '#fffbdf75';
  const trailRadius = wingTrail ? 2.8 : 2.3;
  for (let i = 0; i < world.trail.length; i++) {
    const { x, y } = world.trail[i];
    ellipse(ctx, x, y, trailRadius, trailRadius, trailColor);
  }
  if (pull) {
    const velocity = launchVelocity(pull);
    let { x, y } = pull;
    for (let tick = 1; tick <= 80; tick++) {
      velocity.x *= .999;
      velocity.y = velocity.y * .999 + 1000 / 3600;
      x += velocity.x;
      y += velocity.y;
      if (x > WIDTH || y > GROUND - 10) break;
      if (tick % 4 === 0) ellipse(ctx, x, y, 3.8, 3.8, '#fffefa');
    }
  }

  for (const piece of world.pieces.values()) {
    const { body, kind, hp, max } = piece;
    const { position: { x, y }, angle } = body;
    const droneScale = (body.circleRadius ?? DRONE_RADIUS) / DRONE_RADIUS;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    if (kind === 'drone') {
      ctx.scale(droneScale, droneScale);
      drawDrone(ctx, piece.targetType, hp / max, world.engine.timing.timestamp - piece.hitAt < 100);
    } else {
      const { w, h } = piece.size;
      const palette = blockPalette[kind];
      ctx.fillStyle = palette[0];
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = palette[1];
      ctx.fillRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4);
      ctx.fillStyle = palette[2];
      ctx.fillRect(-w / 2 + 3, -h / 2 + 3, w - 6, 3);
      ctx.fillRect(-w / 2 + 3, -h / 2 + 6, 2, h - 10);
      if (kind === 'pod') {
        ellipse(ctx, 0, 1, w * .35, h * .35, '#ffe188');
        shape(ctx, '#c85f43', p => {
          p.moveTo(0, -10); p.lineTo(3, -3); p.lineTo(10, 0); p.lineTo(3, 3);
          p.lineTo(0, 10); p.lineTo(-3, 3); p.lineTo(-10, 0); p.lineTo(-3, -3);
        });
      } else if (kind === 'bumper') {
        for (const stripe of [-17, 0, 17]) {
          line(ctx, [{ x: stripe - 4, y: 1 }, { x: stripe, y: -3 }, { x: stripe + 4, y: 1 }], '#e4fff4', 2.2);
        }
      } else if (w > h) {
        line(ctx, [{ x: -w * .37, y: 2 }, { x: w * .18, y: 1 }, { x: w * .34, y: 3 }], palette[0] + '65', 1.8);
      } else {
        line(ctx, [{ x: 1, y: -h * .36 }, { x: 0, y: h * .24 }], palette[0] + '65', 1.8);
      }
      if (hp < max * .7) {
        line(ctx, [{ x: -w / 2, y: -h * .11 }, { x: 0, y: -3 }, { x: -2, y: 3 }, { x: w / 2, y: h * .14 }], palette[0], 2);
      }
    }
    ctx.restore();
    if (kind === 'drone' && hp < max) {
      ctx.fillStyle = '#263b40';
      ctx.fillRect(x - 17 * droneScale, y - 34 * droneScale, 34 * droneScale, 5);
      ctx.fillStyle = hp / max < .45 ? '#ff956f' : '#ffe18b';
      ctx.fillRect(x - 16 * droneScale, y - 33 * droneScale, 32 * droneScale * hp / max, 3);
    }
  }

  const pouch = pull ?? SLING;
  const back = standalone ? { x: 184, y: 341 } : { x: 173, y: 357 };
  const front = standalone ? { x: 131, y: 348 } : { x: 142, y: 361 };
  const bend = standalone ? { x: 139, y: 385 } : { x: 148, y: 390 };
  const base = { x: 154, y: 461 };
  const joint = { x: 156, y: 406 };
  const wood = standalone ? 1.50 : 1;
  const seedSize = standalone ? 1.42 : 1;
  ellipse(ctx, 152, 471, standalone ? 59 : 43, 6, '#253a37a0');
  line(ctx, [base, joint, back], '#644231', 18 * wood);
  line(ctx, [{ x: 151, y: 457 }, { x: 153, y: 406 }, { x: back.x - 4 * wood, y: back.y + 5 }], '#b97744', 6 * wood);
  if (round.phase === 'ready') {
    line(ctx, [back, pouch], '#744334', 7 * wood);
    const ammo = world.level.ammo[round.selected];
    if (swap) {
      const t = swap.progress;
      ctx.save();
      ctx.globalAlpha = (1 - t) ** 2;
      drawAmmo(ctx, pouch.x - 55 * t, pouch.y - 45 * Math.sin(t * Math.PI * .8), swap.outgoing, seedSize);
      const distance = (1 - t) ** 2;
      ctx.globalAlpha = Math.min(1, t * 4);
      drawAmmo(ctx, pouch.x + 32 * distance, pouch.y - 50 * distance, ammo, seedSize);
      ctx.restore();
    } else {
      drawAmmo(ctx, pouch.x, pouch.y, ammo, seedSize);
    }
  }
  line(ctx, [joint, bend, front], '#704932', 16 * wood);
  line(ctx, [{ x: 152, y: 403 }, { x: bend.x - 4, y: bend.y - 1 }, { x: front.x - 3 * wood, y: front.y + 3 }], '#c1884c', 5 * wood);
  for (const fork of [front, back]) {
    line(ctx, [{ x: fork.x - 6 * wood, y: fork.y + 5 }, { x: fork.x + 6 * wood, y: fork.y + 3 }], '#e3bd7d', 4 * wood);
  }
  if (round.phase === 'ready') line(ctx, [front, pouch], '#8b5040', 5 * wood);
  if (standalone && world.boostWave && !reducedMotion) {
    const { x, y, life } = world.boostWave;
    const remaining = life / BOOST_WAVE_TICKS;
    effectRing(ctx, x, y, 28 + (1 - remaining) * 49, remaining, 5);
  }
  if (shotPosition) {
    const { x, y } = shotPosition;
    if (standalone && round.boost) {
      const radius = 30 * seedSize;
      effectRing(ctx, x, y, radius, .95, 4);
      if (!reducedMotion) {
        const pulse = (world.ticks % 26) / 26;
        effectRing(ctx, x, y, radius + 5 + pulse * 18, .7 * (1 - pulse), 3);
      }
    }
    drawAmmo(ctx, x, y, world.activeAmmo, seedSize);
  }
  for (const { x, y, radius, life } of world.blastWaves) {
    const remaining = life / BLAST_WAVE_TICKS;
    const spread = reducedMotion ? radius * .36 : radius * (1 - remaining ** 2);
    effectRing(ctx, x, y, Math.max(14, spread), remaining, 3.5, '#ffce78');
    if (!reducedMotion) effectRing(ctx, x, y, Math.max(8, spread * .65), remaining * .6, 2, '#fff2b4');
  }
  for (const p of world.particles) {
    ctx.globalAlpha = p.life / p.max;
    ctx.fillStyle = p.color;
    ctx.fillRect(p.x, p.y, p.size, p.size);
  }
  ctx.globalAlpha = 1;
}
